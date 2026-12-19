-- Story on the client: the cast of your chapter, the objective bar with its compass arrow, night and
-- day, Zib at Rook's shoulder, and the cutscene player (letterbox, speaker name, tap to advance, camera
-- cuts, recorded voice). The server (StoryService) decides what happens; this only shows it.
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local TweenService = game:GetService("TweenService")
local RunService = game:GetService("RunService")
local Lighting = game:GetService("Lighting")

local player = Players.LocalPlayer
local camera = workspace.CurrentCamera
local Shared = ReplicatedStorage:WaitForChild("Shared")
local Story = require(Shared.Data.StoryDustara)
local World = require(Shared.World)
local Remotes = ReplicatedStorage:WaitForChild("Remotes")
local Voice = require(script.Parent:WaitForChild("Voice"))

local INK = Color3.fromRGB(27, 20, 36)
local PAPER = Color3.fromRGB(248, 244, 255)
local LIME = Color3.fromRGB(200, 240, 106)
local FONT = Enum.Font.FredokaOne

local state = {step = nil, ctx = {}, flags = {}}
local ACTOR = {}
for _, a in ipairs(Story.actors) do ACTOR[a.id] = a end

local function new(class, props, children)
	local o = Instance.new(class)
	for k, v in pairs(props or {}) do if k ~= "Parent" then o[k] = v end end
	for _, c in ipairs(children or {}) do c.Parent = o end
	if props and props.Parent then o.Parent = props.Parent end
	return o
end
local function corner(r) return new("UICorner", {CornerRadius = UDim.new(0, r or 14)}) end

local gui = new("ScreenGui", {Name = "StoryUI", ResetOnSpawn = false, IgnoreGuiInset = true, DisplayOrder = 5, Parent = player:WaitForChild("PlayerGui")})
new("UIScale", {Parent = gui})
local function rescale()
	local v = camera.ViewportSize
	gui.UIScale.Scale = math.clamp(math.min(v.X / 1280, v.Y / 800), 0.55, 1.4)
end
camera:GetPropertyChangedSignal("ViewportSize"):Connect(rescale); rescale()

-- ---------- objective bar ----------
local obj = new("Frame", {Name = "Objective", AnchorPoint = Vector2.new(0.5, 0), Position = UDim2.new(0.5, 0, 0, 14), Size = UDim2.fromOffset(620, 54),
	BackgroundColor3 = Color3.fromRGB(10, 20, 30), BackgroundTransparency = 0.25, Visible = false, Parent = gui},
	{corner(16), new("UIStroke", {Color = LIME, Transparency = 0.4, Thickness = 2})})
local arrow = new("TextLabel", {BackgroundTransparency = 1, Size = UDim2.fromOffset(40, 40), Position = UDim2.fromOffset(10, 7), Text = "▲", Font = FONT,
	TextScaled = true, TextColor3 = LIME, Parent = obj})
local objText = new("TextLabel", {BackgroundTransparency = 1, Size = UDim2.new(1, -130, 1, -8), Position = UDim2.fromOffset(56, 4), Font = FONT, TextScaled = true,
	TextColor3 = Color3.fromRGB(234, 255, 244), TextXAlignment = Enum.TextXAlignment.Left, TextWrapped = true, Parent = obj}, {new("UITextSizeConstraint", {MaxTextSize = 22})})
local objDist = new("TextLabel", {BackgroundTransparency = 1, Size = UDim2.fromOffset(66, 40), Position = UDim2.new(1, -72, 0, 7), Font = FONT, TextScaled = true,
	TextColor3 = Color3.fromRGB(180, 200, 190), Parent = obj}, {new("UITextSizeConstraint", {MaxTextSize = 20})})

-- a marker floating over the objective in the world
local marker = new("Part", {Name = "ObjectiveMarker", Anchored = true, CanCollide = false, CanQuery = false, CanTouch = false, Transparency = 1, Size = Vector3.new(1, 1, 1)})
local markerGui = new("BillboardGui", {Size = UDim2.fromOffset(60, 60), AlwaysOnTop = true, LightInfluence = 0, Parent = marker},
	{new("TextLabel", {BackgroundTransparency = 1, Size = UDim2.fromScale(1, 1), Text = "▼", Font = FONT, TextScaled = true, TextColor3 = LIME, TextStrokeTransparency = 0.3})})

RunService.RenderStepped:Connect(function(dt)
	local root = player.Character and player.Character:FindFirstChild("HumanoidRootPart")
	if not state.target or not root or not gui.Enabled then marker.Parent = nil; return end
	-- inside a Recovery Bay or Supply room the distance and arrow mean nothing until you step out
	if player:GetAttribute("Indoors") then objDist.Text = ""; arrow.Rotation = 0; marker.Parent = nil; return end
	local to = (state.target - root.Position) * Vector3.new(1, 0, 1)
	objDist.Text = math.floor(to.Magnitude / World.SCALE) .. " m"
	local look = camera.CFrame.LookVector * Vector3.new(1, 0, 1)
	if to.Magnitude > 0.1 and look.Magnitude > 0.01 then
		local a = math.atan2(to.Unit:Cross(look.Unit).Y, to.Unit:Dot(look.Unit))
		arrow.Rotation = math.deg(a)
	end
	marker.Position = state.target + Vector3.new(0, 14 + math.sin(os.clock() * 3) * 0.8, 0)
	marker.Parent = workspace
end)

-- ---------- night and day ----------
local function setNight(on, fast)
	local goal = on and {ClockTime = 0.5, Brightness = 0.9, OutdoorAmbient = Color3.fromRGB(70, 78, 120)}
		or {ClockTime = 15.5, Brightness = 2.2, OutdoorAmbient = Color3.fromRGB(128, 128, 128)}
	if fast then for k, v in pairs(goal) do Lighting[k] = v end else TweenService:Create(Lighting, TweenInfo.new(2.5), goal):Play() end
end

-- ---------- story actors (your chapter's cast) ----------
local actorFolder = new("Folder", {Name = "StoryActors", Parent = workspace})
local spawned = {} -- id -> model

local HEIGHT = 5.4
local KID = {d014_sheepish_kid = 0.72, d010_bram = 0.72}
local function placeActor(a)
	local rigs = ReplicatedStorage:FindFirstChild("NpcRigs")
	local lib = ReplicatedStorage:FindFirstChild("NpcModels")
	local src = (rigs and rigs:FindFirstChild(a.model)) or (lib and lib:FindFirstChild(a.model))
	local m
	if src then
		m = src:Clone()
		local _, size = m:GetBoundingBox()
		m:ScaleTo(m:GetScale() * HEIGHT * (KID[a.model] or 1) / math.max(size.Y, 0.1))
	else -- not uploaded yet: a plain stand-in so the story still works
		m = new("Model", {}, {new("Part", {Name = "Body", Size = Vector3.new(2, 5.4, 1.2), Color = Color3.fromRGB(230, 200, 150), Anchored = true})})
		m.PrimaryPart = m.Body
	end
	local pos = World.toStuds(a.x, a.z)
	local groundY = World.ground(pos, {actorFolder, player.Character})
	local face = World.toStuds(45, 45, groundY) -- toward the plaza until someone talks to them
	m:PivotTo(CFrame.lookAt(Vector3.new(pos.X, groundY, pos.Z), Vector3.new(face.X, groundY, face.Z)))
	World.standOn(m, groundY)
	for _, d in ipairs(m:GetDescendants()) do if d:IsA("BasePart") then d.Anchored = true; d.CanCollide = false end end
	m.Name = a.id
	local anchor = m.PrimaryPart or m:FindFirstChild("HumanoidRootPart") or m:FindFirstChildWhichIsA("BasePart")
	local prompt = new("ProximityPrompt", {ActionText = "Talk", ObjectText = a.name, HoldDuration = 0, MaxActivationDistance = 14, RequiresLineOfSight = false, Parent = anchor})
	prompt.Triggered:Connect(function() Remotes.StoryTalk:FireServer(a.id) end)
	m.Parent = actorFolder
	-- rigged cast: limbs free, idle breathing (loaded once the model is in the world, or it won't play)
	local hum = m:FindFirstChildOfClass("Humanoid")
	if hum then
		local root = m:FindFirstChild("HumanoidRootPart")
		for _, d in ipairs(m:GetDescendants()) do if d:IsA("BasePart") and d ~= root then d.Anchored = false end end
		local animator = hum:FindFirstChildOfClass("Animator") or Instance.new("Animator", hum)
		local anim = new("Animation", {AnimationId = "rbxassetid://507766388"})
		local ok, track = pcall(function() return animator:LoadAnimation(anim) end)
		if ok and track then track.Looped = true; track:Play() end
	end
	return m
end

local function shows(a, step)
	if a.showAt and not table.find(a.showAt, step) then return false end
	if a.hideAt and table.find(a.hideAt, step) then return false end
	return true
end

local function refreshActors()
	for _, a in ipairs(Story.actors) do
		local want = state.step and shows(a, state.step)
		if want and not spawned[a.id] then spawned[a.id] = placeActor(a)
		elseif not want and spawned[a.id] then spawned[a.id]:Destroy(); spawned[a.id] = nil end
	end
end

-- ---------- Zib: a palm-sized silver saucer that rides at Rook's shoulder ----------
local zib
local function makeZib()
	local m = new("Model", {Name = "Zib"})
	local disc = new("Part", {Name = "Disc", Shape = Enum.PartType.Cylinder, Size = Vector3.new(0.18, 1.1, 1.1), Material = Enum.Material.Metal, Color = Color3.fromRGB(216, 221, 230), Parent = m})
	local body = new("Part", {Name = "Body", Shape = Enum.PartType.Ball, Size = Vector3.new(0.5, 0.5, 0.5), Material = Enum.Material.SmoothPlastic, Color = Color3.fromRGB(238, 242, 248), Parent = m})
	local eye = new("Part", {Name = "Eye", Shape = Enum.PartType.Ball, Size = Vector3.new(0.3, 0.3, 0.3), Material = Enum.Material.Neon, Color = Color3.fromRGB(90, 240, 224), Parent = m})
	local dome = new("Part", {Name = "Dome", Shape = Enum.PartType.Ball, Size = Vector3.new(0.72, 0.72, 0.72), Material = Enum.Material.Glass, Transparency = 0.6, Color = Color3.fromRGB(207, 239, 255), Parent = m})
	for i = 1, 6 do
		new("Part", {Name = "Light" .. i, Shape = Enum.PartType.Ball, Size = Vector3.new(0.12, 0.12, 0.12), Material = Enum.Material.Neon,
			Color = ({Color3.fromRGB(255, 80, 80), Color3.fromRGB(80, 160, 255), Color3.fromRGB(80, 255, 120), Color3.fromRGB(255, 210, 60)})[i % 4 + 1], Parent = m})
	end
	for _, p in ipairs(m:GetChildren()) do p.Anchored = true; p.CanCollide = false; p.CanQuery = false; p.CastShadow = false end
	m.PrimaryPart = disc
	m.Parent = workspace
	return m
end
RunService.RenderStepped:Connect(function()
	if not zib then return end
	local head = player.Character and player.Character:FindFirstChild("Head")
	if not head then return end
	local t = os.clock()
	local base = head.CFrame * CFrame.new(1.6, 1.0 + math.sin(t * 2.4) * 0.15, 0)
	local c = CFrame.new(base.Position)
	zib.Disc.CFrame = c * CFrame.Angles(0, 0, math.pi / 2)
	zib.Body.CFrame = c + Vector3.new(0, 0.18, 0)
	zib.Dome.CFrame = c + Vector3.new(0, 0.12, 0)
	zib.Eye.CFrame = c + head.CFrame.LookVector * 0.18 + Vector3.new(0, 0.22, 0)
	for i = 1, 6 do
		local a = t * 1.5 + i * math.pi / 3
		zib["Light" .. i].CFrame = c + Vector3.new(math.cos(a) * 0.55, 0, math.sin(a) * 0.55)
		zib["Light" .. i].Transparency = (math.floor(t * 4 + i) % 2 == 0) and 0 or 0.6
	end
end)
local function setZib(on)
	if on and not zib then zib = makeZib() elseif not on and zib then zib:Destroy(); zib = nil end
end

-- ---------- cutscene player ----------
local barTop = new("Frame", {BackgroundColor3 = Color3.new(0, 0, 0), BorderSizePixel = 0, Size = UDim2.new(1, 0, 0.1, 0), Position = UDim2.new(0, 0, -0.1, 0), Parent = gui})
local barBot = new("Frame", {BackgroundColor3 = Color3.new(0, 0, 0), BorderSizePixel = 0, Size = UDim2.new(1, 0, 0.1, 0), Position = UDim2.new(0, 0, 1, 0), Parent = gui})
local fadeFrame = new("Frame", {BackgroundColor3 = Color3.new(0, 0, 0), BorderSizePixel = 0, Size = UDim2.fromScale(1, 1), BackgroundTransparency = 1, ZIndex = 20, Parent = gui})
local card = new("TextLabel", {BackgroundColor3 = Color3.fromRGB(20, 12, 6), Size = UDim2.fromScale(1, 1), BackgroundTransparency = 1, TextTransparency = 1, ZIndex = 25,
	Font = FONT, TextScaled = true, TextColor3 = Color3.fromRGB(255, 242, 216), Text = "", Parent = gui}, {new("UITextSizeConstraint", {MaxTextSize = 44})})

local box = new("TextButton", {Name = "CutsceneBox", AutoButtonColor = false, Text = "", AnchorPoint = Vector2.new(0.5, 1), Position = UDim2.new(0.5, 0, 0.88, 0),
	Size = UDim2.fromOffset(860, 150), BackgroundColor3 = Color3.fromRGB(10, 18, 28), BackgroundTransparency = 0.07, Visible = false, ZIndex = 10, Parent = gui},
	{corner(16), new("UIStroke", {Color = LIME, Thickness = 2.5})})
local who = new("TextLabel", {BackgroundTransparency = 1, Size = UDim2.new(1, -40, 0, 30), Position = UDim2.fromOffset(20, 10), Font = FONT, TextScaled = true,
	TextColor3 = LIME, TextXAlignment = Enum.TextXAlignment.Left, ZIndex = 11, Parent = box})
local line = new("TextLabel", {BackgroundTransparency = 1, Size = UDim2.new(1, -40, 1, -50), Position = UDim2.fromOffset(20, 42), Font = Enum.Font.GothamMedium, TextScaled = true,
	TextColor3 = Color3.fromRGB(242, 255, 246), TextXAlignment = Enum.TextXAlignment.Left, TextYAlignment = Enum.TextYAlignment.Top, TextWrapped = true, ZIndex = 11, Parent = box},
	{new("UITextSizeConstraint", {MaxTextSize = 30})})
local nextHint = new("TextLabel", {BackgroundTransparency = 1, Size = UDim2.fromOffset(40, 30), Position = UDim2.new(1, -46, 1, -36), Text = "▼", Font = FONT, TextScaled = true,
	TextColor3 = LIME, ZIndex = 11, Parent = box})

-- the starter choice: three big touch buttons
local choice = new("Frame", {BackgroundTransparency = 1, AnchorPoint = Vector2.new(0.5, 0.5), Position = UDim2.fromScale(0.5, 0.42), Size = UDim2.fromOffset(900, 220), Visible = false, ZIndex = 12, Parent = gui},
	{new("UIListLayout", {FillDirection = Enum.FillDirection.Horizontal, HorizontalAlignment = Enum.HorizontalAlignment.Center, Padding = UDim.new(0, 24)})})
local STARTER_INFO = {{"Plazmo", "Plasma", Color3.fromRGB(255, 138, 30)}, {"Gloopa", "Hydro", Color3.fromRGB(46, 134, 222)}, {"Sporix", "Bio", Color3.fromRGB(63, 174, 73)}}
local chosen = Instance.new("BindableEvent")
for _, s in ipairs(STARTER_INFO) do
	local b = new("TextButton", {Size = UDim2.fromOffset(260, 200), BackgroundColor3 = s[3], Text = s[1] .. "\n" .. s[2], Font = FONT, TextScaled = true,
		TextColor3 = Color3.new(1, 1, 1), ZIndex = 13, Parent = choice}, {corner(22), new("UIStroke", {Color = INK, Thickness = 4}), new("UITextSizeConstraint", {MaxTextSize = 44})})
	b.Activated:Connect(function() chosen:Fire(s[1]) end)
end

local tapped = Instance.new("BindableEvent")
box.Activated:Connect(function() tapped:Fire() end)
-- Studio playtests only: a test preset sets SkipScenes on the player and scenes tap through on their own
if RunService:IsStudio() then
	task.spawn(function()
		while true do
			task.wait(0.4)
			if player:GetAttribute("SkipScenes") then tapped:Fire() end
		end
	end)
end

local function waitTap(minTime)
	local t0 = os.clock()
	local done = false
	local con = tapped.Event:Connect(function() if os.clock() - t0 > (minTime or 0.25) then done = true end end)
	while not done do task.wait() end
	con:Disconnect()
end

local function fill(text, ctx)
	return (text:gsub("{(%w+)}", function(k) return ctx[k] or k end))
end

local function actorModel(id)
	if id == "mom0" then id = "mom" end
	return spawned[id]
end

local function cut(camId)
	local char = player.Character
	local target
	local m = actorModel(camId)
	if m then target = m:GetPivot() elseif char and char:FindFirstChild("HumanoidRootPart") then target = char.HumanoidRootPart.CFrame end
	if not target then return end
	-- the actor turns to face Rook while they talk
	local root = char and char:FindFirstChild("HumanoidRootPart")
	if m and root then
		local p = target.Position
		local face = Vector3.new(root.Position.X, p.Y, root.Position.Z)
		if (face - p).Magnitude > 0.5 then m:PivotTo(CFrame.lookAt(p, face)); target = m:GetPivot() end
		local cf, size = m:GetBoundingBox()
		target = CFrame.new(target.X, cf.Y - size.Y / 2 + 4, target.Z) * target.Rotation -- eye line from the feet up
	end
	local headY = target.Position.Y + (m and 0.6 or 1.6)
	local head = Vector3.new(target.X, headY, target.Z)
	-- in front of the face, a little to one side; if a wall, cactus or roof is in the way, try other spots
	local rp = RaycastParams.new()
	rp.FilterType = Enum.RaycastFilterType.Exclude
	rp.FilterDescendantsInstances = {actorFolder, char, zib}
	local camPos
	for _, off in ipairs({Vector3.new(2.6, 1.2, -9.5), Vector3.new(-2.6, 1.2, -9.5), Vector3.new(0, 1.0, -6), Vector3.new(4, 3, -6), Vector3.new(0, 6, -4)}) do
		local f = target * CFrame.new(off.X, 0, off.Z)
		local c = Vector3.new(f.X, headY + off.Y, f.Z)
		if not workspace:Raycast(c, (head - c) * 0.95, rp) then camPos = c break end
	end
	camPos = camPos or Vector3.new((target * CFrame.new(0, 0, -4)).X, headY + 6, (target * CFrame.new(0, 0, -4)).Z)
	camera.CameraType = Enum.CameraType.Scriptable
	TweenService:Create(camera, TweenInfo.new(0.45, Enum.EasingStyle.Quad), {CFrame = CFrame.lookAt(camPos, Vector3.new(target.X, headY, target.Z))}):Play()
end

local function fadeOut(t) TweenService:Create(fadeFrame, TweenInfo.new(t or 0.6), {BackgroundTransparency = 0}):Play(); task.wait(t or 0.6) end
local function fadeIn(t) TweenService:Create(fadeFrame, TweenInfo.new(t or 0.6), {BackgroundTransparency = 1}):Play() end

local function chapter(n, title)
	card.Text = "CHAPTER " .. n .. "\n" .. title
	TweenService:Create(card, TweenInfo.new(0.6), {BackgroundTransparency = 0, TextTransparency = 0}):Play()
	task.wait(2.6)
	TweenService:Create(card, TweenInfo.new(0.8), {BackgroundTransparency = 1, TextTransparency = 1}):Play()
end

local function hudButtons(show)
	local ui = player.PlayerGui:FindFirstChild("AlienmonUI")
	if not ui then return end
	for _, c in ipairs(ui:GetChildren()) do
		if c:IsA("TextButton") and c.Text == "Linker" then c.Visible = show end
	end
end

local function letterbox(on)
	hudButtons(not on)
	TweenService:Create(barTop, TweenInfo.new(0.4), {Position = on and UDim2.new() or UDim2.new(0, 0, -0.1, 0)}):Play()
	TweenService:Create(barBot, TweenInfo.new(0.4), {Position = on and UDim2.new(0, 0, 0.9, 0) or UDim2.new(0, 0, 1, 0)}):Play()
	obj.Visible = (not on) and state.objective ~= nil
end

-- wait until the battle screen and its dialogue are closed, so scenes never talk over a battle
local function waitForQuiet()
	local ui = player.PlayerGui:FindFirstChild("AlienmonUI")
	local t0 = os.clock()
	while ui and os.clock() - t0 < 60 do
		local b, d = ui:FindFirstChild("Battle"), ui:FindFirstChild("Dialog")
		if not ((b and b.Visible) or (d and d.Visible)) then break end
		task.wait(0.2)
	end
end

local playing = false
local function playScene(sceneId, ctx)
	local entries = Story.scenes[sceneId]
	if not entries then Remotes.StoryDone:FireServer(sceneId); return end
	while playing do task.wait(0.1) end
	playing = true
	waitForQuiet()
	letterbox(true)
	box.Visible = true
	for _, e in ipairs(entries) do
		if e.cam then cut(e.cam)
		elseif e.act == "night" then fadeOut(0.5); setNight(e.on, true); fadeIn(0.8)
		elseif e.act == "fade" then fadeOut(0.5); fadeIn(0.6)
		elseif e.act == "chapter" then chapter(e.n, e.t)
		elseif e.act == "zib" then setZib(true)
		elseif e.act == "choose" then
			box.Visible = false; choice.Visible = true
			local got
			repeat
				local s = chosen.Event:Wait()
				got = Remotes.StoryChoose:InvokeServer(s)
			until got
			ctx = got
			choice.Visible = false; box.Visible = true
		elseif e.text then
			local ok = true
			if e.only and ctx.starter ~= e.only then ok = false end
			if e["except"] and ctx.starter == e["except"] then ok = false end
			if ok then
				local text = fill(e.text, ctx)
				who.Text = e.who or ""
				line.Text = text
				nextHint.Visible = false
				-- the recording only plays when the line is shown exactly as it was recorded
				local original = e.line and (e.who and e.line:sub(#e.who + 3) or e.line)
				local sound = (e.voice and original == text) and Voice.play(e.voice) or nil
				task.wait(0.35)
				nextHint.Visible = true
				waitTap()
				if sound then Voice.stop(sound) end
			end
		end
	end
	box.Visible = false
	letterbox(false)
	-- hand the camera back from behind Rook, not from wherever the last shot was
	local root = player.Character and player.Character:FindFirstChild("HumanoidRootPart")
	if root then camera.CFrame = CFrame.lookAt(root.Position - root.CFrame.LookVector * 12 + Vector3.new(0, 5, 0), root.Position + Vector3.new(0, 2, 0)) end
	camera.CameraType = Enum.CameraType.Custom
	local hum = player.Character and player.Character:FindFirstChildOfClass("Humanoid")
	if hum then camera.CameraSubject = hum end
	playing = false
	Remotes.StoryDone:FireServer(sceneId)
end

Remotes.StoryScene.OnClientEvent:Connect(function(sceneId, ctx) task.spawn(playScene, sceneId, ctx) end)

-- idle talk: one line in the box, no letterbox
Remotes.StoryLine.OnClientEvent:Connect(function(speaker, text, voiceFile)
	if playing then return end
	playing = true
	box.Visible = true; who.Text = speaker; line.Text = text; nextHint.Visible = true
	local sound = voiceFile and Voice.play(voiceFile) or nil
	waitTap(0.3)
	if sound then Voice.stop(sound) end
	box.Visible = false
	playing = false
end)

Remotes.StoryState.OnClientEvent:Connect(function(s)
	local nightChanged = state.night ~= s.night
	state.step, state.ctx, state.flags, state.night = s.step, s.ctx or {}, s.flags or {}, s.night
	state.objective, state.target = s.objective, s.target
	objText.Text = s.objective or ""
	obj.Visible = s.objective ~= nil and not playing
	if not playing and nightChanged then setNight(s.night, false) end
	setZib(state.flags.zib == true)
	refreshActors()
end)
