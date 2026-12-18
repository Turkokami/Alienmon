-- Touch-first battle and Linker UI. Every control is a big thumb target (min 72 px at tablet scale),
-- the bottom-right 2x2 move grid sits under the right thumb, Beam/Party/Run under the left, and the
-- dialogue box advances on a tap anywhere. Works with mouse and gamepad too (buttons are Selectable).
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local TweenService = game:GetService("TweenService")
local RunService = game:GetService("RunService")

local player = Players.LocalPlayer
local Shared = ReplicatedStorage:WaitForChild("Shared")
local TypeChart = require(Shared.TypeChart)
local Remotes = ReplicatedStorage:WaitForChild("Remotes")
local Moves = require(Shared.Data.Moves)
local Stage = require(script.Parent:WaitForChild("BattleStage"))

local INK = Color3.fromRGB(27, 20, 36)
local PAPER = Color3.fromRGB(248, 244, 255)
local ACCENT = Color3.fromRGB(95, 242, 255)
local FONT = Enum.Font.FredokaOne

-- ---------- helpers ----------
local function new(class, props, children)
	local o = Instance.new(class)
	for k, v in pairs(props or {}) do o[k] = v end
	for _, c in ipairs(children or {}) do c.Parent = o end
	return o
end
local function corner(r) return new("UICorner", {CornerRadius = UDim.new(0, r or 14)}) end
local function stroke(c, t) return new("UIStroke", {Color = c or INK, Thickness = t or 3, ApplyStrokeMode = Enum.ApplyStrokeMode.Border}) end

local gui = new("ScreenGui", {Name = "AlienmonUI", ResetOnSpawn = false, IgnoreGuiInset = true, ZIndexBehavior = Enum.ZIndexBehavior.Sibling, Parent = player:WaitForChild("PlayerGui")})

-- Scale the whole UI to the screen: phones ~0.8, tablets ~1.0-1.2, desktop 1.0
local scale = new("UIScale", {Parent = gui})
local function rescale()
	local v = workspace.CurrentCamera.ViewportSize
	scale.Scale = math.clamp(math.min(v.X / 1180, v.Y / 820), 0.62, 1.25)
end
rescale()
workspace.CurrentCamera:GetPropertyChangedSignal("ViewportSize"):Connect(rescale)

local function button(props)
	local b = new("TextButton", {
		AutoButtonColor = true, Font = FONT, TextScaled = true, TextColor3 = INK, BackgroundColor3 = props.color or PAPER,
		Size = props.size, Position = props.pos, AnchorPoint = props.anchor or Vector2.zero, Text = props.text or "", Parent = props.parent,
		Selectable = true,
	}, {corner(18), stroke(INK, 4), new("UIPadding", {PaddingLeft = UDim.new(0, 10), PaddingRight = UDim.new(0, 10), PaddingTop = UDim.new(0, 6), PaddingBottom = UDim.new(0, 6)}),
		new("UITextSizeConstraint", {MaxTextSize = props.maxText or 34})})
	return b
end

-- ---------- dialogue box (tap to advance) ----------
local dialog = new("TextButton", {Name = "Dialog", AutoButtonColor = false, Text = "", BackgroundColor3 = PAPER, Size = UDim2.new(0.62, 0, 0, 130),
	Position = UDim2.new(0.5, 0, 1, -24), AnchorPoint = Vector2.new(0.5, 1), Visible = false, ZIndex = 20, Parent = gui}, {corner(20), stroke(INK, 5)})
local dialogText = new("TextLabel", {BackgroundTransparency = 1, Size = UDim2.new(1, -40, 1, -24), Position = UDim2.fromOffset(20, 12), Font = FONT, TextScaled = true,
	TextColor3 = INK, TextXAlignment = Enum.TextXAlignment.Left, TextWrapped = true, ZIndex = 21, Parent = dialog}, {new("UITextSizeConstraint", {MaxTextSize = 36})})
local dialogArrow = new("TextLabel", {BackgroundTransparency = 1, Size = UDim2.fromOffset(30, 30), Position = UDim2.new(1, -36, 1, -36), Text = "▼", Font = FONT, TextScaled = true, TextColor3 = INK, ZIndex = 21, Parent = dialog})

local queue, showing, onDone = {}, false, nil
local advance = Instance.new("BindableEvent")
dialog.Activated:Connect(function() advance:Fire() end)

-- Show lines one at a time; resolves when the player has tapped through them all.
-- Calls are queued: a second say() waits until the first has finished, so messages never overlap.
local sayBusy = false
local function say(lines, waitForTap, onLine)
	if not lines or #lines == 0 then return end
	while sayBusy do task.wait() end
	sayBusy = true
	dialog.Visible = true
	for i, line in ipairs(lines) do
		dialogText.Text = line
		dialogArrow.Visible = waitForTap ~= false
		if onLine then dialogArrow.Visible = false; onLine(i); dialogArrow.Visible = waitForTap ~= false end
		if waitForTap == false then task.wait(1.1) else
			local t0 = os.clock()
			local con
			local done = false
			con = advance.Event:Connect(function() if os.clock() - t0 > 0.15 then done = true end end)
			while not done do task.wait() if os.clock() - t0 > 6 then done = true end end
			con:Disconnect()
		end
	end
	dialog.Visible = false
	sayBusy = false
end

-- ---------- battle screen ----------
-- transparent: the battle itself is staged in the 3D world behind the HUD (BattleStage)
local battle = new("Frame", {Name = "Battle", BackgroundTransparency = 1, Size = UDim2.fromScale(1, 1), Visible = false, Parent = gui})

local function statusCard(anchorRight)
	local f = new("Frame", {BackgroundColor3 = PAPER, Size = UDim2.fromOffset(380, 120), AnchorPoint = anchorRight and Vector2.new(1, 0) or Vector2.zero,
		Parent = battle}, {corner(16), stroke(INK, 4)})
	local nameL = new("TextLabel", {BackgroundTransparency = 1, Font = FONT, TextScaled = true, TextXAlignment = Enum.TextXAlignment.Left, TextColor3 = INK,
		Size = UDim2.new(0.7, 0, 0, 38), Position = UDim2.fromOffset(16, 8), Parent = f})
	local lvL = new("TextLabel", {BackgroundTransparency = 1, Font = FONT, TextScaled = true, TextXAlignment = Enum.TextXAlignment.Right, TextColor3 = INK,
		Size = UDim2.new(0.3, -24, 0, 34), Position = UDim2.new(0.7, 8, 0, 10), Parent = f})
	local track = new("Frame", {BackgroundColor3 = INK, Size = UDim2.new(1, -32, 0, 18), Position = UDim2.fromOffset(16, 54), Parent = f}, {corner(9)})
	local fill = new("Frame", {BackgroundColor3 = Color3.fromRGB(63, 220, 110), Size = UDim2.fromScale(1, 1), Parent = track}, {corner(9)})
	local hpL = new("TextLabel", {BackgroundTransparency = 1, Font = FONT, TextScaled = true, TextXAlignment = Enum.TextXAlignment.Right, TextColor3 = INK,
		Size = UDim2.new(1, -32, 0, 28), Position = UDim2.fromOffset(16, 78), Parent = f})
	local typesL = new("TextLabel", {BackgroundTransparency = 1, Font = FONT, TextScaled = true, TextXAlignment = Enum.TextXAlignment.Left, TextColor3 = INK,
		Size = UDim2.new(0.6, 0, 0, 26), Position = UDim2.fromOffset(16, 80), Parent = f})
	return {frame = f, name = nameL, lv = lvL, fill = fill, hp = hpL, types = typesL}
end

local foeCard = statusCard(false); foeCard.frame.Position = UDim2.fromOffset(40, 40)
local myCard = statusCard(true); myCard.frame.Position = UDim2.new(1, -40, 0, 40) -- top corners: the battle line stays clear

-- Creature stand-ins: type-coloured orbs with the name. Swap for ViewportFrames with the 3D models
-- (see roblox/README.md, "Models").
local function creatureOrb(pos, size)
	local o = new("Frame", {Size = UDim2.fromOffset(size, size), Position = pos, AnchorPoint = Vector2.new(0.5, 0.5), Parent = battle}, {corner(size), stroke(INK, 5)})
	local label = new("TextLabel", {BackgroundTransparency = 1, Size = UDim2.fromScale(0.9, 0.3), Position = UDim2.fromScale(0.05, 0.35), Font = FONT, TextScaled = true,
		TextColor3 = Color3.new(1, 1, 1), TextStrokeTransparency = 0.2, Parent = o})
	return o, label
end
local foeOrb, foeOrbL = creatureOrb(UDim2.fromScale(0.68, 0.24), 220)
local myOrb, myOrbL = creatureOrb(UDim2.fromScale(0.28, 0.5), 260)
-- The creatures now stand in the world (BattleStage); the orbs stay only as a hidden fallback.
foeOrb.Visible = false; myOrb.Visible = false

-- Controls
local controls = new("Frame", {BackgroundTransparency = 1, Size = UDim2.new(1, 0, 0, 300), Position = UDim2.new(0, 0, 1, 0), AnchorPoint = Vector2.new(0, 1), Parent = battle})
local moveButtons = {}
for i = 1, 4 do
	local col, row = (i - 1) % 2, math.floor((i - 1) / 2)
	local b = button({parent = controls, size = UDim2.fromOffset(300, 118), anchor = Vector2.new(1, 1),
		pos = UDim2.new(1, -24 - (1 - col) * 316, 1, -24 - (1 - row) * 132), text = "-", maxText = 30})
	moveButtons[i] = b
end
local beamBtn = button({parent = controls, size = UDim2.fromOffset(200, 118), anchor = Vector2.new(0, 1), pos = UDim2.new(0, 24, 1, -156), text = "Beam", color = ACCENT})
local partyBtn = button({parent = controls, size = UDim2.fromOffset(200, 118), anchor = Vector2.new(0, 1), pos = UDim2.new(0, 24, 1, -24), text = "Party"})
local runBtn = button({parent = controls, size = UDim2.fromOffset(150, 118), anchor = Vector2.new(0, 1), pos = UDim2.new(0, 240, 1, -24), text = "Run", color = Color3.fromRGB(255, 200, 200)})

-- Party picker
local partyPanel = new("Frame", {BackgroundColor3 = PAPER, Size = UDim2.fromOffset(560, 600), Position = UDim2.fromScale(0.5, 0.5), AnchorPoint = Vector2.new(0.5, 0.5),
	Visible = false, ZIndex = 30, Parent = gui}, {corner(22), stroke(INK, 5), new("UIListLayout", {Padding = UDim.new(0, 10), HorizontalAlignment = Enum.HorizontalAlignment.Center}),
	new("UIPadding", {PaddingTop = UDim.new(0, 16), PaddingBottom = UDim.new(0, 16)})})

-- Sync bar (capture)
local syncPanel = new("Frame", {BackgroundColor3 = PAPER, Size = UDim2.fromOffset(760, 260), Position = UDim2.fromScale(0.5, 0.55), AnchorPoint = Vector2.new(0.5, 0.5),
	Visible = false, ZIndex = 40, Parent = gui}, {corner(22), stroke(INK, 5)})
new("TextLabel", {BackgroundTransparency = 1, Size = UDim2.new(1, -40, 0, 44), Position = UDim2.fromOffset(20, 12), Font = FONT, TextScaled = true, TextColor3 = INK,
	Text = "Tune the Sync bar - tap LOCK inside the window!", ZIndex = 41, Parent = syncPanel})
local syncTrack = new("Frame", {BackgroundColor3 = INK, Size = UDim2.new(1, -60, 0, 50), Position = UDim2.fromOffset(30, 70), ZIndex = 41, Parent = syncPanel}, {corner(12)})
local syncWindow = new("Frame", {BackgroundColor3 = ACCENT, ZIndex = 42, Parent = syncTrack}, {corner(10)})
local syncCursor = new("Frame", {BackgroundColor3 = Color3.fromRGB(255, 138, 30), Size = UDim2.new(0, 10, 1, 16), AnchorPoint = Vector2.new(0.5, 0.5), Position = UDim2.fromScale(0, 0.5), ZIndex = 43, Parent = syncTrack}, {corner(5)})
local lockBtn = button({parent = syncPanel, size = UDim2.new(1, -60, 0, 100), pos = UDim2.fromOffset(30, 140), text = "LOCK", color = Color3.fromRGB(255, 210, 63), maxText = 48})
lockBtn.ZIndex = 41

-- ---------- state ----------
local busy = false
local view = nil

local function hpColor(f)
	if f > 0.5 then return Color3.fromRGB(63, 220, 110) elseif f > 0.2 then return Color3.fromRGB(255, 200, 40) end
	return Color3.fromRGB(230, 60, 60)
end

local function paintCard(card, m)
	card.name.Text = m.nick or m.species
	card.lv.Text = "Lv " .. m.level
	local f = math.clamp(m.hp / m.maxHp, 0, 1)
	TweenService:Create(card.fill, TweenInfo.new(0.5), {Size = UDim2.fromScale(f, 1), BackgroundColor3 = hpColor(f)}):Play()
	card.hp.Text = m.hp .. " / " .. m.maxHp
	card.types.Text = table.concat(m.types, " / ") .. (m.status and ("  " .. string.upper(m.status)) or "")
end

local function setHp(card, hp, max)
	local f = math.clamp(hp / math.max(max, 1), 0, 1)
	TweenService:Create(card.fill, TweenInfo.new(0.45), {Size = UDim2.fromScale(f, 1), BackgroundColor3 = hpColor(f)}):Play()
	card.hp.Text = hp .. " / " .. max
end

local function paint(v)
	view = v
	paintCard(foeCard, v.foe); paintCard(myCard, v.player)
	foeOrb.BackgroundColor3 = TypeChart.color(v.foe.types[1]); foeOrbL.Text = v.foe.species
	myOrb.BackgroundColor3 = TypeChart.color(v.player.types[1]); myOrbL.Text = v.player.nick or v.player.species
	for i, b in ipairs(moveButtons) do
		local mv = v.player.moves[i]
		if mv then
			b.Visible = true
			local typeLabel = (mv.type == "None") and "Normal" or mv.type
			b.Text = mv.name .. "\n" .. typeLabel .. (mv.power > 0 and ("  " .. mv.power) or "")
			b.BackgroundColor3 = TypeChart.color(mv.type, 2)
		else b.Visible = false end
	end
	beamBtn.Visible = v.trainer == nil
	runBtn.Visible = v.trainer == nil
end

local function setControls(on)
	controls.Visible = on
end

local function shake(orb)
	local p = orb.Position
	for i = 1, 6 do orb.Position = p + UDim2.fromOffset((i % 2 == 0) and 10 or -10, 0); task.wait(0.04) end
	orb.Position = p
end

local MOVE_TYPES = {}
for i, mv in ipairs(Moves) do MOVE_TYPES[i] = mv.t end

-- Each event carries `at`, the dialogue line it belongs to (BattleEngine). While that line is on
-- screen the stage animates it and the HP bar moves, so words and action stay together.
local function lineHook(events, v)
	local byLine = {}
	for _, e in ipairs(events or {}) do
		local k = e.at or 0
		byLine[k] = byLine[k] or {}
		table.insert(byLine[k], e)
	end
	local function run(list)
		for _, e in ipairs(list or {}) do
			if e.kind == "hit" or e.kind == "beam" or e.kind == "faint" then Stage.play({e}, MOVE_TYPES) end
			if (e.kind == "hit" or e.kind == "hp") and e.hp then
				local who = e.target or e.who
				setHp(who == "foe" and foeCard or myCard, e.hp, e.max)
			elseif e.kind == "swap" or e.kind == "foe_out" or e.kind == "evolve" then
				Stage.sync(v)
			end
		end
	end
	return function(i)
		if i == 1 then run(byLine[0]) end
		run(byLine[i])
	end
end

local function send(action)
	if busy then return end
	busy = true
	setControls(false)
	Remotes.BattleAction:InvokeServer(action)
	busy = false
end

Remotes.BattleUpdate.OnClientEvent:Connect(function(res)
	busy = true
	setControls(false)
	say(res.lines, nil, lineHook(res.events, res.view))
	Stage.sync(res.view)
	paint(res.view)
	if res.result == "need_swap" then
		busy = false
		_G.AlienmonOpenParty(true)
	elseif res.result then
		battle.Visible = false
		Stage.stop()
		busy = false
	else
		busy = false
		setControls(true)
	end
end)

Remotes.BattleStart.OnClientEvent:Connect(function(v, lines)
	paint(v)
	Stage.start(v)
	battle.Visible = true
	setControls(false)
	say(lines)
	setControls(true)
end)

Remotes.Notice.OnClientEvent:Connect(function(lines) task.spawn(say, lines) end)

for i, b in ipairs(moveButtons) do b.Activated:Connect(function() send({kind = "move", slot = i}) end) end
runBtn.Activated:Connect(function() send({kind = "run"}) end)

-- Party (also used for forced swaps after a faint)
function _G.AlienmonOpenParty(forced)
	for _, c in ipairs(partyPanel:GetChildren()) do if c:IsA("TextButton") then c:Destroy() end end
	local prof = view and view.party or {}
	for i, m in ipairs(prof) do
		local b = button({parent = partyPanel, size = UDim2.new(0.92, 0, 0, 80), text = m.species .. "   Lv " .. m.level .. "   " .. m.hp .. "/" .. m.maxHp, maxText = 28})
		b.ZIndex = 31
		b.BackgroundColor3 = (i == view.pi) and ACCENT or (m.hp > 0 and PAPER or Color3.fromRGB(200, 190, 210))
		b.Activated:Connect(function()
			if m.hp <= 0 or i == view.pi then return end
			partyPanel.Visible = false
			send({kind = "swap", index = i})
		end)
	end
	if not forced then
		local c = button({parent = partyPanel, size = UDim2.new(0.5, 0, 0, 70), text = "Back", color = Color3.fromRGB(255, 200, 200)})
		c.ZIndex = 31
		c.Activated:Connect(function() partyPanel.Visible = false; setControls(true) end)
	end
	setControls(false)
	partyPanel.Visible = true
end
partyBtn.Activated:Connect(function() if not busy then _G.AlienmonOpenParty(false) end end)

-- Beam: pick the strongest pod you have, then the Sync bar
local syncRun = nil
beamBtn.Activated:Connect(function()
	if busy then return end
	local prof = Remotes.GetProfile:InvokeServer()
	local podKey
	for _, k in ipairs({"singularity", "harmonic", "stasis"}) do
		if prof and prof.pods[k] and prof.pods[k] > 0 and (k == "stasis" or (view.foe.hp / view.foe.maxHp) < 0.5) then podKey = k end
	end
	if not podKey then for _, k in ipairs({"stasis", "harmonic", "singularity"}) do if prof.pods[k] and prof.pods[k] > 0 then podKey = k break end end end
	if not podKey then task.spawn(say, {"You're out of pods!"}) return end
	local bar = Remotes.SyncStart:InvokeServer(podKey)
	if not bar then return end
	setControls(false)
	syncWindow.Size = UDim2.new(bar.w / 150, 0, 1, 0)
	syncWindow.Position = UDim2.new((bar.c - bar.w / 2) / 150, 0, 0, 0)
	syncPanel.Visible = true
	local x, dir = 10, 1
	syncRun = RunService.RenderStepped:Connect(function(dt)
		x = x + dir * bar.speed * dt * 60
		if x >= 150 then x, dir = 150, -1 elseif x <= 0 then x, dir = 0, 1 end
		syncCursor.Position = UDim2.fromScale(x / 150, 0.5)
	end)
	local con
	con = lockBtn.Activated:Connect(function()
		con:Disconnect()
		if syncRun then syncRun:Disconnect(); syncRun = nil end
		local stopAt = syncCursor.Position.X.Scale * 150
		task.wait(0.35)
		syncPanel.Visible = false
		send({kind = "sync", x = stopAt})
	end)
end)

-- ---------- overworld HUD: Linker button (party + Xenodex count) ----------
local linker = button({parent = gui, size = UDim2.fromOffset(150, 90), anchor = Vector2.new(1, 0), pos = UDim2.new(1, -20, 0, 70), text = "Linker", color = ACCENT})
local linkerPanel = new("Frame", {BackgroundColor3 = PAPER, Size = UDim2.fromOffset(560, 640), Position = UDim2.fromScale(0.5, 0.5), AnchorPoint = Vector2.new(0.5, 0.5),
	Visible = false, ZIndex = 50, Parent = gui}, {corner(22), stroke(INK, 5), new("UIListLayout", {Padding = UDim.new(0, 10), HorizontalAlignment = Enum.HorizontalAlignment.Center}),
	new("UIPadding", {PaddingTop = UDim.new(0, 16)})})
linker.Activated:Connect(function()
	if battle.Visible then return end
	if linkerPanel.Visible then linkerPanel.Visible = false return end
	for _, c in ipairs(linkerPanel:GetChildren()) do if c:IsA("TextLabel") or c:IsA("TextButton") then c:Destroy() end end
	local prof = Remotes.GetProfile:InvokeServer()
	if not prof then return end
	new("TextLabel", {BackgroundTransparency = 1, Size = UDim2.new(0.9, 0, 0, 50), Font = FONT, TextScaled = true, TextColor3 = INK, ZIndex = 51,
		Text = "Xenodex " .. prof.caught .. " / " .. prof.total .. "    Stardust " .. prof.dust, Parent = linkerPanel})
	new("TextLabel", {BackgroundTransparency = 1, Size = UDim2.new(0.9, 0, 0, 40), Font = FONT, TextScaled = true, TextColor3 = INK, ZIndex = 51,
		Text = "Pods  S " .. (prof.pods.stasis or 0) .. "  H " .. (prof.pods.harmonic or 0) .. "  Sg " .. (prof.pods.singularity or 0), Parent = linkerPanel})
	for _, m in ipairs(prof.party) do
		local l = new("TextLabel", {BackgroundColor3 = TypeChart.color(m.types[1], 2), Size = UDim2.new(0.92, 0, 0, 72), Font = FONT, TextScaled = true, TextColor3 = INK, ZIndex = 51,
			Text = (m.nick or m.species) .. "   Lv " .. m.level .. "   " .. m.hp .. "/" .. m.maxHp, Parent = linkerPanel}, {corner(14), stroke(INK, 3)})
		l.TextWrapped = true
	end
	local close = button({parent = linkerPanel, size = UDim2.new(0.5, 0, 0, 70), text = "Close"})
	close.ZIndex = 51
	close.Activated:Connect(function() linkerPanel.Visible = false end)
	linkerPanel.Visible = true
end)

-- Hide the Roblox jump button while in battle (thumbstick already locked by WalkSpeed 0).
battle:GetPropertyChangedSignal("Visible"):Connect(function()
	linker.Visible = not battle.Visible
end)


