-- The Linker: the touch menu outside battle (Party, Xenodex, Bag), the Supply shop, and the Bag
-- inside battles. Big thumb targets throughout (nothing under ~72 px at tablet scale), one panel at a
-- time, and every list scrolls with a finger. Lives in AlienmonUI so the story's letterbox can hide
-- the Linker button (StoryClient looks for the "Linker" text).
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local RunService = game:GetService("RunService")
local TweenService = game:GetService("TweenService")

local player = Players.LocalPlayer
local Shared = ReplicatedStorage:WaitForChild("Shared")
local TypeChart = require(Shared.TypeChart)
local Species = require(Shared.Data.Species)
local Items = require(Shared.Data.Items)
local Remotes = ReplicatedStorage:WaitForChild("Remotes")

local INK = Color3.fromRGB(27, 20, 36)
local PAPER = Color3.fromRGB(248, 244, 255)
local PAPER2 = Color3.fromRGB(232, 224, 246)
local ACCENT = Color3.fromRGB(95, 242, 255)
local GOLD = Color3.fromRGB(255, 210, 63)
local PINK = Color3.fromRGB(255, 200, 200)
local GREY = Color3.fromRGB(190, 182, 204)
local FONT = Enum.Font.FredokaOne
local STAT_NAMES = {"HP", "Attack", "Defense", "Sp. Atk", "Sp. Def", "Speed"}
local STATUS = {burn = "BRN", poison = "PSN", shock = "SHK", freeze = "FRZ"}

-- ---------- helpers ----------
local function new(class, props, children)
	local o = Instance.new(class)
	for k, v in pairs(props or {}) do o[k] = v end
	for _, c in ipairs(children or {}) do c.Parent = o end
	return o
end
local function corner(r) return new("UICorner", {CornerRadius = UDim.new(0, r or 14)}) end
local function stroke(c, t) return new("UIStroke", {Color = c or INK, Thickness = t or 3, ApplyStrokeMode = Enum.ApplyStrokeMode.Border}) end
local function pad(n) return new("UIPadding", {PaddingLeft = UDim.new(0, n), PaddingRight = UDim.new(0, n), PaddingTop = UDim.new(0, n), PaddingBottom = UDim.new(0, n)}) end
local function label(props)
	local l = new("TextLabel", {BackgroundTransparency = 1, Font = FONT, TextScaled = true, TextColor3 = INK, TextXAlignment = props.align or Enum.TextXAlignment.Left,
		Size = props.size, Position = props.pos or UDim2.new(), AnchorPoint = props.anchor or Vector2.zero, Text = props.text or "", Parent = props.parent, ZIndex = props.z or 1,
		TextWrapped = true, LayoutOrder = props.order or 0, TextYAlignment = props.valign or Enum.TextYAlignment.Center},
		{new("UITextSizeConstraint", {MaxTextSize = props.max or 30, MinTextSize = 10})})
	return l
end
local function button(props)
	local b = new("TextButton", {AutoButtonColor = true, Font = FONT, TextScaled = true, TextColor3 = INK, BackgroundColor3 = props.color or PAPER,
		Size = props.size, Position = props.pos or UDim2.new(), AnchorPoint = props.anchor or Vector2.zero, Text = props.text or "", Parent = props.parent,
		Selectable = true, ZIndex = props.z or 1, LayoutOrder = props.order or 0},
		{corner(props.r or 16), stroke(INK, props.st or 4), pad(8), new("UITextSizeConstraint", {MaxTextSize = props.max or 32})})
	return b
end
local function clear(f, keep)
	for _, c in ipairs(f:GetChildren()) do
		if not c:IsA("UIBase") and not (c:IsA("UIGridStyleLayout") or c:IsA("UIPadding") or c:IsA("UICorner") or c:IsA("UIStroke")) and c ~= keep then c:Destroy() end
	end
end
local function typeName(t) return (t == "None" or t == nil) and "Normal" or t end
local function hpColor(f)
	if f > 0.5 then return Color3.fromRGB(63, 220, 110) elseif f > 0.2 then return Color3.fromRGB(255, 200, 40) end
	return Color3.fromRGB(230, 60, 60)
end
local function bar(parent, pos, size, frac, color, z)
	local track = new("Frame", {BackgroundColor3 = INK, Size = size, Position = pos, Parent = parent, ZIndex = z or 1}, {corner(8)})
	new("Frame", {BackgroundColor3 = color, Size = UDim2.fromScale(math.clamp(frac, 0, 1), 1), Parent = track, ZIndex = (z or 1) + 1}, {corner(8)})
	return track
end
local function typeChips(parent, types, pos, h, z)
	local row = new("Frame", {BackgroundTransparency = 1, Size = UDim2.new(1, 0, 0, h), Position = pos, Parent = parent, ZIndex = z},
		{new("UIListLayout", {FillDirection = Enum.FillDirection.Horizontal, Padding = UDim.new(0, 8)})})
	for _, t in ipairs(types or {}) do
		local c = new("Frame", {BackgroundColor3 = TypeChart.color(t), Size = UDim2.fromOffset(120, h), Parent = row, ZIndex = z}, {corner(h // 2), stroke(INK, 2)})
		label({parent = c, size = UDim2.fromScale(1, 1), text = typeName(t), align = Enum.TextXAlignment.Center, max = 22, z = z}).TextColor3 = Color3.new(1, 1, 1)
		c:FindFirstChildOfClass("TextLabel").TextStrokeTransparency = 0.4
	end
	return row
end

local gui = player:WaitForChild("PlayerGui"):WaitForChild("AlienmonUI")
local battleFrame = gui:WaitForChild("Battle")

-- the old Linker panel from TouchUI is replaced by this one; keep only one Linker button
for _, c in ipairs(gui:GetChildren()) do
	if c:IsA("TextButton") and c.Text == "Linker" then c:Destroy() end
end

-- ---------- 3D creature viewer (ViewportFrame) ----------
local viewers = {} -- active spin loops
local function viewer(parent, species, silhouette, z)
	local vf = new("ViewportFrame", {BackgroundColor3 = Color3.fromRGB(40, 32, 56), Size = UDim2.fromScale(1, 1), Parent = parent, ZIndex = z or 1,
		Ambient = Color3.fromRGB(200, 200, 210), LightColor = Color3.new(1, 1, 1), LightDirection = Vector3.new(-1, -1.4, -1)}, {corner(16)})
	local lib = ReplicatedStorage:FindFirstChild("MonModels")
	local src = lib and lib:FindFirstChild(species)
	local cam = new("Camera", {FieldOfView = 30, Parent = vf})
	vf.CurrentCamera = cam
	if not src then
		local s = Species.byName[species]
		local orb = new("Part", {Shape = Enum.PartType.Ball, Size = Vector3.new(4, 4, 4), Anchored = true, Material = Enum.Material.SmoothPlastic,
			Color = silhouette and INK or TypeChart.color(s and s.types[1] or "None"), Parent = vf})
		cam.CFrame = CFrame.lookAt(Vector3.new(0, 1, 13), Vector3.zero)
		label({parent = vf, size = UDim2.new(1, 0, 0, 40), pos = UDim2.new(0, 0, 1, -48), text = silhouette and "?" or "No model yet",
			align = Enum.TextXAlignment.Center, max = 22, z = (z or 1) + 1}).TextColor3 = PAPER
		return vf
	end
	local m = src:Clone()
	for _, d in ipairs(m:GetDescendants()) do
		if d:IsA("BasePart") then
			d.Anchored = true
			if silhouette then
				d.Color = Color3.new(0, 0, 0); d.Material = Enum.Material.SmoothPlastic
				if d:IsA("MeshPart") then d.TextureID = "" end
			end
		elseif silhouette and (d:IsA("SurfaceAppearance") or d:IsA("Decal") or d:IsA("Texture")) then d:Destroy() end
	end
	local _, size = m:GetBoundingBox()
	m:ScaleTo(m:GetScale() * 5 / math.max(size.X, size.Y, size.Z, 0.1))
	m:PivotTo(CFrame.new())
	local cf, sz = m:GetBoundingBox()
	m:PivotTo(CFrame.new(-cf.Position))
	m.Parent = vf
	local dist = math.max(sz.X, sz.Y, sz.Z) * 2.2 + 2
	cam.CFrame = CFrame.lookAt(Vector3.new(0, sz.Y * 0.15, dist), Vector3.zero)
	local angle = math.pi
	local conn
	conn = RunService.RenderStepped:Connect(function(dt)
		if not vf.Parent then conn:Disconnect() return end
		if not vf.Visible then return end
		angle += dt * 0.7
		m:PivotTo(CFrame.Angles(0, angle, 0) * CFrame.new(-cf.Position))
	end)
	table.insert(viewers, conn)
	return vf
end
local function stopViewers()
	for _, c in ipairs(viewers) do c:Disconnect() end
	table.clear(viewers)
end

-- ---------- scale ----------
local root = new("Frame", {Name = "LinkerRoot", BackgroundTransparency = 1, Size = UDim2.fromScale(1, 1), Parent = gui, ZIndex = 60})

-- ---------- Linker button ----------
local linkerBtn = button({parent = gui, size = UDim2.fromOffset(150, 90), anchor = Vector2.new(1, 0), pos = UDim2.new(1, -20, 0, 70), text = "Linker", color = ACCENT})
linkerBtn.Name = "LinkerButton"

-- ---------- hub ----------
local dim = new("TextButton", {Name = "Dim", AutoButtonColor = false, Text = "", BackgroundColor3 = Color3.new(0, 0, 0), BackgroundTransparency = 0.45,
	Size = UDim2.fromScale(1, 1), Visible = false, ZIndex = 60, Parent = root})
local hub = new("Frame", {Name = "Hub", BackgroundColor3 = PAPER, Size = UDim2.fromOffset(1120, 740), Position = UDim2.fromScale(0.5, 0.5), AnchorPoint = Vector2.new(0.5, 0.5),
	Visible = false, ZIndex = 61, Parent = root}, {corner(26), stroke(INK, 6)})
-- keep the hub inside small screens (phones in landscape)
local hubScale = new("UIScale", {Parent = hub})
local function fit()
	local v = workspace.CurrentCamera.ViewportSize
	hubScale.Scale = math.clamp(math.min((v.X - 24) / 1120, (v.Y - 24) / 740), 0.4, 1.3)
end
fit()
workspace.CurrentCamera:GetPropertyChangedSignal("ViewportSize"):Connect(fit)

local header = new("Frame", {BackgroundColor3 = INK, Size = UDim2.new(1, 0, 0, 84), Parent = hub, ZIndex = 62}, {corner(22)})
new("Frame", {BackgroundColor3 = INK, Size = UDim2.new(1, 0, 0, 30), Position = UDim2.new(0, 0, 1, -30), Parent = header, ZIndex = 62, BorderSizePixel = 0})
local title = label({parent = header, size = UDim2.new(0.4, 0, 0, 56), pos = UDim2.fromOffset(24, 14), text = "LINKER", max = 44, z = 63})
title.TextColor3 = ACCENT
local wallet = label({parent = header, size = UDim2.new(0.42, 0, 0, 44), pos = UDim2.new(1, -124, 0, 20), anchor = Vector2.new(1, 0), text = "", max = 30, z = 63,
	align = Enum.TextXAlignment.Right})
wallet.TextColor3 = GOLD
local closeBtn = button({parent = header, size = UDim2.fromOffset(84, 64), pos = UDim2.new(1, -14, 0, 10), anchor = Vector2.new(1, 0), text = "X", color = PINK, z = 64, max = 36})

local tabsBar = new("Frame", {BackgroundTransparency = 1, Size = UDim2.new(0, 170, 1, -108), Position = UDim2.fromOffset(16, 96), Parent = hub, ZIndex = 62},
	{new("UIListLayout", {Padding = UDim.new(0, 14), SortOrder = Enum.SortOrder.LayoutOrder})})
local body = new("Frame", {Name = "Body", BackgroundColor3 = PAPER2, Size = UDim2.new(1, -214, 1, -112), Position = UDim2.fromOffset(198, 98), Parent = hub, ZIndex = 62,
	ClipsDescendants = true}, {corner(18)})
local toast = new("TextLabel", {BackgroundColor3 = INK, TextColor3 = PAPER, Font = FONT, TextScaled = true, Size = UDim2.new(0.7, 0, 0, 64), Position = UDim2.new(0.5, 0, 1, -14),
	AnchorPoint = Vector2.new(0.5, 1), Visible = false, ZIndex = 90, Parent = hub, TextWrapped = true}, {corner(16), pad(10), new("UITextSizeConstraint", {MaxTextSize = 28})})
local toastToken = 0
local function showToast(lines)
	if not lines or #lines == 0 then return end
	toastToken += 1
	local my = toastToken
	toast.Text = table.concat(lines, "  ")
	toast.Visible = true
	task.delay(2.6 + 0.6 * #lines, function() if toastToken == my then toast.Visible = false end end)
end

local profile, dexData = nil, nil
local function refreshProfile(p)
	profile = p or Remotes.GetProfile:InvokeServer()
	if profile then wallet.Text = "Stardust " .. profile.dust .. "   Shards " .. (profile.shards or 0) end
	return profile
end

local tabs, current = {}, nil
local function tab(name, order, color)
	local b = button({parent = tabsBar, size = UDim2.new(1, 0, 0, 104), text = name, color = color or PAPER, z = 63, max = 30, order = order})
	tabs[name] = b
	return b
end
local partyTab, dexTab, bagTab = tab("Party", 1), tab("Xenodex", 2), tab("Bag", 3)
local function selectTab(name)
	current = name
	for n, b in pairs(tabs) do b.BackgroundColor3 = (n == name) and ACCENT or PAPER end
end

-- ---------- Party ----------
local showSummary -- forward
local useItemOn -- forward (bag -> target picker)

local function partyCard(parent, m, i, onTap, z)
	local f = new("TextButton", {AutoButtonColor = true, Text = "", BackgroundColor3 = PAPER, Size = UDim2.fromOffset(410, 172), Parent = parent, ZIndex = z, LayoutOrder = i},
		{corner(18), stroke(INK, 4)})
	new("Frame", {BackgroundColor3 = TypeChart.color(m.types[1]), Size = UDim2.new(0, 20, 1, -16), Position = UDim2.fromOffset(8, 8), Parent = f, ZIndex = z}, {corner(8)})
	label({parent = f, size = UDim2.new(0.62, 0, 0, 44), pos = UDim2.fromOffset(40, 12), text = (m.nick or m.species), max = 32, z = z})
	label({parent = f, size = UDim2.new(0.3, -16, 0, 40), pos = UDim2.new(0.7, 0, 0, 14), text = "Lv " .. m.level, align = Enum.TextXAlignment.Right, max = 30, z = z})
	local frac = m.hp / math.max(1, m.maxHp)
	bar(f, UDim2.fromOffset(40, 70), UDim2.new(1, -56, 0, 20), frac, hpColor(frac), z)
	label({parent = f, size = UDim2.new(0.5, 0, 0, 32), pos = UDim2.new(0.5, -16, 0, 96), text = m.hp .. " / " .. m.maxHp, align = Enum.TextXAlignment.Right, max = 26, z = z})
	local tag = (i == 1 and "LEAD" or "") .. (m.hp <= 0 and "  FAINTED" or (m.status and ("  " .. (STATUS[m.status] or m.status)) or ""))
	label({parent = f, size = UDim2.new(0.5, 0, 0, 32), pos = UDim2.fromOffset(40, 96), text = tag, max = 24, z = z}).TextColor3 = (m.hp <= 0 or m.status) and Color3.fromRGB(200, 40, 60) or Color3.fromRGB(40, 140, 170)
	typeChips(f, m.types, UDim2.fromOffset(40, 134), 28, z)
	if m.hp <= 0 then f.BackgroundColor3 = GREY end
	f.Activated:Connect(function() onTap(i) end)
	return f
end

local function showParty()
	selectTab("Party"); stopViewers(); clear(body)
	local p = refreshProfile()
	if not p then return end
	local grid = new("ScrollingFrame", {BackgroundTransparency = 1, Size = UDim2.fromScale(1, 1), CanvasSize = UDim2.new(), AutomaticCanvasSize = Enum.AutomaticSize.Y,
		ScrollBarThickness = 10, ScrollingDirection = Enum.ScrollingDirection.Y, Parent = body, ZIndex = 63},
		{new("UIGridLayout", {CellSize = UDim2.fromOffset(410, 172), CellPadding = UDim2.fromOffset(18, 18), SortOrder = Enum.SortOrder.LayoutOrder}), pad(20)})
	if #p.party == 0 then
		label({parent = body, size = UDim2.new(1, -40, 0, 80), pos = UDim2.fromOffset(20, 40), text = "No Alienmon yet. Dr. Vashti is waiting at the Observatory!", max = 30, z = 64})
	end
	for i, m in ipairs(p.party) do partyCard(grid, m, i, function(k) showSummary(k) end, 64) end
	label({parent = body, size = UDim2.new(1, -40, 0, 34), pos = UDim2.new(0, 20, 1, -44), z = 64, max = 22,
		text = "Tap an Alienmon for its summary." .. ((p.boxCount or 0) > 0 and ("   Ship storage: " .. p.boxCount) or "")})
end

showSummary = function(i)
	stopViewers(); clear(body)
	local m = profile and profile.party[i]
	if not m then return showParty() end
	local left = new("Frame", {BackgroundTransparency = 1, Size = UDim2.new(0.42, 0, 1, -40), Position = UDim2.fromOffset(20, 20), Parent = body, ZIndex = 63})
	local vbox = new("Frame", {BackgroundTransparency = 1, Size = UDim2.new(1, 0, 0, 330), Parent = left, ZIndex = 63})
	viewer(vbox, m.species, false, 64)
	label({parent = left, size = UDim2.new(1, 0, 0, 50), pos = UDim2.fromOffset(0, 340), text = (m.nick or m.species) .. "   Lv " .. m.level, max = 36, z = 64})
	typeChips(left, m.types, UDim2.fromOffset(0, 396), 32, 64)
	local ex = (m.expNext or 1) - (m.expThis or 0)
	local frac = ex > 0 and ((m.exp or 0) - (m.expThis or 0)) / ex or 1
	label({parent = left, size = UDim2.new(1, 0, 0, 28), pos = UDim2.fromOffset(0, 440), text = "EXP to next level: " .. math.max(0, (m.expNext or 0) - (m.exp or 0)), max = 22, z = 64})
	bar(left, UDim2.fromOffset(0, 472), UDim2.new(1, 0, 0, 16), frac, ACCENT, 64)
	local back = button({parent = left, size = UDim2.new(0.48, 0, 0, 84), pos = UDim2.new(0, 0, 1, -84), text = "Back", color = PINK, z = 64})
	back.Activated:Connect(showParty)
	if i ~= 1 then
		local lead = button({parent = left, size = UDim2.new(0.48, 0, 0, 84), pos = UDim2.new(0.52, 0, 1, -84), text = "Make lead", color = GOLD, z = 64})
		lead.Activated:Connect(function()
			local p = Remotes.SetLead:InvokeServer(i)
			if p then refreshProfile(p); showToast({(m.nick or m.species) .. " will lead the team!"}); showSummary(1) end
		end)
	end

	local right = new("ScrollingFrame", {BackgroundTransparency = 1, Size = UDim2.new(0.55, -20, 1, -40), Position = UDim2.new(0.45, 0, 0, 20), Parent = body, ZIndex = 63,
		CanvasSize = UDim2.new(), AutomaticCanvasSize = Enum.AutomaticSize.Y, ScrollBarThickness = 8},
		{new("UIListLayout", {Padding = UDim.new(0, 10), SortOrder = Enum.SortOrder.LayoutOrder})})
	local frac2 = m.hp / math.max(1, m.maxHp)
	local hpRow = new("Frame", {BackgroundTransparency = 1, Size = UDim2.new(1, -12, 0, 40), Parent = right, ZIndex = 63, LayoutOrder = 1})
	label({parent = hpRow, size = UDim2.new(0.4, 0, 1, 0), text = "HP " .. m.hp .. " / " .. m.maxHp .. (m.status and ("  " .. (STATUS[m.status] or "")) or ""), max = 26, z = 64})
	bar(hpRow, UDim2.new(0.42, 0, 0.5, -9), UDim2.new(0.58, 0, 0, 18), frac2, hpColor(frac2), 64)
	local top = 0
	for k = 2, 6 do top = math.max(top, m.stats[k]) end
	top = math.max(top * 1.15, 40)
	for k = 2, 6 do
		local r = new("Frame", {BackgroundTransparency = 1, Size = UDim2.new(1, -12, 0, 34), Parent = right, ZIndex = 63, LayoutOrder = k})
		label({parent = r, size = UDim2.new(0.3, 0, 1, 0), text = STAT_NAMES[k], max = 24, z = 64})
		label({parent = r, size = UDim2.new(0.12, 0, 1, 0), pos = UDim2.new(0.28, 0, 0, 0), text = tostring(m.stats[k]), align = Enum.TextXAlignment.Right, max = 24, z = 64})
		bar(r, UDim2.new(0.42, 0, 0.5, -8), UDim2.new(0.58, 0, 0, 16), m.stats[k] / top, Color3.fromRGB(150, 120, 255), 64)
	end
	label({parent = right, size = UDim2.new(1, -12, 0, 40), text = "Moves", max = 30, z = 64, order = 10})
	local mg = new("Frame", {BackgroundTransparency = 1, Size = UDim2.new(1, -12, 0, 196), Parent = right, ZIndex = 63, LayoutOrder = 11},
		{new("UIGridLayout", {CellSize = UDim2.new(0.5, -6, 0, 90), CellPadding = UDim2.fromOffset(12, 12)})})
	for _, mv in ipairs(m.moves or {}) do
		local c = new("Frame", {BackgroundColor3 = TypeChart.color(mv.type, 2), Parent = mg, ZIndex = 64}, {corner(14), stroke(INK, 3)})
		label({parent = c, size = UDim2.new(1, -16, 0, 44), pos = UDim2.fromOffset(8, 4), text = mv.name, max = 26, z = 65})
		label({parent = c, size = UDim2.new(1, -16, 0, 34), pos = UDim2.fromOffset(8, 48), z = 65, max = 20,
			text = typeName(mv.type) .. (mv.power > 0 and ("   Pow " .. mv.power) or "   Status") .. ((mv.acc and mv.acc > 0 and mv.acc < 100) and ("   Acc " .. mv.acc) or "")})
	end
	if m.evolvesTo and m.evoLevel then
		label({parent = right, size = UDim2.new(1, -12, 0, 34), text = "Evolves at Lv " .. m.evoLevel .. ".", max = 24, z = 64, order = 12})
	end
	if m.lore then
		label({parent = right, size = UDim2.new(1, -12, 0, 110), text = m.lore, max = 22, z = 64, order = 13, valign = Enum.TextYAlignment.Top})
	end
end

-- ---------- Xenodex ----------
local dexFilter = "all"
local showDexEntry
local function showDex()
	selectTab("Xenodex"); stopViewers(); clear(body)
	refreshProfile()
	dexData = Remotes.GetDex:InvokeServer() or {seen = {}, caught = {}}
	local seenN, caughtN = 0, 0
	for _ in pairs(dexData.seen) do seenN += 1 end
	for _ in pairs(dexData.caught) do caughtN += 1 end
	label({parent = body, size = UDim2.new(0.5, 0, 0, 50), pos = UDim2.fromOffset(20, 14), z = 64, max = 32,
		text = "Seen " .. seenN .. "   Linked " .. caughtN .. " / " .. #Species.list})
	local filters = {{"all", "All"}, {"seen", "Seen"}, {"caught", "Linked"}}
	for k, fdef in ipairs(filters) do
		local b = button({parent = body, size = UDim2.fromOffset(130, 64), pos = UDim2.new(1, -20 - (3 - k) * 140, 0, 12), anchor = Vector2.new(1, 0), text = fdef[2],
			color = dexFilter == fdef[1] and ACCENT or PAPER, z = 64, max = 26})
		b.Activated:Connect(function() dexFilter = fdef[1]; showDex() end)
	end
	local grid = new("ScrollingFrame", {BackgroundTransparency = 1, Size = UDim2.new(1, 0, 1, -86), Position = UDim2.fromOffset(0, 86), CanvasSize = UDim2.new(),
		AutomaticCanvasSize = Enum.AutomaticSize.Y, ScrollBarThickness = 12, Parent = body, ZIndex = 63},
		{new("UIGridLayout", {CellSize = UDim2.fromOffset(196, 112), CellPadding = UDim2.fromOffset(12, 12), SortOrder = Enum.SortOrder.LayoutOrder}), pad(16)})
	local n = 0
	for _, s in ipairs(Species.list) do
		local seen, caught = dexData.seen[s.name], dexData.caught[s.name]
		if dexFilter == "all" or (dexFilter == "seen" and seen) or (dexFilter == "caught" and caught) then
			n += 1
			local t = new("TextButton", {AutoButtonColor = seen ~= nil, Text = "", BackgroundColor3 = seen and TypeChart.color(s.types[1], 2) or GREY, Parent = grid,
				ZIndex = 64, LayoutOrder = s.dex}, {corner(14), stroke(INK, 3)})
			label({parent = t, size = UDim2.new(1, -16, 0, 30), pos = UDim2.fromOffset(10, 8), text = string.format("#%03d", s.dex) .. (caught and "   ●" or ""), max = 22, z = 65})
			label({parent = t, size = UDim2.new(1, -16, 0, 52), pos = UDim2.fromOffset(10, 44), text = seen and s.name or "???", max = 28, z = 65})
			if seen then t.Activated:Connect(function() showDexEntry(s) end) end
			if n % 40 == 0 then task.wait() end
		end
	end
	if n == 0 then
		label({parent = body, size = UDim2.new(1, -40, 0, 60), pos = UDim2.fromOffset(20, 120), text = "Nothing here yet. Explore and meet some Alienmon!", max = 28, z = 64})
	end
end

showDexEntry = function(s)
	stopViewers(); clear(body)
	local caught = dexData.caught[s.name]
	local vbox = new("Frame", {BackgroundTransparency = 1, Size = UDim2.new(0.42, 0, 0, 400), Position = UDim2.fromOffset(20, 20), Parent = body, ZIndex = 63})
	viewer(vbox, s.name, not caught, 64)
	local right = new("Frame", {BackgroundTransparency = 1, Size = UDim2.new(0.55, -20, 1, -40), Position = UDim2.new(0.45, 0, 0, 20), Parent = body, ZIndex = 63})
	label({parent = right, size = UDim2.new(1, 0, 0, 40), text = string.format("#%03d", s.dex), max = 30, z = 64})
	label({parent = right, size = UDim2.new(1, 0, 0, 60), pos = UDim2.fromOffset(0, 40), text = s.name, max = 48, z = 64})
	typeChips(right, s.types, UDim2.fromOffset(0, 112), 34, 64)
	label({parent = right, size = UDim2.new(1, 0, 0, 36), pos = UDim2.fromOffset(0, 160), z = 64, max = 24,
		text = caught and "Linked" or "Seen in the wild"}).TextColor3 = caught and Color3.fromRGB(40, 140, 170) or Color3.fromRGB(120, 110, 140)
	label({parent = right, size = UDim2.new(1, 0, 0, 230), pos = UDim2.fromOffset(0, 206), max = 26, z = 64, valign = Enum.TextYAlignment.Top,
		text = caught and (s.lore or "") or "Link with one to learn more about it."})
	if caught and s.evolvesTo and s.evoLevel then
		label({parent = right, size = UDim2.new(1, 0, 0, 36), pos = UDim2.new(0, 0, 1, -130), text = "Evolves into " .. s.evolvesTo .. " at Lv " .. s.evoLevel .. ".", max = 24, z = 64})
	end
	local back = button({parent = body, size = UDim2.fromOffset(220, 84), pos = UDim2.new(0, 20, 1, -20), anchor = Vector2.new(0, 1), text = "Back", color = PINK, z = 64})
	back.Activated:Connect(showDex)
end

-- ---------- Bag ----------
local bagSection = "items"
local battleUse -- forward: use an item in battle (closes the Bag, runs the turn)
local battleCtx = nil -- {send = fn(action), view = battle view, wild = bool} while the Bag is open in battle

local function bagRows(list)
	local sf = new("ScrollingFrame", {BackgroundTransparency = 1, Size = UDim2.new(1, 0, 1, -96), Position = UDim2.fromOffset(0, 96), CanvasSize = UDim2.new(),
		AutomaticCanvasSize = Enum.AutomaticSize.Y, ScrollBarThickness = 10, Parent = body, ZIndex = 63},
		{new("UIListLayout", {Padding = UDim.new(0, 12), SortOrder = Enum.SortOrder.LayoutOrder}), pad(16)})
	for i, row in ipairs(list) do
		local f = new("Frame", {BackgroundColor3 = PAPER, Size = UDim2.new(1, -8, 0, 112), Parent = sf, ZIndex = 64, LayoutOrder = i}, {corner(16), stroke(INK, 3)})
		label({parent = f, size = UDim2.new(0.5, 0, 0, 44), pos = UDim2.fromOffset(18, 8), text = row.name, max = 30, z = 65})
		label({parent = f, size = UDim2.new(0.16, 0, 0, 44), pos = UDim2.new(0.5, 0, 0, 8), text = "x" .. row.count, max = 30, z = 65})
		label({parent = f, size = UDim2.new(0.66, 0, 0, 50), pos = UDim2.fromOffset(18, 54), text = row.desc, max = 20, z = 65, valign = Enum.TextYAlignment.Top})
		if row.action then
			local b = button({parent = f, size = UDim2.fromOffset(190, 84), pos = UDim2.new(1, -14, 0.5, 0), anchor = Vector2.new(1, 0.5), text = row.actionText or "Use",
				color = row.count > 0 and GOLD or GREY, z = 65})
			b.Activated:Connect(function() if row.count > 0 then row.action() end end)
		end
	end
	return sf
end

local showBag
-- target picker: which of your Alienmon gets the item
useItemOn = function(it)
	clear(body); stopViewers()
	label({parent = body, size = UDim2.new(1, -40, 0, 56), pos = UDim2.fromOffset(20, 14), text = "Use " .. it.n .. " on which Alienmon?", max = 34, z = 64})
	local grid = new("ScrollingFrame", {BackgroundTransparency = 1, Size = UDim2.new(1, 0, 1, -180), Position = UDim2.fromOffset(0, 76), CanvasSize = UDim2.new(),
		AutomaticCanvasSize = Enum.AutomaticSize.Y, ScrollBarThickness = 10, Parent = body, ZIndex = 63},
		{new("UIGridLayout", {CellSize = UDim2.fromOffset(410, 172), CellPadding = UDim2.fromOffset(18, 18), SortOrder = Enum.SortOrder.LayoutOrder}), pad(20)})
	local party = battleCtx and battleCtx.view.party or (profile and profile.party) or {}
	for i, m in ipairs(party) do
		partyCard(grid, m, i, function(k)
			if battleCtx then
				battleUse({kind = "item", key = it.k, index = k})
			else
				local r = Remotes.UseItem:InvokeServer(it.k, k)
				if r then
					if r.profile then refreshProfile(r.profile) end
					showBag(); showToast(r.lines)
				end
			end
		end, 64)
	end
	local back = button({parent = body, size = UDim2.fromOffset(220, 84), pos = UDim2.new(0, 20, 1, -16), anchor = Vector2.new(0, 1), text = "Back", color = PINK, z = 64})
	back.Activated:Connect(function() showBag() end)
end

showBag = function()
	selectTab("Bag"); stopViewers(); clear(body)
	local p = refreshProfile()
	if not p then return end
	for k, sdef in ipairs({{"items", "Items"}, {"pods", "Pods"}}) do
		if not (battleCtx and sdef[1] == "pods") then
			local b = button({parent = body, size = UDim2.fromOffset(200, 70), pos = UDim2.fromOffset(20 + (k - 1) * 214, 14), text = sdef[2],
				color = bagSection == sdef[1] and ACCENT or PAPER, z = 64, max = 28})
			b.Activated:Connect(function() bagSection = sdef[1]; showBag() end)
		end
	end
	if battleCtx then
		bagSection = "items"
		label({parent = body, size = UDim2.new(0.5, 0, 0, 60), pos = UDim2.new(1, -20, 0, 18), anchor = Vector2.new(1, 0), text = "Using an item takes your turn.",
			max = 22, z = 64, align = Enum.TextXAlignment.Right})
	end
	local rows = {}
	if bagSection == "pods" then
		for _, pd in ipairs(Items.pods) do
			table.insert(rows, {name = pd.n, count = p.pods[pd.k] or 0, desc = pd.d})
		end
	else
		for _, it in ipairs(Items.list) do
			local count = p.items[it.k] or 0
			local usable
			if battleCtx then
				usable = it.use == "mon" or it.use == "team" or (it.use == "foe" and battleCtx.wild)
			else
				usable = it.use == "mon" or it.use == "team" or it.use == "field"
			end
			if count > 0 or Items.shopOpen(it.k, p.shards) then
				local row = {name = it.n, count = count, desc = it.d}
				if it.k == "jammer" and (p.jam or 0) > 0 then row.desc = it.d .. "  (" .. p.jam .. " steps left)" end
				if usable then
					row.action = function()
						if it.use == "mon" then useItemOn(it)
						elseif battleCtx then
							battleUse({kind = "item", key = it.k})
						else
							local r = Remotes.UseItem:InvokeServer(it.k, 1)
							if r then if r.profile then refreshProfile(r.profile) end; showBag(); showToast(r.lines) end
						end
					end
				end
				table.insert(rows, row)
			end
		end
	end
	if #rows == 0 then
		label({parent = body, size = UDim2.new(1, -40, 0, 60), pos = UDim2.fromOffset(20, 120), text = "Your bag is empty.", max = 28, z = 64})
	end
	bagRows(rows)
end

-- ---------- open / close ----------
local function open(which)
	dim.Visible = true; hub.Visible = true
	fit()
	local s = hubScale.Scale
	hubScale.Scale = s * 0.92
	TweenService:Create(hubScale, TweenInfo.new(0.16, Enum.EasingStyle.Back), {Scale = s}):Play()
	tabsBar.Visible = battleCtx == nil
	body.Size = battleCtx and UDim2.new(1, -32, 1, -112) or UDim2.new(1, -214, 1, -112)
	body.Position = battleCtx and UDim2.fromOffset(16, 98) or UDim2.fromOffset(198, 98)
	title.Text = battleCtx and "BAG" or "LINKER"
	if which == "Xenodex" then showDex() elseif which == "Bag" then showBag() else showParty() end
end

local function hideHub()
	stopViewers(); clear(body)
	dim.Visible = false; hub.Visible = false; toast.Visible = false
end
-- closing the battle Bag without using anything gives the player their turn back
function _G.AlienmonCloseLinker()
	local wasBattle = battleCtx
	battleCtx = nil
	hideHub()
	if wasBattle and wasBattle.onCancel then wasBattle.onCancel() end
end
battleUse = function(action)
	local ctx = battleCtx
	battleCtx = nil
	hideHub()
	if ctx then ctx.send(action) end
end

-- called by TouchUI's Bag button: send(action) runs a battle turn, onCancel brings the controls back
function _G.AlienmonOpenBattleBag(view, send, onCancel)
	battleCtx = {view = view, send = send, wild = view.trainer == nil, onCancel = onCancel}
	open("Bag")
end

closeBtn.Activated:Connect(function() _G.AlienmonCloseLinker() end)
partyTab.Activated:Connect(showParty)
dexTab.Activated:Connect(showDex)
bagTab.Activated:Connect(showBag)
linkerBtn.Activated:Connect(function()
	if battleFrame.Visible then return end
	if hub.Visible then _G.AlienmonCloseLinker() else open(current or "Party") end
end)
battleFrame:GetPropertyChangedSignal("Visible"):Connect(function()
	linkerBtn.Visible = not battleFrame.Visible
	if battleFrame.Visible and hub.Visible and not battleCtx then _G.AlienmonCloseLinker() end
end)

-- ---------- Supply shop ----------
local shopPanel = new("Frame", {Name = "Shop", BackgroundColor3 = PAPER, Size = UDim2.fromOffset(1000, 720), Position = UDim2.fromScale(0.5, 0.5), AnchorPoint = Vector2.new(0.5, 0.5),
	Visible = false, ZIndex = 70, Parent = root}, {corner(26), stroke(INK, 6)})
local shopScale = new("UIScale", {Parent = shopPanel})
local function fitShop()
	local v = workspace.CurrentCamera.ViewportSize
	shopScale.Scale = math.clamp(math.min((v.X - 24) / 1000, (v.Y - 24) / 720), 0.4, 1.3)
end
fitShop()
workspace.CurrentCamera:GetPropertyChangedSignal("ViewportSize"):Connect(fitShop)
local shopHead = new("Frame", {BackgroundColor3 = INK, Size = UDim2.new(1, 0, 0, 84), Parent = shopPanel, ZIndex = 71}, {corner(22)})
new("Frame", {BackgroundColor3 = INK, Size = UDim2.new(1, 0, 0, 30), Position = UDim2.new(0, 0, 1, -30), Parent = shopHead, ZIndex = 71, BorderSizePixel = 0})
label({parent = shopHead, size = UDim2.new(0.4, 0, 0, 56), pos = UDim2.fromOffset(24, 14), text = "SUPPLY", max = 44, z = 72}).TextColor3 = ACCENT
local shopWallet = label({parent = shopHead, size = UDim2.new(0.4, 0, 0, 44), pos = UDim2.new(1, -124, 0, 20), anchor = Vector2.new(1, 0), text = "", max = 30, z = 72,
	align = Enum.TextXAlignment.Right})
shopWallet.TextColor3 = GOLD
local shopClose = button({parent = shopHead, size = UDim2.fromOffset(84, 64), pos = UDim2.new(1, -14, 0, 10), anchor = Vector2.new(1, 0), text = "X", color = PINK, z = 73, max = 36})
local shopSay = new("TextLabel", {BackgroundColor3 = PAPER2, Font = FONT, TextScaled = true, TextColor3 = INK, TextWrapped = true, TextXAlignment = Enum.TextXAlignment.Left,
	Size = UDim2.new(1, -32, 0, 70), Position = UDim2.fromOffset(16, 96), Parent = shopPanel, ZIndex = 71}, {corner(14), pad(12), new("UITextSizeConstraint", {MaxTextSize = 26})})
local shopList = new("ScrollingFrame", {BackgroundTransparency = 1, Size = UDim2.new(1, -16, 1, -190), Position = UDim2.fromOffset(8, 180), CanvasSize = UDim2.new(),
	AutomaticCanvasSize = Enum.AutomaticSize.Y, ScrollBarThickness = 10, Parent = shopPanel, ZIndex = 71},
	{new("UIListLayout", {Padding = UDim.new(0, 12), SortOrder = Enum.SortOrder.LayoutOrder}), pad(10)})

local shopData = nil
local function owned(p, k) return (Items.byKey[k].pod and p.pods[k] or p.items[k]) or 0 end
local function paintShop()
	clear(shopList)
	local p = shopData.profile
	shopWallet.Text = "Stardust " .. p.dust
	for i, k in ipairs(shopData.shelf) do
		local it = Items.byKey[k]
		local price = shopData.price[k]
		local qty = 1
		local f = new("Frame", {BackgroundColor3 = PAPER, Size = UDim2.new(1, -8, 0, 120), Parent = shopList, ZIndex = 72, LayoutOrder = i}, {corner(16), stroke(INK, 3)})
		label({parent = f, size = UDim2.new(0.42, 0, 0, 44), pos = UDim2.fromOffset(18, 8), text = it.n, max = 30, z = 73})
		label({parent = f, size = UDim2.new(0.42, 0, 0, 56), pos = UDim2.fromOffset(18, 56), text = it.d, max = 18, z = 73, valign = Enum.TextYAlignment.Top})
		label({parent = f, size = UDim2.new(0.1, 0, 0, 40), pos = UDim2.new(0.43, 0, 0, 10), text = price .. " SD", max = 26, z = 73})
		label({parent = f, size = UDim2.new(0.1, 0, 0, 34), pos = UDim2.new(0.43, 0, 0, 60), text = "Have " .. owned(p, k), max = 22, z = 73})
		local minus = button({parent = f, size = UDim2.fromOffset(76, 76), pos = UDim2.new(0.54, 0, 0.5, 0), anchor = Vector2.new(0, 0.5), text = "-", z = 73, max = 40})
		local q = label({parent = f, size = UDim2.fromOffset(60, 60), pos = UDim2.new(0.54, 84, 0.5, 0), anchor = Vector2.new(0, 0.5), text = "1", align = Enum.TextXAlignment.Center, max = 34, z = 73})
		local plus = button({parent = f, size = UDim2.fromOffset(76, 76), pos = UDim2.new(0.54, 152, 0.5, 0), anchor = Vector2.new(0, 0.5), text = "+", z = 73, max = 40})
		local buy = button({parent = f, size = UDim2.fromOffset(150, 84), pos = UDim2.new(1, -14, 0.5, 0), anchor = Vector2.new(1, 0.5), text = "Buy", color = GOLD, z = 73})
		local function upd()
			q.Text = tostring(qty)
			buy.Text = "Buy " .. (price * qty)
			buy.BackgroundColor3 = (price * qty <= p.dust) and GOLD or GREY
		end
		upd()
		minus.Activated:Connect(function() qty = math.max(1, qty - 1); upd() end)
		plus.Activated:Connect(function() qty = math.min(99, qty + 1); upd() end)
		buy.Activated:Connect(function()
			local r = Remotes.ShopBuy:InvokeServer(k, qty)
			if not r then return end
			shopSay.Text = table.concat(r.lines, "  ")
			if r.ok and r.profile then shopData.profile = r.profile; paintShop() end
		end)
	end
end

local function closeShop()
	shopPanel.Visible = false; dim.Visible = hub.Visible
end
shopClose.Activated:Connect(function()
	shopSay.Text = "Clerk: Come back anytime!"
	task.delay(0.25, closeShop)
end)

Remotes:WaitForChild("ShopOpen").OnClientEvent:Connect(function(data)
	if battleFrame.Visible then return end
	if hub.Visible then _G.AlienmonCloseLinker() end
	shopData = data
	shopSay.Text = "Clerk: " .. data.greet
	paintShop()
	dim.Visible = true
	shopPanel.Visible = true
end)
dim.Activated:Connect(function()
	if shopPanel.Visible then closeShop() elseif hub.Visible and not battleCtx then _G.AlienmonCloseLinker() end
end)

-- the shop counter is inside the Supply room: walking out, or a battle starting, closes it
player:GetAttributeChangedSignal("Indoors"):Connect(function()
	if shopPanel.Visible and player:GetAttribute("Indoors") ~= "shop" then closeShop() end
end)
battleFrame:GetPropertyChangedSignal("Visible"):Connect(function()
	if battleFrame.Visible and shopPanel.Visible then closeShop() end
end)

-- the story's letterbox hides the Linker button by its text; keep the hub closed during scenes too
linkerBtn:GetPropertyChangedSignal("Visible"):Connect(function()
	if not linkerBtn.Visible and hub.Visible and not battleCtx then _G.AlienmonCloseLinker() end
	if not linkerBtn.Visible and shopPanel.Visible and not battleFrame.Visible then closeShop() end
end)
