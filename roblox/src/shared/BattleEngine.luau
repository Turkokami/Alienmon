-- Turn-based battle rules ported from the web game (src/template.html: act, canAct, endTurn,
-- aiMove, startSync/lockSync). Pure logic: no UI, no networking. The server owns battle state;
-- the client only shows the lines and events this module returns.
local Data = script.Parent.Data
local Species = require(Data.Species)
local Moves = require(Data.Moves)
local Traits = require(Data.Traits)
local TypeChart = require(script.Parent.TypeChart)
local Growth = require(script.Parent.Growth)
local Items = require(Data.Items)

local Battle = {}
Battle.__index = Battle

local floor, max, min = math.floor, math.max, math.min
local STAT_INDEX = {atk = 2, def = 3, spa = 4, spd = 5, spe = 6}
local STAT_NAME = {atk = "Attack", def = "Defense", spa = "Sp. Atk", spd = "Sp. Def", spe = "Speed", acc = "accuracy"}
local STATUS_TEXT = {burn = "was burned!", poison = "was poisoned!", shock = "was shocked! It may be unable to move.", freeze = "was frozen solid!"}

-- Capture pods (same values as the web game's PODS).
Battle.PODS = {
	stasis = {name = "Stasis Pod", m = 1, sp = 1},
	harmonic = {name = "Harmonic Pod", m = 1.6, sp = 1},
	singularity = {name = "Singularity Pod", m = 2.6, sp = 0.75},
}

local function sp(m) return Species.byName[m.species] end
local function trait(m) return Traits[sp(m).trait] or {k = ""} end
local function name(m) return m.nick or m.species end
local function maxHp(m) return Growth.stat(m, 1) end
local function hasType(m, t) for _, x in ipairs(sp(m).types) do if x == t then return true end end return false end
local function stageMul(s) if s >= 0 then return (2 + s) / 2 end return 2 / (2 - s) end

local function resetStages(m) m.bs = {atk = 0, def = 0, spa = 0, spd = 0, spe = 0, acc = 0}; m.cf = 0; m.sturdyUsed = false end

function Battle.new(party, foes, opts)
	opts = opts or {}
	local self = setmetatable({}, Battle)
	self.party, self.foes = party, foes
	self.trainer = opts.trainer -- {name=...} or nil for wild
	self.rng = opts.rng or Random.new()
	self.pi = 1
	for i, m in ipairs(party) do if m.hp > 0 then self.pi = i break end end
	self.ei = 1
	self.over = false
	self.participants = {[self.pi] = true}
	for _, m in ipairs(party) do resetStages(m) end
	for _, m in ipairs(foes) do resetStages(m) end
	return self
end

function Battle:R() return self.rng:NextNumber() end
function Battle:P() return self.party[self.pi] end
function Battle:E() return self.foes[self.ei] end

function Battle:effStat(m, k)
	local v = Growth.stat(m, STAT_INDEX[k]) * stageMul(m.bs[k] or 0)
	local tr = trait(m)
	if k == "atk" and m.status == "burn" and tr.k ~= "unstable" then v = v * 0.5 end
	if (k == "atk" or k == "spa") and m.status and tr.k == "unstable" then v = v * 1.5 end
	if k == "spe" and m.status == "shock" then v = v * 0.5 end
	if k == "spe" and tr.k == "scout" then v = v * 1.5 end
	return v
end

local function immune(m, s)
	local tr = trait(m)
	if tr.k == "genesis" then return true end
	if tr.k == "immune" and type(tr.v) == "table" and table.find(tr.v, s) then return true end
	if s == "burn" and (hasType(m, "Plasma") or hasType(m, "Magma")) then return true end
	if s == "freeze" and hasType(m, "Cryo") then return true end
	if s == "poison" and (hasType(m, "Toxin") or hasType(m, "Alloy")) then return true end
	if s == "shock" and hasType(m, "Volt") then return true end
	return false
end

function Battle:inflict(m, s, L)
	if m.hp <= 0 or immune(m, s) then return end
	if s == "confuse" then
		if m.cf > 0 then return end
		m.cf = self.rng:NextInteger(2, 4)
		table.insert(L, name(m) .. " became confused!")
		return
	end
	if m.status then return end
	m.status = s
	table.insert(L, name(m) .. " " .. STATUS_TEXT[s])
end

local function stages(m, ch, L)
	for k, d in pairs(ch) do
		if k ~= "c" and m.bs[k] ~= nil then
			local o = m.bs[k]
			m.bs[k] = max(-6, min(6, o + d))
			if o == m.bs[k] then
				table.insert(L, name(m) .. "'s " .. STAT_NAME[k] .. " won't go any further!")
			elseif d > 0 then
				table.insert(L, name(m) .. "'s " .. STAT_NAME[k] .. (d > 1 and " rose sharply!" or " rose!"))
			else
				table.insert(L, name(m) .. "'s " .. STAT_NAME[k] .. (d < -1 and " fell sharply!" or " fell!"))
			end
		end
	end
end

local function heal(m, f, L, why)
	local mx = maxHp(m)
	if m.hp >= mx then return end
	m.hp = min(mx, m.hp + max(1, floor(mx * f)))
	table.insert(L, name(m) .. " " .. (why or "restored HP!"))
end

function Battle:canAct(a, L)
	if a.status == "freeze" then
		if self:R() < 0.25 then a.status = nil; table.insert(L, name(a) .. " thawed out!")
		else table.insert(L, name(a) .. " is frozen solid!"); return false end
	end
	if a.status == "shock" and self:R() < 0.25 then table.insert(L, name(a) .. " is shocked and can't move!"); return false end
	if a.cf > 0 then
		a.cf = a.cf - 1
		if a.cf == 0 then table.insert(L, name(a) .. " snapped out of confusion!")
		else
			table.insert(L, name(a) .. " is confused!")
			if self:R() < 0.33 then
				local d = max(1, floor((2 * a.level / 5 + 2) * 40 * self:effStat(a, "atk") / self:effStat(a, "def") / 50 + 2))
				a.hp = max(0, a.hp - d)
				table.insert(L, "It hurt itself in confusion!")
				return false
			end
		end
	end
	return true
end

function Battle:side(m) return (m == self:E()) and "foe" or "player" end
-- "X fainted!" plus the matching event, so the client drops the model on that line
function Battle:fainted(m, L, events)
	table.insert(L, name(m) .. " fainted!")
	if events then table.insert(events, {at = #L, kind = "faint", who = self:side(m)}) end
end
-- HP changed outside a hit (burn, poison, recoil, healing): move the bar on this line
function Battle:hpEvent(m, L, events)
	if events then table.insert(events, {at = #L, kind = "hp", who = self:side(m), hp = m.hp, max = maxHp(m)}) end
end

-- One attack. Returns lines plus an fx event for the client to animate.
function Battle:act(a, d, mi, L, events)
	local mv = Moves[mi]
	if a.hp <= 0 then return end
	if not self:canAct(a, L) then self:hpEvent(a, L, events); if a.hp <= 0 then self:fainted(a, L, events) end return end
	table.insert(L, name(a) .. " used " .. mv.n .. "!")
	local fx = mv.fx or {}
	if self:R() * 100 > mv.a * stageMul(a.bs.acc or 0) then table.insert(L, "It missed!"); table.insert(events, {at = #L, kind = "miss", move = mi}); return end
	if mv.p == 0 then
		if fx.heal then if a.hp >= maxHp(a) then table.insert(L, "But its HP is already full!") else heal(a, fx.heal, L) end end
		if fx.self then stages(a, fx.self, L) end
		if fx.foe then stages(d, fx.foe, L) end
		if fx.s then
			local bs, bc = d.status, d.cf
			self:inflict(d, fx.s, L)
			if bs == d.status and bc == d.cf then table.insert(L, "But it had no effect.") end
		end
		table.insert(events, {at = #L, kind = "status", move = mi})
		return
	end
	local dt, at = trait(d), trait(a)
	if dt.k == "absorb" and dt.v == mv.t then table.insert(L, name(d) .. "'s " .. dt.name .. " absorbed the attack!"); heal(d, 0.25, L); return end
	if dt.k == "float" and mv.t == "Gravity" then table.insert(L, name(d) .. " floats above the attack! (" .. dt.name .. ")"); return end
	local ph = TypeChart.PHYS[mv.t]
	local A = self:effStat(a, ph and "atk" or "spa")
	local Df = self:effStat(d, ph and "def" or "spd")
	local e = TypeChart.eff(mv.t, sp(d).types)
	local stab = hasType(a, mv.t) and (at.k == "stab" and 1.8 or 1.5) or 1
	local mod = 1
	if at.k == "low" and at.v == mv.t and a.hp <= maxHp(a) / 3 then mod = mod * 1.5 end
	if at.k == "pride" then mod = mod * 1.2 end
	if at.k == "harmonic" and (mv.t == "Sonic" or mv.t == "Crystal") then mod = mod * 1.3 end
	if dt.k == "thick" and (mv.t == "Plasma" or mv.t == "Cryo") then mod = mod * 0.5 end
	if dt.k == "guardian" or dt.k == "devourer" then mod = mod * 0.75 end
	local cc = 0.06
	if fx.crit then cc = cc * 3 end
	if at.k == "crit" then cc = cc * 3 end
	local crit = (self:R() < cc) and 1.5 or 1
	local dmg = max(1, floor(((2 * a.level / 5 + 2) * mv.p * A / Df / 50 + 2) * stab * e * mod * crit * (0.85 + self:R() * 0.15)))
	local sturdy = false
	if dt.k == "sturdy" and d.hp >= maxHp(d) and dmg >= d.hp and not d.sturdyUsed then dmg = d.hp - 1; d.sturdyUsed = true; sturdy = true end
	d.hp = max(0, d.hp - dmg)
	table.insert(events, {at = #L, kind = "hit", move = mi, eff = e, crit = crit > 1, target = (d == self:E()) and "foe" or "player", dmg = dmg, hp = d.hp, max = maxHp(d)})
	if crit > 1 then table.insert(L, "A critical hit!") end
	if e > 1 then table.insert(L, "It's super effective!") elseif e < 1 then table.insert(L, "It's not very effective...") end
	if sturdy then table.insert(L, name(d) .. " held on with " .. dt.name .. "!") end
	if fx.drain and a.hp < maxHp(a) then a.hp = min(maxHp(a), a.hp + max(1, floor(dmg * fx.drain))); table.insert(L, name(a) .. " drained energy!") end
	if at.k == "devourer" and a.hp < maxHp(a) then a.hp = min(maxHp(a), a.hp + floor(dmg / 3)); table.insert(L, name(a) .. " devoured energy!") end
	if fx.heal then heal(a, fx.heal, L) end
	if d.hp > 0 then
		if fx.s and self:R() < (fx.c or 0) then self:inflict(d, fx.s, L) end
		if fx.foe and self:R() < (fx.c or 0) then stages(d, fx.foe, L) end
	end
	if fx.self and self:R() < (fx.c or 1) then stages(a, fx.self, L) end
	if ph and dt.k == "contact" and a.hp > 0 then
		if dt.v == "recoil" then
			a.hp = max(0, a.hp - max(1, floor(maxHp(a) / 8)))
			table.insert(L, name(a) .. " was hurt by " .. name(d) .. "'s " .. dt.name .. "!")
		elseif self:R() < ((dt.v == "freeze") and 0.15 or 0.3) then
			self:inflict(a, dt.v, L)
		end
	end
	self:hpEvent(a, L, events) -- recoil, drain and contact traits
	if d.hp <= 0 then self:fainted(d, L, events) end
	if a.hp <= 0 then self:fainted(a, L, events) end
end

function Battle:aiMove(a, d)
	local best, bv = a.moves[1], -1
	for _, mi in ipairs(a.moves) do
		local mv = Moves[mi]
		local v
		if mv.p == 0 then
			local fx = mv.fx
			if fx.heal then v = (a.hp < maxHp(a) * 0.4) and 140 or 0
			elseif fx.s then v = (d.status or immune(d, fx.s) or (fx.s == "confuse" and d.cf > 0)) and 0 or 55
			else v = 45 end
			v = v * (0.6 + self:R() * 0.8)
		else
			local dt = trait(d)
			v = mv.p * TypeChart.eff(mv.t, sp(d).types) * (hasType(a, mv.t) and 1.5 or 1) * (0.7 + self:R() * 0.6)
			if (dt.k == "absorb" and dt.v == mv.t) or (dt.k == "float" and mv.t == "Gravity") then v = 0 end
		end
		if v > bv then bv, best = v, mi end
	end
	return best
end

function Battle:endTurn(L, events)
	for _, m in ipairs({self:P(), self:E()}) do
		if m.hp > 0 then
			local mx, tr = maxHp(m), trait(m)
			if m.status == "burn" then m.hp = max(0, m.hp - max(1, floor(mx / 16))); table.insert(L, name(m) .. " is hurt by its burn!") end
			if m.status == "poison" then m.hp = max(0, m.hp - max(1, floor(mx / 8))); table.insert(L, name(m) .. " is hurt by poison!") end
			if m.hp > 0 and (tr.k == "heal" or tr.k == "guardian" or tr.k == "harmonic") then heal(m, 1 / 16, L, "restored HP with " .. tr.name .. "!") end
			if m.hp > 0 and tr.k == "genesis" then heal(m, 1 / 8, L, "restored HP with " .. tr.name .. "!") end
			if m.hp > 0 and tr.k == "speed" and m.bs.spe < 6 then m.bs.spe = m.bs.spe + 1; table.insert(L, name(m) .. "'s " .. tr.name .. " raised its Speed!") end
			self:hpEvent(m, L, events)
			if m.hp <= 0 then self:fainted(m, L, events) end
		end
	end
end

-- Sync capture: returns the bar the client shows. Width w and centre c on a 0..150 track.
function Battle:startSync(podKey)
	local e, pod = self:E(), Battle.PODS[podKey]
	local s = sp(e)
	local rarityMul = ({legendary = 0.55, mythic = 0.4, signature = 0.75, mascot = 0.85})[s.rarity] or ({1, 1, 0.85, 0.7})[s.stage] or 1
	local tr = trait(e)
	local w = 12 * (1 + 1.6 * (1 - e.hp / maxHp(e))) * (e.status and 1.35 or 1) * pod.m * rarityMul * ((tr.k == "sync" and tonumber(tr.v)) or 1) * s.captureMod
	w = max(6, min(110, w))
	local c = 10 + w / 2 + self:R() * (140 - w)
	local legend = (s.rarity == "legendary" or s.rarity == "mythic") and 1 or 0
	self.sync = {pod = podKey, c = c, w = w, speed = (1.3 + e.level / 45 + legend) * pod.sp, startedAt = os.clock()}
	return {c = c, w = w, speed = self.sync.speed}
end

-- Item on one of your own Alienmon (in or out of battle). Returns true if it was used up.
-- team: the whole party, for Full Gel.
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

-- Player stopped the cursor at x (0..150). Returns ok, tier text.
function Battle:lockSync(x)
	local S, e = self.sync, self:E()
	self.sync = nil
	if not S then return false, "No signal." end
	local s = sp(e)
	local dist = math.abs(x - S.c)
	local tier, ch
	if dist <= 2 then tier = "Perfect Sync!"; ch = (s.rarity == "mythic") and 0.8 or 1
	elseif dist <= S.w / 2 then tier = "Signal locked!"; ch = ({legendary = 0.45, mythic = 0.3})[s.rarity] or 0.8
	else tier = "The signal slipped..."; ch = 0.08 end
	return self:R() < ch, tier
end

-- action = {kind="move", slot=1..4} | {kind="swap", index=n} | {kind="sync", pod=key, x=number} | {kind="run"}
-- Returns {lines=..., events=..., result=nil|"win"|"lose"|"caught"|"ran"|"need_swap"}
function Battle:turn(action)
	local L, ev = {}, {}
	if self.over then return {lines = L, events = ev, result = self.over} end
	local p, e = self:P(), self:E()

	local playerStep
	if action.kind == "run" then
		if self.trainer then table.insert(L, "You can't run from a Linker battle!"); return {lines = L, events = ev}
		end
		local odds = min(1, 0.5 + (self:effStat(p, "spe") / max(1, self:effStat(e, "spe"))) * 0.35)
		if self:R() < odds then table.insert(L, "Got away safely!"); self.over = "ran"; return {lines = L, events = ev, result = "ran"} end
		table.insert(L, "Couldn't get away!")
	elseif action.kind == "swap" then
		local m = self.party[action.index]
		if not m or m.hp <= 0 or action.index == self.pi then return {lines = {"That Alienmon can't battle."}, events = ev} end
		table.insert(L, name(p) .. ", come back!")
		self.pi = action.index; self.participants[self.pi] = true
		resetStages(m)
		table.insert(L, "Go, " .. name(m) .. "!")
		table.insert(ev, {at = #L, kind = "swap", index = self.pi})
		p = m
	elseif action.kind == "sync" then
		if self.trainer then return {lines = {"You can't link another Linker's Alienmon!"}, events = ev} end
		local ok, tier = self:lockSync(action.x or -999)
		table.insert(L, "You tuned your Linker to " .. e.species .. "'s frequency.")
		table.insert(L, tier); table.insert(L, "Transfer beam fired!")
		table.insert(ev, {at = #L, kind = "beam", ok = ok})
		if ok then
			e.status = nil; e.cf = 0
			table.insert(L, "Linked! " .. e.species .. " joined your team!")
			self.over = "caught"
			return {lines = L, events = ev, result = "caught", caught = e}
		end
		table.insert(L, "...the signal broke. " .. e.species .. " is still free!")
	elseif action.kind == "item" then
		-- uses the turn: the foe still acts afterwards. result.used tells the server to spend the item.
		local it = Items.byKey[action.key]
		if not it or it.pod or it.use == "field" then return {lines = {"That can't be used in battle."}, events = ev} end
		if it.battle then
			if self.trainer then return {lines = {"You can't use that on another Linker's Alienmon!"}, events = ev} end
			table.insert(L, "You used a " .. it.n .. "!")
			if it.battle == "tether" then
				local dmg = min(max(1, floor(maxHp(e) * 0.25)), e.hp - 1)
				if dmg > 0 then
					e.hp = e.hp - dmg
					table.insert(L, name(e) .. " was weakened! It has " .. e.hp .. " HP left.")
					self:hpEvent(e, L, ev)
				else table.insert(L, name(e) .. " can't be weakened any further.") end
			elseif it.battle == "stun" then
				local before = e.status
				self:inflict(e, "shock", L)
				if e.status == before then table.insert(L, "It had no effect on " .. name(e) .. ".") end
			end
		else
			local m = self.party[action.index or self.pi]
			if not m then return {lines = {"Pick an Alienmon."}, events = ev} end
			local tmp = {}
			if not Battle.useOn(it, m, tmp, self.party) then return {lines = tmp, events = ev} end
			table.insert(L, "You used a " .. it.n .. "!")
			for _, l in ipairs(tmp) do table.insert(L, l) end
			if m == p or it.use == "team" then self:hpEvent(p, L, ev) end
		end
		self.usedItem = action.key
	elseif action.kind == "move" then
		local mi = p.moves[action.slot]
		if not mi then return {lines = {"Pick a move."}, events = ev} end
		playerStep = function() self:act(p, e, mi, L, ev) end
	end

	local foeMove = self:aiMove(e, p)
	local foeStep = function() if e.hp > 0 and p.hp > 0 then self:act(e, p, foeMove, L, ev) end end

	if playerStep then
		if self:effStat(p, "spe") >= self:effStat(e, "spe") then
			playerStep(); if e.hp > 0 and p.hp > 0 then foeStep() end
		else
			foeStep(); if e.hp > 0 and p.hp > 0 then playerStep() end
		end
	else
		foeStep()
	end
	if p.hp > 0 and e.hp > 0 then self:endTurn(L, ev) end

	local res = self:resolve(L, ev)
	res.used = self.usedItem; self.usedItem = nil
	return res
end

function Battle:resolve(L, ev)
	local e = self:E()
	if e.hp <= 0 then
		-- EXP to every Alienmon that took part
		local shares = {}
		for i in pairs(self.participants) do if self.party[i].hp > 0 then table.insert(shares, i) end end
		for _, i in ipairs(shares) do
			local m = self.party[i]
			local gain = Growth.expYield(e, m.level, self.trainer ~= nil)
			table.insert(L, name(m) .. " gained " .. gain .. " EXP!")
			for _, x in ipairs(Growth.addExp(m, gain)) do
				if x.kind == "level" then table.insert(L, name(m) .. " grew to Lv " .. x.level .. "!")
				elseif x.kind == "learn" then
					local dropped = Growth.learn(m, x.move, Moves)
					if dropped then table.insert(L, name(m) .. " forgot " .. Moves[dropped].n .. ".") end
					table.insert(L, name(m) .. " learned " .. Moves[x.move].n .. "!")
				elseif x.kind == "evolve" then
					table.insert(ev, {at = #L, kind = "evolve", index = i, from = m.species, into = x.into})
				end
			end
		end
		if self.ei < #self.foes then
			self.ei = self.ei + 1
			resetStages(self:E())
			table.insert(L, self.trainer.name .. " sent out " .. name(self:E()) .. "!")
			self.participants = {[self.pi] = true}
			table.insert(ev, {at = #L, kind = "foe_out"})
			return {lines = L, events = ev}
		end
		self.over = "win"
		return {lines = L, events = ev, result = "win"}
	end
	if self:P().hp <= 0 then
		for _, m in ipairs(self.party) do if m.hp > 0 then return {lines = L, events = ev, result = "need_swap"} end end
		table.insert(L, "You have no Alienmon left to battle...")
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
		for i, mi in ipairs(m.moves) do local x = Moves[mi]; mv[i] = {name = x.n, type = x.t, power = x.p, acc = x.a} end
		return {species = m.species, nick = m.nick, level = m.level, hp = m.hp, maxHp = maxHp(m), status = m.status, types = s.types, moves = mv,
			exp = m.exp, expNext = Growth.expFor(m.species, m.level + 1), expThis = Growth.expFor(m.species, m.level)}
	end
	local party = {}
	for i, m in ipairs(self.party) do party[i] = {species = m.species, nick = m.nick, level = m.level, hp = m.hp, maxHp = maxHp(m), status = m.status, types = sp(m).types} end
	return {player = card(self:P()), foe = card(self:E()), party = party, pi = self.pi, trainer = self.trainer and self.trainer.name, foesLeft = #self.foes - self.ei}
end

return Battle
