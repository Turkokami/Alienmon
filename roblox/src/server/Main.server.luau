-- Server entry: remotes, starter choice, wild encounters, battles, Recovery Bay.
-- The server owns every battle; clients send intents (move slot, swap, sync stop, run).
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local CollectionService = game:GetService("CollectionService")

local Shared = ReplicatedStorage:WaitForChild("Shared")
local Species = require(Shared.Data.Species)
local Encounters = require(Shared.Data.Encounters)
local Growth = require(Shared.Growth)
local Battle = require(Shared.BattleEngine)

local DataService = require(script.Parent.DataService)
local WorldBuilder = require(script.Parent.WorldBuilder)
local StoryService = require(script.Parent.StoryService)
local Townsfolk = require(script.Parent.Townsfolk)
local LinkerService = require(script.Parent.LinkerService)
local WorldService = require(script.Parent.WorldService)
local WorldLife = require(script.Parent.WorldLife)

WorldBuilder.build()

-- ---------- remotes ----------
local remotes = Instance.new("Folder")
remotes.Name = "Remotes"
local function re(n) local r = Instance.new("RemoteEvent"); r.Name = n; r.Parent = remotes; return r end
local function rf(n) local r = Instance.new("RemoteFunction"); r.Name = n; r.Parent = remotes; return r end
local BattleStart = re("BattleStart")      -- server -> client: view
local BattleUpdate = re("BattleUpdate")    -- server -> client: {lines, events, view, result}
local Notice = re("Notice")                -- server -> client: lines
local BattleAction = rf("BattleAction")    -- client -> server: action -> ok
local SyncStart = rf("SyncStart")          -- client -> server: podKey -> bar params
local GetProfile = rf("GetProfile")        -- client -> server: party/pods summary
remotes.Parent = ReplicatedStorage

local battles = {}      -- [player] = Battle
local battleOpts = {}   -- [player] = {canLose = bool, onEnd = fn(result)} for story battles
local cooldown = {}     -- [player] = os.clock() when encounters may resume

local function setFrozen(player, frozen)
	local hum = player.Character and player.Character:FindFirstChildOfClass("Humanoid")
	if hum then hum.WalkSpeed = frozen and 0 or 16; hum.JumpPower = frozen and 0 or 50 end
end

local function weightedPick(pool, rng)
	local total = 0
	for _, e in ipairs(pool) do total = total + e.weight end
	local r = rng:NextNumber() * total
	for _, e in ipairs(pool) do r = r - e.weight; if r <= 0 then return e end end
	return pool[#pool]
end

local rng = Random.new()

local function startWild(player, area, surf)
	local d = DataService.get(player)
	local alive = false
	for _, m in ipairs(d.party) do if m.hp > 0 then alive = true end end
	if not alive then return end
	-- The Unreal game's encounter zones (Data/Encounters): each grass patch on a map gets one of its world's zones
	-- (the same one every time, picked from the patch's area id), with that zone's species and level band.
	local world = player:GetAttribute("World") or "dustara"
	local W = Encounters[world]
	if not W then return end
	local pool, lo, hi
	if surf then
		-- Unreal has no surf tables: water meets the world's Hydro Alienmon, if it has any
		pool, lo, hi = {}, W.levels[1], W.levels[2]
		for _, e in ipairs(W.pool) do
			local s = Species.byName[e.name]
			if s and table.find(s.types, "Hydro") then table.insert(pool, e) end
		end
	else
		local key, h = tostring(area or ""), 7
		for i = 1, #key do h = (h * 31 + string.byte(key, i)) % 1000003 end
		local z = W.zones[(h % #W.zones) + 1]
		pool, lo, hi = z.pool, z.levels[1], z.levels[2]
	end
	if #pool == 0 then return end
	local e = weightedPick(pool, rng)
	local foe = Growth.newMon(e.name, rng:NextInteger(lo, hi), rng)
	if LinkerService.jammed(player, foe.level) then return end
	d.seen[e.name] = true
	local b = Battle.new(d.party, {foe}, {rng = rng, shards = d.shards})
	battles[player] = b
	setFrozen(player, true)
	BattleStart:FireClient(player, b:view(), {"A wild " .. e.name .. " appeared!", "Go, " .. (b:P().nick or b:P().species) .. "!"})
end

-- a set wild battle (quest legendaries, Novaryx, Oblivane): capture allowed; opts = {species, level, onEnd = fn(result, raw),
-- legendary = {syncs, immortal, listen} (Unreal battleSteps "legendary"), ally = {species, level, who} (a guest on Rook's team)}
local function startFixed(player, opts)
	local d = DataService.get(player)
	local alive = false
	for _, m in ipairs(d.party) do if m.hp > 0 then alive = true end end
	if not alive then Notice:FireClient(player, {"Your team needs a rest at the Recovery Bay first."}) return end
	local foe = Growth.newMon(opts.species, opts.level, rng)
	d.seen[opts.species] = true
	if opts.ally then local g = Growth.newMon(opts.ally.species, opts.ally.level, rng); g.guest = opts.ally.who or "Ally"; table.insert(d.party, 1, g) end
	local b = Battle.new(d.party, {foe}, {rng = rng, shards = d.shards, legendary = opts.legendary})
	battles[player] = b
	battleOpts[player] = {onEnd = opts.onEnd, canLose = opts.canLose or opts.legendary ~= nil}
	setFrozen(player, true)
	BattleStart:FireClient(player, b:view(), {opts.species .. " appeared!", "Go, " .. (b:P().nick or b:P().species) .. "!"})
end

-- story and Linker battles: opts = {name, team = {{species, level}}, prize, canLose, intro = {lines}, onEnd = fn(result),
-- ally = {species, level, who} (Sola beside Rook), yieldLast = true (Orra)}
local function startTrainer(player, opts)
	local d = DataService.get(player)
	local foes = {}
	for _, t in ipairs(opts.team) do table.insert(foes, Growth.newMon(t[1], t[2], rng)); d.seen[t[1]] = true end
	if opts.ally then local g = Growth.newMon(opts.ally.species, opts.ally.level, rng); g.guest = opts.ally.who or "Ally"; table.insert(d.party, 1, g) end
	local b = Battle.new(d.party, foes, {rng = rng, shards = d.shards, trainer = {name = opts.name, prize = opts.prize or 0}, yieldLast = opts.yieldLast})
	battles[player] = b
	battleOpts[player] = {canLose = opts.canLose, onEnd = opts.onEnd, prize = opts.prize}
	setFrozen(player, true)
	local lines = table.clone(opts.intro or {opts.name .. " wants to battle!"})
	table.insert(lines, "Go, " .. (b:P().nick or b:P().species) .. "!")
	BattleStart:FireClient(player, b:view(), lines)
end

local function endBattle(player, result, b)
	battles[player] = nil
	local opts = battleOpts[player]
	battleOpts[player] = nil
	local d0 = DataService.get(player)
	if d0 then -- a guest (Sola) leaves Rook's team when the battle ends; stat stages and confusion wear off
		for i = #d0.party, 1, -1 do if d0.party[i].guest then table.remove(d0.party, i) end end
		for _, m in ipairs(d0.party) do m.bs = nil; m.cf = nil end
	end
	if result == "listened" then result = "win" end
	if opts and opts.canLose and result == "lose" then
		-- a story battle you may lose: no rush back to the Recovery Bay, your partner hangs on at 1 HP
		for _, m in ipairs(b.party) do if m.hp <= 0 then m.hp = 1 end end
		result = "lost_story"
	end
	cooldown[player] = os.clock() + 6
	setFrozen(player, false)
	local d = DataService.get(player)
	if result == "caught" and b then
		local caught = b:E()
		local where = DataService.addMon(player, caught)
		Notice:FireClient(player, {where == "party" and (caught.species .. " joined your party!") or (caught.species .. " was sent to your ship's storage.")})
		task.defer(WorldLife.onCatch, player, caught)
	elseif result == "win" and b and not b.trainer and not opts then
		task.defer(WorldLife.onWildWin, player)
	elseif result == "lose" then
		DataService.healAll(player)
		local char = player.Character
		local bay = CollectionService:GetTagged("RecoveryBay")[1]
		-- on another planet: the Recovery Bay door of the world you're in
		local here = player:GetAttribute("World")
		if here and here ~= "dustara" then
			for _, door in ipairs(CollectionService:GetTagged("ServiceDoor")) do
				if door:GetAttribute("Service") == "heal" and door:IsDescendantOf(workspace.Worlds[here]) then
					bay = nil
					if char then char:PivotTo(door.CFrame * CFrame.new(0, 0, 6) + Vector3.new(0, 1, 0)) end
					break
				end
			end
		end
		if char and bay then char:PivotTo(bay.CFrame + Vector3.new(0, 4, 0)) end
		-- Unreal: a lost battle costs a quarter of the Stardust
		local lost = d and math.floor(d.dust / 4) or 0
		if d then d.dust = d.dust - lost end
		Notice:FireClient(player, {"Rook dropped " .. lost .. " Stardust and hurried back to the Recovery Bay.", "Everyone was taken care of."})
	end
	-- Unreal rewards: a wild win 20 + 6 x the foe's level; a trainer their prize
	if d and result == "win" and b then
		local gain = b.trainer and (b.trainer.prize or 0) or (20 + 6 * b:E().level)
		if gain > 0 then
			d.dust = d.dust + gain
			Notice:FireClient(player, {(b.trainer and "Rook won " or "Rook gathered ") .. gain .. " Stardust" .. (b.trainer and "!" or ".")})
		end
	end
	if opts and opts.onEnd then task.defer(opts.onEnd, result == "win" and "win" or "lose", result) end
end

local function battleAction(player, action)
	local b = battles[player]
	if not b or type(action) ~= "table" then return false end
	if action.kind == "move" then action = {kind = "move", slot = tonumber(action.slot)}
	elseif action.kind == "swap" then action = {kind = "swap", index = tonumber(action.index)}
	elseif action.kind == "sync" then action = {kind = "sync", x = tonumber(action.x)}
	elseif action.kind == "run" then action = {kind = "run"}
	elseif action.kind == "listen" then action = {kind = "listen"}
	elseif action.kind == "item" then
		local d = DataService.get(player)
		local key = tostring(action.key)
		if not d or (d.items[key] or 0) <= 0 then return false end
		action = {kind = "item", key = key, index = tonumber(action.index)}
	else return false end
	local res = b:turn(action)
	if res.used then
		local d = DataService.get(player)
		d.items[res.used] = math.max(0, (d.items[res.used] or 0) - 1)
		res.used = nil
	end
	res.view = b:view()
	BattleUpdate:FireClient(player, res)
	-- evolutions after a win
	for _, ev in ipairs(res.events) do
		if ev.kind == "evolve" then
			local m = b.party[ev.index]
			Growth.evolve(m, ev.into)
			local dd = DataService.get(player)
			if dd then dd.caught[ev.into] = true; dd.seen[ev.into] = true end
			Notice:FireClient(player, {"What? " .. ev.from .. " is evolving!", ev.from .. " evolved into " .. ev.into .. "!"})
		end
	end
	if res.result and res.result ~= "need_swap" then endBattle(player, res.result, b) end
	return true
end
BattleAction.OnServerInvoke = battleAction

SyncStart.OnServerInvoke = function(player, podKey)
	local b = battles[player]
	local d = DataService.get(player)
	if not b or b.trainer or not Battle.PODS[podKey] or (d.pods[podKey] or 0) <= 0 then return nil end
	d.pods[podKey] = d.pods[podKey] - 1
	return b:startSync(podKey)
end

GetProfile.OnServerInvoke = function(player) return LinkerService.profile(player) end

-- ---------- starters ----------
-- Chosen in the story's starter scene (StoryService). The seedpods on Observatory Hill are props now.
for _, ped in ipairs(CollectionService:GetTagged("StarterPedestal")) do
	local prompt = ped:FindFirstChildOfClass("ProximityPrompt")
	if prompt then prompt:Destroy() end
end

-- ---------- Recovery Bay ----------
for _, bay in ipairs(CollectionService:GetTagged("RecoveryBay")) do
	local last = {}
	bay.Touched:Connect(function(hit)
		local player = Players:GetPlayerFromCharacter(hit.Parent)
		if not player or battles[player] or (last[player] and os.clock() - last[player] < 5) then return end
		last[player] = os.clock()
		DataService.healAll(player)
		Notice:FireClient(player, {"Your Alienmon are fully healed!"})
	end)
end

-- ---------- encounters ----------
local zones = CollectionService:GetTagged("EncounterZone")
local function zoneAt(pos)
	for _, z in ipairs(zones) do
		local lp = z.CFrame:PointToObjectSpace(pos)
		local h = z.Size / 2
		if math.abs(lp.X) <= h.X and math.abs(lp.Z) <= h.Z and lp.Y > -h.Y - 6 and lp.Y < h.Y + 8 then return z end
	end
	return nil
end

local function inWater(pos)
	local cell = Vector3.new(math.floor(pos.X / 4) * 4, math.floor(pos.Y / 4) * 4, math.floor(pos.Z / 4) * 4)
	local ok, mats = pcall(function()
		return workspace.Terrain:ReadVoxels(Region3.new(cell, cell + Vector3.new(4, 4, 4)), 4)
	end)
	return ok and mats[1][1][1] == Enum.Material.Water
end

local lastPos = {}
task.spawn(function()
	while true do
		task.wait(0.4)
		for _, player in ipairs(Players:GetPlayers()) do
			local d = DataService.get(player)
			local root = player.Character and player.Character:FindFirstChild("HumanoidRootPart")
			if d and d.starter and root and not battles[player] and os.clock() > (cooldown[player] or 0) then
				local moved = lastPos[player] and (root.Position - lastPos[player]).Magnitude or 0
				lastPos[player] = root.Position
				if moved > 1.5 and moved < 40 then LinkerService.walked(player, moved) end
				local z = moved > 1.5 and zoneAt(root.Position)
				if z and rng:NextNumber() < 0.12 then startWild(player, z:GetAttribute("Area")) end
				-- surfing: swimming in a world's water meets that area's surf table
				if not z and moved > 1.5 and inWater(root.Position) and rng:NextNumber() < 0.1 then
					startWild(player, nil, true)
				end
			end
		end
	end
end)

-- ---------- story ----------
StoryService.init({
	DataService = DataService,
	startTrainer = startTrainer,
	setFrozen = setFrozen,
	isBusy = function(player) return battles[player] ~= nil end,
})
Townsfolk.build(StoryService.say)
LinkerService.init({
	DataService = DataService,
	isBusy = function(player) return battles[player] ~= nil end,
	notice = function(player, lines) Notice:FireClient(player, lines) end,
	say = StoryService.say,
})
WorldService.init({
	DataService = DataService,
	isBusy = function(player) return battles[player] ~= nil end,
	notice = function(player, lines) Notice:FireClient(player, lines) end,
	healAll = function(player) DataService.healAll(player) end,
	openShop = function(player) LinkerService.openShop(player) end,
})
WorldLife.init({
	DataService = DataService,
	startTrainer = startTrainer,
	startFixed = startFixed,
	isBusy = function(player) return battles[player] ~= nil end,
	notice = function(player, lines) Notice:FireClient(player, lines) end,
})

-- Studio-only test hook: ServerStorage.BattleDebug:Invoke(player, "Gearhound", 20) starts a wild battle with that species.
if game:GetService("RunService"):IsStudio() then
	local bf = Instance.new("BindableFunction"); bf.Name = "BattleDebug"; bf.Parent = game:GetService("ServerStorage")
	bf.OnInvoke = function(player, species, level) startFixed(player, {species = species, level = level or 20}) return "ok" end
	-- BattleAuto:Invoke(player) plays the current battle out with the lead's strongest move (swapping in the
	-- next Alienmon when one faints) so Keepers and quests can be tested without tapping
	local auto = Instance.new("BindableFunction"); auto.Name = "BattleAuto"; auto.Parent = game:GetService("ServerStorage")
	auto.OnInvoke = function(player)
		for _ = 1, 60 do
			local b = battles[player]
			if not b then return "done" end
			local lead = b:P()
			if lead and lead.hp <= 0 then
				for i, m in ipairs(b.party) do if m.hp > 0 then battleAction(player, {kind = "swap", index = i}) break end end
			else
				-- the strongest move that still has PP (Listen when Oblivane allows it)
				local v = b:view()
				if v.listen then battleAction(player, {kind = "listen"}) else
					local best, slot = -1, 1
					for i, mv in ipairs(v.player and v.player.moves or {}) do
						local pw = ((mv.pp or 1) > 0) and (mv.power or 0) or -1
						if pw > best then best, slot = pw, i end
					end
					battleAction(player, {kind = "move", slot = slot})
				end
			end
			task.wait(0.4)
		end
		return battles[player] and "still going" or "done"
	end
end

local function onPlayer(player)
	DataService.load(player)
	local function ready() task.wait(1); StoryService.playerReady(player); WorldService.playerReady(player); WorldLife.refresh(player) end
	if player.Character then task.spawn(ready) end
	player.CharacterAdded:Connect(function() task.spawn(ready) end)
end
Players.PlayerAdded:Connect(onPlayer)
Players.PlayerRemoving:Connect(function(player)
	battles[player] = nil; battleOpts[player] = nil; cooldown[player] = nil; lastPos[player] = nil
	StoryService.release(player)
	LinkerService.release(player)
	DataService.release(player)
end)
for _, p in ipairs(Players:GetPlayers()) do task.spawn(onPlayer, p) end
