-- Greybox of Dustmere's edge (Dustara) so the loop is playable in Studio on day one:
-- sand ground, wide paths, scrub-grass encounter zones, a Recovery Bay pad and the Crater
-- Observatory starter pedestals. Replace with the real Dustara build (imported meshes) later;
-- keep the tags/attributes (EncounterZone + Area, RecoveryBay, StarterPedestal + Species).
local CollectionService = game:GetService("CollectionService")

local WorldBuilder = {}

local SAND = Color3.fromRGB(232, 194, 122)
local PATH = Color3.fromRGB(217, 173, 95)
local SCRUB = Color3.fromRGB(143, 125, 46)
local ROCK = Color3.fromRGB(160, 100, 58)

local function part(props)
	local p = Instance.new("Part")
	p.Anchored = true
	p.TopSurface = Enum.SurfaceType.Smooth
	p.BottomSurface = Enum.SurfaceType.Smooth
	for k, v in pairs(props) do p[k] = v end
	return p
end

function WorldBuilder.build()
	if workspace:FindFirstChild("Dustara_Greybox") then return end
	if workspace:FindFirstChild("Dustara") then return end -- Dustara real map present
	local root = Instance.new("Folder")
	root.Name = "Dustara_Greybox"

	part({Name = "Ground", Size = Vector3.new(400, 2, 400), Position = Vector3.new(0, -1, 0), Color = SAND, Material = Enum.Material.Sand, Parent = root})
	-- Wide paths (6 studs ≈ 3 player widths, per the "wide clean pathways" map rule)
	part({Name = "PathMain", Size = Vector3.new(14, 0.2, 300), Position = Vector3.new(0, 0.1, 0), Color = PATH, Material = Enum.Material.Sandstone, Parent = root})
	part({Name = "PathCross", Size = Vector3.new(220, 0.2, 14), Position = Vector3.new(0, 0.1, -40), Color = PATH, Material = Enum.Material.Sandstone, Parent = root})

	-- Scrub-grass encounter zones (Dustara tier-1 pool from data/progression.json)
	local zones = {
		{Vector3.new(-45, 0.6, -90), Vector3.new(50, 1.2, 50)},
		{Vector3.new(50, 0.6, -95), Vector3.new(50, 1.2, 40)},
		{Vector3.new(-60, 0.6, 20), Vector3.new(40, 1.2, 60)},
		{Vector3.new(70, 0.6, 40), Vector3.new(60, 1.2, 50)},
	}
	for i, z in ipairs(zones) do
		local g = part({Name = "Scrubgrass" .. i, Size = z[2], Position = z[1], Color = SCRUB, Material = Enum.Material.Grass, CanCollide = false, Transparency = 0.15, Parent = root})
		g:SetAttribute("Area", "dustara")
		CollectionService:AddTag(g, "EncounterZone")
	end

	-- Rock outcrops for silhouette
	local rng = Random.new(7)
	for i = 1, 26 do
		local x, z = rng:NextNumber(-180, 180), rng:NextNumber(-180, 180)
		if math.abs(x) > 18 and math.abs(z + 40) > 18 then
			local s = rng:NextNumber(4, 12)
			part({Name = "Rock" .. i, Size = Vector3.new(s, s * rng:NextNumber(0.6, 1.4), s), Position = Vector3.new(x, s / 2, z), Color = ROCK, Material = Enum.Material.Slate,
				Orientation = Vector3.new(0, rng:NextNumber(0, 90), 0), Parent = root})
		end
	end

	-- Recovery Bay (heals the party on touch)
	local bay = part({Name = "RecoveryBay", Size = Vector3.new(12, 1, 12), Position = Vector3.new(24, 0.5, 30), Color = Color3.fromRGB(25, 195, 176), Material = Enum.Material.Neon, Parent = root})
	CollectionService:AddTag(bay, "RecoveryBay")
	local sign = Instance.new("BillboardGui")
	sign.Size = UDim2.fromOffset(200, 50); sign.StudsOffset = Vector3.new(0, 4, 0); sign.AlwaysOnTop = true; sign.Parent = bay
	local t = Instance.new("TextLabel")
	t.Size = UDim2.fromScale(1, 1); t.BackgroundTransparency = 1; t.Text = "Recovery Bay"; t.TextScaled = true
	t.Font = Enum.Font.FredokaOne; t.TextColor3 = Color3.new(1, 1, 1); t.TextStrokeTransparency = 0.3; t.Parent = sign

	-- Starter pedestals at the Crater Observatory
	local starters = {{"Sporix", Color3.fromRGB(63, 174, 73)}, {"Plazmo", Color3.fromRGB(255, 138, 30)}, {"Gloopa", Color3.fromRGB(46, 134, 222)}}
	for i, s in ipairs(starters) do
		local p = part({Name = "Pedestal_" .. s[1], Size = Vector3.new(6, 3, 6), Position = Vector3.new(-16 + (i - 1) * 16, 1.5, 120), Color = s[2], Material = Enum.Material.SmoothPlastic, Parent = root})
		p:SetAttribute("Species", s[1])
		CollectionService:AddTag(p, "StarterPedestal")
		local pp = Instance.new("ProximityPrompt")
		pp.ActionText = "Choose " .. s[1]; pp.ObjectText = "Seedpod"; pp.HoldDuration = 0.3; pp.RequiresLineOfSight = false; pp.MaxActivationDistance = 12
		pp.Parent = p
	end

	local spawn = Instance.new("SpawnLocation")
	spawn.Size = Vector3.new(10, 1, 10); spawn.Position = Vector3.new(0, 0.5, 100); spawn.Anchored = true; spawn.Neutral = true
	spawn.Color = PATH; spawn.Material = Enum.Material.Sandstone; spawn.Parent = root

	root.Parent = workspace
	game:GetService("Lighting").ClockTime = 15
end

return WorldBuilder
