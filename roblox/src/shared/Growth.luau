-- Levels, stats, EXP and learnsets. Follows docs/PROGRESSION_AND_LEVELING (growth curves,
-- Potential 0-31, Training Points added on level-up) and the web game's learnset rules.
local Species = require(script.Parent.Data.Species)

local Growth = {}

local floor = math.floor

-- EXP needed to reach level n on each curve.
local CURVES = {
	standard = function(n) return n * n * n end,
	swift = function(n) return floor(0.8 * n ^ 3) end,
	steady = function(n) return math.max(0, floor(1.2 * n ^ 3 - 15 * n ^ 2 + 100 * n - 140)) end,
	ancient = function(n) return floor(1.25 * n ^ 3) end,
	glitch = function(n)
		if n <= 50 then return floor(n ^ 3 * (100 - n) / 50)
		elseif n <= 68 then return floor(n ^ 3 * (150 - n) / 100)
		elseif n <= 98 then return floor(n ^ 3 * floor((1911 - 10 * n) / 3) / 500)
		else return floor(n ^ 3 * (160 - n) / 100) end
	end,
	pulse = function(n)
		if n <= 15 then return floor(n ^ 3 * (floor((n + 1) / 3) + 24) / 50)
		elseif n <= 36 then return floor(n ^ 3 * (n + 14) / 50)
		else return floor(n ^ 3 * (floor(n / 2) + 32) / 50) end
	end,
}

function Growth.expFor(speciesName, n)
	if n <= 1 then return 0 end
	local s = Species.byName[speciesName]
	return (CURVES[s.curve] or CURVES.standard)(n)
end

-- index: 1 HP, 2 Atk, 3 Def, 4 SpA, 5 SpD, 6 Spe
function Growth.stat(mon, i)
	local s = Species.byName[mon.species]
	local b = s.base[i]
	local iv = (mon.potential and mon.potential[i]) or 15
	local tp = (mon.tp and mon.tp[i]) or 0
	local core = floor((2 * b + iv + floor(tp / 4)) * mon.level / 100)
	if i == 1 then return core + mon.level + 10 end
	return core + 5
end

-- Builds the four moves a species knows at a level (newest four, like the web game's movesAt).
function Growth.movesAt(speciesName, level)
	local s = Species.byName[speciesName]
	local known = {}
	for _, entry in ipairs(s.learnset) do
		if entry[1] <= level then
			local mi = entry[2]
			local dup = false
			for _, k in ipairs(known) do if k == mi then dup = true end end
			if not dup then table.insert(known, mi) end
		end
	end
	while #known > 4 do table.remove(known, 1) end
	return known
end

function Growth.newMon(speciesName, level, rng)
	rng = rng or Random.new()
	local pot = {}
	for i = 1, 6 do pot[i] = rng:NextInteger(0, 31) end
	local mon = {
		species = speciesName, level = level, exp = Growth.expFor(speciesName, level),
		potential = pot, tp = {0, 0, 0, 0, 0, 0}, moves = Growth.movesAt(speciesName, level),
		status = nil,
	}
	mon.hp = Growth.stat(mon, 1)
	return mon
end

-- Scaled EXP for defeating `foe` (less when far over-leveled), split per docs.
function Growth.expYield(foe, winnerLevel, isTrainer)
	local s = Species.byName[foe.species]
	local base = s.yield * foe.level / 5
	local scale = ((2 * foe.level + 10) / (foe.level + winnerLevel + 10)) ^ 2.5
	return floor(base * scale * (isTrainer and 1.5 or 1)) + 1
end

-- Adds exp; returns list of events {kind="level"|"learn"|"evolve", ...}
function Growth.addExp(mon, amount)
	local events = {}
	mon.exp = mon.exp + amount
	while mon.level < 100 and mon.exp >= Growth.expFor(mon.species, mon.level + 1) do
		local oldMax = Growth.stat(mon, 1)
		mon.level = mon.level + 1
		mon.hp = mon.hp + (Growth.stat(mon, 1) - oldMax)
		table.insert(events, {kind = "level", level = mon.level})
		local s = Species.byName[mon.species]
		for _, entry in ipairs(s.learnset) do
			if entry[1] == mon.level then table.insert(events, {kind = "learn", move = entry[2]}) end
		end
		if s.evolvesTo and s.evoLevel and mon.level >= s.evoLevel then
			table.insert(events, {kind = "evolve", into = s.evolvesTo})
		end
	end
	return events
end

-- Learns a move; if already four, drops the weakest (web-game behaviour; the UI can override).
function Growth.learn(mon, moveIndex, Moves)
	for _, k in ipairs(mon.moves) do if k == moveIndex then return nil end end
	table.insert(mon.moves, moveIndex)
	if #mon.moves > 4 then
		local w = 1
		local function val(mi) local m = Moves[mi]; if m.sig then return 999 end; return (m.p > 0) and m.p or 55 end
		for i, x in ipairs(mon.moves) do if val(x) < val(mon.moves[w]) then w = i end end
		return table.remove(mon.moves, w)
	end
	return nil
end

function Growth.evolve(mon, into)
	local oldMax = Growth.stat(mon, 1)
	mon.species = into
	mon.hp = math.max(1, mon.hp + (Growth.stat(mon, 1) - oldMax))
end

return Growth
