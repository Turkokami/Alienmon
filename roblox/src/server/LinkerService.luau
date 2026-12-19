-- The Linker menu's server side: profile/summary data, Xenodex, Bag (items outside battle),
-- party order, and the Supply shop (a clerk at a counter beside the Recovery Bay).
-- Every request is checked here; the client only asks.
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Shared = ReplicatedStorage:WaitForChild("Shared")
local Species = require(Shared.Data.Species)
local Moves = require(Shared.Data.Moves)
local Items = require(Shared.Data.Items)
local Growth = require(Shared.Growth)
local Battle = require(Shared.BattleEngine)
local World = require(Shared.World)

local LinkerService = {}

local DataService, isBusy, notice, say
local shopVisit = {} -- [player] = {singularity bought this visit}
local shopRemote = nil

-- Where the Supply counter stands (Dustara metres): the nearest open, flat patch to the Recovery Bay
-- (found with a ray sweep; the bay's dome and ring fill the plaza right around the heal pad).
LinkerService.SHOP_AT = {x = 46, z = 52}

local function monView(m, full)
	local s = Species.byName[m.species]
	local v = {species = m.species, nick = m.nick, level = m.level, hp = m.hp, maxHp = Growth.stat(m, 1), status = m.status, types = s.types, dex = s.dex}
	if full then
		v.exp = m.exp; v.expThis = Growth.expFor(m.species, m.level); v.expNext = Growth.expFor(m.species, m.level + 1)
		v.stats = {}
		for i = 1, 6 do v.stats[i] = Growth.stat(m, i) end
		v.moves = {}
		for i, mi in ipairs(m.moves) do local x = Moves[mi]; v.moves[i] = {name = x.n, type = x.t, power = x.p, acc = x.a} end
		v.lore = s.lore
		v.evolvesTo = s.evolvesTo; v.evoLevel = s.evoLevel
	end
	return v
end

function LinkerService.profile(player)
	local d = DataService.get(player)
	if not d then return nil end
	local party = {}
	for i, m in ipairs(d.party) do party[i] = monView(m, true) end
	local caught, seen = 0, 0
	for _ in pairs(d.caught) do caught += 1 end
	for _ in pairs(d.seen) do seen += 1 end
	return {party = party, pods = d.pods, items = d.items, dust = d.dust, shards = d.shards or 0, jam = math.ceil(d.jam or 0),
		caught = caught, seen = seen, total = #Species.list, starter = d.starter, boxCount = #d.box}
end

local function useField(player, key, index)
	local d = DataService.get(player)
	local it = Items.byKey[key]
	if not d or not it or it.pod or it.battle then return {ok = false, lines = {"That can't be used here."}} end
	if isBusy(player) then return {ok = false, lines = {"Not now!"}} end
	if (d.items[key] or 0) <= 0 then return {ok = false, lines = {"You don't have any " .. it.n .. "."}} end
	local L = {}
	local ok
	if it.use == "field" then
		d.jam = it.jam
		L = {"You switched on the Signal Jammer.", "Weaker wild Alienmon will keep away for a while."}
		ok = true
	else
		local m = d.party[tonumber(index) or 0]
		if it.use ~= "team" and not m then return {ok = false, lines = {"Pick an Alienmon."}} end
		ok = Battle.useOn(it, m, L, d.party)
	end
	if ok then d.items[key] -= 1 end
	return {ok = ok, lines = L, profile = LinkerService.profile(player)}
end

local function buy(player, key, qty)
	local d = DataService.get(player)
	qty = math.clamp(math.floor(tonumber(qty) or 1), 1, 99)
	local it = Items.byKey[key]
	if not d or not it or not Items.PRICE[key] or not Items.shopOpen(key, d.shards or 0) then return {ok = false, lines = {"Clerk: Sorry, we don't stock that yet."}} end
	if key == "singularity" then
		local v = shopVisit[player] or 0
		if v + qty > Items.SINGULARITY_PER_VISIT then
			return {ok = false, lines = {"Clerk: Only " .. Items.SINGULARITY_PER_VISIT .. " Singularity Pods per visit. They take ages to charge!"}}
		end
	end
	local cost = Items.PRICE[key] * qty
	if d.dust < cost then return {ok = false, lines = {"Clerk: That's " .. cost .. " Stardust. You're a little short!"}} end
	d.dust -= cost
	if it.pod then d.pods[key] = (d.pods[key] or 0) + qty else d.items[key] = (d.items[key] or 0) + qty end
	if key == "singularity" then shopVisit[player] = (shopVisit[player] or 0) + qty end
	return {ok = true, lines = {"You bought " .. qty .. " " .. it.n .. (qty > 1 and "s" or "") .. " for " .. cost .. " Stardust."}, profile = LinkerService.profile(player)}
end

local function dex(player)
	local d = DataService.get(player)
	if not d then return nil end
	return {seen = d.seen, caught = d.caught}
end

local function setLead(player, index)
	local d = DataService.get(player)
	index = tonumber(index)
	if not d or isBusy(player) or not index or not d.party[index] or index == 1 then return nil end
	d.party[1], d.party[index] = d.party[index], d.party[1]
	return LinkerService.profile(player)
end

local function buildShop(remote)
	local Townsfolk = require(script.Parent.Townsfolk)
	local folder = Instance.new("Folder"); folder.Name = "SupplyShop"; folder.Parent = workspace
	local at = LinkerService.SHOP_AT
	local bay = workspace:FindFirstChild("Gameplay") and workspace.Gameplay:FindFirstChild("RecoveryBay")
	local face = bay and bay.Position or nil
	local clerkPos = World.toStuds(at.x, at.z)
	local ground = World.ground(clerkPos, {folder})
	-- the counter stands between the clerk and the Recovery Bay, so it faces players coming from the bay
	local bayAt = face or World.toStuds(41.6, 45.6, ground)
	local toPlaza = (Vector3.new(bayAt.X, ground, bayAt.Z) - Vector3.new(clerkPos.X, ground, clerkPos.Z))
	toPlaza = Vector3.new(toPlaza.X, 0, toPlaza.Z).Unit
	local clerk = Townsfolk.place("d023_cactus_nectar_vendor", at.x, at.z, folder, Vector3.new(clerkPos.X, ground, clerkPos.Z) + toPlaza * 10, {folder})
	if clerk then clerk.Name = "Clerk" end
	local counterCF = CFrame.lookAt(Vector3.new(clerkPos.X, ground + 1.6, clerkPos.Z) + toPlaza * 3.2, Vector3.new(clerkPos.X, ground + 1.6, clerkPos.Z) + toPlaza * 10)
	local counter = Instance.new("Part")
	counter.Name = "Counter"; counter.Anchored = true; counter.Size = Vector3.new(7, 3.2, 1.8)
	counter.CFrame = counterCF; counter.Color = Color3.fromRGB(196, 120, 72); counter.Material = Enum.Material.WoodPlanks
	counter.Parent = folder
	local top = Instance.new("Part")
	top.Name = "Top"; top.Anchored = true; top.Size = Vector3.new(7.6, 0.3, 2.4)
	top.CFrame = counterCF * CFrame.new(0, 1.75, 0); top.Color = Color3.fromRGB(95, 242, 255); top.Material = Enum.Material.SmoothPlastic
	top.Parent = folder
	local sign = Instance.new("Part")
	sign.Name = "Sign"; sign.Anchored = true; sign.CanCollide = false; sign.Size = Vector3.new(6, 1.6, 0.2)
	sign.CFrame = counterCF * CFrame.new(0, 5.6, -1.2); sign.Color = Color3.fromRGB(27, 20, 36); sign.Parent = folder
	local sg = Instance.new("SurfaceGui"); sg.Face = Enum.NormalId.Front; sg.PixelsPerStud = 40; sg.Parent = sign
	local t = Instance.new("TextLabel"); t.Size = UDim2.fromScale(1, 1); t.BackgroundTransparency = 1; t.Text = "SUPPLY"
	t.Font = Enum.Font.FredokaOne; t.TextScaled = true; t.TextColor3 = Color3.fromRGB(95, 242, 255); t.Parent = sg
	for _, x in ipairs({-3.2, 3.2}) do
		local post = Instance.new("Part"); post.Anchored = true; post.Size = Vector3.new(0.3, 4.4, 0.3)
		post.CFrame = counterCF * CFrame.new(x, 3.8, -1.2); post.Color = Color3.fromRGB(27, 20, 36); post.Parent = folder
	end
	local prompt = Instance.new("ProximityPrompt")
	prompt.ActionText = "Shop"; prompt.ObjectText = "Supply"; prompt.HoldDuration = 0
	prompt.MaxActivationDistance = 12; prompt.RequiresLineOfSight = false
	prompt.Parent = top
	shopRemote = remote
	prompt.Triggered:Connect(function(player) LinkerService.openShop(player) end)
end

-- open the Supply shop for a player (the Dustara stall and every town's Supply door use this)
function LinkerService.openShop(player)
	if isBusy(player) or not shopRemote then return end
	local d = DataService.get(player)
	if not d or not d.starter then
		say(player, "Clerk", "Come back once you have a partner, kid. Dr. Vashti's lab is up on the hill.")
		return
	end
	shopVisit[player] = 0
	shopRemote:FireClient(player, {greet = "Gels, Revive Sparks, Stasis Pods. Everything a new Linker needs.",
		shelf = Items.shelf(d.shards or 0), price = Items.PRICE, profile = LinkerService.profile(player)})
end

-- encounter hook: true when the Jammer keeps this wild Alienmon away
function LinkerService.jammed(player, foeLevel)
	local d = DataService.get(player)
	if not d or (d.jam or 0) <= 0 then return false end
	local lead
	for _, m in ipairs(d.party) do if m.hp > 0 then lead = m break end end
	return lead ~= nil and foeLevel < lead.level
end

function LinkerService.walked(player, studs)
	local d = DataService.get(player)
	if not d or (d.jam or 0) <= 0 then return end
	d.jam = math.max(0, d.jam - studs / 3) -- about one step per 3 studs
	if d.jam == 0 then notice(player, {"The Signal Jammer's charge ran out."}) end
end

function LinkerService.init(deps)
	DataService, isBusy, notice, say = deps.DataService, deps.isBusy, deps.notice, deps.say
	local remotes = ReplicatedStorage:WaitForChild("Remotes")
	local function rf(n) local r = Instance.new("RemoteFunction"); r.Name = n; r.Parent = remotes; return r end
	local shopOpen = Instance.new("RemoteEvent"); shopOpen.Name = "ShopOpen"; shopOpen.Parent = remotes
	rf("GetDex").OnServerInvoke = dex
	rf("UseItem").OnServerInvoke = useField
	rf("ShopBuy").OnServerInvoke = buy
	rf("SetLead").OnServerInvoke = setLead
	buildShop(shopOpen)
	-- Studio-only test hook: ServerStorage.LinkerDebug:Invoke(player, "team") gives a playtest a
	-- mid-Act-1 save (three Alienmon, one hurt, one fainted) so the menus can be checked quickly.
	if game:GetService("RunService"):IsStudio() then
		local bf = Instance.new("BindableFunction"); bf.Name = "LinkerDebug"; bf.Parent = game:GetService("ServerStorage")
		bf.OnInvoke = function(player, preset)
			local d = DataService.get(player)
			if not d then return "no save" end
			player:SetAttribute("SkipScenes", true) -- scenes tap through on their own in test runs
			if preset == "team" then
				d.starter = d.starter or "Plazmo"
				d.party = {Growth.newMon("Plazmo", 9), Growth.newMon("Chirpod", 6), Growth.newMon("Pebblet", 7)}
				d.party[2].hp = 4; d.party[3].hp = 0; d.party[1].status = "burn"
				for _, n in ipairs({"Plazmo", "Chirpod", "Pebblet"}) do d.caught[n] = true; d.seen[n] = true end
				for _, n in ipairs({"Gloopa", "Sporix", "Liftant", "Tiktrill"}) do d.seen[n] = true end
				d.dust = 500
			elseif preset == "shards" then
				d.shards = 8
			elseif preset == "strong" then -- quick wins when testing Keepers and bosses
				d.starter = d.starter or "Plazmo"
				d.party = {Growth.newMon("Solarach", 80), Growth.newMon("Fungaroth", 80), Growth.newMon("Pyroclast", 80)}
				d.story = {step = "garden", flags = {}}
			end
			return "ok"
		end
	end
end

function LinkerService.release(player) shopVisit[player] = nil end

return LinkerService
