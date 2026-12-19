-- Walk-in Recovery Bay and Supply shop (Dec 2026). Every town's Bay and Supply door on the 13 planets leads
-- into one of two shared rooms, built once at runtime far above the worlds. They are roomy on purpose
-- (bigger than Rook's room) so the camera never feels cramped. Inside: the Bay nurse heals the team at
-- the counter, the Supply clerk opens the shop, and the glowing ring by the door takes you back outside
-- to the door you came in through.
local Players = game:GetService("Players")
local CollectionService = game:GetService("CollectionService")
local ReplicatedStorage = game:GetService("ReplicatedStorage")

local Interiors = {}
local deps
local back = {} -- player -> CFrame outside the door they used
local rooms = {}

local C = Color3.fromRGB
local M = Enum.Material
local W, D, H = 76, 60, 26 -- room width (x), depth (z), height

local function part(parent, props)
	local p = Instance.new("Part")
	p.Anchored = true
	p.TopSurface = Enum.SurfaceType.Smooth
	p.BottomSurface = Enum.SurfaceType.Smooth
	for k, v in pairs(props) do p[k] = v end
	p.Parent = parent
	return p
end

local function light(p, color, range, brightness)
	local l = Instance.new("PointLight")
	l.Color = color; l.Range = range; l.Brightness = brightness; l.Shadows = false
	l.Parent = p
	return l
end

local function sign(p, face, text, color, bg)
	local g = Instance.new("SurfaceGui")
	g.Face = face; g.PixelsPerStud = 30; g.LightInfluence = 0; g.Parent = p
	local t = Instance.new("TextLabel")
	t.Size = UDim2.fromScale(1, 1); t.BackgroundColor3 = bg or C(24, 20, 34); t.BackgroundTransparency = bg and 0 or 1
	t.Text = text; t.Font = Enum.Font.FredokaOne; t.TextScaled = true; t.TextColor3 = color; t.Parent = g
	return g
end

-- an NPC rig from ReplicatedStorage.NpcRigs standing at cf, with an idle loop if the rig has one
local function staff(parent, rigName, cf)
	local lib = ReplicatedStorage:FindFirstChild("NpcRigs")
	local src = lib and (lib:FindFirstChild(rigName) or lib:GetChildren()[1])
	if not src then return nil end
	local r = src:Clone()
	r.Name = "Staff"
	for _, d in ipairs(r:GetDescendants()) do
		if d:IsA("BasePart") then d.Anchored = (d.Name == "HumanoidRootPart"); d.CanCollide = false end
	end
	r:PivotTo(cf)
	r.Parent = parent
	local hum = r:FindFirstChildOfClass("Humanoid")
	local anim = r:FindFirstChild("Idle", true)
	if hum and anim and anim:IsA("Animation") then
		local animator = hum:FindFirstChildOfClass("Animator") or Instance.new("Animator", hum)
		pcall(function() local tr = animator:LoadAnimation(anim); tr.Looped = true; tr:Play() end)
	end
	return r
end

-- the shell every room shares: floor, four solid walls, ceiling with light panels, the entrance on the
-- south wall (a blacked-out doorway with the glowing exit ring in front of it)
local function shell(name, origin, style)
	local m = Instance.new("Model"); m.Name = name
	local o = CFrame.new(origin)
	part(m, {Name = "Floor", Size = Vector3.new(W, 1, D), CFrame = o * CFrame.new(0, -0.5, 0), Color = style.floor, Material = style.floorMat})
	part(m, {Name = "Ceiling", Size = Vector3.new(W, 1, D), CFrame = o * CFrame.new(0, H + 0.5, 0), Color = style.ceiling, Material = M.SmoothPlastic})
	part(m, {Name = "WallN", Size = Vector3.new(W, H, 2), CFrame = o * CFrame.new(0, H / 2, -D / 2 - 1), Color = style.wall, Material = style.wallMat})
	part(m, {Name = "WallE", Size = Vector3.new(2, H, D), CFrame = o * CFrame.new(W / 2 + 1, H / 2, 0), Color = style.wall, Material = style.wallMat})
	part(m, {Name = "WallW", Size = Vector3.new(2, H, D), CFrame = o * CFrame.new(-W / 2 - 1, H / 2, 0), Color = style.wall, Material = style.wallMat})
	-- south wall in three pieces around a 10-wide, 14-high doorway
	part(m, {Name = "WallS1", Size = Vector3.new(W / 2 - 5, H, 2), CFrame = o * CFrame.new(-(W / 4 + 2.5), H / 2, D / 2 + 1), Color = style.wall, Material = style.wallMat})
	part(m, {Name = "WallS2", Size = Vector3.new(W / 2 - 5, H, 2), CFrame = o * CFrame.new(W / 4 + 2.5, H / 2, D / 2 + 1), Color = style.wall, Material = style.wallMat})
	part(m, {Name = "WallS3", Size = Vector3.new(10, H - 14, 2), CFrame = o * CFrame.new(0, 14 + (H - 14) / 2, D / 2 + 1), Color = style.wall, Material = style.wallMat})
	part(m, {Name = "Doorway", Size = Vector3.new(10, 14, 1), CFrame = o * CFrame.new(0, 7, D / 2 + 1.6), Color = C(6, 6, 10), Material = M.SmoothPlastic})
	-- wainscot band and skirting so the walls aren't flat
	for _, s in ipairs({{"N", CFrame.new(0, 2, -D / 2 + 0.1), Vector3.new(W, 4, 0.4)}, {"E", CFrame.new(W / 2 - 0.1, 2, 0), Vector3.new(0.4, 4, D)}, {"W", CFrame.new(-W / 2 + 0.1, 2, 0), Vector3.new(0.4, 4, D)}}) do
		part(m, {Name = "Wainscot" .. s[1], Size = s[3], CFrame = o * s[2], Color = style.trim, Material = M.Wood, CanCollide = false})
	end
	-- ceiling light panels
	for x = -W / 2 + 14, W / 2 - 14, 16 do
		for z = -D / 2 + 12, D / 2 - 12, 18 do
			local p = part(m, {Name = "LightPanel", Size = Vector3.new(8, 0.3, 4), CFrame = o * CFrame.new(x, H - 0.1, z), Color = C(255, 250, 235), Material = M.Neon, CanCollide = false})
			light(p, C(255, 244, 225), 30, 0.55)
		end
	end
	-- the exit ring on the floor just inside the door
	local ring = part(m, {Name = "ExitRing", Shape = Enum.PartType.Cylinder, Size = Vector3.new(0.3, 9, 9), CFrame = o * CFrame.new(0, 0.15, D / 2 - 4) * CFrame.Angles(0, 0, math.pi / 2), Color = style.accent, Material = M.Neon, CanCollide = false})
	light(ring, style.accent, 14, 1.5)
	local mat = part(m, {Name = "DoorMat", Size = Vector3.new(14, 0.2, 8), CFrame = o * CFrame.new(0, 0.1, D / 2 - 4), Color = style.mat, Material = M.Fabric, CanCollide = false})
	mat.Transparency = 0
	return m, o, ring
end

local function plant(m, cf)
	part(m, {Name = "Pot", Shape = Enum.PartType.Cylinder, Size = Vector3.new(3, 3.4, 3.4), CFrame = cf * CFrame.new(0, 1.5, 0) * CFrame.Angles(0, 0, math.pi / 2), Color = C(214, 196, 170), Material = M.SmoothPlastic})
	for i = 0, 4 do
		local a = i * math.pi * 2 / 5
		part(m, {Name = "Leaf", Size = Vector3.new(1, 5.5, 2.4), CFrame = cf * CFrame.new(math.cos(a) * 0.8, 5, math.sin(a) * 0.8) * CFrame.Angles(0, -a, 0.35), Color = C(70, 160, 90), Material = M.Grass, CanCollide = false})
	end
end

local function bench(m, cf, color)
	part(m, {Name = "Bench", Size = Vector3.new(10, 1, 3), CFrame = cf * CFrame.new(0, 2, 0), Color = color, Material = M.SmoothPlastic})
	part(m, {Name = "BenchBack", Size = Vector3.new(10, 3, 0.6), CFrame = cf * CFrame.new(0, 3.8, 1.3), Color = color, Material = M.SmoothPlastic})
	for _, x in ipairs({-4.2, 4.2}) do
		part(m, {Name = "BenchLeg", Size = Vector3.new(0.6, 1.6, 2.6), CFrame = cf * CFrame.new(x, 0.8, 0), Color = C(70, 70, 80), Material = M.Metal})
	end
end

local function buildBay(origin)
	local style = {floor = C(236, 240, 246), floorMat = M.Marble, ceiling = C(250, 250, 252), wall = C(246, 236, 232), wallMat = M.SmoothPlastic,
		trim = C(220, 110, 90), accent = C(255, 140, 80), mat = C(200, 70, 70)}
	local m, o, ring = shell("RecoveryBay", origin, style)
	-- red cross floor inlay in the middle of the hall
	part(m, {Name = "Inlay", Size = Vector3.new(16, 0.05, 5), CFrame = o * CFrame.new(0, 0.03, 4), Color = C(230, 90, 80), Material = M.SmoothPlastic, CanCollide = false})
	part(m, {Name = "Inlay", Size = Vector3.new(5, 0.05, 16), CFrame = o * CFrame.new(0, 0.03, 4), Color = C(230, 90, 80), Material = M.SmoothPlastic, CanCollide = false})
	-- the curved front counter across the north end
	local counterZ = -D / 2 + 14
	for i = -3, 3 do
		local a = i * 0.16
		part(m, {Name = "Counter", Size = Vector3.new(6.4, 3, 3), CFrame = o * CFrame.new(math.sin(a) * 26, 1.5, counterZ + (1 - math.cos(a)) * 26) * CFrame.Angles(0, -a, 0), Color = C(250, 250, 252), Material = M.SmoothPlastic})
		part(m, {Name = "CounterTop", Size = Vector3.new(6.6, 0.4, 3.6), CFrame = o * CFrame.new(math.sin(a) * 26, 3.2, counterZ + (1 - math.cos(a)) * 26) * CFrame.Angles(0, -a, 0), Color = C(230, 100, 90), Material = M.SmoothPlastic})
	end
	local desk = part(m, {Name = "HealDesk", Size = Vector3.new(8, 0.2, 3), CFrame = o * CFrame.new(0, 3.5, counterZ), Transparency = 1, CanCollide = false})
	-- the healing machine behind the counter: six glowing pod cradles
	local machine = part(m, {Name = "HealMachine", Size = Vector3.new(16, 8, 4), CFrame = o * CFrame.new(0, 4, -D / 2 + 4), Color = C(200, 206, 220), Material = M.Metal})
	part(m, {Name = "Screen", Size = Vector3.new(12, 5, 0.3), CFrame = o * CFrame.new(0, 13, -D / 2 + 0.3), Color = C(40, 200, 180), Material = M.Neon})
	sign(m.Screen, Enum.NormalId.Back, "RECOVERY BAY", C(255, 255, 255))
	m.Screen.Name = "BayScreen"
	for i = 0, 5 do
		local slot = part(m, {Name = "PodSlot", Shape = Enum.PartType.Ball, Size = Vector3.new(2, 2, 2), CFrame = o * CFrame.new(-6.25 + i * 2.5, 8.6, -D / 2 + 4), Color = C(255, 120, 120), Material = M.Neon, CanCollide = false})
		light(slot, C(255, 150, 140), 6, 0.6)
	end
	-- waiting area: benches, plants, a water cooler, posters
	bench(m, o * CFrame.new(-W / 2 + 10, 0, 10) * CFrame.Angles(0, math.pi / 2, 0), C(230, 110, 100))
	bench(m, o * CFrame.new(-W / 2 + 10, 0, -4) * CFrame.Angles(0, math.pi / 2, 0), C(230, 110, 100))
	bench(m, o * CFrame.new(W / 2 - 10, 0, 10) * CFrame.Angles(0, -math.pi / 2, 0), C(230, 110, 100))
	bench(m, o * CFrame.new(W / 2 - 10, 0, -4) * CFrame.Angles(0, -math.pi / 2, 0), C(230, 110, 100))
	for _, p in ipairs({{-W / 2 + 4, -D / 2 + 4}, {W / 2 - 4, -D / 2 + 4}, {-W / 2 + 4, D / 2 - 4}, {W / 2 - 4, D / 2 - 4}, {-12, D / 2 - 4}, {12, D / 2 - 4}}) do
		plant(m, o * CFrame.new(p[1], 0, p[2]))
	end
	part(m, {Name = "Cooler", Size = Vector3.new(2.4, 5, 2.4), CFrame = o * CFrame.new(W / 2 - 4, 2.5, 22), Color = C(240, 240, 245), Material = M.SmoothPlastic})
	part(m, {Name = "CoolerJug", Shape = Enum.PartType.Cylinder, Size = Vector3.new(2.4, 2, 2), CFrame = o * CFrame.new(W / 2 - 4, 6.2, 22) * CFrame.Angles(0, 0, math.pi / 2), Color = C(120, 200, 255), Material = M.Glass, Transparency = 0.3})
	for i, txt in ipairs({"Rest is part of training.", "Pods in, worries out!", "Every Alienmon deserves a soft landing."}) do
		local p = part(m, {Name = "Poster", Size = Vector3.new(0.2, 6, 9), CFrame = o * CFrame.new(-W / 2 + 0.2, 10, -18 + i * 13), Color = C(255, 236, 214), Material = M.SmoothPlastic, CanCollide = false})
		sign(p, Enum.NormalId.Right, txt, C(170, 60, 50), C(255, 236, 214))
	end
	local nurse = staff(m, "s_technician", o * CFrame.new(0, 3.6, counterZ - 3.2) * CFrame.Angles(0, 0, 0))
	m.Parent = workspace:FindFirstChild("Interiors")
	return {model = m, spawn = o * CFrame.new(0, 3, D / 2 - 12), ring = ring, desk = desk}
end

local function buildShop(origin)
	local style = {floor = C(212, 186, 150), floorMat = M.WoodPlanks, ceiling = C(244, 240, 232), wall = C(226, 240, 244), wallMat = M.SmoothPlastic,
		trim = C(80, 150, 170), accent = C(95, 242, 255), mat = C(40, 110, 140)}
	local m, o, ring = shell("SupplyShop", origin, style)
	-- shelving aisles down the west half, a fridge wall on the east, the counter at the north end
	local goods = {C(255, 120, 120), C(120, 200, 255), C(255, 210, 90), C(150, 230, 140), C(220, 150, 255), C(255, 170, 110)}
	for a = 0, 2 do
		local x = -W / 2 + 8 + a * 10
		for side = -1, 1, 2 do
			local shelf = o * CFrame.new(x + side * 1.6, 0, 4)
			part(m, {Name = "Shelf", Size = Vector3.new(2.6, 9, 26), CFrame = shelf * CFrame.new(0, 4.5, 0), Color = C(245, 245, 248), Material = M.SmoothPlastic})
			for level = 0, 2 do
				for k = 0, 7 do
					part(m, {Name = "Goods", Size = Vector3.new(0.8, 1.6, 2), CFrame = shelf * CFrame.new(side * 1.5, 2.4 + level * 2.8, -10.5 + k * 3), Color = goods[(a + level + k) % #goods + 1], Material = M.SmoothPlastic, CanCollide = false})
				end
			end
		end
	end
	for i = 0, 3 do
		local f = part(m, {Name = "Fridge", Size = Vector3.new(3, 11, 7), CFrame = o * CFrame.new(W / 2 - 2.5, 5.5, -10 + i * 7.5), Color = C(200, 230, 240), Material = M.Glass, Transparency = 0.25})
		light(f, C(200, 240, 255), 8, 0.6)
		for k = 0, 3 do
			part(m, {Name = "Bottles", Size = Vector3.new(1, 1.8, 5.6), CFrame = o * CFrame.new(W / 2 - 3, 2 + k * 2.4, -10 + i * 7.5), Color = goods[(i + k) % #goods + 1], Material = M.Neon, CanCollide = false})
		end
	end
	local counterZ = -D / 2 + 12
	part(m, {Name = "Counter", Size = Vector3.new(30, 3, 4), CFrame = o * CFrame.new(10, 1.5, counterZ), Color = C(80, 150, 170), Material = M.SmoothPlastic})
	part(m, {Name = "CounterTop", Size = Vector3.new(30.4, 0.4, 4.4), CFrame = o * CFrame.new(10, 3.2, counterZ), Color = C(250, 250, 250), Material = M.Marble})
	part(m, {Name = "Register", Size = Vector3.new(2.4, 1.6, 2), CFrame = o * CFrame.new(4, 4.2, counterZ), Color = C(40, 44, 60), Material = M.Metal})
	local desk = part(m, {Name = "ShopDesk", Size = Vector3.new(8, 0.2, 3), CFrame = o * CFrame.new(10, 3.5, counterZ), Transparency = 1, CanCollide = false})
	local board = part(m, {Name = "ShopSign", Size = Vector3.new(20, 4, 0.4), CFrame = o * CFrame.new(10, 15, -D / 2 + 0.3), Color = C(27, 20, 36), Material = M.SmoothPlastic})
	sign(board, Enum.NormalId.Back, "SUPPLY", C(95, 242, 255))
	light(board, C(95, 242, 255), 16, 1)
	-- display stand of capture pods by the door, crates and plants
	part(m, {Name = "PodStand", Shape = Enum.PartType.Cylinder, Size = Vector3.new(3, 8, 8), CFrame = o * CFrame.new(14, 1.5, 14) * CFrame.Angles(0, 0, math.pi / 2), Color = C(80, 150, 170), Material = M.SmoothPlastic})
	for i = 0, 5 do
		local a = i * math.pi / 3
		part(m, {Name = "Pod", Shape = Enum.PartType.Ball, Size = Vector3.new(1.6, 1.6, 1.6), CFrame = o * CFrame.new(14 + math.cos(a) * 2.6, 3.8, 14 + math.sin(a) * 2.6), Color = C(95, 242, 255), Material = M.Neon, CanCollide = false})
	end
	for i = 0, 2 do
		part(m, {Name = "Crate", Size = Vector3.new(4, 4, 4), CFrame = o * CFrame.new(W / 2 - 6 - i * 4.4, 2, D / 2 - 6) * CFrame.Angles(0, i * 0.3, 0), Color = C(170, 130, 90), Material = M.WoodPlanks})
	end
	for _, p in ipairs({{-W / 2 + 4, D / 2 - 4}, {-12, D / 2 - 4}, {12, D / 2 - 4}, {-W / 2 + 4, -D / 2 + 4}}) do
		plant(m, o * CFrame.new(p[1], 0, p[2]))
	end
	staff(m, "s_coach", o * CFrame.new(10, 3.6, counterZ - 3.4))
	m.Parent = workspace:FindFirstChild("Interiors")
	return {model = m, spawn = o * CFrame.new(0, 3, D / 2 - 12), ring = ring, desk = desk}
end

local function prompt(parent, action, object, dist, fn)
	local p = Instance.new("ProximityPrompt")
	p.ActionText = action; p.ObjectText = object; p.HoldDuration = 0
	p.MaxActivationDistance = dist; p.RequiresLineOfSight = false
	p.Parent = parent
	p.Triggered:Connect(fn)
	return p
end

function Interiors.leave(player)
	local char = player.Character
	local to = back[player]
	if not (char and to) then return end
	back[player] = nil
	char:PivotTo(to)
	player:SetAttribute("Indoors", nil)
end

function Interiors.enter(player, kind, door)
	local room = rooms[kind]
	local char = player.Character
	if not (room and char) then return end
	back[player] = door.CFrame * CFrame.new(0, 0, 7) + Vector3.new(0, 2, 0)
	-- face out of the door, away from the building
	back[player] = CFrame.lookAt(back[player].Position, back[player].Position + (back[player].Position - door.Position) * Vector3.new(1, 0, 1))
	char:PivotTo(room.spawn)
	player:SetAttribute("Indoors", kind)
end

function Interiors.isIndoors(player) return back[player] ~= nil end

function Interiors.init(d)
	deps = d
	local folder = workspace:FindFirstChild("Interiors") or Instance.new("Folder")
	folder.Name = "Interiors"; folder.Parent = workspace
	folder:ClearAllChildren()
	rooms.heal = buildBay(Vector3.new(-6000, 2600, -6000))
	rooms.shop = buildShop(Vector3.new(-6000, 2600, -5800))
	prompt(rooms.heal.desk, "Heal team", "Recovery Bay", 14, function(player)
		if deps.isBusy(player) then return end
		deps.healAll(player)
		deps.notice(player, {"We'll take your Alienmon for a moment...", "Your Alienmon were healed. They're good as new!"})
	end)
	prompt(rooms.shop.desk, "Shop", "Supply", 14, function(player)
		if deps.isBusy(player) then return end
		deps.openShop(player)
	end)
	for _, r in pairs(rooms) do
		prompt(r.ring, "Leave", "Outside", 12, function(player) Interiors.leave(player) end)
		r.ring.Touched:Connect(function(hit)
			local player = Players:GetPlayerFromCharacter(hit.Parent)
			-- the ring only sends you out once you have walked away from it and come back
			if player and back[player] and player:GetAttribute("IndoorsReady") then Interiors.leave(player) end
		end)
	end
	-- arm the exit ring a moment after arriving, so stepping in on the ring doesn't throw you back out
	game:GetService("RunService").Heartbeat:Connect(function()
		for _, player in ipairs(Players:GetPlayers()) do
			local kind = player:GetAttribute("Indoors")
			local char = player.Character
			local root = char and char:FindFirstChild("HumanoidRootPart")
			if kind and root then
				local far = (root.Position - rooms[kind].ring.Position).Magnitude > 9
				if far and not player:GetAttribute("IndoorsReady") then player:SetAttribute("IndoorsReady", true) end
			elseif player:GetAttribute("IndoorsReady") then
				player:SetAttribute("IndoorsReady", nil)
			end
		end
	end)
	Players.PlayerRemoving:Connect(function(player) back[player] = nil end)
	-- Studio-only test hook: ServerStorage.InteriorDebug:Invoke(player, "heal"|"shop", door) or (player, "leave")
	if game:GetService("RunService"):IsStudio() then
		local bf = Instance.new("BindableFunction"); bf.Name = "InteriorDebug"; bf.Parent = game:GetService("ServerStorage")
		bf.OnInvoke = function(player, kind, door)
			if kind == "leave" then Interiors.leave(player) else Interiors.enter(player, kind, door) end
			return "ok"
		end
	end
end

return Interiors
