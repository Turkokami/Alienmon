-- People and quests on the 13 ship worlds (everything outside Dustara's own story).
--   Keepers: one per world, battle for that world's Star Shard (the shard also opens the next shop shelves).
--   Trainers: stand on the Build Packs' trainer spots; beat each once for Stardust.
--   Townsfolk: talk lines from data/town_people.json.
--   Legends (Ystra): the three postgame legendaries at story spots.
--   Quests: data/quests.json (main story Act 2 onwards and every side quest on these worlds), with the
--   book-sync scenes from data/story.json. Text is the canon text, unchanged.
-- Data: Shared.Data.WorldPeople and Shared.Data.WorldQuests (tools/pack_people.py).
-- Save fields: d.keepers, d.beat, d.legends, d.q = {active = {[id] = {o, got, n, base, told}}, done = {}}, d.wflags, d.wscenes.
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local ServerStorage = game:GetService("ServerStorage")
local CollectionService = game:GetService("CollectionService")

local Shared = ReplicatedStorage:WaitForChild("Shared")
local People = require(Shared.Data.WorldPeople)
-- the finished Unreal game's trainers and townsfolk (tools/gen_unreal_people.py) replace the old lists where a world has them
local UPeople = require(Shared.Data.UnrealPeople)
local FOLK_CAP = 40 -- townsfolk per world (all trainers are placed)
local QData = require(Shared.Data.WorldQuests)
local Species = require(Shared.Data.Species)
local Items = require(Shared.Data.Items)
local Growth = require(Shared.Growth)
local World = require(Shared.World)

local WorldLife = {}
local deps
local remotes
local rng = Random.new()

local TILE, GY = 4, 1.45
local IDLE = "rbxassetid://507766388"
local STARTERS = {"Sporix", "Plazmo", "Gloopa"}
local COUNTER = {Plazmo = "Gloopa", Gloopa = "Sporix", Sporix = "Plazmo"}
local TITLE = {}

-- The finished Unreal game's story (tools/gen_unreal_story.py) replaces the old main quests of the worlds it covers.
-- Side quests stay; a side quest that waited on an old main quest now waits on that world's Unreal chapter.
local UStory = require(Shared.Data.UnrealStory)
local QUESTS, QBY = {}, {}
do
	local covered, oldMain = {}, {}
	for _, q in ipairs(UStory.quests) do covered[q.world] = q.id end
	for _, q in ipairs(QData.quests) do
		if q.type == "main" and covered[q.world] then oldMain[q.id] = covered[q.world] end
	end
	for _, q in ipairs(QData.quests) do
		if not oldMain[q.id] then
			local pre = {}
			for _, p in ipairs(q.prereq or {}) do
				local np = oldMain[p] or p
				if not table.find(pre, np) then table.insert(pre, np) end
			end
			q.prereq = pre
			table.insert(QUESTS, q)
		end
	end
	for _, q in ipairs(UStory.quests) do table.insert(QUESTS, q) end
	-- the eight Signal Shard Keepers fight with their Unreal teams, prizes and after-battle scenes
	for key, k in pairs(UStory.keepers or {}) do
		local pk = People[key] and People[key].keeper
		if pk then pk.team = k.team; pk.dust = k.prize; pk.lose = k.lose; pk.intro = "" end
	end
end
for _, q in ipairs(QUESTS) do
	QBY[q.id] = q
	for _, o in ipairs(q.objs) do
		o.count = o.count or 1
		if not o.auto and not o.world and o.t ~= "visit" then o.world = q.world end
	end
end
local MODELS = People._models or {}
local OBJ_SCENE = {} -- story scenes that are also a quest objective play there, not on their own
for _, q in ipairs(QUESTS) do for _, o in ipairs(q.objs) do OBJ_SCENE[o.target] = true end end

-- ---------- world geometry ----------
local geo = {} -- [key] = {origin, scenes = {[id] = sc}, list}
local function parseWorld(key)
	if geo[key] then return geo[key] end
	local root = workspace:FindFirstChild("Worlds") and workspace.Worlds:FindFirstChild(key)
	local kit = ServerStorage:FindFirstChild("WorldKit")
	local folder = ServerStorage:FindFirstChild("Worlds")
	if not (root and kit and folder) then return nil end
	local mod
	for _, m in ipairs(folder:GetChildren()) do if m.Name:lower() == key then mod = m end end
	if not mod then return nil end
	local w = require(kit).parse(require(mod))
	w.origin = root:GetAttribute("Origin")
	w.root = root
	geo[key] = w
	return w
end

local function tilePos(w, sc, tx, ty)
	return w.origin + Vector3.new((sc.x + tx + 0.5) * TILE, GY, (sc.y + ty + 0.5) * TILE)
end

local ray = RaycastParams.new()
ray.FilterType = Enum.RaycastFilterType.Exclude
ray.IgnoreWater = true
local placed = Instance.new("Folder")
local function groundAt(pos)
	ray.FilterDescendantsInstances = {placed}
	local hit = workspace:Raycast(Vector3.new(pos.X, pos.Y + 90, pos.Z), Vector3.new(0, -160, 0), ray)
	return hit
end

-- a free standing spot in a scene: plaza, path or yard cells near the middle, not on a roof
local used = {}
local PREF = {L = 1, P = 2, S = 2, B = 3, T = 3, D = 4, G = 5}
local function spotIn(key, sid, seed)
	local w = parseWorld(key)
	local sc = w and (w.scenes[sid] or w.list[1])
	if not sc then return nil end
	local cells = {}
	for i = 1, 36 do
		local ch = sc.zones:sub(i, i)
		if PREF[ch] then table.insert(cells, {r = (i - 1) // 6, c = (i - 1) % 6, p = PREF[ch]}) end
	end
	local h = 0
	for i = 1, #seed do h = (h * 31 + seed:byte(i)) % 2147483647 end
	table.sort(cells, function(a, b)
		local da = a.p * 10 + math.abs(a.r - 2.5) + math.abs(a.c - 2.5) + ((h + a.r * 7 + a.c * 13) % 5) * 0.3
		local db = b.p * 10 + math.abs(b.r - 2.5) + math.abs(b.c - 2.5) + ((h + b.r * 7 + b.c * 13) % 5) * 0.3
		return da < db
	end)
	local offs = {{2, 2}, {1, 1}, {3, 3}, {1, 3}, {3, 1}, {2, 0}, {0, 2}, {4, 2}, {2, 4}, {0, 0}, {4, 4}}
	for _, cell in ipairs(cells) do
		for _, o in ipairs(offs) do
			local tx, ty = cell.c * 5 + o[1], cell.r * 5 + o[2]
			local k = key .. sid .. tx .. ":" .. ty
			if not used[k] then
				local p = tilePos(w, sc, tx, ty)
				local hit = groundAt(p)
				if hit and hit.Position.Y < GY + 3.5 and hit.Position.Y > GY - 6 then
					used[k] = true
					return Vector3.new(p.X, hit.Position.Y, p.Z), tilePos(w, sc, 15, 15)
				end
			end
		end
	end
	return nil
end

local function sceneAt(key, pos)
	local w = parseWorld(key)
	if not w then return nil end
	local lx, lz = (pos.X - w.origin.X) / TILE, (pos.Z - w.origin.Z) / TILE
	for _, sc in ipairs(w.list) do
		if lx >= sc.x and lx < sc.x + 30 and lz >= sc.y and lz < sc.y + 30 then return sc.id end
	end
	return nil
end

-- ---------- characters ----------
-- Named story people get their own model (uploaded Dec 2026, roblox/npcs2_assets.json); everyone else is
-- cast by role from the shared pool, with the newer townsfolk models mixed in for variety.
local CAST = {
	{"hank", "w_hank_briggs"}, {"moor", "w_lysa_moor"}, {"strand", "w_strand"}, {"grunt pell", "w_pell"},
	{"helix", "w_helix_grunt"}, {"admin", "w_helix_grunt"}, {"director", "w_helix_grunt"}, {"thorne", "w_helix_grunt"},
	{"bronn", "w_helix_grunt"}, {"vex", "w_helix_grunt"}, {"teo", "w_teo_reyes"}, {"marsh", "w_captain_marsh"},
	{"basalt", "w_old_basalt"}, {"orra", "w_orra_venn"}, {"static", "w_dj_static"}, {"ingrid", "w_ingrid_vale"},
	{"echo & iris", "w_echo_iris"}, {"echo and iris", "w_echo_iris"}, {"iris", "w_echo_iris"}, {"kade", "w_mortimer_kade"},
	{"kit", "n2_story_kit"}, {"fenna", "n2_story_fenna"}, {"sola", "d002_sola_reyes"}, {"vashti", "d004_dr_imogen_vashti"},
}
local ROLE_NEW = {
	{{"sailor", "swimmer", "dock", "diver", "squid"}, {"d050_deep_well_diver"}},
	{{"tech", "coder", "engineer", "mechanic", "radio", "courier"}, {"s_technician", "d021_mesa_mechanic"}},
	{{"research", "scientist", "archae", "astronomer", "scholar", "botanist", "watcher"}, {"d034_mirage_surveyor", "s_sampler"}},
	{{"vendor", "trader", "merchant", "cook", "grub"}, {"d018_spice_vendor"}},
	{{"farmer", "forager", "garden", "bog", "spore", "pilgrim", "tender"}, {"d044_windmill_tender", "s_sampler"}},
	{{"ace", "coach", "summit", "climber", "walker", "drifter", "seeker", "ranger", "scavenger", "dancer", "raver"}, {"s_coach", "d019_sand_ranger"}},
}
local function hashOf(str)
	local h = 0
	for i = 1, #str do h = (h * 33 + str:byte(i)) % 2147483647 end
	return h
end
local function castFor(name, fallback)
	local n = " " .. (name or ""):lower() .. " "
	if n == " pell " then return "w_pell" end -- the Pell, not a trainer who shares the name
	for _, c in ipairs(CAST) do
		if n:find("%f[%w]" .. c[1]:gsub("([%&%-%.])", "%%%1") .. "%f[%W]") then return c[2] end
	end
	if type(fallback) == "number" then fallback = MODELS[fallback] end
	if fallback == "d016_crater_stargazer" then -- the generic pick for scholars and growers: spread them out
		local spread = {"d016_crater_stargazer", "d034_mirage_surveyor", "s_sampler", "d044_windmill_tender", "s_technician", "d018_spice_vendor"}
		return spread[hashOf(n .. "*") % #spread + 1]
	end
	if hashOf(n) % 2 == 0 then
		for _, r in ipairs(ROLE_NEW) do
			for _, word in ipairs(r[1]) do
				if n:find(word, 1, true) then return r[2][hashOf(n .. "#") % #r[2] + 1] end
			end
		end
	end
	return fallback
end

local function placeModel(modelName, at, look, parent, scale)
	if type(modelName) == "number" then modelName = MODELS[modelName] or "d017_dune_farmer" end
	local rigs = ReplicatedStorage:FindFirstChild("NpcRigs")
	local lib = ReplicatedStorage:FindFirstChild("NpcModels")
	local src = (rigs and rigs:FindFirstChild(modelName)) or (lib and lib:FindFirstChild(modelName))
	if not src then src = rigs and rigs:FindFirstChild("d017_dune_farmer") end
	if not src then return nil end
	local m = src:Clone()
	local rigged = m:FindFirstChildOfClass("Humanoid") ~= nil
	local _, size = m:GetBoundingBox()
	local kid = modelName:find("kid") or modelName:find("child") or modelName:find("pupil") or modelName:find("rock_girl") or modelName:find("apprentice")
	m:ScaleTo(m:GetScale() * 5.4 * (kid and 0.78 or 1) * (scale or 1) / math.max(size.Y, 0.1))
	look = Vector3.new(look.X, at.Y, look.Z)
	if (look - at).Magnitude < 0.1 then look = at + Vector3.new(0, 0, 1) end
	m:PivotTo(CFrame.lookAt(at, look))
	World.standOn(m, at.Y)
	for _, d in ipairs(m:GetDescendants()) do
		if d:IsA("BasePart") then d.Anchored = true; d.CanCollide = false; d.CanQuery = true end
	end
	m.Parent = parent
	if rigged then
		local hum = m:FindFirstChildOfClass("Humanoid")
		hum.DisplayDistanceType = Enum.HumanoidDisplayDistanceType.None
		local root = m:FindFirstChild("HumanoidRootPart")
		for _, d in ipairs(m:GetDescendants()) do if d:IsA("BasePart") and d ~= root then d.Anchored = false end end
		local animator = hum:FindFirstChildOfClass("Animator") or Instance.new("Animator", hum)
		local anim = Instance.new("Animation"); anim.AnimationId = IDLE
		local ok, track = pcall(function() return animator:LoadAnimation(anim) end)
		if ok and track then track.Looped = true; track:Play(0.2, 1, 0.8 + math.random() * 0.4) end
	end
	return m
end

local function anchorOf(m)
	return m.PrimaryPart or m:FindFirstChild("HumanoidRootPart") or m:FindFirstChildWhichIsA("BasePart")
end

local function tag(m, name, title, color)
	local a = anchorOf(m)
	local bb = Instance.new("BillboardGui")
	bb.Name = "Tag"; bb.Size = UDim2.fromOffset(200, 44); bb.StudsOffsetWorldSpace = Vector3.new(0, 4.2, 0); bb.MaxDistance = 70
	bb.AlwaysOnTop = false; bb.Adornee = a; bb.Parent = m
	local t = Instance.new("TextLabel")
	t.BackgroundTransparency = 1; t.Size = UDim2.fromScale(1, 0.5); t.Position = UDim2.fromScale(0, 0); t.Font = Enum.Font.FredokaOne
	t.TextScaled = true; t.TextColor3 = color or Color3.new(1, 1, 1); t.TextStrokeTransparency = 0.3; t.Text = title or ""; t.Parent = bb
	local n = t:Clone(); n.Position = UDim2.fromScale(0, 0.5); n.TextColor3 = Color3.new(1, 1, 1); n.Text = name; n.Parent = bb
	return bb
end

local function prompt(m, action, object, fn)
	local p = Instance.new("ProximityPrompt")
	p.ActionText = action; p.ObjectText = object; p.HoldDuration = 0; p.MaxActivationDistance = 12; p.RequiresLineOfSight = false
	p.Parent = anchorOf(m)
	p.Triggered:Connect(function(player)
		if deps.isBusy(player) then return end
		local d = deps.DataService.get(player)
		if d and d.starter then fn(player, d) end
	end)
	return p
end

local function beacon(parent, at, color, name)
	local m = Instance.new("Model"); m.Name = name; m.Parent = parent
	local b = Instance.new("Part")
	b.Name = "Beacon"; b.Anchored = true; b.CanCollide = false; b.Shape = Enum.PartType.Ball; b.Material = Enum.Material.Neon
	b.Size = Vector3.new(2.2, 2.2, 2.2); b.Color = color; b.Position = at + Vector3.new(0, 2.4, 0); b.Parent = m
	local base = Instance.new("Part")
	base.Name = "Base"; base.Anchored = true; base.CanCollide = false; base.Shape = Enum.PartType.Cylinder; base.Material = Enum.Material.Neon
	base.Size = Vector3.new(0.2, 5, 5); base.CFrame = CFrame.new(at + Vector3.new(0, 0.15, 0)) * CFrame.Angles(0, 0, math.pi / 2)
	base.Color = color; base.Transparency = 0.3; base.Parent = m
	local l = Instance.new("PointLight"); l.Color = color; l.Range = 14; l.Brightness = 2; l.Parent = b
	local sp = Instance.new("Sparkles"); sp.SparkleColor = color; sp.Parent = b
	m.PrimaryPart = b
	return m
end

-- ---------- save ----------
local function save(d)
	d.keepers = d.keepers or {}
	d.beat = d.beat or {}
	d.legends = d.legends or {}
	d.wflags = d.wflags or {}
	d.wscenes = d.wscenes or {}
	d.q = d.q or {}
	d.q.active = d.q.active or {}
	d.q.done = d.q.done or {}
	d.keyItems = d.keyItems or {}
	for id in pairs(d.q.active) do if not QBY[id] then d.q.active[id] = nil end end -- old main quests the Unreal story replaced
	return d
end

local function caughtCount(d)
	local n = 0
	for _ in pairs(d.caught or {}) do n = n + 1 end
	return n
end

local function hereOf(player) return player:GetAttribute("World") end

-- {starter}, {starter2}, {starter3}: the player's own starter line; {rival}: Sola's (the one that beats it)
local function evoLine(name)
	local out, s = {}, Species.byName[name]
	while s and #out < 3 do table.insert(out, s.name); s = s.evolvesTo and Species.byName[s.evolvesTo] end
	return out
end
local function fill(player, line)
	if type(line) ~= "string" or not line:find("{") then return line end
	local d = deps.DataService.get(player)
	local st = d and d.starter or "Plazmo"
	local mine, theirs = evoLine(st), evoLine(COUNTER[st] or "Gloopa")
	line = line:gsub("{starter3}", mine[3] or mine[#mine]):gsub("{starter2}", mine[2] or mine[1]):gsub("{starter}", mine[1])
	line = line:gsub("{rival3}", theirs[3] or theirs[#theirs]):gsub("{rival2}", theirs[2] or theirs[1]):gsub("{rival}", theirs[1])
	return line
end
local function notice(player, lines)
	if not lines or #lines == 0 then return end
	local out = {}
	for _, l in ipairs(lines) do if l then table.insert(out, fill(player, l)) end end
	deps.notice(player, out)
end

-- "Captain Delia Marsh" is the Keeper "Captain Marsh"; "Echo & Iris" is "Echo and Iris"
local function samePerson(a, b)
	if not a or not b then return false end
	local la = a:lower():match("(%a+)%s*$")
	local lb = b:lower():match("(%a+)%s*$")
	return la ~= nil and la == lb
end

local function sayAs(name, line)
	if line:find("^[%w%.%s'&%-]+:%s") or line:sub(1, 1) == "(" then return line end
	return name .. ": " .. line
end

-- ---------- rival ----------
local function evolvedAt(name, lv)
	local s = Species.byName[name]
	while s and s.evolvesTo and s.evoLevel and lv >= s.evoLevel do s = Species.byName[s.evolvesTo] end
	return s and s.name or name
end

-- ---------- quest engine ----------
local markers = {} -- [markerId] = {q, o, sub, model}
local refresh
local advance

local function prereqsDone(d, q)
	for _, p in ipairs(q.prereq) do if QBY[p] and not d.q.done[p] then return false end end
	return true
end

local function hasKeeperObj(q)
	for _, o in ipairs(q.objs) do if o.t == "defeat_keeper" then return true end end
	return false
end

local function giveRewards(player, d, q)
	local r, got = q.rew or {}, {}
	if r.dust then d.dust = d.dust + r.dust; table.insert(got, r.dust .. " Stardust") end
	for k, n in pairs(r.items or {}) do
		if d.pods[k] ~= nil or k == "stasis" or k == "harmonic" or k == "singularity" then
			d.pods[k] = (d.pods[k] or 0) + n
		elseif Items.byKey and Items.byKey[k] or Items.PRICE[k] then
			d.items[k] = (d.items[k] or 0) + n
		else
			d.keyItems[k] = true
		end
		local nm = (Items.byKey and Items.byKey[k] and Items.byKey[k].n) or k:gsub("_", " ")
		table.insert(got, (n > 1 and (n .. " x ") or "") .. nm)
	end
	for _, f in ipairs(r.flags or {}) do d.wflags[f] = true end
	if r.shard and not hasKeeperObj(q) and not d.wflags["shardq_" .. q.id] then
		d.wflags["shardq_" .. q.id] = true
		d.shards = (d.shards or 0) + 1
		table.insert(got, "a Star Shard")
	end
	for _, g in ipairs(r.gift or {}) do
		if Species.byName[g[1]] then
			local mon = Growth.newMon(g[1], g[2], rng)
			deps.DataService.addMon(player, mon)
			d.seen[g[1]] = true; d.caught[g[1]] = true
			table.insert(got, g[1])
		end
	end
	if #got > 0 then notice(player, {"You got " .. table.concat(got, ", ") .. "!"}) end
end

local function complete(player, d, q)
	d.q.active[q.id] = nil
	d.q.done[q.id] = true
	local lines = table.clone(q.done or {})
	table.insert(lines, 1, (q.type == "main" and "Story complete: " or "Quest complete: ") .. q.title)
	local ep = q.epilogue
	if ep and ep.lines then
		local ok = true
		for f, v in pairs(ep["if"] or {}) do if d.wflags[f] ~= v then ok = false end end
		if ok then for _, l in ipairs(ep.lines) do table.insert(lines, l) end end
	end
	notice(player, lines)
	giveRewards(player, d, q)
	task.defer(refresh, player)
end

local function startQuest(player, d, q, silent)
	if d.q.active[q.id] or d.q.done[q.id] then return end
	d.q.active[q.id] = {o = 1, got = {}, n = 0, base = caughtCount(d), told = false}
	local here = hereOf(player)
	if not silent and (q.type == "side" or here == q.world) then
		local st = d.q.active[q.id]
		st.told = true
		local lines = {(q.type == "main" and "Story: " or "New quest: ") .. q.title}
		for _, l in ipairs(q.start or {}) do table.insert(lines, l) end
		notice(player, lines)
	end
	advance(player, d, q)
end

local function objDone(player, d, q, extraLines)
	local st = d.q.active[q.id]
	if not st then return end
	if extraLines then notice(player, extraLines) end
	st.o = st.o + 1; st.got = {}; st.n = 0; st.base = caughtCount(d)
	advance(player, d, q)
end

advance = function(player, d, q)
	local st = d.q.active[q.id]
	while st and st.o <= #q.objs do
		local o = q.objs[st.o]
		if o.skip and d.wflags[o.skip.flag] == o.skip.value then
			notice(player, o.skip.lines)
			st.o = st.o + 1; st.got = {}; st.n = 0
		elseif o.auto then
			local lines = table.clone(o.lines or {})
			if #lines == 0 and o.msg then lines = {o.msg} end
			notice(player, lines)
			st.o = st.o + 1; st.got = {}; st.n = 0
		elseif o.t == "visit" then
			if hereOf(player) == o.world then st.o = st.o + 1; st.got = {}; st.n = 0 else break end
		elseif o.t == "defeat_keeper" then
			if d.keepers[o.target] then st.o = st.o + 1; st.got = {}; st.n = 0 else break end
		elseif o.t == "xenodex" then
			if caughtCount(d) >= (tonumber(o.count) or 1) then st.o = st.o + 1; st.got = {}; st.n = 0 else break end
		elseif o.t == "item" then
			st.o = st.o + 1; st.got = {}; st.n = 0
		else
			break
		end
	end
	if st and st.o > #q.objs then complete(player, d, q) return end
	task.defer(refresh, player)
end

-- main quests start on their own once the one before is done
local function autoStart(player, d)
	for _, q in ipairs(QUESTS) do
		if q.type == "main" and not d.q.done[q.id] and not d.q.active[q.id] and prereqsDone(d, q) then
			startQuest(player, d, q, false)
		end
	end
	-- tell a main quest's opening lines when you first reach its world
	for id, st in pairs(d.q.active) do
		local q = QBY[id]
		if q and not st.told and hereOf(player) == q.world then
			st.told = true
			local lines = {"Story: " .. q.title}
			for _, l in ipairs(q.start or {}) do table.insert(lines, l) end
			notice(player, lines)
		end
	end
end

local function currentObj(d, qid)
	local q = QBY[qid]
	local st = d.q.active[qid]
	if not (q and st) then return nil end
	return q.objs[st.o], st, q
end

-- ---------- battles ----------
local function battleTeam(team)
	local out = {}
	for _, t in ipairs(team) do if Species.byName[t[1]] then table.insert(out, {t[1], t[2]}) end end
	return out
end

local function trainerBattle(player, name, team, intro, onWin, canLose, prize, extra)
	local lines = {}
	if intro and intro ~= "" then table.insert(lines, sayAs(name, intro)) end
	table.insert(lines, name .. " wants to battle!")
	extra = extra or {}
	deps.startTrainer(player, {name = name, team = battleTeam(team), intro = lines, canLose = canLose, prize = prize,
		ally = extra.ally, yieldLast = extra.yieldLast, onEnd = function(result)
		local d = deps.DataService.get(player)
		if d then onWin(result == "win", d) end
	end})
end

-- ---------- markers for the current objective ----------
local markerFolder

local function hit(player, id)
	local mk = markers[id]
	local d = deps.DataService.get(player)
	if not (mk and d) then return end
	save(d)
	local o, st, q = currentObj(d, mk.q)
	if not o or o ~= mk.o or st.got[mk.sub] then return end
	local t = o.t
	if t == "examine" or t == "collect" then
		st.got[mk.sub] = true
		st.n = st.n + 1
		local lines = {}
		if (tonumber(o.count) or 1) <= 1 or st.n >= (tonumber(o.count) or 1) then lines = table.clone(o.lines or {}) end
		if #lines == 0 and o.msg then
			lines = {o.msg .. (((tonumber(o.count) or 1) > 1) and (" (" .. st.n .. "/" .. o.count .. ")") or "")}
		end
		if #lines == 0 then
			local what = o.noun or o.target:gsub("_", " ")
			table.insert(lines, (t == "collect" and "You found the " or "You look closely at the ") .. what .. "." ..
				(((tonumber(o.count) or 1) > 1) and (" (" .. st.n .. "/" .. o.count .. ")") or ""))
		end
		if st.n >= (tonumber(o.count) or 1) then objDone(player, d, q, lines) else notice(player, lines); refresh(player) end
	elseif t == "cutscene" or t == "spot_event" then
		local lines = table.clone(o.lines or {})
		if o.title then table.insert(lines, 1, o.title) end
		if #lines == 0 and o.msg then lines = {o.msg} end
		objDone(player, d, q, lines)
	elseif t == "choice" then
		remotes.QuestChoice:FireClient(player, mk.id, o.hint or "What do you do?", o.options or {"Yes", "No"})
	elseif t == "talk" or t == "show" or t == "deliver" then
		if t == "show" then
			local ok = false
			local want = o.target:gsub("^mon:", ""):gsub("^type:", "")
			for _, m in ipairs(d.party) do
				local s = Species.byName[m.species]
				if m.species:lower() == want:lower() or (s and table.find(s.types, want)) then ok = true end
			end
			if not ok then notice(player, {o.hint or ("Bring " .. want .. " in your party.")}) return end
		elseif t == "deliver" then
			local k = o.target
			if (d.items[k] or 0) > 0 then d.items[k] = d.items[k] - 1
			elseif (d.pods[k] or 0) > 0 then d.pods[k] = d.pods[k] - 1
			else notice(player, {o.hint or ("Bring a " .. k .. ".")}) return end
		end
		local lines = table.clone(o.lines or {})
		if #lines == 0 then lines = {mk.name .. ": Thanks, Linker."} end
		objDone(player, d, q, lines)
	elseif t == "battle_trainer" or t == "defeat_boss" then
		local tr = o.trainers and o.trainers[mk.sub]
		if not tr then return end
		trainerBattle(player, tr.name, tr.team, tr.intro, function(won, d2)
			local _, st2 = currentObj(d2, q.id)
			if not st2 then return end
			if not won then
				if tr.loseToast then notice(player, {sayAs(tr.name, tr.loseToast)}) end
				return
			end
			if type(tr.lose) == "table" then
				local ls = {}
				for _, l in ipairs(tr.lose) do table.insert(ls, l) end
				if #ls > 0 then notice(player, ls) end
			elseif tr.lose and tr.lose ~= "" then notice(player, {sayAs(tr.name, tr.lose)}) end
			st2.got[mk.sub] = true
			st2.n = st2.n + 1
			if not o.prize then d2.dust = d2.dust + 40 * #tr.team end -- Unreal battles pay their prize in the battle
			if st2.n >= #o.trainers then objDone(player, d2, q) else refresh(player) end
		end, o.canLose == true, o.prize, {ally = o.ally, yieldLast = o.yieldLast})
	elseif t == "battle_rival" then
		local starter = d.starter
		local rival = COUNTER[starter] or "Gloopa"
		local team = {{evolvedAt(rival, o.lv), o.lv}}
		for _, e in ipairs(o.extra or {}) do table.insert(team, 1, e) end
		trainerBattle(player, "Sola", team, o.intro, function(won, d2)
			local _, st2 = currentObj(d2, q.id)
			if not st2 then return end
			local lines = {}
			if won and o.lose then table.insert(lines, sayAs("Sola", o.lose)) end
			if not won then table.insert(lines, "Sola: Ha! I knew it. ...Come on, there's no time to sulk.") end
			objDone(player, d2, q, lines)
		end, true)
	elseif t == "legendary_encounter" then
		deps.startFixed(player, {species = o.target, level = o.lv, legendary = o.legendary, onEnd = function(result, raw)
			local d2 = deps.DataService.get(player)
			if not d2 then return end
			local _, st2 = currentObj(d2, q.id)
			if not st2 then return end
			if raw == "caught" or raw == "win" or raw == "listened" then
				st2.got[mk.sub] = true
				st2.n = st2.n + 1
				local ls = raw == "caught" and o.caughtLines or o.lines
				if ls and #ls > 0 then notice(player, ls) end
				if st2.n >= (tonumber(o.count) or 1) then objDone(player, d2, q) else refresh(player) end
			else
				notice(player, {o.loseToast or (o.target .. " is still out there. Heal up and try again.")})
			end
		end})
	end
end

local function makeMarker(q, oi, o, sub, model, name, color)
	local id = q.id .. ":" .. oi .. ":" .. sub
	local at, centre = spotIn(o.world, o.scene or "", id)
	if not at then return end
	local m
	if model then
		m = placeModel(castFor(name, model), at, centre, markerFolder)
		if m then tag(m, name, q.type == "main" and "STORY" or "QUEST", Color3.fromRGB(255, 214, 90)) end
	end
	if not m then m = beacon(markerFolder, at, Color3.fromRGB(255, 214, 90), id) end
	m.Name = id
	m:SetAttribute("MarkerId", id)
	m:SetAttribute("World", o.world)
	CollectionService:AddTag(m, "QuestMarker")
	local action = ({examine = "Examine", collect = "Pick up", cutscene = "Look", spot_event = "Look", choice = "Decide",
		battle_trainer = "Battle", defeat_boss = "Battle", battle_rival = "Battle", legendary_encounter = "Approach"})[o.t] or "Talk"
	local p = Instance.new("ProximityPrompt")
	p.ActionText = action; p.ObjectText = name or q.title; p.HoldDuration = 0; p.MaxActivationDistance = 12
	p.RequiresLineOfSight = false; p.Enabled = false; p.Parent = anchorOf(m)
	p.Triggered:Connect(function(player) if not deps.isBusy(player) then hit(player, id) end end)
	markers[id] = {id = id, q = q.id, o = o, sub = sub, model = m, name = name or q.title, pos = at}
end

local KEEPER_POS = {}
local GIVER = {} -- [questId] = {pos, world}

local function buildMarkers()
	for _, q in ipairs(QUESTS) do
		for oi, o in ipairs(q.objs) do
			local skip = o.auto or not o.world or o.t == "visit" or o.t == "defeat_keeper" or o.t == "xenodex" or o.t == "item"
				or o.t == "catch" or o.t == "catch_type" or o.t == "win_battle"
			local keeper = o.world and People[o.world] and People[o.world].keeper
			if keeper and not keeper.shard then keeper = nil end
			if (o.t == "talk" or o.t == "show" or o.t == "deliver") and o.npc and keeper and samePerson(o.npc.name, keeper.name) then
				skip = true -- the Keeper themself answers this one
			end
			if skip then
				-- nothing to place
			elseif o.t == "battle_trainer" or o.t == "defeat_boss" then
				for i, tr in ipairs(o.trainers or {}) do makeMarker(q, oi, o, i, tr.model, tr.name) end
			elseif o.t == "battle_rival" then
				makeMarker(q, oi, o, 1, "d002_sola_reyes", "Sola")
			elseif o.t == "talk" or o.t == "show" or o.t == "deliver" then
				makeMarker(q, oi, o, 1, o.npc and o.npc.model, o.npc and o.npc.name or q.giver and q.giver.name)
			else
				for i = 1, math.max(1, math.min(tonumber(o.count) or 1, 5)) do makeMarker(q, oi, o, i, nil, o.noun or o.title or q.title) end
			end
		end
		task.wait()
	end
end

-- ---------- tracker ----------
local function objText(o, st)
	local count = tonumber(o.count) or 1
	local prog = count > 1 and (" (" .. st.n .. "/" .. count .. ")") or ""
	if o.hint and o.t ~= "visit" then return o.hint .. prog end
	local t = o.t
	if t == "visit" then return "Fly to " .. (o.world and (o.world:sub(1, 1):upper() .. o.world:sub(2)) or "the next world") .. " from a ship pad" .. (o.hint and (" (" .. o.hint .. ")") or "") end
	if t == "defeat_keeper" then local k = People[o.target] and People[o.target].keeper; return "Battle " .. (k and k.name or "the Keeper") .. " for the Star Shard" end
	if t == "catch" then return "Catch " .. o.target .. prog end
	if t == "catch_type" then return "Catch a " .. o.target .. "-type Alienmon" .. prog end
	if t == "win_battle" then return "Win a wild battle" .. prog end
	if t == "xenodex" then return "Catch " .. count .. " kinds of Alienmon" end
	if t == "battle_trainer" or t == "defeat_boss" then return "Battle " .. ((o.trainers and o.trainers[1] and o.trainers[1].name) or "the trainer") .. prog end
	if t == "battle_rival" then return "Find Sola" end
	if t == "legendary_encounter" then return "Find " .. o.target end
	if t == "talk" then return "Talk to " .. ((o.npc and o.npc.name) or "them") end
	if t == "collect" then return "Find the " .. (o.noun or o.target:gsub("_", " ")) .. prog end
	if t == "examine" then return "Look around for clues" .. prog end
	if t == "cutscene" or t == "spot_event" then return "Something's happening nearby. Go and look" end
	if t == "choice" then return o.hint or "Decide what to do" end
	return o.title or "Keep exploring"
end

local function trackFor(player, d)
	local best
	for _, q in ipairs(QUESTS) do
		if d.q.active[q.id] and (not best or (q.type == "main" and best.type ~= "main")) then best = q end
	end
	if not best then return nil end
	local o, st = currentObj(d, best.id)
	if not o then return nil end
	local pos
	if o.t == "defeat_keeper" or ((o.t == "talk" or o.t == "show" or o.t == "deliver") and not markers[best.id .. ":" .. st.o .. ":1"]) then
		pos = KEEPER_POS[o.world or best.world]
	else
		for sub = 1, 5 do
			local mk = markers[best.id .. ":" .. st.o .. ":" .. sub]
			if mk and not st.got[sub] then pos = mk.pos break end
		end
	end
	local world = o.world or best.world
	local text = objText(o, st)
	if world and hereOf(player) ~= world and o.t ~= "catch" and o.t ~= "catch_type" and o.t ~= "win_battle" and o.t ~= "xenodex" and o.t ~= "visit" then
		text = "Fly to " .. world:sub(1, 1):upper() .. world:sub(2) .. ": " .. text
		pos = nil
	end
	return {title = best.title, main = best.type == "main", text = text, pos = pos, world = world}
end

refresh = function(player)
	local d = deps.DataService.get(player)
	if not d or not d.starter then return end
	save(d)
	autoStart(player, d)
	local on = {}
	for id, st in pairs(d.q.active) do
		local q = QBY[id]
		local o = q and q.objs[st.o]
		if o then for sub = 1, 5 do if not st.got[sub] then on[#on + 1] = id .. ":" .. st.o .. ":" .. sub end end end
	end
	local givers = {}
	for _, q in ipairs(QUESTS) do
		if q.giver and q.type == "side" and not d.q.done[q.id] and not d.q.active[q.id] and prereqsDone(d, q) then givers[#givers + 1] = q.id end
	end
	remotes.QuestState:FireClient(player, {markers = on, givers = givers, track = trackFor(player, d), keepers = d.keepers, beat = d.beat})
end

-- ---------- events from battles ----------
function WorldLife.onCatch(player, mon)
	local d = deps.DataService.get(player)
	if not d then return end
	save(d)
	local s = Species.byName[mon.species]
	for id in pairs(table.clone(d.q.active)) do
		local o, st, q = currentObj(d, id)
		if o and (o.t == "catch" and o.target == mon.species or o.t == "catch_type" and s and table.find(s.types, o.target)) then
			st.n = st.n + 1
			if st.n >= (tonumber(o.count) or 1) then objDone(player, d, q) else notice(player, {q.title .. ": " .. st.n .. "/" .. o.count}) end
		elseif o and o.t == "xenodex" then
			advance(player, d, q)
		end
	end
	refresh(player)
end

function WorldLife.onWildWin(player)
	local d = deps.DataService.get(player)
	if not d then return end
	save(d)
	for id in pairs(table.clone(d.q.active)) do
		local o, st, q = currentObj(d, id)
		if o and o.t == "win_battle" then
			st.n = st.n + 1
			if st.n >= (tonumber(o.count) or 1) then objDone(player, d, q) end
		end
	end
	refresh(player)
end

-- ---------- people ----------
local function buildKeeper(key, folder)
	local k = People[key].keeper
	local at, centre = spotIn(key, k.scene, "keeper")
	if not at then return end
	KEEPER_POS[key] = at
	local m = placeModel(castFor(k.name, k.model), at, centre, folder, 1.08)
	if not m then return end
	m.Name = "Keeper " .. k.name
	tag(m, k.name, k.shard and "STAR SHARD KEEPER" or "HELIX", k.shard and Color3.fromRGB(120, 230, 255) or Color3.fromRGB(255, 110, 110))
	-- a "!" over the Keeper when one of their side quests is ready
	local ids = {}
	for _, q in ipairs(QUESTS) do
		if q.world == key and q.type == "side" and q.giver and samePerson(q.giver.name, k.name) then table.insert(ids, q.id) end
	end
	if #ids > 0 then
		local g = tag(m, "", "", Color3.fromRGB(255, 214, 90))
		g.Name = "GiverTag"; g.StudsOffsetWorldSpace = Vector3.new(0, 6.6, 0)
		m:SetAttribute("GiverIds", table.concat(ids, ","))
		CollectionService:AddTag(m, "QuestGiver")
	end
	local ring = Instance.new("Part")
	ring.Name = "KeeperRing"; ring.Anchored = true; ring.CanCollide = false; ring.Shape = Enum.PartType.Cylinder
	ring.Material = Enum.Material.Neon; ring.Color = k.shard and Color3.fromRGB(120, 230, 255) or Color3.fromRGB(255, 90, 90)
	ring.Size = Vector3.new(0.2, 8, 8); ring.Transparency = 0.35
	ring.CFrame = CFrame.new(at + Vector3.new(0, 0.12, 0)) * CFrame.Angles(0, 0, math.pi / 2); ring.Parent = m
	prompt(m, "Talk", k.name, function(player, d)
		save(d)
		-- a story step that is "talk to the Keeper" comes first
		for id in pairs(d.q.active) do
			local o, _, q = currentObj(d, id)
			if o and (o.t == "talk" or o.t == "show" or o.t == "deliver") and o.npc and samePerson(o.npc.name, k.name) and o.world == key then
				local lines = table.clone(o.lines or {})
				if #lines == 0 then lines = {k.name .. ": " .. (k.after ~= "" and k.after or "Good to see you, Linker.")} end
				objDone(player, d, q, lines)
				return
			end
		end
		-- side quests this Keeper gives (once Rook has beaten them: the Keeper battle comes first)
		for _, q in ipairs(d.keepers[key] and QUESTS or {}) do
			if q.world == key and q.type == "side" and q.giver and samePerson(q.giver.name, k.name) and not d.q.done[q.id] then
				if d.q.active[q.id] and d.keepers[key] then
					local o, st = currentObj(d, q.id)
					notice(player, {sayAs(k.name, (q.progress and q.progress[1]) or "Keep at it."), o and objText(o, st) or nil})
					return
				elseif not d.q.active[q.id] and prereqsDone(d, q) then
					startQuest(player, d, q, false)
					return
				end
			end
		end
		if d.keepers[key] then
			notice(player, {sayAs(k.name, k.after ~= "" and k.after or "You've already earned my respect.")})
			return
		end
		trainerBattle(player, k.name, k.team, k.intro, function(won, d2)
			if not won then return end
			d2.keepers[key] = true
			local lines = {}
			if type(k.lose) == "table" then
				for _, l in ipairs(k.lose) do table.insert(lines, l) end -- Unreal scene lines name their own speakers
			elseif k.lose ~= "" then table.insert(lines, sayAs(k.name, k.lose)) end
			if k.shard then
				d2.shards = (d2.shards or 0) + 1
				table.insert(lines, "You won the " .. TITLE[key] .. " Star Shard! (" .. d2.shards .. " of 8)")
				table.insert(lines, "New supplies are on the shop shelves.")
			end
			notice(player, lines)
			for id in pairs(table.clone(d2.q.active)) do advance(player, d2, QBY[id]) end
			refresh(player)
		end, false, k.dust or 0)
	end)
end

local STORY_NAMES = {"sola", "hank", "moor", "marsh", "static", "basalt", "orra", "ingrid", "kade", "teo", "vashti", "kit", "fenna",
	"strand", "thorne", "vex", "bronn", "iris", "oblivane", "general"}
local function townsOf(key)
	local p = People[key]
	return (p and #p.towns > 0) and p.towns or {p and p.arrival}
end

local function buildTrainers(key, folder)
	local spots = {}
	local w = parseWorld(key)
	for _, s in ipairs(CollectionService:GetTagged("TrainerSpot")) do
		if s:IsDescendantOf(w.root) then table.insert(spots, s) end
	end
	table.sort(spots, function(a, b) return a.Position.X + a.Position.Z * 0.37 < b.Position.X + b.Position.Z * 0.37 end)
	local list = {}
	for _, tr in ipairs((UPeople[key] and UPeople[key].trainers) or People[key].trainers) do
		local n = " " .. tr.name:lower() .. " "
		local story = false
		for _, w in ipairs(STORY_NAMES) do if n:find("%f[%w]" .. w .. "%f[%W]") then story = true end end
		if (tr.show or "") == "" and not story then table.insert(list, tr) end -- story people battle in the story
	end
	local towns = townsOf(key)
	for i, tr in ipairs(list) do
		-- trainer spots first (spread evenly), then the towns' free ground
		local at, look
		local s = #list <= #spots and spots[math.floor((i - 1) * #spots / #list) + 1] or spots[i]
		if s then
			local hitg = groundAt(s.Position)
			at = Vector3.new(s.Position.X, hitg and hitg.Position.Y or s.Position.Y, s.Position.Z)
			local ang = (i * 1.7) % (math.pi * 2)
			look = at + Vector3.new(math.cos(ang), 0, math.sin(ang))
		else
			at, look = spotIn(key, towns[(i - 1) % #towns + 1], "tr" .. tr.id)
		end
		local m = at and placeModel(castFor(tr.name, tr.model), at, look, folder)
		if m then
			m.Name = tr.name
			tag(m, tr.name, "TRAINER", Color3.fromRGB(255, 170, 90))
			m:SetAttribute("TrainerId", tr.id)
			CollectionService:AddTag(m, "WorldTrainer")
			local lines = tr.lines or {}
			prompt(m, "Battle", tr.name, function(player, d)
				save(d)
				if d.beat[tr.id] then notice(player, {sayAs(tr.name, lines[2] or "Good battle! Keep exploring, Linker.")}) return end
				trainerBattle(player, tr.name, tr.team, lines[1] or "Hey, Linker! Let's see what your team can do!", function(won, d2)
					if not won then return end
					d2.beat[tr.id] = true
					notice(player, {sayAs(tr.name, lines[2] or "Wow, you two are in sync. Good luck out there!")})
					refresh(player)
				end, false, tr.prize or 60 * tr.team[#tr.team][2])
			end)
		end
		if i % 4 == 0 then task.wait() end
	end
end

local function buildFolk(key, folder)
	local list = (UPeople[key] and UPeople[key].folk) or People[key].folk
	local towns = townsOf(key)
	local n = 0
	for i, f in ipairs(list) do
		if n >= FOLK_CAP then break end
		if (f.show or "") == "" then
			local at, centre = spotIn(key, towns[(i - 1) % #towns + 1], "folk" .. i)
			if at then
				local m = placeModel(castFor(f.name, f.model), at, centre, folder)
				if m then
					n = n + 1
					m.Name = f.name
					local said = {}
					for _, l in ipairs(f.lines or {f.line}) do table.insert(said, sayAs(f.name, l)) end
					prompt(m, "Talk", f.name, function(player) notice(player, said) end)
				end
			end
			if n % 4 == 0 then task.wait() end
		end
	end
end

local function buildGivers(key, folder)
	for _, q in ipairs(QUESTS) do
		local keeper = People[key].keeper
		local isKeeper = keeper and keeper.shard and samePerson(q.giver and q.giver.name, keeper.name)
		if q.world == key and q.giver and q.type == "side" and not isKeeper then
			local at, centre = spotIn(key, q.giver.scene, "giver" .. q.id)
			if at then
				local m = placeModel(castFor(q.giver.name, q.giver.model), at, centre, folder)
				if m then
					m.Name = "Giver " .. q.id
					m:SetAttribute("GiverId", q.id)
					CollectionService:AddTag(m, "QuestGiver")
					local bb = tag(m, q.giver.name, "", Color3.fromRGB(255, 214, 90))
					bb.Name = "GiverTag"
					GIVER[q.id] = {pos = at, world = key}
					prompt(m, "Talk", q.giver.name, function(player, d)
						save(d)
						if d.q.done[q.id] then notice(player, {sayAs(q.giver.name, (q.done[#q.done] or "Thanks again, Linker."))}) return end
						if d.q.active[q.id] then
							local o, st = currentObj(d, q.id)
							notice(player, {sayAs(q.giver.name, (q.progress and q.progress[1]) or "Keep at it."), o and objText(o, st) or nil})
							return
						end
						if not prereqsDone(d, q) then notice(player, {q.giver.name .. ": Come back a little later, Linker. I'll have a job for you."}) return end
						startQuest(player, d, q, false)
					end)
				end
			end
		end
	end
end

local function buildLegends(key, folder)
	local list = People[key].legends
	if #list == 0 then return end
	local w = parseWorld(key)
	local spots = {}
	for _, s in ipairs(CollectionService:GetTagged("StorySpot")) do if s:IsDescendantOf(w.root) then table.insert(spots, s) end end
	table.sort(spots, function(a, b) return a.Position.X < b.Position.X end)
	for i, lg in ipairs(list) do
		local s = spots[math.floor((i - 0.5) * #spots / #list) + 1]
		if s then
			local m = beacon(folder, s.Position, Color3.fromRGB(200, 150, 255), "Legend " .. lg[1])
			tag(m, "???", "LEGEND", Color3.fromRGB(200, 150, 255))
			prompt(m, "Approach", "A great presence", function(player, d)
				save(d)
				if d.legends[lg[1]] then notice(player, {"The air is calm here now."}) return end
				deps.startFixed(player, {species = lg[1], level = lg[2], onEnd = function(_, raw)
					local d2 = deps.DataService.get(player)
					if d2 and (raw == "caught" or raw == "win") then save(d2).legends[lg[1]] = true end
				end})
			end)
		end
	end
end

-- ---------- book-sync scenes ----------
local lastScene = {}
local function sceneTick(player)
	local d = deps.DataService.get(player)
	local key = hereOf(player)
	local root = player.Character and player.Character:FindFirstChild("HumanoidRootPart")
	if not (d and d.starter and key and key ~= "dustara" and root) or deps.isBusy(player) then return end
	save(d)
	local sid = sceneAt(key, root.Position)
	if not sid or lastScene[player] == key .. sid then return end
	lastScene[player] = key .. sid
	for _, s in ipairs(QData.scenes) do
		if s.world == key and s.scene == sid and not d.wscenes[s.id] and not OBJ_SCENE[s.id] then
			local w, ok = s.when or {}, true
			if w.active then
				local st = d.q.active[w.active]
				ok = st ~= nil and (w.step == nil or st.o - 1 == w.step)
			end
			if w.after and not d.q.done[w.after] then ok = false end
			if w["until"] and d.q.done[w["until"]] then ok = false end
			if w.noflag and d.wflags[w.noflag] then ok = false end
			if w.key and not d.wflags[w.key] then ok = false end
			if ok then
				d.wscenes[s.id] = true
				notice(player, s.lines)
			end
		end
	end
end

-- ---------- Studio test hook ----------
-- ServerStorage.QuestDebug:Invoke(player, "state") names the story objective Rook is on;
-- (player, "hit") plays it as if Rook had walked to its marker; (player, "skip") moves past it.
local function questDebug(player, cmd)
	local d = deps.DataService.get(player)
	if not d then return "no save" end
	save(d)
	for id, st in pairs(d.q.active) do
		local q = QBY[id]
		if q and q.type == "main" then
			local o = q.objs[st.o]
			if not o then return id .. " done" end
			local mid = id .. ":" .. st.o .. ":1"
			if cmd == "hit" then
				if markers[mid] then hit(player, mid) return "hit " .. o.t .. " " .. tostring(o.target) end
				return "no marker for " .. o.t .. " " .. tostring(o.target)
			elseif cmd == "skip" then
				objDone(player, d, q)
				return "skipped " .. o.t
			elseif cmd == "finish" then
				while d.q.active[id] do objDone(player, d, q) end
				return "finished " .. id
			end
			return id .. " " .. st.o .. "/" .. #q.objs .. " " .. o.t .. " " .. tostring(o.target) .. " | " .. tostring(objText(o, st)) .. " | scene " .. tostring(o.scene)
		end
	end
	local done = {}
	for id in pairs(d.q.done) do table.insert(done, id) end
	return "no main quest active; done: " .. table.concat(done, ",")
end

-- ---------- init ----------
function WorldLife.init(dependencies)
	deps = dependencies
	remotes = ReplicatedStorage:WaitForChild("Remotes")
	local function re(n) local r = remotes:FindFirstChild(n) or Instance.new("RemoteEvent"); r.Name = n; r.Parent = remotes; return r end
	re("QuestState")
	local choice = re("QuestChoice")
	choice.OnServerEvent:Connect(function(player, id, index)
		local mk = markers[id]
		local d = deps.DataService.get(player)
		if not (mk and d) then return end
		save(d)
		local o, _, q = currentObj(d, mk.q)
		if o ~= mk.o or o.t ~= "choice" then return end
		index = math.clamp(math.floor(tonumber(index) or 1), 1, #(o.options or {1, 2}))
		d.wflags[o.target] = index
		local lines = {"You chose: " .. ((o.options or {})[index] or "")}
		for _, l in ipairs((o.optLines and o.optLines[index]) or o.lines or {}) do table.insert(lines, l) end
		objDone(player, d, q, lines)
	end)
	for k in pairs(People) do TITLE[k] = k:sub(1, 1):upper() .. k:sub(2) end
	People._models = nil

	if game:GetService("RunService"):IsStudio() then
		local bf = Instance.new("BindableFunction"); bf.Name = "QuestDebug"; bf.Parent = ServerStorage
		bf.OnInvoke = questDebug
	end
	placed.Name = "WorldPeople"; placed.Parent = workspace
	markerFolder = Instance.new("Folder"); markerFolder.Name = "QuestMarkers"; markerFolder.Parent = placed
	task.spawn(function()
		for key in pairs(People) do
			if parseWorld(key) then
				local folder = Instance.new("Folder"); folder.Name = key; folder.Parent = placed
				if People[key].keeper and People[key].keeper.shard then buildKeeper(key, folder) end
				buildFolk(key, folder)
				buildTrainers(key, folder)
				buildGivers(key, folder)
				buildLegends(key, folder)
				task.wait()
			end
		end
		buildMarkers()
		WorldLife.ready = true
		for _, p in ipairs(Players:GetPlayers()) do refresh(p) end
	end)
	-- a quiet tick: arrivals (visit objectives, main quest openings) and book-sync scenes
	local lastWorld = {}
	task.spawn(function()
		while true do
			task.wait(1)
			if WorldLife.ready then
				for _, p in ipairs(Players:GetPlayers()) do
					local d = deps.DataService.get(p)
					if d and d.starter then
						save(d)
						local w = hereOf(p)
						if w ~= lastWorld[p] then
							lastWorld[p] = w
							for id in pairs(table.clone(d.q.active)) do advance(p, d, QBY[id]) end
							refresh(p)
						end
						sceneTick(p)
					end
				end
			end
		end
	end)
	Players.PlayerRemoving:Connect(function(p) lastWorld[p] = nil; lastScene[p] = nil end)
end

function WorldLife.refresh(player) if WorldLife.ready then refresh(player) end end

return WorldLife
