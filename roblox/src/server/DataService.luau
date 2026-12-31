-- Player saves: party, storage box, pods, Stardust, seen/caught Xenodex. One DataStore key per player,
-- session-cached on the server, autosaved every 2 minutes and on leave.
local DataStoreService = game:GetService("DataStoreService")

local Items = require(game:GetService("ReplicatedStorage").Shared.Data.Items)

local DataService = {}
-- v2 (2026-12-31): Unreal rules: new roster, moves and PP. Older saves start over (the game is still in testing).
local SAVE_VERSION = 2
local store = nil
pcall(function() store = DataStoreService:GetDataStore("AlienmonSave_v1") end)

local sessions = {}

local function blank()
	-- Unreal NewGame / EnsureStarterTeam: 200 Stardust; the new Linker's kit (5 Stasis, 1 Harmonic, 3 Med Gel, 1 Revive Spark, 2 Cure Spray)
	-- comes with the first partner
	return {v = SAVE_VERSION, party = {}, box = {}, pods = {stasis = 0, harmonic = 0, singularity = 0}, items = {}, dust = 200, seen = {}, caught = {}, starter = nil, shards = 0, jam = 0}
end

local function withRetry(fn)
	for attempt = 1, 3 do
		local ok, res = pcall(fn)
		if ok then return true, res end
		warn("[DataService] attempt " .. attempt .. " failed: " .. tostring(res))
		task.wait(attempt)
	end
	return false
end

function DataService.load(player)
	local data
	-- Studio without "Enable Studio Access to API Services" has no DataStore: the calls fail and
	-- withRetry gives up, so play continues on a fresh save.
	if store then
		local ok, res = withRetry(function() return store:GetAsync("u" .. player.UserId) end)
		if ok then data = res end
	end
	if type(data) ~= "table" or data.v ~= SAVE_VERSION then data = blank() end
	-- saves from before the Bag existed get the web game's starting items
	if type(data.items) ~= "table" then data.items = table.clone(Items.START) end
	data.jam = data.jam or 0
	sessions[player] = data
	return data
end

function DataService.get(player) return sessions[player] end

function DataService.save(player)
	local data = sessions[player]
	if not data or not store then return end
	withRetry(function()
		return store:UpdateAsync("u" .. player.UserId, function() return data end)
	end)
end

function DataService.release(player)
	DataService.save(player)
	sessions[player] = nil
end

-- the first partner arrives with a new Linker's kit (added on top, so nothing bought before is lost)
function DataService.starterKit(player)
	local d = sessions[player]
	d.pods.stasis = (d.pods.stasis or 0) + 5; d.pods.harmonic = (d.pods.harmonic or 0) + 1
	for k, n in pairs(Items.START) do d.items[k] = (d.items[k] or 0) + n end
end

function DataService.addMon(player, mon)
	local d = sessions[player]
	d.caught[mon.species] = true
	d.seen[mon.species] = true
	if #d.party < 6 then table.insert(d.party, mon); return "party" end
	table.insert(d.box, mon)
	return "box"
end

function DataService.healAll(player)
	local Growth = require(game:GetService("ReplicatedStorage").Shared.Growth)
	local d = sessions[player]
	for _, list in ipairs({d.party, d.box}) do
		for _, m in ipairs(list) do m.hp = Growth.stat(m, 1); m.status = nil; Growth.refillPP(m) end
	end
	if (d.pods.stasis or 0) + (d.pods.harmonic or 0) + (d.pods.singularity or 0) == 0 and d.dust < 20 then d.pods.stasis = 5 end
end

task.spawn(function()
	while true do
		task.wait(120)
		for player in pairs(sessions) do task.spawn(DataService.save, player) end
	end
end)

game:BindToClose(function()
	for player in pairs(sessions) do DataService.save(player) end
end)

return DataService
