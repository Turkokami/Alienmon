-- Levels, stats, XP and learnsets: the Unreal game's rules (UAlienmonGameData + FAlienmonBattleMath, ported 1:1;
-- owner decision 2026-12-31: Roblox fights by Unreal's rules). One XP curve for everyone (0.8 x level cubed),
-- Potential 0-31 per stat, a learned fifth move pushes out the weakest, evolution by level (some also need Signal Shards).
local Species = require(script.Parent.Data.Species)
local Moves = require(script.Parent.Data.Moves)

local Growth = {}

local floor = math.floor

function Growth.expFor(_, n)
	if n <= 1 then return 0 end
	return math.floor(n * n * n * 0.8 + 0.5)
end

-- index: 1 HP, 2 Atk, 3 Def, 4 SpA, 5 SpD, 6 Spe
function Growth.stat(mon, i)
	local s = Species.byName[mon.species]
	local b = s and s.base[i] or 50
	local pot = (mon.potential and mon.potential[i]) or 15
	local core = floor((2 * b + pot) * mon.level / 100)
	if i == 1 then return core + mon.level + 10 end
	return core + 5
end

local function power(mi) local m = Moves[mi]; return (m and m.p > 0) and m.p or 55 end

-- Learns a move; with five, the weakest goes (status moves count as 55). Returns the dropped move index, or nil.
function Growth.learn(mon, moveIndex)
	for _, k in ipairs(mon.moves) do if k == moveIndex then return nil end end
	local mv = Moves[moveIndex]
	if not mv then return nil end
	table.insert(mon.moves, moveIndex)
	mon.pp = mon.pp or {}
	table.insert(mon.pp, mv.pp)
	if #mon.moves <= 4 then return nil end
	local w = 1
	for i = 2, #mon.moves do if power(mon.moves[i]) < power(mon.moves[w]) then w = i end end
	table.remove(mon.pp, w)
	return table.remove(mon.moves, w)
end

-- The moves a species knows at a level: every learnset entry up to it, in order, through learn().
function Growth.movesAt(speciesName, level)
	local s = Species.byName[speciesName]
	local m = {moves = {}, pp = {}}
	for _, e in ipairs(s and s.learnset or {}) do if e[1] <= level then Growth.learn(m, e[2]) end end
	if #m.moves == 0 then Growth.learn(m, Moves.byId.Ram) end
	return m.moves, m.pp
end

local Subs = require(script.Parent.Data.SpeciesSubs)

-- a 2D-roster name the Unreal game doesn't have -> its stand-in (until that reference is replaced)
function Growth.canon(speciesName)
	if Species.byName[speciesName] then return speciesName end
	local s = Subs[speciesName]
	if s then warn("[Growth] " .. tostring(speciesName) .. " is not in the Unreal roster; using " .. s) end
	return s or "Pebblet"
end

function Growth.newMon(speciesName, level, rng)
	rng = rng or Random.new()
	speciesName = Growth.canon(speciesName)
	level = math.clamp(level, 1, 100)
	local pot = {}
	for i = 1, 6 do pot[i] = rng:NextInteger(0, 31) end
	local mv, pp = Growth.movesAt(speciesName, level)
	local mon = {species = speciesName, level = level, exp = Growth.expFor(speciesName, level), potential = pot, moves = mv, pp = pp, status = nil}
	mon.hp = Growth.stat(mon, 1)
	return mon
end

-- Unreal: XP for beating a foe = floor(60 x foe level / 5) + 8, all to the Alienmon that was out.
function Growth.expYield(foe)
	return floor(60 * foe.level / 5) + 8
end

-- Adds XP; returns events {kind = "level" | "learn" (move, dropped) | "evolve" (into)}. shards: Signal Shards held (evolution gates).
function Growth.addExp(mon, amount, shards)
	local events = {}
	mon.exp = (mon.exp or 0) + amount
	while mon.level < 100 and mon.exp >= Growth.expFor(mon.species, mon.level + 1) do
		local oldMax = Growth.stat(mon, 1)
		mon.level = mon.level + 1
		mon.hp = mon.hp + (Growth.stat(mon, 1) - oldMax)
		table.insert(events, {kind = "level", level = mon.level})
		local s = Species.byName[mon.species]
		for _, e in ipairs(s.learnset) do
			if e[1] == mon.level and not table.find(mon.moves, e[2]) then
				local dropped = Growth.learn(mon, e[2])
				if dropped ~= e[2] then table.insert(events, {kind = "learn", move = e[2], dropped = dropped}) end
			end
		end
	end
	local s = Species.byName[mon.species]
	if s.evolvesTo and Species.byName[s.evolvesTo] and mon.level >= s.evoLevel and not mon.guest and (shards or 0) >= (s.evoShards or 0) then
		table.insert(events, {kind = "evolve", into = s.evolvesTo})
	end
	return events
end

-- Evolves: keeps the share of HP, and picks up any moves the new form knows by now.
function Growth.evolve(mon, into)
	local share = mon.hp / math.max(1, Growth.stat(mon, 1))
	mon.species = into
	mon.hp = mon.hp > 0 and math.max(1, math.floor(Growth.stat(mon, 1) * share + 0.5)) or 0
	for _, e in ipairs(Species.byName[into].learnset) do
		if e[1] <= mon.level and not table.find(mon.moves, e[2]) then Growth.learn(mon, e[2]) end
	end
end

-- Full PP for every move (Recovery Bay, Full Gel).
function Growth.refillPP(mon)
	mon.pp = mon.pp or {}
	for i, mi in ipairs(mon.moves) do mon.pp[i] = Moves[mi] and Moves[mi].pp or 20 end
end

return Growth
