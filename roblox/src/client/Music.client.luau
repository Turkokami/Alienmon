-- Music: Dustara's theme while exploring, Battle Spark in battles, Victory! after a win, and everything
-- turned down while a recorded line is speaking. Track ids live in Shared.Data.Audio (0 = not uploaded).
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local SoundService = game:GetService("SoundService")
local TweenService = game:GetService("TweenService")
local RunService = game:GetService("RunService")
local Players = game:GetService("Players")

local Audio = require(ReplicatedStorage:WaitForChild("Shared"):WaitForChild("Data"):WaitForChild("Audio"))
local Voice = require(script.Parent:WaitForChild("Voice"))
local Remotes = ReplicatedStorage:WaitForChild("Remotes")
local player = Players.LocalPlayer

local VOLUME = {overworld = 0.35, battle = 0.4, victory = 0.45}
local tracks = {}
for name, id in pairs(Audio.music) do
	if id ~= 0 then
		local s = Instance.new("Sound")
		s.Name = "Music_" .. name
		s.SoundId = "rbxassetid://" .. id
		s.Looped = name ~= "victory"
		s.Volume = 0
		s.Parent = SoundService
		tracks[name] = s
	end
end

local current
local function switch(name)
	if current == name then return end
	for n, s in pairs(tracks) do
		if n ~= name and s.IsPlaying then
			local t = TweenService:Create(s, TweenInfo.new(0.8), {Volume = 0})
			t:Play()
			t.Completed:Once(function() if current ~= n then s:Stop() end end)
		end
	end
	current = name
	local s = tracks[name]
	if s then
		if not s.IsPlaying then s.TimePosition = 0; s:Play() end
		TweenService:Create(s, TweenInfo.new(0.8), {Volume = VOLUME[name]}):Play()
	end
end

-- battle screen open -> battle music; a win plays the fanfare, then back to the world theme
local inBattle, fanfare = false, false
Remotes:WaitForChild("BattleUpdate").OnClientEvent:Connect(function(res)
	if res.result == "win" or res.result == "caught" then
		fanfare = true
		switch("victory")
		task.delay(tracks.victory and math.min(tracks.victory.TimeLength > 0 and tracks.victory.TimeLength or 8, 12) or 0, function()
			fanfare = false
			if not inBattle then switch("overworld") end
		end)
	end
end)

RunService.Heartbeat:Connect(function()
	local ui = player.PlayerGui:FindFirstChild("AlienmonUI")
	local b = ui and ui:FindFirstChild("Battle")
	local nowBattle = b and b.Visible or false
	if nowBattle ~= inBattle then
		inBattle = nowBattle
		if inBattle then switch("battle") elseif not fanfare then switch("overworld") end
	end
	-- duck under recorded lines
	local s = current and tracks[current]
	if s and s.IsPlaying then
		local want = VOLUME[current] * (Voice.speaking and 0.25 or 1)
		s.Volume = s.Volume + (want - s.Volume) * 0.1
	end
end)

switch("overworld")
