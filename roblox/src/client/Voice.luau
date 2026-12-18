-- Recorded voice for story lines. Roblox limits how many audio files an account can upload, so lines
-- are packed into a few long "voice sheets"; Shared.Data.VoiceIndex maps each line's file name to
-- {sheet number, start second, length}; Shared.Data.Audio holds the sheets' asset ids.
-- Lines without a recording (or whose sheet is not uploaded yet) simply play silently.
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local SoundService = game:GetService("SoundService")

local Voice = {}
local index = {}
local ok, idx = pcall(function() return require(ReplicatedStorage.Shared.Data.VoiceIndex) end)
if ok and type(idx) == "table" then index = idx end
local Audio = require(ReplicatedStorage.Shared.Data.Audio)
local function sheetId(n) return Audio.voiceSheets[n + 1] or 0 end
Voice.speaking = false -- music ducks while true

local sheets = {} -- asset id -> Sound (one per sheet, reused)

local function sheet(id)
	if not sheets[id] then
		local s = Instance.new("Sound")
		s.SoundId = "rbxassetid://" .. id
		s.Volume = 1
		s.Parent = SoundService
		sheets[id] = s
	end
	return sheets[id]
end

-- plays one line; returns a handle for stop(), or nil when there is no recording
function Voice.play(file)
	local e = index[file]
	if not e or sheetId(e[1]) == 0 then return nil end
	local s = sheet(sheetId(e[1]))
	s.TimePosition = e[2]
	s:Play()
	Voice.speaking = true
	local handle = {sound = s, token = {}}
	s:SetAttribute("Token", tostring(handle.token))
	task.delay(e[3] + 0.05, function()
		if s:GetAttribute("Token") == tostring(handle.token) then s:Stop(); Voice.speaking = false end
	end)
	return handle
end

function Voice.stop(handle)
	if handle and handle.sound:GetAttribute("Token") == tostring(handle.token) then handle.sound:Stop(); Voice.speaking = false end
end

-- preload every sheet so the first line is not late
task.spawn(function()
	local ids = {}
	for _, e in pairs(index) do if sheetId(e[1]) ~= 0 then ids[sheetId(e[1])] = true end end
	local list = {}
	for id in pairs(ids) do table.insert(list, sheet(id)) end
	if #list > 0 then pcall(function() game:GetService("ContentProvider"):PreloadAsync(list) end) end
end)

return Voice
