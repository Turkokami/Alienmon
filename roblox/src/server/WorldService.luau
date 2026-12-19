-- The planets beyond Dustara at runtime: ship travel between worlds, the Recovery Bay and Supply doors the
-- WorldKit left in every town, a safety net for anyone who falls off a cliff or into the void, and which world
-- each player is standing in (the client lights each world differently).
-- The worlds themselves are static geometry in workspace.Worlds, built in Studio by tools/studio/WorldKit.luau.
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local CollectionService = game:GetService("CollectionService")

local WorldService = {}

-- story order of the planets (the web game's planets.json); Dustara is the home world at the origin
WorldService.ORDER = {"dustara", "ferrox", "sporeholm", "thalassa", "neonis", "glyphos", "pyros", "glacia", "helix", "halo", "umbra", "starfall", "apex", "ystra"}
WorldService.TITLES = {dustara = "Dustara"}
-- playtest switch, like UNLOCK_ALL in the web game: every planet open. Set false to lock by Star Shards.
WorldService.UNLOCK_ALL = true

local Interiors = require(script.Parent.Interiors)
local DataService, isBusy, notice, healAll, openShop
local spawns = {} -- key -> Vector3
local DUSTARA_PAD = nil

local function worldAt(pos)
	local f = workspace:FindFirstChild("Worlds")
	if f then
		for _, w in ipairs(f:GetChildren()) do
			local a, b = w:GetAttribute("Bounds"), w:GetAttribute("BoundsMax")
			-- Bounds/BoundsMax: the world's corners in studs (y unused)
			if a and b and pos.X >= a.X - 60 and pos.X <= b.X + 60 and pos.Z >= a.Z - 60 and pos.Z <= b.Z + 60 then return w.Name end
		end
	end
	return "dustara"
end
WorldService.worldAt = worldAt

local function unlocked(d, key)
	if WorldService.UNLOCK_ALL or key == "dustara" then return true end
	local i = table.find(WorldService.ORDER, key) or 99
	return (d.shards or 0) >= i - 1
end

function WorldService.travel(player, key)
	local d = DataService.get(player)
	local char = player.Character
	local root = char and char:FindFirstChild("HumanoidRootPart")
	if not d or not root or isBusy(player) then return false, "Not now!" end
	if not spawns[key] then return false, "That world isn't on the star charts yet." end
	if not unlocked(d, key) then return false, "Win more Star Shards to chart a course there." end
	local target = spawns[key]
	pcall(function() player:RequestStreamAroundAsync(target, 8) end)
	char:PivotTo(CFrame.new(target + Vector3.new(0, 3, 0)))
	d.world = key
	player:SetAttribute("World", key)
	return true
end

local function shipList(player)
	local d = DataService.get(player)
	local out = {}
	for _, key in ipairs(WorldService.ORDER) do
		if spawns[key] then
			table.insert(out, {key = key, title = WorldService.TITLES[key] or key, open = d and unlocked(d, key) or false})
		end
	end
	return {worlds = out, here = player:GetAttribute("World") or "dustara"}
end

local function wireDoor(door)
	local service = door:GetAttribute("Service")
	if door:FindFirstChildOfClass("ProximityPrompt") then return end
	local p = Instance.new("ProximityPrompt")
	p.ActionText = "Enter"
	p.ObjectText = service == "heal" and "Recovery Bay" or "Supply"
	p.HoldDuration = 0
	p.MaxActivationDistance = 12
	p.RequiresLineOfSight = false
	p.Parent = door
	-- walk-in rooms (Interiors.luau): the door takes you inside, the nurse or the clerk does the rest
	p.Triggered:Connect(function(player)
		if isBusy(player) then return end
		Interiors.enter(player, service == "heal" and "heal" or "shop", door)
	end)
end

local function wirePad(pad, remote)
	local p = Instance.new("ProximityPrompt")
	p.ActionText = "Fly"
	p.ObjectText = "Your ship"
	p.HoldDuration = 0
	p.MaxActivationDistance = 14
	p.RequiresLineOfSight = false
	p.Parent = pad
	p.Triggered:Connect(function(player)
		if isBusy(player) then return end
		local d = DataService.get(player)
		if not d or not d.starter then
			notice(player, {"You'll need a partner Alienmon before you fly anywhere."})
			return
		end
		remote:FireClient(player, shipList(player))
	end)
end

-- Dustara has no WorldKit pad: put one on open ground beside the plaza spawn
local function dustaraPad(remote)
	local spawn = workspace:FindFirstChild("PlazaSpawn")
	local at = spawn and spawn.Position + Vector3.new(26, 0, 6) or Vector3.new(-50, 4, -130)
	local rp = RaycastParams.new()
	rp.FilterType = Enum.RaycastFilterType.Exclude
	rp.FilterDescendantsInstances = {spawn}
	local hit = workspace:Raycast(at + Vector3.new(0, 80, 0), Vector3.new(0, -200, 0), rp)
	local y = hit and hit.Position.Y or at.Y
	local pad = Instance.new("Part")
	pad.Name = "ShipPad"; pad.Anchored = true; pad.Size = Vector3.new(16, 0.6, 16)
	pad.Position = Vector3.new(at.X, y + 0.3, at.Z); pad.Color = Color3.fromRGB(40, 44, 60); pad.Material = Enum.Material.DiamondPlate
	pad.Parent = workspace:FindFirstChild("Gameplay") or workspace
	local ring = Instance.new("Part")
	ring.Name = "ShipPadRing"; ring.Anchored = true; ring.CanCollide = false; ring.Shape = Enum.PartType.Cylinder
	ring.Size = Vector3.new(0.2, 15, 15); ring.CFrame = CFrame.new(pad.Position + Vector3.new(0, 0.35, 0)) * CFrame.Angles(0, 0, math.pi / 2)
	ring.Color = Color3.fromRGB(255, 200, 60); ring.Material = Enum.Material.Neon; ring.Parent = pad.Parent
	DUSTARA_PAD = pad
	spawns.dustara = pad.Position + Vector3.new(0, 4, 0)
	wirePad(pad, remote)
end

function WorldService.init(deps)
	DataService, isBusy, notice, healAll, openShop = deps.DataService, deps.isBusy, deps.notice, deps.healAll, deps.openShop
	local remotes = ReplicatedStorage:WaitForChild("Remotes")
	local shipOpen = Instance.new("RemoteEvent"); shipOpen.Name = "ShipOpen"; shipOpen.Parent = remotes
	local shipFly = Instance.new("RemoteFunction"); shipFly.Name = "ShipFly"; shipFly.Parent = remotes
	shipFly.OnServerInvoke = function(player, key)
		local ok, why = WorldService.travel(player, tostring(key))
		return {ok = ok, why = why}
	end
	local f = workspace:FindFirstChild("Worlds")
	if f then
		for _, w in ipairs(f:GetChildren()) do
			spawns[w.Name] = w:GetAttribute("Spawn")
			WorldService.TITLES[w.Name] = w:GetAttribute("Title") or w.Name
		end
	end
	dustaraPad(shipOpen)
	for _, pad in ipairs(CollectionService:GetTagged("ShipPad")) do
		if pad ~= DUSTARA_PAD then wirePad(pad, shipOpen) end
	end
	Interiors.init({isBusy = isBusy, notice = notice, healAll = healAll, openShop = openShop})
	for _, door in ipairs(CollectionService:GetTagged("ServiceDoor")) do wireDoor(door) end

	-- which world each player is in, and a net under every cliff and void
	task.spawn(function()
		while true do
			for _, player in ipairs(Players:GetPlayers()) do
				local root = player.Character and player.Character:FindFirstChild("HumanoidRootPart")
				-- inside a Bay or Supply room the player still counts as being in the world outside
				if root and not player:GetAttribute("Indoors") then
					local key = worldAt(root.Position)
					if player:GetAttribute("World") ~= key then
						player:SetAttribute("World", key)
						local d = DataService.get(player)
						if d then d.world = key end
					end
					if root.Position.Y < -70 and spawns[key] then
						player.Character:PivotTo(CFrame.new(spawns[key] + Vector3.new(0, 3, 0)))
						notice(player, {"Whoa! You slipped off the edge. Back to the ship pad you go."})
					end
				end
			end
			task.wait(0.5)
		end
	end)
end

-- send a player back to the world they were in when they left (Dustara players use the story's spawns)
function WorldService.playerReady(player)
	local d = DataService.get(player)
	if d and d.world and d.world ~= "dustara" and spawns[d.world] then
		task.defer(function()
			WorldService.travel(player, d.world)
		end)
	else
		player:SetAttribute("World", "dustara")
	end
end

return WorldService
