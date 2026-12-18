-- Recorded voice for story lines. Roblox limits how many audio files an account can upload, so lines
-- are packed into a few long "voice sheets"; Shared.Data.VoiceIndex maps each line's file name to
-- {sheet asset id, start second, length}. Lines without a recording simply play silently.
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local SoundService = game:GetService("SoundService")

local Voice = {}
local index = {}
local ok, idx = pcall(function() return require(ReplicatedStorage.Shared.Data.VoiceIndex) end)
if ok and type(idx) == "table" then index = idx end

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
	if not e then return nil end
	local s = sheet(e[1])
	s.TimePosition = e[2]
	s:Play()
	local handle = {sound = s, token = {}}
	s:SetAttribute("Token", tostring(handle.token))
	task.delay(e[3] + 0.05, function()
		if s:GetAttribute("Token") == tostring(handle.token) then s:Stop() end
	end)
	return handle
end

function Voice.stop(handle)
	if handle and handle.sound:GetAttribute("Token") == tostring(handle.token) then handle.sound:Stop() end
end

-- preload every sheet so the first line is not late
task.spawn(function()
	local ids = {}
	for _, e in pairs(index) do ids[e[1]] = true end
	local list = {}
	for id in pairs(ids) do table.insert(list, sheet(id)) end
	if #list > 0 then pcall(function() game:GetService("ContentProvider"):PreloadAsync(list) end) end
end)

return Voice
