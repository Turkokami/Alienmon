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
local cooldown = {}     -- [player] = os.clock() when encounters may resume

local function setFrozen(player, frozen)
	local hum = player.Character and player.Character:FindFirstChildOfClass("Humanoid")
	if hum then hum.WalkSpeed = frozen and 0 or 16; hum.JumpPower = frozen and 0 or 50 end
end

local function profileView(player)
	local d = DataService.get(player)
	if not d then return nil end
	local party = {}
	for i, m in ipairs(d.party) do party[i] = {species = m.species, nick = m.nick, level = m.level, hp = m.hp, maxHp = Growth.stat(m, 1), types = Species.byName[m.species].types} end
	local caught = 0
	for _ in pairs(d.caught) do caught = caught + 1 end
	return {party = party, pods = d.pods, dust = d.dust, caught = caught, total = #Species.list, starter = d.starter}
end

local function weightedPick(pool, rng)
	local total = 0
	for _, e in ipairs(pool) do total = total + e.weight end
	local r = rng:NextNumber() * total
	for _, e in ipairs(pool) do r = r - e.weight; if r <= 0 then return e end end
	return pool[#pool]
end

local rng = Random.new()

local function startWild(player, area)
	local d = DataService.get(player)
	local alive = false
	for _, m in ipairs(d.party) do if m.hp > 0 then alive = true end end
	if not alive then return end
	local a = Encounters[area]
	if not a or #a.pool == 0 then return end
	local e = weightedPick(a.pool, rng)
	local foe = Growth.newMon(e.name, rng:NextInteger(e.min, e.max), rng)
	d.seen[e.name] = true
	local b = Battle.new(d.party, {foe}, {rng = rng})
	battles[player] = b
	setFrozen(player, true)
	BattleStart:FireClient(player, b:view(), {"A wild " .. e.name .. " appeared!", "Go, " .. (b:P().nick or b:P().species) .. "!"})
end

local function endBattle(player, result, b)
	battles[player] = nil
	cooldown[player] = os.clock() + 6
	setFrozen(player, false)
	local d = DataService.get(player)
	if result == "caught" and b then
		local caught = b:E()
		local where = DataService.addMon(player, caught)
		Notice:FireClient(player, {where == "party" and (caught.species .. " joined your party!") or (caught.species .. " was sent to your ship's storage.")})
	elseif result == "lose" then
		DataService.healAll(player)
		local char = player.Character
		local bay = CollectionService:GetTagged("RecoveryBay")[1]
		if char and bay then char:PivotTo(bay.CFrame + Vector3.new(0, 4, 0)) end
		Notice:FireClient(player, {"You rushed back to the Recovery Bay.", "Your Alienmon are healed."})
	end
	if d then d.dust = d.dust + (result == "win" and 15 or 0) end
end

BattleAction.OnServerInvoke = function(player, action)
	local b = battles[player]
	if not b or type(action) ~= "table" then return false end
	if action.kind == "move" then action = {kind = "move", slot = tonumber(action.slot)}
	elseif action.kind == "swap" then action = {kind = "swap", index = tonumber(action.index)}
	elseif action.kind == "sync" then action = {kind = "sync", x = tonumber(action.x)}
	elseif action.kind == "run" then action = {kind = "run"}
	else return false end
	local res = b:turn(action)
	res.view = b:view()
	BattleUpdate:FireClient(player, res)
	-- evolutions after a win
	for _, ev in ipairs(res.events) do
		if ev.kind == "evolve" then
			local m = b.party[ev.index]
			Growth.evolve(m, ev.into)
			Notice:FireClient(player, {"What? " .. ev.from .. " is evolving!", ev.from .. " evolved into " .. ev.into .. "!"})
		end
	end
	if res.result and res.result ~= "need_swap" then endBattle(player, res.result, b) end
	return true
end

SyncStart.OnServerInvoke = function(player, podKey)
	local b = battles[player]
	local d = DataService.get(player)
	if not b or b.trainer or not Battle.PODS[podKey] or (d.pods[podKey] or 0) <= 0 then return nil end
	d.pods[podKey] = d.pods[podKey] - 1
	return b:startSync(podKey)
end

GetProfile.OnServerInvoke = function(player) return profileView(player) end

-- ---------- starters ----------
for _, ped in ipairs(CollectionService:GetTagged("StarterPedestal")) do
	local prompt = ped:FindFirstChildOfClass("ProximityPrompt")
	prompt.Triggered:Connect(function(player)
		local d = DataService.get(player)
		if not d or d.starter then return end
		local sname = ped:GetAttribute("Species")
		d.starter = sname
		local mon = Growth.newMon(sname, 5, rng)
		DataService.addMon(player, mon)
		Notice:FireClient(player, {"The seedpod cracks open...", sname .. " chose you as its Linker!", "Walk into the scrub grass to find wild Alienmon."})
	end)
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
				local z = moved > 1.5 and zoneAt(root.Position)
				if z and rng:NextNumber() < 0.12 then startWild(player, z:GetAttribute("Area")) end
			end
		end
	end
end)

Players.PlayerAdded:Connect(function(player)
	local d = DataService.load(player)
	if not d.starter then
		task.delay(3, function()
			Notice:FireClient(player, {"Twenty years ago, the sky fell.", "Seedpods scattered across the Kessler system.", "Three seedpods wait for you at the Crater Observatory, just north of here. Pick your partner!"})
		end)
	end
end)
Players.PlayerRemoving:Connect(function(player)
	battles[player] = nil; cooldown[player] = nil; lastPos[player] = nil
	DataService.release(player)
end)
for _, p in ipairs(Players:GetPlayers()) do DataService.load(p) end
