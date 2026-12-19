-- 3D battle staging, client-side only (every player sees their own battle).
-- The battle plays out where it started: Rook stays put, his partner steps out beside him, the wild
-- Alienmon appears ahead, and the camera frames both. Models come from ReplicatedStorage.MonModels
-- (one Model per species, PrimaryPart set, facing -Z); anything missing gets a glowing stand-in.
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local TweenService = game:GetService("TweenService")
local RunService = game:GetService("RunService")

local TypeChart = require(ReplicatedStorage:WaitForChild("Shared"):WaitForChild("TypeChart"))

local Stage = {}
local player = Players.LocalPlayer
local camera = workspace.CurrentCamera

local folder = nil
local slots = {} -- player / foe -> {model, base CFrame, species}
local bobConn = nil
local savedCamType = nil
local anchor = nil -- CFrame the stage is built around
local faded = {} -- parts made see-through because they stood between the camera and the battle

-- fetch every creature mesh and texture up front so a wild Alienmon never pops in blank
task.spawn(function()
	local lib = ReplicatedStorage:WaitForChild("MonModels", 30)
	if lib then pcall(function() game:GetService("ContentProvider"):PreloadAsync(lib:GetDescendants()) end) end
end)

local TARGET_HEIGHT = 5.5
local savedWalk = nil

local function groundAt(pos, ignore)
	local rp = RaycastParams.new()
	rp.FilterType = Enum.RaycastFilterType.Exclude
	rp.FilterDescendantsInstances = ignore
	local hit = workspace:Raycast(pos + Vector3.new(0, 25, 0), Vector3.new(0, -80, 0), rp)
	return hit and hit.Position.Y or pos.Y
end

local function standIn(species, types)
	local m = Instance.new("Model")
	local p = Instance.new("Part")
	p.Shape = Enum.PartType.Ball; p.Size = Vector3.new(4, 4, 4); p.Material = Enum.Material.Neon
	p.Color = TypeChart.color(types and types[1] or "None"); p.Anchored = true; p.CanCollide = false
	p.Name = "Body"; p.Parent = m
	local bg = Instance.new("BillboardGui"); bg.Size = UDim2.fromOffset(160, 36); bg.StudsOffset = Vector3.new(0, 3.4, 0); bg.Parent = p
	local t = Instance.new("TextLabel"); t.Size = UDim2.fromScale(1, 1); t.BackgroundTransparency = 1; t.Text = species
	t.Font = Enum.Font.FredokaOne; t.TextScaled = true; t.TextColor3 = Color3.new(1, 1, 1); t.TextStrokeTransparency = 0.2; t.Parent = bg
	m.PrimaryPart = p
	return m
end

local function makeModel(species, types)
	local lib = ReplicatedStorage:FindFirstChild("MonModels")
	local src = lib and lib:FindFirstChild(species)
	local m
	if src then
		m = src:Clone()
	else
		m = standIn(species, types)
	end
	for _, d in ipairs(m:GetDescendants()) do
		if d:IsA("BasePart") then d.Anchored = true; d.CanCollide = false; d.CanQuery = false; d.CastShadow = true end
	end
	-- normalise height so every creature reads clearly next to Rook
	local _, size = m:GetBoundingBox()
	local scale = m:GetAttribute("BattleScale") or (TARGET_HEIGHT / math.max(size.Y, 0.1))
	if math.abs(scale - 1) > 0.02 then m:ScaleTo(m:GetScale() * scale) end
	m.Name = "Stage_" .. species
	return m
end

local function place(slot, species, types, cf)
	local old = slots[slot]
	if old and old.model then old.model:Destroy() end
	local m = makeModel(species, types)
	local _, size = m:GetBoundingBox()
	local y = groundAt(cf.Position, {folder, player.Character})
	local base = CFrame.new(cf.Position.X, y + size.Y / 2, cf.Position.Z) * (cf - cf.Position)
	m:PivotTo(base)
	m.Parent = folder
	slots[slot] = {model = m, base = base, species = species, t0 = os.clock() + math.random()}
	-- pop in
	local s0 = m:GetScale()
	m:ScaleTo(s0 * 0.2)
	local steps = 8
	task.spawn(function()
		for i = 1, steps do
			if not m.Parent then return end
			m:ScaleTo(s0 * (0.2 + 0.8 * i / steps))
			m:PivotTo(base)
			task.wait(0.025)
		end
	end)
	return m
end

function Stage.start(view)
	Stage.stop()
	local char = player.Character
	local root = char and char:FindFirstChild("HumanoidRootPart")
	if not root then return end
	folder = Instance.new("Folder"); folder.Name = "BattleStage"; folder.Parent = workspace
	local hum = char:FindFirstChildOfClass("Humanoid")
	if hum then savedWalk = hum.WalkSpeed; hum.WalkSpeed = 0; hum.JumpPower = 0 end
	local look = root.CFrame.LookVector * Vector3.new(1, 0, 1)
	if look.Magnitude < 0.1 then look = Vector3.new(0, 0, -1) end
	look = look.Unit
	-- face the most open direction so cliffs and houses never hide the wild Alienmon
	local rp = RaycastParams.new()
	rp.FilterType = Enum.RaycastFilterType.Exclude
	rp.FilterDescendantsInstances = {char, folder}
	rp.IgnoreWater = true
	local best, bestScore = look, -1
	for k = 0, 11 do
		local dir = (CFrame.Angles(0, k * math.pi / 6, 0) * CFrame.new(Vector3.zero, look)).LookVector
		local clear = 0
		for _, h in ipairs({2, 5}) do
			local hit = workspace:Raycast(root.Position + Vector3.new(0, h, 0), dir * 28, rp)
			clear += hit and (hit.Position - root.Position).Magnitude or 28
		end
		-- the camera sits behind and to the right; it needs room too
		local back = workspace:Raycast(root.Position + Vector3.new(0, 6, 0), (-dir * 9) + (dir:Cross(Vector3.yAxis) * 7), rp)
		if not back then clear += 6 end
		local score = clear - k % 6 * 0.01 -- prefer the way Rook already faces on ties
		if score > bestScore then best, bestScore = dir, score end
	end
	look = best
	root.CFrame = CFrame.lookAt(root.Position, root.Position + look)
	anchor = CFrame.lookAt(root.Position, root.Position + look)
	local foeCF = anchor * CFrame.new(0, 0, -20)
	local myCF = anchor * CFrame.new(-4.5, 0, -5)
	place("foe", view.foe.species, view.foe.types, CFrame.lookAt(foeCF.Position, myCF.Position))
	place("player", view.player.species, view.player.types, CFrame.lookAt(myCF.Position, foeCF.Position))
	-- camera behind and to the right of Rook, looking down the battle line
	savedCamType = camera.CameraType
	camera.CameraType = Enum.CameraType.Scriptable
	-- camera: behind Rook's right shoulder by default; if rock or a wall blocks the view of the
	-- battle line from there, try the other shoulder, then higher and further back
	local focus = (anchor * CFrame.new(-1, 2.5, -13)).Position
	local camRp = RaycastParams.new()
	camRp.FilterType = Enum.RaycastFilterType.Exclude
	camRp.FilterDescendantsInstances = {char, folder}
	camRp.IgnoreWater = true
	local roomOp = OverlapParams.new()
	roomOp.FilterType = Enum.RaycastFilterType.Exclude
	roomOp.FilterDescendantsInstances = {char, folder}
	local function clearFrom(pos)
		-- a ray that starts inside a roof never hits it, so first make sure the spot itself is open air
		if #workspace:GetPartBoundsInRadius(pos, 2.5, roomOp) > 0 then return false end
		for _, target in ipairs({focus, (anchor * CFrame.new(-4.5, 2, -5)).Position, root.Position + Vector3.new(0, 1.5, 0)}) do
			local d = target - pos
			if workspace:Raycast(pos, d * 0.95, camRp) or workspace:Raycast(target, -d * 0.95, camRp) then return false end
		end
		return true
	end
	local camPos
	for _, off in ipairs({Vector3.new(7, 7.5, 9), Vector3.new(-9, 7.5, 7), Vector3.new(2, 10, 11), Vector3.new(5, 6, 4), Vector3.new(-6, 6, 3),
		Vector3.new(4, 13, 5), Vector3.new(0, 16, 2)}) do
		local c = (anchor * CFrame.new(off)).Position
		if clearFrom(c) then camPos = c break end
	end
	camPos = camPos or (anchor * CFrame.new(0, 16, 2)).Position -- straight overhead always sees the line
	TweenService:Create(camera, TweenInfo.new(0.6, Enum.EasingStyle.Quad), {CFrame = CFrame.lookAt(camPos, focus)}):Play()
	-- whatever still stands between the camera and the battle (a roof edge, a lamp post) fades out
	-- for this player only until the battle ends; checked again every half second in case more of
	-- the town streams in after the battle starts
	local targets = {foeCF.Position + Vector3.new(0, 1.5, 0), foeCF.Position + Vector3.new(0, 4, 0),
		myCF.Position + Vector3.new(0, 2, 0), myCF.Position + Vector3.new(0, 4.5, 0), root.Position + Vector3.new(0, 1, 0), focus}
	local myFolder = folder
	local function refade()
		local fadeRp = RaycastParams.new()
		fadeRp.FilterType = Enum.RaycastFilterType.Exclude
		fadeRp.IgnoreWater = true
		local from = camera.CFrame.Position
		for _, target in ipairs(targets) do
			local skip = {char, myFolder}
			for _ = 1, 8 do
				fadeRp.FilterDescendantsInstances = skip
				-- cast from the creature back to the camera: that also finds a roof the camera sits inside
				local hit = workspace:Raycast(target, from - target, fadeRp)
				if not hit or hit.Instance:IsA("Terrain") or not hit.Instance:IsA("BasePart") then break end
				local part = hit.Instance
				if faded[part] == nil then faded[part] = part.LocalTransparencyModifier end
				part.LocalTransparencyModifier = 0.85
				table.insert(skip, part)
			end
		end
	end
	task.spawn(function()
		task.wait(0.65) -- once the camera has swung into place
		while folder == myFolder and myFolder.Parent do
			refade()
			task.wait(0.5)
		end
	end)
	-- idle: gentle bob and breathe
	bobConn = RunService.RenderStepped:Connect(function()
		for _, s in pairs(slots) do
			if s.model and s.model.Parent and not s.busy then
				local t = os.clock() - s.t0
				s.model:PivotTo(s.base * CFrame.new(0, math.abs(math.sin(t * 2.2)) * 0.35, 0) * CFrame.Angles(0, math.sin(t * 0.9) * 0.06, 0))
			end
		end
	end)
end

-- keep the stage in step with the latest view (swaps, next trainer Alienmon, evolutions)
function Stage.sync(view)
	if not folder then return end
	local mine, foe = slots.player, slots.foe
	-- a fainted Alienmon stays down until something new comes out
	if mine and mine.species ~= view.player.species and view.player.hp > 0 then place("player", view.player.species, view.player.types, mine.base) end
	if foe and foe.species ~= view.foe.species and view.foe.hp > 0 then place("foe", view.foe.species, view.foe.types, foe.base) end
end

local function flash(model, color)
	local h = Instance.new("Highlight")
	h.FillColor = color; h.FillTransparency = 0.35; h.OutlineTransparency = 1; h.DepthMode = Enum.HighlightDepthMode.Occluded
	h.Parent = model
	task.delay(0.22, function() h:Destroy() end)
end

local function lunge(attacker, target, special)
	if not attacker or not target then return end
	attacker.busy = true
	local from = attacker.base
	local dir = (target.base.Position - from.Position) * Vector3.new(1, 0, 1)
	local dist = special and 2 or math.min(dir.Magnitude - 4, 10)
	local to = from + dir.Unit * dist
	for i = 1, 6 do attacker.model:PivotTo(from:Lerp(to, i / 6) * CFrame.new(0, math.sin(i / 6 * math.pi) * 1.2, 0)); task.wait(0.02) end
	if special then -- projectile for ranged moves
		local orb = Instance.new("Part"); orb.Shape = Enum.PartType.Ball; orb.Size = Vector3.new(1.4, 1.4, 1.4)
		orb.Material = Enum.Material.Neon; orb.Color = special; orb.Anchored = true; orb.CanCollide = false; orb.Parent = folder
		local a, b = attacker.base.Position + Vector3.new(0, 2, 0), target.base.Position + Vector3.new(0, 1.5, 0)
		for i = 1, 10 do orb.Position = a:Lerp(b, i / 10); task.wait(0.02) end
		orb:Destroy()
	end
	for i = 5, 0, -1 do attacker.model:PivotTo(from:Lerp(to, i / 6)); task.wait(0.02) end
	attacker.busy = false
end

local function shake(s, color)
	if not s then return end
	s.busy = true
	flash(s.model, color or Color3.fromRGB(255, 70, 70))
	for i = 1, 8 do s.model:PivotTo(s.base * CFrame.new((i % 2 == 0) and 0.6 or -0.6, 0, 0)); task.wait(0.03) end
	s.model:PivotTo(s.base)
	s.busy = false
end

-- events come from the server's turn result (BattleEngine)
function Stage.play(events, moveTypes)
	if not folder then return end
	for _, e in ipairs(events) do
		if e.kind == "hit" then
			local attacker = e.target == "foe" and slots.player or slots.foe
			local target = e.target == "foe" and slots.foe or slots.player
			local mt = moveTypes and moveTypes[e.move]
			local ranged = mt and not TypeChart.PHYS[mt] and TypeChart.color(mt) or nil
			lunge(attacker, target, ranged)
			shake(target, (e.eff or 1) > 1 and Color3.fromRGB(255, 220, 60) or nil)
		elseif e.kind == "beam" then
			local foe = slots.foe
			local char = player.Character
			if foe and char and char:FindFirstChild("HumanoidRootPart") then
				local a = char.HumanoidRootPart.Position + Vector3.new(0, 1.5, 0)
				local b = foe.base.Position
				local beam = Instance.new("Part"); beam.Anchored = true; beam.CanCollide = false; beam.Material = Enum.Material.Neon
				beam.Color = Color3.fromRGB(95, 242, 255); beam.Transparency = 0.2
				beam.Size = Vector3.new(0.5, 0.5, (b - a).Magnitude); beam.CFrame = CFrame.lookAt(a:Lerp(b, 0.5), b); beam.Parent = folder
				foe.busy = true
				if e.ok then
					local s0 = foe.model:GetScale()
					for i = 1, 12 do foe.model:ScaleTo(s0 * (1 - i / 13)); foe.model:PivotTo(foe.base:Lerp(CFrame.new(a), i / 14)); task.wait(0.03) end
					foe.model.Parent = nil
				else
					flash(foe.model, Color3.fromRGB(95, 242, 255))
					task.wait(0.4)
					foe.busy = false
				end
				beam:Destroy()
			end
		elseif e.kind == "faint" then
			local s = slots[e.who]
			if s then
				s.busy = true
				for i = 1, 10 do s.model:PivotTo(s.base * CFrame.new(0, -i * 0.5, 0) * CFrame.Angles(0, 0, i * 0.08)); task.wait(0.03) end
				s.model.Parent = nil
				s.species = "__fainted" -- whatever comes out next gets placed fresh
			end
		end
	end
end

function Stage.stop()
	if bobConn then bobConn:Disconnect(); bobConn = nil end
	if folder then folder:Destroy(); folder = nil end
	slots = {}
	for part, v in pairs(faded) do if part.Parent then part.LocalTransparencyModifier = v end end
	faded = {}
	local char = player.Character
	local hum0 = char and char:FindFirstChildOfClass("Humanoid")
	if hum0 and savedWalk then hum0.WalkSpeed = savedWalk; hum0.JumpPower = 50; savedWalk = nil end
	if savedCamType then
		camera.CameraType = Enum.CameraType.Custom
		local char = player.Character
		local hum = char and char:FindFirstChildOfClass("Humanoid")
		if hum then camera.CameraSubject = hum end
		savedCamType = nil
	end
end

return Stage
