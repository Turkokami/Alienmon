-- Turn-based battle rules: the Unreal game's (UAlienmonBattleSubsystem + FAlienmonBattleMath, ported 1:1; owner decision
-- 2026-12-31: Roblox fights by Unreal's rules). PP per move and Struggle, physical / special per move, burn / poison /
-- shock / freeze / confusion, stat stages, the trainer AI (finishes you off, heals once or twice, sends its best counter),
-- Linker Sync capture, legendaries that need several Syncs, Oblivane's endless HP and "Listen", Orra's yield.
-- Pure logic: no UI, no networking. The server owns battle state; the client only shows the lines and events returned.
local Data = script.Parent.Data
local Species = require(Data.Species)
local Moves = require(Data.Moves)
local TypeChart = require(script.Parent.TypeChart)
local Growth = require(script.Parent.Growth)
local Items = require(Data.Items)

local Battle = {}
Battle.__index = Battle

local floor, max, min = math.floor, math.max, math.min
local STAT_INDEX = {atk = 2, def = 3, spa = 4, spd = 5, spe = 6}
local STAT_NAME = {atk = "Attack", def = "Defense", spa = "Sp. Atk", spd = "Sp. Def", spe = "Speed", acc = "accuracy"}
local STATUS_WORD = {burn = "burned", poison = "poisoned", shock = "shocked", freeze = "frozen solid"}
local STRUGGLE = Moves.byId.Struggle

-- Capture pods (Unreal Data/Pods.csv)
Battle.PODS = {
	stasis = {name = "Stasis Pod", m = 1, sp = 1},
	harmonic = {name = "Harmonic Pod", m = 1.6, sp = 1},
	singularity = {name = "Singularity Pod", m = 2.6, sp = 0.75},
}

local function sp(m) return Species.byName[m.species] end
local function name(m) return m.nick or m.species end
local function maxHp(m) return Growth.stat(m, 1) end
local function hasType(m, t) return table.find(sp(m).types, t) ~= nil end
local function stageMul(s) s = math.clamp(s or 0, -6, 6); if s >= 0 then return (2 + s) / 2 end return 2 / (2 - s) end
local function resetStages(m) m.bs = {atk = 0, def = 0, spa = 0, spd = 0, spe = 0, acc = 0}; m.cf = 0 end
local function ensurePP(m)
	m.pp = m.pp or {}
	for i, mi in ipairs(m.moves) do if m.pp[i] == nil then m.pp[i] = Moves[mi] and Moves[mi].pp or 20 end end
end

-- opts: trainer = {name, prize}, rng, shards (Signal Shards held, for evolutions), legendary = {syncs, immortal, listen},
-- yieldLast = true (the foe yields when its last Alienmon drops to a quarter HP)
function Battle.new(party, foes, opts)
	opts = opts or {}
	local self = setmetatable({}, Battle)
	self.party, self.foes = party, foes
	self.trainer = opts.trainer
	self.rng = opts.rng or Random.new()
	self.shards = opts.shards or 0
	self.legendary = opts.legendary
	self.yieldLast = opts.yieldLast
	self.syncsDone, self.runs, self.turnNo = 0, 0, 0
	local prize = self.trainer and self.trainer.prize or 0
	self.trHeals = self.trainer and ((prize >= 1500 and 2) or (#foes >= 3 and 1) or 0) or 0
	self.pi = 1
	for i, m in ipairs(party) do if m.hp > 0 then self.pi = i break end end
	self.ei = 1
	self.over = false
	for _, m in ipairs(party) do resetStages(m); ensurePP(m) end
	for _, m in ipairs(foes) do resetStages(m); ensurePP(m) end
	return self
end

function Battle:R() return self.rng:NextNumber() end
function Battle:P() return self.party[self.pi] end
function Battle:E() return self.foes[self.ei] end
function Battle:side(m) return (m == self:E()) and "foe" or "player" end

function Battle:effStat(m, k)
	local v = Growth.stat(m, STAT_INDEX[k]) * stageMul(m.bs[k])
	if k == "atk" and m.status == "burn" then v = v * 0.5 end
	if k == "spe" and m.status == "shock" then v = v * 0.5 end
	return v
end

function Battle:fainted(m, L, events)
	table.insert(L, name(m) .. " fainted!")
	if events then table.insert(events, {at = #L, kind = "faint", who = self:side(m)}) end
end

function Battle:hpEvent(m, L, events)
	if events then table.insert(events, {at = #L, kind = "hp", who = self:side(m), hp = m.hp, max = maxHp(m)}) end
end

-- expected damage of a move on d (no crit, average roll, times the chance to hit): the trainer AI's yardstick
function Battle:expect(a, d, mv)
	if not mv or mv.p <= 0 then return 0 end
	local phys = mv.cat == "Physical"
	local e = TypeChart.eff(mv.t, sp(d).types)
	if e <= 0 then return 0 end
	local stab = hasType(a, mv.t) and 1.5 or 1
	local dmg = max(1, floor(((2 * a.level / 5 + 2) * mv.p * self:effStat(a, phys and "atk" or "spa") / max(1, self:effStat(d, phys and "def" or "spd")) / 50 + 2) * stab * e * 0.925))
	return dmg * math.clamp(mv.a * stageMul(a.bs.acc) / 100, 0, 1)
end

-- the wild AI: the strongest-looking move, give or take
function Battle:wildPick(a, d)
	local best, bv, bi = STRUGGLE, -1, nil
	for i, mi in ipairs(a.moves) do
		local mv = Moves[mi]
		if mv and (a.pp[i] or 0) > 0 then
			local v = (mv.p > 0 and mv.p * TypeChart.eff(mv.t, sp(d).types) or 35) * (0.7 + self:R() * 0.6)
			if v > bv then bv, best, bi = v, mi, i end
		end
	end
	if bi then a.pp[bi] = a.pp[bi] - 1 end
	return best
end

-- the trainer AI: a knockout beats everything, sets up early while safe, heals when low, a Med Gel when losing
function Battle:foePick(a, d)
	if not self.trainer then return self:wildPick(a, d) end
	local myFrac, themFrac = a.hp / max(1, maxHp(a)), d.hp / max(1, maxHp(d))
	local bestHit = 0
	for i, mi in ipairs(a.moves) do if (a.pp[i] or 0) > 0 then bestHit = max(bestHit, self:expect(a, d, Moves[mi])) end end
	if self.trHeals > 0 and myFrac < 0.3 and bestHit < d.hp then
		self.trHeals = self.trHeals - 1
		return "heal"
	end
	local best, bv, bi = STRUGGLE, -1, nil
	for i, mi in ipairs(a.moves) do
		local mv = Moves[mi]
		if mv and (a.pp[i] or 0) > 0 then
			local fx, v = mv.fx or {}, 0
			if mv.p > 0 then
				local x = self:expect(a, d, mv)
				v = x >= d.hp and 300 + mv.a or 100 * x / max(1, d.hp)
				if fx.drain and myFrac < 0.6 then v = v * 1.2 end
				if fx.s and not d.status then v = v + 10 * (fx.c or 1) end
			else
				if fx.s then
					if fx.s == "confuse" then v = d.cf > 0 and 0 or 45 else v = d.status and 0 or 55 * max(fx.c or 1, 0.3) end
				end
				if fx.self then
					for k, n in pairs(fx.self) do
						if n > 0 then v = max(v, (a.bs[k] or 0) >= 2 and 5 or ((myFrac > 0.6 and self.turnNo < 3) and 50 or 15)) end
					end
				end
				if fx.foe then v = max(v, themFrac > 0.5 and 35 or 10) end
				if fx.heal then v = myFrac < 0.45 and 180 * (1 - myFrac) or 0 end
				if themFrac < 0.3 and not fx.heal then v = v * 0.4 end
			end
			v = v * (0.85 + self:R() * 0.3)
			if v > bv then bv, best, bi = v, mi, i end
		end
	end
	if bi then a.pp[bi] = a.pp[bi] - 1 end
	return best
end

-- One attack (Unreal DoMove). Lines plus events for the client to animate.
function Battle:act(a, d, mi, L, events)
	if a.hp <= 0 or d.hp <= 0 then return end
	-- statuses that can stop a move
	if a.status == "freeze" then
		if self:R() < 0.25 then a.status = nil; table.insert(L, name(a) .. " thawed out!")
		else table.insert(L, name(a) .. " is frozen solid!"); return end
	end
	if a.status == "shock" and self:R() < 0.25 then table.insert(L, name(a) .. " is shocked and can't move!"); return end
	if a.cf > 0 then
		a.cf = a.cf - 1
		if self:R() < 0.33 then
			a.hp = max(0, a.hp - max(1, floor(maxHp(a) / 8)))
			table.insert(L, name(a) .. " is confused and hurt itself!")
			self:hpEvent(a, L, events)
			if a.hp <= 0 then self:fainted(a, L, events) end
			return
		end
	end
	local mv = Moves[mi]
	if not mv then return end
	local fx = mv.fx or {}
	table.insert(L, name(a) .. " used " .. mv.n .. "!")
	if self:R() * 100 > mv.a * stageMul(a.bs.acc) then
		table.insert(L, "It missed!")
		table.insert(events, {at = #L, kind = "miss", move = mi})
		return
	end
	local dmg = 0
	if mv.p > 0 then
		local phys = mv.cat == "Physical"
		local A = self:effStat(a, phys and "atk" or "spa")
		local Df = self:effStat(d, phys and "def" or "spd")
		local e = TypeChart.eff(mv.t, sp(d).types)
		local stab = hasType(a, mv.t) and 1.5 or 1
		local crit = (self:R() < (fx.crit and 0.18 or 0.06)) and 1.5 or 1
		dmg = max(1, floor(((2 * a.level / 5 + 2) * mv.p * A / max(Df, 1) / 50 + 2) * stab * e * crit * (0.85 + self:R() * 0.15)))
		d.hp = max(0, d.hp - dmg)
		table.insert(events, {at = #L, kind = "hit", move = mi, eff = e, crit = crit > 1, target = self:side(d), dmg = dmg, hp = d.hp, max = maxHp(d)})
		if crit > 1 then table.insert(L, "A critical hit!") end
		if e > 1 then table.insert(L, "It's super effective!") elseif e < 1 then table.insert(L, "It's not very effective...") end
		if fx.drain then
			a.hp = min(maxHp(a), a.hp + floor(dmg * fx.drain))
			table.insert(L, name(a) .. " drained some energy.")
		end
	else
		table.insert(events, {at = #L, kind = "status", move = mi})
	end
	if fx.heal then
		a.hp = min(maxHp(a), a.hp + floor(maxHp(a) * fx.heal))
		table.insert(L, name(a) .. " recovered health!")
	end
	-- status and stat stages: rolled once, skipped if the target faints from the hit
	local effect = self:R() < (fx.c or 1)
	if fx.s and effect and d.hp > 0 then
		if fx.s == "confuse" then
			d.cf = self.rng:NextInteger(2, 4)
			table.insert(L, name(d) .. " became confused!")
		elseif not d.status then
			d.status = fx.s
			table.insert(L, name(d) .. " was " .. (STATUS_WORD[fx.s] or fx.s) .. "!")
		end
	end
	for who = 1, 2 do
		local spec = who == 1 and fx.self or fx.foe
		local t = who == 1 and a or d
		if spec and effect and t.hp > 0 then
			for k, n in pairs(spec) do
				t.bs[k] = math.clamp((t.bs[k] or 0) + n, -6, 6)
				table.insert(L, name(t) .. "'s " .. (STAT_NAME[k] or k) .. " " .. (n > 0 and (n > 1 and "rose sharply!" or "rose!") or (n < -1 and "fell sharply!" or "fell!")))
			end
		end
	end
	if fx.struggle then
		a.hp = max(0, a.hp - max(1, floor(maxHp(a) / 4)))
		table.insert(L, name(a) .. " is hurt by recoil!")
	end
	self:hpEvent(a, L, events)
	if d.hp <= 0 then self:fainted(d, L, events) end
	if a.hp <= 0 then self:fainted(a, L, events) end
end

function Battle:endTurn(L, events)
	for _, m in ipairs({self:P(), self:E()}) do
		if m.hp > 0 and (m.status == "burn" or m.status == "poison") then
			m.hp = max(0, m.hp - max(1, floor(maxHp(m) / (m.status == "burn" and 16 or 8))))
			table.insert(L, name(m) .. " is hurt by its " .. m.status .. "!")
			self:hpEvent(m, L, events)
			if m.hp <= 0 then self:fainted(m, L, events) end
		end
	end
end

-- Linker Sync: the bar the client shows. Width w and centre c on a 0..150 track (Unreal SyncZoneWidth / SyncSpeed).
function Battle:startSync(podKey)
	local e, pod = self:E(), Battle.PODS[podKey]
	local s = sp(e)
	local rarity = (s.rarity == "signature" and 0.75 or s.rarity == "legendary" and 0.55 or 1) * (s.stage >= 3 and 0.7 or s.stage == 2 and 0.85 or 1)
	local w = 12 * (1 + 1.6 * (1 - math.clamp(e.hp / maxHp(e), 0, 1))) * (e.status and 1.35 or 1) * pod.m * rarity
	w = math.clamp(w, 6, 110)
	local c = 10 + w / 2 + self:R() * (140 - w)
	self.sync = {pod = podKey, c = c, w = w, speed = (1.3 + e.level / 45) * pod.sp, startedAt = os.clock()}
	return {c = c, w = w, speed = self.sync.speed}
end

-- Item on one of your own Alienmon (in or out of battle). Returns true if it was used up. team: the whole party (Full Gel).
function Battle.useOn(it, m, L, team)
	if it.heal and it.use == "team" then
		local any = false
		for _, x in ipairs(team or {m}) do
			if x.hp > 0 and x.hp < maxHp(x) then x.hp = maxHp(x); any = true end
		end
		if not any then table.insert(L, "Your team is already at full health."); return false end
		table.insert(L, "The whole team was fully healed!")
		return true
	end
	if not m then return false end
	if it.revive then
		if m.hp > 0 then table.insert(L, name(m) .. " hasn't fainted."); return false end
		m.hp = max(1, floor(maxHp(m) * it.revive)); m.status = nil
		table.insert(L, name(m) .. " was revived!")
		return true
	end
	if it.cure then
		if not m.status then table.insert(L, name(m) .. " has no status to cure."); return false end
		m.status = nil
		table.insert(L, name(m) .. " is feeling better!")
		return true
	end
	if it.pp then
		ensurePP(m)
		local any = false
		for i, mi in ipairs(m.moves) do
			local full = Moves[mi] and Moves[mi].pp or 20
			if m.pp[i] < full then m.pp[i] = min(full, m.pp[i] + it.pp); any = true end
		end
		if not any then table.insert(L, name(m) .. "'s moves are already full of PP."); return false end
		table.insert(L, name(m) .. "'s PP was restored!")
		return true
	end
	if it.heal then
		if m.hp <= 0 then table.insert(L, name(m) .. " has fainted. It needs a Revive Spark."); return false end
		local mx = maxHp(m)
		if m.hp >= mx then table.insert(L, name(m) .. "'s HP is already full."); return false end
		local before = m.hp
		m.hp = min(mx, m.hp + it.heal)
		table.insert(L, name(m) .. " recovered " .. (m.hp - before) .. " HP!")
		return true
	end
	table.insert(L, "That can't be used here.")
	return false
end

-- Player stopped the cursor at x (0..150). Returns locked, caught, tier text (Unreal LockSync).
function Battle:lockSync(x)
	local S, e = self.sync, self:E()
	self.sync = nil
	if not S then return false, false, "No signal." end
	local dist = math.abs(x - S.c)
	local tier = dist <= 2 and "Perfect Sync!" or dist <= S.w / 2 and "Signal locked!" or "The signal slipped..."
	if self.legendary then
		local locked = dist <= max(2, S.w / 2)
		if locked then self.syncsDone = self.syncsDone + 1 end
		return locked, locked and self.syncsDone >= (self.legendary.syncs or 1), tier
	end
	local ch = dist <= 2 and 1 or dist <= S.w / 2 and (sp(e).rarity == "signature" and 0.55 or 0.8) or 0.08
	local ok = self:R() < ch
	return ok, ok, tier
end

-- the trainer's remaining Alienmon whose types hit yours hardest and take the least back goes next
function Battle:pickCounter()
	local mine = self:P()
	local bestJ, bestS = self.ei + 1, -1
	for j = self.ei + 1, #self.foes do
		local c = self.foes[j]
		local off, def = 1, 1
		for _, t in ipairs(sp(c).types) do off = max(off, TypeChart.eff(t, sp(mine).types)) end
		for _, t in ipairs(sp(mine).types) do def = max(def, TypeChart.eff(t, sp(c).types)) end
		local s = off / max(0.25, def) + c.level * 0.01
		if s > bestS then bestS, bestJ = s, j end
	end
	if bestJ ~= self.ei + 1 then self.foes[self.ei + 1], self.foes[bestJ] = self.foes[bestJ], self.foes[self.ei + 1] end
end

-- action = {kind="move", slot=1..4} | {kind="swap", index=n} | {kind="sync", x=number} | {kind="run"} | {kind="item", key, index}
-- | {kind="listen"} (Oblivane, once Listen is offered)
-- Returns {lines, events, result = nil|"win"|"lose"|"caught"|"ran"|"need_swap"|"yield"|"listened"}
function Battle:turn(action)
	local L, ev = {}, {}
	if self.over then return {lines = L, events = ev, result = self.over} end
	local p, e = self:P(), self:E()
	self.turnNo = self.turnNo + 1

	local playerStep
	if action.kind == "run" then
		if self.trainer then table.insert(L, "You can't run from a Linker battle!"); return {lines = L, events = ev} end
		if self.legendary and self.legendary.listen and self.turnNo > self.legendary.listen then
			action = {kind = "listen"}
		else
			self.runs = self.runs + 1
			local sa, sb = self:effStat(p, "spe"), self:effStat(e, "spe")
			local ok = sa >= sb or ((floor(sa * 128 / max(sb, 1)) + 30 * self.runs) % 256) > self.rng:NextInteger(0, 255)
			if ok then table.insert(L, "Got away safely!"); self.over = "ran"; return {lines = L, events = ev, result = "ran"} end
			table.insert(L, "Couldn't get away!")
		end
	end
	if action.kind == "listen" then
		table.insert(L, "Rook lowers his Linker and listens.")
		table.insert(L, name(e) .. " goes still. The battle is over.")
		self.over = "listened"
		return {lines = L, events = ev, result = "listened"}
	elseif action.kind == "swap" then
		local m = self.party[action.index]
		if not m or m.hp <= 0 or action.index == self.pi then return {lines = {"That Alienmon can't battle."}, events = ev} end
		if p.hp > 0 then table.insert(L, name(p) .. ", come back!") end
		self.pi = action.index
		resetStages(m); ensurePP(m)
		table.insert(L, "Go, " .. name(m) .. "!")
		table.insert(ev, {at = #L, kind = "swap", index = self.pi})
		if p.hp <= 0 then return {lines = L, events = ev} end -- a free swap after a faint: the foe waits
		p = m
	elseif action.kind == "sync" then
		if self.trainer then return {lines = {"You can't link another Linker's Alienmon!"}, events = ev} end
		local locked, caught, tier = self:lockSync(action.x or -999)
		table.insert(L, tier .. "  Transfer beam fired!")
		table.insert(ev, {at = #L, kind = "beam", ok = caught})
		if caught then
			e.status = nil; e.cf = 0
			table.insert(L, name(e) .. " joined Rook's team!")
			self.over = "caught"
			return {lines = L, events = ev, result = "caught", caught = e}
		end
		if locked and self.legendary then
			table.insert(L, ("The link holds a little longer... (%d of %d)"):format(self.syncsDone, self.legendary.syncs or 1))
		else
			table.insert(L, name(e) .. " broke the signal!")
		end
	elseif action.kind == "item" then
		local it = Items.byKey[action.key]
		if not it or it.pod or it.use == "field" then return {lines = {"That can't be used in battle."}, events = ev} end
		if it.battle then
			if self.trainer then return {lines = {"You can't use that on another Linker's Alienmon!"}, events = ev} end
			table.insert(L, "Rook used a " .. it.n .. "!")
			if it.battle == "tether" then
				local dmg = min(max(1, floor(maxHp(e) / 4)), e.hp - 1)
				if dmg > 0 then
					e.hp = e.hp - dmg
					table.insert(L, name(e) .. " was weakened!")
					self:hpEvent(e, L, ev)
				else table.insert(L, name(e) .. " can't be weakened any further.") end
			elseif it.battle == "stun" then
				if e.status then table.insert(L, "It had no effect on " .. name(e) .. ".")
				else e.status = "shock"; table.insert(L, name(e) .. " was shocked!") end
			end
		else
			local m = self.party[action.index or self.pi]
			if not m then return {lines = {"Pick an Alienmon."}, events = ev} end
			local tmp = {}
			if not Battle.useOn(it, m, tmp, self.party) then return {lines = tmp, events = ev} end
			table.insert(L, "Rook used a " .. it.n .. "!")
			for _, l in ipairs(tmp) do table.insert(L, l) end
			if m == p or it.use == "team" then self:hpEvent(p, L, ev) end
		end
		self.usedItem = action.key
	elseif action.kind == "move" then
		ensurePP(p)
		local anyPP = false
		for i = 1, #p.moves do if (p.pp[i] or 0) > 0 then anyPP = true end end
		local mi
		if not anyPP then
			mi = STRUGGLE
			table.insert(L, name(p) .. " has no PP left!")
		else
			mi = p.moves[action.slot]
			if not mi then return {lines = {"Pick a move."}, events = ev} end
			if (p.pp[action.slot] or 0) <= 0 then return {lines = {"There's no PP left for that move!"}, events = ev} end
			p.pp[action.slot] = p.pp[action.slot] - 1
		end
		playerStep = function() self:act(p, e, mi, L, ev) end
	end

	local foeMove = self:foePick(e, p)
	local foeStep = function()
		if e.hp <= 0 or p.hp <= 0 then return end
		if foeMove == "heal" then
			e.hp = min(maxHp(e), e.hp + max(1, floor(maxHp(e) / 2)))
			table.insert(L, self.trainer.name .. " used a Med Gel on " .. name(e) .. "!")
			self:hpEvent(e, L, ev)
		else
			self:act(e, p, foeMove, L, ev)
		end
	end
	if playerStep then
		if self:effStat(p, "spe") >= self:effStat(e, "spe") then playerStep(); foeStep() else foeStep(); playerStep() end
	else
		foeStep()
	end
	if p.hp > 0 or e.hp > 0 then self:endTurn(L, ev) end

	local res = self:resolve(L, ev)
	res.used = self.usedItem; self.usedItem = nil
	return res
end

function Battle:resolve(L, ev)
	local e, p = self:E(), self:P()
	-- Oblivane: its wounds close at half HP, every time
	if self.legendary and self.legendary.immortal and e.hp <= maxHp(e) / 2 then
		e.status = nil
		e.hp = maxHp(e)
		table.insert(L, name(e) .. "'s wounds close as if they had never been.")
		self:hpEvent(e, L, ev)
		if self.legendary.listen and self.turnNo >= self.legendary.listen then table.insert(L, "Maybe fighting isn't the answer. (Run is now Listen.)") end
	end
	-- Orra: yields when her last Alienmon drops to a quarter of its HP
	if self.yieldLast and self.trainer and self.ei >= #self.foes and e.hp <= maxHp(e) / 4 and p.hp > 0 then
		e.hp = max(1, e.hp)
		table.insert(L, self.trainer.name .. " raises a hand. The battle stops.")
		table.insert(L, self.trainer.name .. " yields!")
		self.over = "win"
		return {lines = L, events = ev, result = "win", yielded = true}
	end
	if e.hp <= 0 then
		-- XP to the Alienmon that was out (Unreal Win)
		if p.hp > 0 and not p.guest then
			local gain = Growth.expYield(e)
			table.insert(L, name(p) .. " gained " .. gain .. " XP!")
			for _, x in ipairs(Growth.addExp(p, gain, self.shards)) do
				if x.kind == "level" then table.insert(L, name(p) .. " grew to level " .. x.level .. "!")
				elseif x.kind == "learn" then
					if x.dropped then table.insert(L, name(p) .. " forgot " .. Moves[x.dropped].n .. ".") end
					table.insert(L, name(p) .. " learned " .. Moves[x.move].n .. "!")
				elseif x.kind == "evolve" then
					table.insert(ev, {at = #L, kind = "evolve", index = self.pi, from = p.species, into = x.into})
				end
			end
		end
		if self.trainer and self.ei < #self.foes then
			self:pickCounter()
			self.ei = self.ei + 1
			resetStages(self:E()); ensurePP(self:E())
			table.insert(L, self.trainer.name .. " sent out " .. name(self:E()) .. "!")
			table.insert(ev, {at = #L, kind = "foe_out"})
			return {lines = L, events = ev}
		end
		self.over = "win"
		return {lines = L, events = ev, result = "win"}
	end
	if p.hp <= 0 then
		for _, m in ipairs(self.party) do if m.hp > 0 then return {lines = L, events = ev, result = "need_swap"} end end
		table.insert(L, "Rook has no Alienmon left who can fight...")
		self.over = "lose"
		return {lines = L, events = ev, result = "lose"}
	end
	return {lines = L, events = ev}
end

-- Snapshot the client needs to draw the battle (no hidden values).
function Battle:view()
	local function card(m)
		local s = sp(m)
		local mv = {}
		for i, mi in ipairs(m.moves) do
			local x = Moves[mi]
			mv[i] = {name = x.n, type = x.t, power = x.p, acc = x.a, cat = x.cat, pp = m.pp and m.pp[i] or x.pp, maxPP = x.pp}
		end
		return {species = m.species, nick = m.nick, level = m.level, hp = m.hp, maxHp = maxHp(m), status = m.status, types = s.types, moves = mv,
			exp = m.exp, expNext = Growth.expFor(m.species, m.level + 1), expThis = Growth.expFor(m.species, m.level)}
	end
	local party = {}
	for i, m in ipairs(self.party) do party[i] = {species = m.species, nick = m.nick, level = m.level, hp = m.hp, maxHp = maxHp(m), status = m.status, types = sp(m).types} end
	local listen = self.legendary and self.legendary.listen and self.turnNo >= self.legendary.listen or nil
	return {player = card(self:P()), foe = card(self:E()), party = party, pi = self.pi, trainer = self.trainer and self.trainer.name,
		foesLeft = #self.foes - self.ei, listen = listen, syncs = self.legendary and self.legendary.syncs, syncsDone = self.syncsDone}
end

return Battle
