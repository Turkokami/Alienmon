-- Each planet's sky and light, and the ship's star chart (pick a world, fly there). The server sets the
-- player's "World" attribute from where they stand; this script eases the lighting to that world's look.
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Lighting = game:GetService("Lighting")
local TweenService = game:GetService("TweenService")

local player = Players.LocalPlayer
local Remotes = ReplicatedStorage:WaitForChild("Remotes")
local C = Color3.fromRGB

local atm = Lighting:FindFirstChildOfClass("Atmosphere")
if not atm then atm = Instance.new("Atmosphere"); atm.Parent = Lighting end

-- per-world light, from the reference renders' mood (Dustara keeps whatever the place already uses)
local LOOK = {
	ferrox = {clock = 16.5, amb = C(110, 86, 70), out = C(150, 120, 100), color = C(232, 176, 128), decay = C(150, 92, 62), density = 0.32, haze = 1.6, glare = 0.4},
	sporeholm = {clock = 18.6, amb = C(90, 74, 130), out = C(110, 100, 150), color = C(130, 104, 190), decay = C(40, 84, 96), density = 0.36, haze = 1.2, glare = 0.2},
	thalassa = {clock = 13, amb = C(120, 130, 140), out = C(150, 160, 170), color = C(196, 228, 242), decay = C(120, 182, 204), density = 0.24, haze = 0.6, glare = 0.3},
	neonis = {clock = 0.5, amb = C(80, 70, 140), out = C(100, 90, 170), color = C(70, 46, 120), decay = C(30, 20, 74), density = 0.34, haze = 1.4, glare = 0},
	glyphos = {clock = 14, amb = C(110, 126, 110), out = C(140, 160, 140), color = C(196, 232, 206), decay = C(92, 152, 114), density = 0.3, haze = 1, glare = 0.2},
	pyros = {clock = 17.6, amb = C(130, 70, 50), out = C(150, 96, 74), color = C(232, 124, 74), decay = C(124, 42, 30), density = 0.38, haze = 2.2, glare = 0.3},
	glacia = {clock = 12, amb = C(130, 140, 160), out = C(170, 180, 200), color = C(222, 236, 252), decay = C(180, 202, 232), density = 0.3, haze = 0.8, glare = 0.5},
	helix = {clock = 0.2, amb = C(150, 160, 186), out = C(170, 180, 206), color = C(24, 24, 46), decay = C(10, 10, 30), density = 0.12, haze = 0, glare = 0},
	halo = {clock = 11, amb = C(130, 136, 150), out = C(170, 176, 190), color = C(236, 242, 255), decay = C(182, 202, 244), density = 0.22, haze = 0.4, glare = 0.4},
	umbra = {clock = 22, amb = C(74, 56, 106), out = C(86, 66, 126), color = C(62, 42, 94), decay = C(30, 20, 52), density = 0.4, haze = 1.5, glare = 0},
	starfall = {clock = 18, amb = C(120, 84, 110), out = C(140, 104, 130), color = C(204, 124, 164), decay = C(92, 52, 112), density = 0.3, haze = 1.2, glare = 0.3},
	apex = {clock = 12.5, amb = C(126, 136, 160), out = C(164, 178, 206), color = C(212, 226, 252), decay = C(160, 190, 240), density = 0.25, haze = 0.5, glare = 0.5},
	ystra = {clock = 17, amb = C(116, 76, 100), out = C(140, 100, 124), color = C(192, 112, 142), decay = C(92, 40, 82), density = 0.35, haze = 1.6, glare = 0.3},
}
LOOK.dustara = {clock = Lighting.ClockTime, amb = Lighting.Ambient, out = Lighting.OutdoorAmbient, color = atm.Color, decay = atm.Decay,
	density = atm.Density, haze = atm.Haze, glare = atm.Glare}

local current = nil
local function apply(key)
	local L = LOOK[key] or LOOK.dustara
	-- Dustara's story (objective bar, cutscenes) only shows on Dustara
	local story = player:FindFirstChild("PlayerGui") and player.PlayerGui:FindFirstChild("StoryUI")
	if story then story.Enabled = (key == nil or key == "dustara") end
	if key == current then return end
	current = key
	local ti = TweenInfo.new(1.2, Enum.EasingStyle.Sine)
	TweenService:Create(Lighting, ti, {ClockTime = L.clock, Ambient = L.amb, OutdoorAmbient = L.out}):Play()
	TweenService:Create(atm, ti, {Color = L.color, Decay = L.decay, Density = L.density, Haze = L.haze, Glare = L.glare}):Play()
end
player:GetAttributeChangedSignal("World"):Connect(function() apply(player:GetAttribute("World")) end)
apply(player:GetAttribute("World") or "dustara")

-- ---------- the ship's star chart ----------
local INK = C(27, 20, 36)
local PAPER = C(248, 244, 255)
local ACCENT = C(95, 242, 255)
local GOLD = C(255, 210, 63)
local FONT = Enum.Font.FredokaOne
local SWATCH = {dustara = C(232, 190, 120), ferrox = C(196, 120, 70), sporeholm = C(150, 90, 200), thalassa = C(60, 190, 210), neonis = C(255, 80, 220),
	glyphos = C(80, 190, 120), pyros = C(255, 112, 40), glacia = C(170, 220, 250), helix = C(160, 180, 210), halo = C(250, 230, 170), umbra = C(130, 80, 200),
	starfall = C(200, 110, 160), apex = C(120, 160, 230), ystra = C(200, 140, 220)}

local function new(class, props, children)
	local o = Instance.new(class)
	for k, v in pairs(props or {}) do o[k] = v end
	for _, c in ipairs(children or {}) do c.Parent = o end
	return o
end

local gui = new("ScreenGui", {Name = "ShipUI", ResetOnSpawn = false, IgnoreGuiInset = true, DisplayOrder = 20, Parent = player:WaitForChild("PlayerGui")})
local fade = new("Frame", {BackgroundColor3 = C(0, 0, 0), BackgroundTransparency = 1, Size = UDim2.fromScale(1, 1), ZIndex = 50, Parent = gui})
local fadeText = new("TextLabel", {BackgroundTransparency = 1, Size = UDim2.new(1, 0, 0, 60), Position = UDim2.fromScale(0, 0.45), Font = FONT, TextScaled = true,
	TextColor3 = PAPER, TextTransparency = 1, ZIndex = 51, Parent = fade}, {new("UITextSizeConstraint", {MaxTextSize = 44})})
local dim = new("TextButton", {Text = "", AutoButtonColor = false, BackgroundColor3 = C(0, 0, 0), BackgroundTransparency = 0.45, Size = UDim2.fromScale(1, 1), Visible = false, ZIndex = 10, Parent = gui})
local panel = new("Frame", {BackgroundColor3 = PAPER, Size = UDim2.fromOffset(1040, 700), Position = UDim2.fromScale(0.5, 0.5), AnchorPoint = Vector2.new(0.5, 0.5), Visible = false,
	ZIndex = 11, Parent = gui}, {new("UICorner", {CornerRadius = UDim.new(0, 26)}), new("UIStroke", {Color = INK, Thickness = 6})})
local scale = new("UIScale", {Parent = panel})
local function fit()
	local v = workspace.CurrentCamera.ViewportSize
	scale.Scale = math.clamp(math.min((v.X - 24) / 1040, (v.Y - 24) / 700), 0.4, 1.3)
end
fit()
workspace.CurrentCamera:GetPropertyChangedSignal("ViewportSize"):Connect(fit)
local head = new("Frame", {BackgroundColor3 = INK, Size = UDim2.new(1, 0, 0, 84), ZIndex = 12, Parent = panel}, {new("UICorner", {CornerRadius = UDim.new(0, 22)})})
new("Frame", {BackgroundColor3 = INK, Size = UDim2.new(1, 0, 0, 30), Position = UDim2.new(0, 0, 1, -30), BorderSizePixel = 0, ZIndex = 12, Parent = head})
new("TextLabel", {BackgroundTransparency = 1, Size = UDim2.new(0.6, 0, 0, 56), Position = UDim2.fromOffset(24, 14), Font = FONT, TextScaled = true, TextXAlignment = Enum.TextXAlignment.Left,
	Text = "STAR CHART", TextColor3 = ACCENT, ZIndex = 13, Parent = head}, {new("UITextSizeConstraint", {MaxTextSize = 44})})
local close = new("TextButton", {Text = "X", Font = FONT, TextScaled = true, TextColor3 = INK, BackgroundColor3 = C(255, 200, 200), Size = UDim2.fromOffset(84, 64),
	Position = UDim2.new(1, -14, 0, 10), AnchorPoint = Vector2.new(1, 0), ZIndex = 14, Parent = head},
	{new("UICorner", {CornerRadius = UDim.new(0, 16)}), new("UIStroke", {Color = INK, Thickness = 4, ApplyStrokeMode = Enum.ApplyStrokeMode.Border}), new("UITextSizeConstraint", {MaxTextSize = 36})})
local grid = new("ScrollingFrame", {BackgroundTransparency = 1, Size = UDim2.new(1, -24, 1, -110), Position = UDim2.fromOffset(12, 98), CanvasSize = UDim2.new(),
	AutomaticCanvasSize = Enum.AutomaticSize.Y, ScrollBarThickness = 10, ZIndex = 12, Parent = panel},
	{new("UIGridLayout", {CellSize = UDim2.fromOffset(236, 130), CellPadding = UDim2.fromOffset(14, 14), SortOrder = Enum.SortOrder.LayoutOrder}),
		new("UIPadding", {PaddingLeft = UDim.new(0, 10), PaddingTop = UDim.new(0, 10)})})

local function hide() panel.Visible = false; dim.Visible = false end
close.Activated:Connect(hide)
dim.Activated:Connect(hide)

local flying = false
local function fly(w)
	if flying then return end
	flying = true
	hide()
	fadeText.Text = "Flying to " .. w.title .. "..."
	TweenService:Create(fade, TweenInfo.new(0.45), {BackgroundTransparency = 0}):Play()
	TweenService:Create(fadeText, TweenInfo.new(0.45), {TextTransparency = 0}):Play()
	task.wait(0.5)
	local r = Remotes.ShipFly:InvokeServer(w.key)
	task.wait(r and r.ok and 1.2 or 0.2)
	TweenService:Create(fade, TweenInfo.new(0.6), {BackgroundTransparency = 1}):Play()
	TweenService:Create(fadeText, TweenInfo.new(0.6), {TextTransparency = 1}):Play()
	if r and not r.ok and r.why and _G.AlienmonSay then _G.AlienmonSay({r.why}) end
	flying = false
end

Remotes:WaitForChild("ShipOpen").OnClientEvent:Connect(function(data)
	for _, c in ipairs(grid:GetChildren()) do if c:IsA("TextButton") then c:Destroy() end end
	for i, w in ipairs(data.worlds) do
		local here = w.key == data.here
		local b = new("TextButton", {Text = "", AutoButtonColor = w.open and not here, BackgroundColor3 = w.open and (SWATCH[w.key] or PAPER) or C(190, 182, 204), LayoutOrder = i, ZIndex = 13, Parent = grid},
			{new("UICorner", {CornerRadius = UDim.new(0, 18)}), new("UIStroke", {Color = here and GOLD or INK, Thickness = here and 6 or 4, ApplyStrokeMode = Enum.ApplyStrokeMode.Border})})
		new("TextLabel", {BackgroundTransparency = 1, Size = UDim2.new(1, -20, 0, 26), Position = UDim2.fromOffset(12, 10), Font = FONT, TextScaled = true, TextXAlignment = Enum.TextXAlignment.Left,
			Text = string.format("World %d", i), TextColor3 = INK, ZIndex = 14, Parent = b}, {new("UITextSizeConstraint", {MaxTextSize = 22})})
		new("TextLabel", {BackgroundTransparency = 1, Size = UDim2.new(1, -20, 0, 50), Position = UDim2.fromOffset(12, 40), Font = FONT, TextScaled = true, TextXAlignment = Enum.TextXAlignment.Left,
			Text = w.title, TextColor3 = INK, ZIndex = 14, Parent = b}, {new("UITextSizeConstraint", {MaxTextSize = 34})})
		new("TextLabel", {BackgroundTransparency = 1, Size = UDim2.new(1, -20, 0, 24), Position = UDim2.fromOffset(12, 96), Font = FONT, TextScaled = true, TextXAlignment = Enum.TextXAlignment.Left,
			Text = here and "You are here" or (w.open and "Tap to fly" or "Locked"), TextColor3 = INK, ZIndex = 14, Parent = b}, {new("UITextSizeConstraint", {MaxTextSize = 20})})
		if w.open and not here then b.Activated:Connect(function() fly(w) end) end
	end
	dim.Visible = true
	panel.Visible = true
end)
