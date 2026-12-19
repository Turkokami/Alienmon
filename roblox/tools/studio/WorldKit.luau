-- WorldKit: builds an Alienmon world in Roblox from its World Build Pack (ServerStorage.Worlds.<Key>, made by
-- tools/pack_worlds.py). Edit-time only: run it from the command bar / MCP, then save the place. The built
-- geometry is static and lives in workspace.Worlds.<key>; runtime scripts (WorldService/WorldClient) only
-- use the tags and attributes it leaves behind.
--
-- Scale: 1 tile (one player step in the packs) = 4 studs, so a 30 x 30 tile scene is 120 x 120 studs and a
-- 6-tile main path is 24 studs wide. Tile y grows south, which is +Z here (north is -Z). Ground is at y = 0.
--
-- Zone letters (each 6 x 6 zone-map cell is 5 x 5 tiles): P path/plaza, B building, G wild grass,
-- W water, K bridge/catwalk, F field (fenced), X solid edge, L landmark, D decoration, S special,
-- T trainer spot, R rail (Pyros), V lava (Pyros) or open void (Ystra), C canyon/crater/cloud gap, H ship hull.
local CollectionService = game:GetService("CollectionService")

local WorldKit = {}
local TILE = 4
WorldKit.TILE = TILE
-- smooth terrain draws a full voxel's surface about 1.45 studs above its top, so everything that stands on the
-- ground is lifted by GY
local GY = 1.45
WorldKit.GY = GY

-- every world sits far from the others in one place (streaming keeps clients light). Dustara is at the origin.
WorldKit.ORIGINS = {
	ferrox = Vector3.new(4000, 0, 0), sporeholm = Vector3.new(7000, 0, 0), thalassa = Vector3.new(10000, 0, 0),
	neonis = Vector3.new(4000, 0, 3000), glyphos = Vector3.new(7000, 0, 3000), pyros = Vector3.new(11000, 0, 3000),
	glacia = Vector3.new(4000, 0, 6000), helix = Vector3.new(7000, 0, 6000), halo = Vector3.new(10000, 0, 6000),
	umbra = Vector3.new(4000, 0, 9500), starfall = Vector3.new(7000, 0, 9500), apex = Vector3.new(10000, 0, 9500),
	ystra = Vector3.new(4000, 0, 13000),
}

local M = Enum.Material
local C = Color3.fromRGB
-- Terrain material colours are global. Dustara uses Grass, Rock, Sand, Sandstone, Pavement and Water and is left
-- alone; the other worlds share the remaining materials, recoloured once here.
WorldKit.MATERIAL_COLORS = {
	[M.Ground] = C(160, 96, 60), [M.Brick] = C(92, 58, 46), [M.Mud] = C(54, 66, 56), [M.LeafyGrass] = C(56, 124, 92),
	[M.Cobblestone] = C(118, 122, 98), [M.Limestone] = C(214, 204, 190), [M.Salt] = C(228, 214, 234),
	[M.Asphalt] = C(46, 48, 64), [M.Concrete] = C(206, 214, 226), [M.Basalt] = C(44, 38, 42), [M.Slate] = C(72, 62, 92),
	[M.CrackedLava] = C(255, 104, 24),
}

-- Per-world look, taken from the reference renders in each pack's refs/ folder.
-- ground/cliff/grassMat: terrain; path/plaza: path part colours; wall/roof/trim: buildings; grass: tuft colour;
-- lamp: lantern glow; roof: "pitched" | "dome" | "flat" | "tent"; xDrop: X edges are drops (clouds/void), not walls.
WorldKit.STYLES = {
	ferrox = {name = "Ferrox", ground = M.Ground, cliff = M.Brick, path = C(196, 132, 78), plaza = C(120, 92, 74), pathMat = M.Concrete,
		wall = C(124, 84, 62), wallMat = M.CorrodedMetal, roof = C(96, 62, 46), roofMat = M.CorrodedMetal, trim = C(214, 150, 66),
		grass = C(176, 110, 52), lamp = C(255, 170, 80), roofStyle = "flat", water = C(70, 170, 160), prop = C(98, 92, 88), propMat = M.DiamondPlate},
	sporeholm = {name = "Sporeholm", ground = M.Mud, cliff = M.LeafyGrass, path = C(196, 162, 108), plaza = C(150, 132, 104), pathMat = M.Sand,
		wall = C(232, 214, 186), wallMat = M.SmoothPlastic, roof = C(150, 70, 170), roofMat = M.SmoothPlastic, trim = C(90, 220, 200),
		grass = C(70, 210, 150), lamp = C(120, 255, 220), roofStyle = "dome", water = C(40, 90, 90), prop = C(110, 80, 60), propMat = M.Wood},
	thalassa = {name = "Thalassa", ground = M.Mud, cliff = M.Limestone, path = C(232, 222, 196), plaza = C(214, 206, 186), pathMat = M.Limestone,
		wall = C(244, 238, 226), wallMat = M.Plaster, roof = C(198, 74, 56), roofMat = M.Slate, trim = C(60, 150, 190),
		grass = C(96, 170, 96), lamp = C(255, 214, 150), roofStyle = "pitched", water = C(40, 190, 200), prop = C(150, 104, 64), propMat = M.Wood,
		groundOverride = M.LeafyGrass},
	neonis = {name = "Neonis", ground = M.Asphalt, cliff = M.Asphalt, path = C(64, 66, 88), plaza = C(84, 88, 118), pathMat = M.SmoothPlastic,
		wall = C(56, 60, 92), wallMat = M.Glass, roof = C(40, 44, 70), roofMat = M.Metal, trim = C(60, 240, 255),
		grass = C(140, 90, 255), lamp = C(255, 80, 220), roofStyle = "flat", water = C(30, 120, 200), prop = C(70, 74, 100), propMat = M.Metal, night = true},
	glyphos = {name = "Glyphos", ground = M.LeafyGrass, cliff = M.Cobblestone, path = C(204, 186, 140), plaza = C(186, 172, 130), pathMat = M.Sandstone,
		wall = C(196, 178, 132), wallMat = M.Sandstone, roof = C(120, 140, 80), roofMat = M.Grass, trim = C(240, 200, 90),
		grass = C(60, 190, 110), lamp = C(255, 220, 140), roofStyle = "tent", water = C(40, 180, 170), prop = C(140, 120, 90), propMat = M.Wood},
	pyros = {name = "Pyros", ground = M.Basalt, cliff = M.Basalt, path = C(196, 160, 110), plaza = C(70, 62, 64), pathMat = M.Slate,
		wall = C(52, 46, 50), wallMat = M.Basalt, roof = C(170, 60, 40), roofMat = M.Slate, trim = C(214, 160, 70),
		grass = C(230, 90, 40), lamp = C(255, 150, 60), roofStyle = "pitched", water = C(110, 170, 170), prop = C(110, 80, 50), propMat = M.Wood},
	glacia = {name = "Glacia", ground = M.Snow, cliff = M.Glacier, path = C(206, 224, 240), plaza = C(184, 210, 232), pathMat = M.Ice,
		wall = C(230, 238, 246), wallMat = M.SmoothPlastic, roof = C(120, 180, 230), roofMat = M.Glass, trim = C(240, 200, 120),
		grass = C(170, 220, 240), lamp = C(160, 220, 255), roofStyle = "dome", water = C(150, 200, 230), prop = C(120, 100, 80), propMat = M.Wood, frozen = true},
	helix = {name = "Helix Station", ground = M.Concrete, cliff = M.Concrete, path = C(226, 232, 240), plaza = C(200, 210, 224), pathMat = M.SmoothPlastic,
		wall = C(236, 240, 246), wallMat = M.SmoothPlastic, roof = C(180, 190, 206), roofMat = M.Metal, trim = C(70, 170, 255),
		grass = C(90, 200, 110), lamp = C(140, 210, 255), roofStyle = "flat", water = C(60, 160, 255), prop = C(160, 168, 182), propMat = M.Metal, space = true},
	halo = {name = "Halo", ground = M.LeafyGrass, cliff = M.Limestone, path = C(222, 196, 150), plaza = C(240, 236, 226), pathMat = M.Marble,
		wall = C(246, 240, 228), wallMat = M.Marble, roof = C(70, 130, 120), roofMat = M.Slate, trim = C(232, 190, 90),
		grass = C(120, 210, 130), lamp = C(255, 226, 160), roofStyle = "pitched", water = C(90, 200, 230), prop = C(170, 150, 110), propMat = M.Wood, xDrop = true, clouds = true},
	umbra = {name = "Umbra", ground = M.Slate, cliff = M.Slate, path = C(108, 98, 128), plaza = C(88, 80, 108), pathMat = M.Cobblestone,
		wall = C(70, 62, 90), wallMat = M.Slate, roof = C(46, 40, 66), roofMat = M.Slate, trim = C(190, 110, 255),
		grass = C(110, 70, 170), lamp = C(255, 190, 110), roofStyle = "pitched", water = C(60, 50, 110), prop = C(80, 66, 60), propMat = M.Wood, night = true},
	starfall = {name = "Starfall Rift", ground = M.Ground, cliff = M.Brick, path = C(190, 140, 100), plaza = C(170, 120, 90), pathMat = M.Sand,
		wall = C(210, 196, 170), wallMat = M.Fabric, roof = C(120, 100, 80), roofMat = M.Fabric, trim = C(190, 110, 255),
		grass = C(160, 120, 230), lamp = C(255, 190, 110), roofStyle = "tent", water = C(80, 110, 170), prop = C(120, 96, 70), propMat = M.Wood},
	apex = {name = "Apex Array", ground = M.Snow, cliff = M.Glacier, path = C(226, 214, 196), plaza = C(236, 226, 210), pathMat = M.Marble,
		wall = C(236, 230, 216), wallMat = M.Marble, roof = C(60, 110, 190), roofMat = M.Glass, trim = C(220, 180, 90),
		grass = C(150, 190, 120), lamp = C(255, 220, 150), roofStyle = "dome", water = C(120, 180, 230), prop = C(130, 110, 90), propMat = M.Wood},
	ystra = {name = "Ystra", ground = M.Limestone, cliff = M.Salt, path = C(214, 198, 180), plaza = C(204, 188, 172), pathMat = M.Limestone,
		wall = C(220, 214, 226), wallMat = M.Marble, roof = C(150, 170, 210), roofMat = M.Glass, trim = C(140, 220, 255),
		grass = C(150, 140, 220), lamp = C(180, 230, 255), roofStyle = "dome", water = C(40, 90, 150), prop = C(150, 140, 170), propMat = M.Marble, xDrop = true, void = true},
}

local WALK = {P = true, G = true, D = true, S = true, T = true, L = true, B = true, K = true, g = true}
local LIQUID = {W = true, H = true}

local function hash(a, b, c)
	local h = bit32.bxor(bit32.bxor((a * 73856093) % 4294967296, (b * 19349663) % 4294967296), ((c or 0) * 83492791) % 4294967296)
	return (h % 10007) / 10007
end

-- ---------- parsing ----------
function WorldKit.parse(mod)
	local w = {key = mod.key, legend = mod.legend, scenes = {}, list = {}}
	for line in string.gmatch(mod.scenes, "[^\n]+") do
		local f = string.split(line, "|")
		if #f >= 8 then
			local sc = {id = f[1], x = tonumber(f[2]), y = tonumber(f[3]), zones = f[4], name = f[6], landmark = f[7], area = f[8],
				crossings = {}, buildings = {}}
			for c in string.gmatch(f[5] or "", "[^,]+") do
				local e, a, b, k = string.match(c, "^(%a)(%d+)%-(%d+)(%a?)$")
				if e then table.insert(sc.crossings, {edge = e, a = tonumber(a), b = tonumber(b), kind = k}) end
			end
			for bdef in string.gmatch(f[9] or "", "[^;]+") do
				local p = string.split(bdef, ":")
				table.insert(sc.buildings, {kind = p[1], fw = tonumber(p[2]) or 0, fh = tonumber(p[3]) or 0, r0 = tonumber(p[4]), r1 = tonumber(p[5]),
					c0 = tonumber(p[6]), c1 = tonumber(p[7]), name = p[8] or ""})
			end
			w.scenes[sc.id] = sc
			table.insert(w.list, sc)
		end
	end
	return w
end

-- ---------- helpers ----------
local function part(parent, props)
	local p = Instance.new("Part")
	p.Anchored = true
	p.TopSurface = Enum.SurfaceType.Smooth
	p.BottomSurface = Enum.SurfaceType.Smooth
	for k, v in pairs(props) do p[k] = v end
	p.Parent = parent
	return p
end
local function wedge(parent, props)
	local p = Instance.new("WedgePart")
	p.Anchored = true
	for k, v in pairs(props) do p[k] = v end
	p.Parent = parent
	return p
end
local function light(p, color, range, brightness)
	local l = Instance.new("PointLight")
	l.Color = color; l.Range = range or 16; l.Brightness = brightness or 1.2; l.Shadows = false
	l.Parent = p
end

-- greedy rectangles over a set of tiles: returns {x0, y0, w, h}
local function rects(grid, want)
	local used, out = {}, {}
	local function ok(x, y) return x >= 0 and x < 30 and y >= 0 and y < 30 and want(grid[x][y]) and not used[x * 64 + y] end
	for y = 0, 29 do
		for x = 0, 29 do
			if ok(x, y) then
				local w = 1
				while ok(x + w, y) do w += 1 end
				local h = 1
				local grow = true
				while grow do
					for i = 0, w - 1 do if not ok(x + i, y + h) then grow = false break end end
					if grow then h += 1 end
				end
				for i = 0, w - 1 do for j = 0, h - 1 do used[(x + i) * 64 + (y + j)] = true end end
				table.insert(out, {x, y, w, h})
			end
		end
	end
	return out
end

-- ---------- the tile grid of one scene ----------
local function tileGrid(sc, style)
	local g = {}
	for x = 0, 29 do
		g[x] = {}
		for y = 0, 29 do
			local cx, cy = x // 5, y // 5
			g[x][y] = string.sub(sc.zones, cy * 6 + cx + 1, cy * 6 + cx + 1)
		end
	end
	local protect = {}
	-- carve each crossing from its edge inward until it meets path/bridge (so every exit connects)
	for _, c in ipairs(sc.crossings) do
		for i = c.a, c.b do
			for d = 0, 14 do
				local x, y
				if c.edge == "w" then x, y = d, i elseif c.edge == "e" then x, y = 29 - d, i
				elseif c.edge == "n" then x, y = i, d else x, y = i, 29 - d end
				if x < 0 or x > 29 or y < 0 or y > 29 then break end
				local t = g[x][y]
				if d > 0 and (t == "P" or t == "K") then break end
				if t == "B" or t == "L" then break end
				g[x][y] = (t == "W" or t == "V" or t == "C" or t == "H" or c.kind == "k") and "K" or "P"
				protect[x * 64 + y] = true
			end
		end
	end
	-- break up straight cliff lines: nibble X edges next to open ground (never on crossings or paths)
	if not style.xDrop then
		local changes = {}
		for x = 0, 29 do for y = 0, 29 do
			if g[x][y] == "X" and not protect[x * 64 + y] then
				local nearOpen = false
				for _, d in ipairs({{1, 0}, {-1, 0}, {0, 1}, {0, -1}}) do
					local nx, ny = x + d[1], y + d[2]
					if nx >= 0 and nx < 30 and ny >= 0 and ny < 30 and (g[nx][ny] == "G" or g[nx][ny] == "D" or g[nx][ny] == "g") then nearOpen = true end
				end
				if nearOpen and hash(sc.x + x, sc.y + y, 1) < 0.35 then table.insert(changes, {x, y}) end
			end
		end end
		for _, c in ipairs(changes) do g[c[1]][c[2]] = "g" end
	end
	return g, protect
end

-- ---------- terrain ----------
local function buildTerrain(sc, g, style, origin)
	local T = workspace.Terrain
	local base = origin + Vector3.new(sc.x * TILE, 0, sc.y * TILE)
	local yMin, yMax = -32, 48
	local ny = (yMax - yMin) // TILE
	local region = Region3.new(base + Vector3.new(0, yMin, 0), base + Vector3.new(30 * TILE, yMax, 30 * TILE))
	local mats, occ = {}, {}
	local groundMat = style.groundOverride or style.ground
	for x = 1, 30 do
		mats[x], occ[x] = {}, {}
		for y = 1, ny do mats[x][y], occ[x][y] = {}, {} end
		for z = 1, 30 do
			local t = g[x - 1][z - 1]
			local top, mat, liquid, liquidTop = 0, groundMat, nil, nil
			if t == "X" then
				if style.xDrop then
					top = nil
				else
					top = 12 + math.floor(hash(sc.x + x, sc.y + z, 2) * 5) * TILE + (hash(sc.x + x // 3, sc.y + z // 3, 9) > 0.5 and 8 or 0)
					mat = style.cliff
				end
			elseif t == "W" or t == "H" then
				if style.frozen then top, mat = -1, M.Ice else top, mat, liquid, liquidTop = -12, style.cliff == M.Glacier and M.Snow or groundMat, M.Water, -2 end
			elseif t == "V" then
				if style.void then top = nil else top, mat = -2, M.CrackedLava end
			elseif t == "C" then
				top = style.xDrop and nil or -28
				mat = style.cliff
			elseif t == "K" then
				-- under a bridge: whatever it crosses (water if any neighbour cell is water/lava/void)
				local under = "P"
				for _, d in ipairs({{5, 0}, {-5, 0}, {0, 5}, {0, -5}}) do
					local nx, nz = x - 1 + d[1], z - 1 + d[2]
					if nx >= 0 and nx < 30 and nz >= 0 and nz < 30 then
						local u = g[nx][nz]
						if u == "W" or u == "V" or u == "C" or u == "H" then under = u end
					end
				end
				if under == "W" or under == "H" then top, liquid, liquidTop = -12, M.Water, -2
					if style.frozen then top, mat, liquid = -1, M.Ice, nil end
				elseif under == "V" then if style.void then top = nil else top, mat = -2, M.CrackedLava end
				elseif under == "C" then top = style.xDrop and nil or -28 end
			elseif t == "F" then
				mat = M.Mud
			elseif t == "R" then
				mat = M.Cobblestone
			end
			for y = 1, ny do
				local y0 = yMin + (y - 1) * TILE
				local m, o = M.Air, 0
				if top and y0 < top then
					m = mat
					o = math.clamp((top - y0) / TILE, 0, 1)
					if y0 + TILE <= top then o = 1 end
				elseif liquid and y0 < liquidTop then
					m, o = liquid, 1
				end
				mats[x][y][z], occ[x][y][z] = m, o
			end
		end
	end
	T:WriteVoxels(region, TILE, mats, occ)
end

-- ---------- props ----------
local function lamp(parent, pos, style)
	local post = part(parent, {Name = "Lamp", Size = Vector3.new(0.6, 9, 0.6), Position = pos + Vector3.new(0, 4.5, 0), Color = C(40, 36, 40), Material = M.Metal})
	local head = part(parent, {Name = "LampHead", Size = Vector3.new(1.6, 1.8, 1.6), Position = pos + Vector3.new(0, 9.6, 0), Color = style.lamp, Material = M.Neon, CanCollide = false})
	light(head, style.lamp, 18, 1.1)
	return post
end

local function tuft(parent, pos, style, r)
	local h = 2.2 + r * 1.6
	local p = wedge(parent, {Name = "Grass", Size = Vector3.new(1.4, h, 1.6), CFrame = CFrame.new(pos + Vector3.new(0, h / 2, 0)) * CFrame.Angles(0, r * 6.28, 0),
		Color = style.grass, Material = M.Grass, CanCollide = false, CastShadow = false})
	local p2 = wedge(parent, {Name = "Grass", Size = Vector3.new(1.2, h * 0.8, 1.4), CFrame = CFrame.new(pos + Vector3.new(0.6, h * 0.4, 0.4)) * CFrame.Angles(0, r * 6.28 + 2.2, 0),
		Color = style.grass:Lerp(Color3.new(1, 1, 1), 0.15), Material = M.Grass, CanCollide = false, CastShadow = false})
	return p, p2
end

local PROPS = {
	function(parent, pos, style, r) -- crate stack
		part(parent, {Name = "Crate", Size = Vector3.new(3, 3, 3), CFrame = CFrame.new(pos + Vector3.new(0, 1.5, 0)) * CFrame.Angles(0, r * 1.5, 0), Color = style.prop, Material = style.propMat})
		if r > 0.5 then part(parent, {Name = "Crate", Size = Vector3.new(2.2, 2.2, 2.2), CFrame = CFrame.new(pos + Vector3.new(0.3, 4.1, 0.2)) * CFrame.Angles(0, r * 3, 0), Color = style.prop:Lerp(C(255, 255, 255), 0.12), Material = style.propMat}) end
	end,
	function(parent, pos, style) -- barrel pair
		for i = 0, 1 do
			local b = part(parent, {Name = "Barrel", Shape = Enum.PartType.Cylinder, Size = Vector3.new(3, 2.4, 2.4), Color = style.prop:Lerp(style.trim, 0.25), Material = M.Wood})
			b.CFrame = CFrame.new(pos + Vector3.new(i * 2.6, 1.5, 0)) * CFrame.Angles(0, 0, math.pi / 2)
		end
	end,
	function(parent, pos, style) -- bench
		part(parent, {Name = "Bench", Size = Vector3.new(6, 0.6, 2), Position = pos + Vector3.new(0, 1.6, 0), Color = style.prop, Material = M.Wood})
		part(parent, {Name = "BenchLeg", Size = Vector3.new(0.6, 1.4, 1.6), Position = pos + Vector3.new(-2.4, 0.7, 0), Color = style.prop:Lerp(C(0, 0, 0), 0.3), Material = M.Metal})
		part(parent, {Name = "BenchLeg", Size = Vector3.new(0.6, 1.4, 1.6), Position = pos + Vector3.new(2.4, 0.7, 0), Color = style.prop:Lerp(C(0, 0, 0), 0.3), Material = M.Metal})
	end,
	function(parent, pos, style, r) -- planter with a glowing plant
		part(parent, {Name = "Planter", Size = Vector3.new(4, 1.6, 4), Position = pos + Vector3.new(0, 0.8, 0), Color = style.wall:Lerp(C(0, 0, 0), 0.25), Material = style.wallMat})
		local bush = part(parent, {Name = "Plant", Shape = Enum.PartType.Ball, Size = Vector3.new(3.4, 3.4, 3.4), Position = pos + Vector3.new(0, 2.8, 0), Color = style.grass, Material = M.Grass})
		if r > 0.6 then part(parent, {Name = "Bloom", Shape = Enum.PartType.Ball, Size = Vector3.new(1, 1, 1), Position = pos + Vector3.new(0.8, 4.2, 0.4), Color = style.lamp, Material = M.Neon, CanCollide = false}) end
		return bush
	end,
	function(parent, pos, style, r) -- stall with awning
		part(parent, {Name = "Stall", Size = Vector3.new(6, 2.4, 3), Position = pos + Vector3.new(0, 1.2, 0), Color = style.prop, Material = M.Wood})
		part(parent, {Name = "Awning", Size = Vector3.new(7, 0.4, 4), CFrame = CFrame.new(pos + Vector3.new(0, 5.6, -0.4)) * CFrame.Angles(math.rad(-10), 0, 0), Color = r > 0.5 and style.trim or style.roof, Material = M.Fabric})
		for _, sx in ipairs({-3.2, 3.2}) do part(parent, {Name = "Pole", Size = Vector3.new(0.4, 5.4, 0.4), Position = pos + Vector3.new(sx, 2.7, 1.2), Color = C(60, 50, 40), Material = M.Wood}) end
	end,
	function(parent, pos, style, r) -- tree / big plant in the world's colours
		local h = 8 + r * 8
		part(parent, {Name = "Trunk", Shape = Enum.PartType.Cylinder, Size = Vector3.new(h, 1.6, 1.6), CFrame = CFrame.new(pos + Vector3.new(0, h / 2, 0)) * CFrame.Angles(0, 0, math.pi / 2), Color = C(90, 66, 50), Material = M.Wood})
		part(parent, {Name = "Canopy", Shape = Enum.PartType.Ball, Size = Vector3.new(8, 6, 8) * (0.8 + r * 0.5), Position = pos + Vector3.new(0, h + 1, 0), Color = style.grass:Lerp(C(20, 40, 20), 0.3), Material = M.Grass})
	end,
}

-- ---------- buildings ----------
local SIGN = {b = {"+", C(255, 120, 60)}, s = {"SUPPLY", C(95, 242, 255)}}
local function building(parent, cf, w, d, style, kind, name, r)
	local m = Instance.new("Model")
	m.Name = name ~= "" and name or (kind == "h" and "Home" or "Building")
	m.Parent = parent
	local h = (kind == "x" and 16 or 12) + math.floor(r * 3) * 2
	local wallColor = kind == "b" and C(246, 242, 236) or style.wall:Lerp(C(255, 255, 255), r * 0.12)
	local body = part(m, {Name = "Walls", Size = Vector3.new(w, h, d), CFrame = cf * CFrame.new(0, h / 2, 0), Color = wallColor, Material = style.wallMat})
	part(m, {Name = "Base", Size = Vector3.new(w + 1, 1.2, d + 1), CFrame = cf * CFrame.new(0, 0.6, 0), Color = style.wall:Lerp(C(0, 0, 0), 0.35), Material = style.wallMat})
	-- roof
	local rs = style.roofStyle
	if rs == "pitched" then
		local rh = math.min(w, d) * 0.35 + 2
		wedge(m, {Name = "Roof", Size = Vector3.new(w + 2, rh, d / 2 + 1), CFrame = cf * CFrame.new(0, h + rh / 2, d / 4 + 0.5), Color = style.roof, Material = style.roofMat})
		wedge(m, {Name = "Roof", Size = Vector3.new(w + 2, rh, d / 2 + 1), CFrame = cf * CFrame.new(0, h + rh / 2, -d / 4 - 0.5) * CFrame.Angles(0, math.pi, 0), Color = style.roof, Material = style.roofMat})
	elseif rs == "dome" then
		part(m, {Name = "Roof", Shape = Enum.PartType.Ball, Size = Vector3.new(1, 1, 1) * math.min(w, d) * 0.95, CFrame = cf * CFrame.new(0, h, 0), Color = style.roof, Material = style.roofMat})
	elseif rs == "tent" then
		local rh = math.min(w, d) * 0.45
		wedge(m, {Name = "Roof", Size = Vector3.new(w + 1, rh, d / 2 + 0.5), CFrame = cf * CFrame.new(0, h + rh / 2, d / 4 + 0.25), Color = style.roof, Material = style.roofMat})
		wedge(m, {Name = "Roof", Size = Vector3.new(w + 1, rh, d / 2 + 0.5), CFrame = cf * CFrame.new(0, h + rh / 2, -d / 4 - 0.25) * CFrame.Angles(0, math.pi, 0), Color = style.roof, Material = style.roofMat})
	else
		part(m, {Name = "Roof", Size = Vector3.new(w + 1.4, 1.4, d + 1.4), CFrame = cf * CFrame.new(0, h + 0.7, 0), Color = style.roof, Material = style.roofMat})
		part(m, {Name = "RoofTrim", Size = Vector3.new(w + 1.6, 0.4, d + 1.6), CFrame = cf * CFrame.new(0, h - 0.4, 0), Color = style.trim, Material = M.Neon, CanCollide = false})
	end
	-- door: blacked-out doorway with a glowing ring, on the south (+Z) face, 2 tiles (8 studs) wide
	local front = cf * CFrame.new(0, 0, d / 2)
	local door = part(m, {Name = "Doorway", Size = Vector3.new(7, 9, 0.4), CFrame = front * CFrame.new(0, 4.5, 0.25), Color = C(4, 4, 8), Material = M.SmoothPlastic})
	local ringColor = kind == "b" and C(255, 140, 80) or (kind == "s" and C(95, 242, 255) or style.trim)
	for _, seg in ipairs({{Vector3.new(8.2, 0.6, 0.5), Vector3.new(0, 9.3, 0.3)}, {Vector3.new(0.6, 9.6, 0.5), Vector3.new(-3.8, 4.7, 0.3)}, {Vector3.new(0.6, 9.6, 0.5), Vector3.new(3.8, 4.7, 0.3)}}) do
		part(m, {Name = "DoorRing", Size = seg[1], CFrame = front * CFrame.new(seg[2]), Color = ringColor, Material = M.Neon, CanCollide = false})
	end
	-- windows either side of the door
	for _, sx in ipairs({-w / 2 + 3.5, w / 2 - 3.5}) do
		if math.abs(sx) > 6 then
			part(m, {Name = "Window", Size = Vector3.new(3, 3, 0.3), CFrame = front * CFrame.new(sx, h * 0.55, 0.2), Color = style.lamp:Lerp(C(255, 255, 255), 0.3), Material = M.Neon, CanCollide = false})
		end
	end
	-- icon sign for the Recovery Bay and the Supply shop
	local sg = SIGN[kind]
	if sg then
		local sign = part(m, {Name = "Sign", Size = Vector3.new(kind == "s" and 9 or 4, 4, 0.4), CFrame = front * CFrame.new(0, 11.8, 0.4), Color = C(27, 20, 36), Material = M.SmoothPlastic, CanCollide = false})
		local gui = Instance.new("SurfaceGui"); gui.Face = Enum.NormalId.Front; gui.PixelsPerStud = 30; gui.Parent = sign
		local t = Instance.new("TextLabel"); t.Size = UDim2.fromScale(1, 1); t.BackgroundTransparency = 1; t.Text = sg[1]; t.Font = Enum.Font.FredokaOne
		t.TextScaled = true; t.TextColor3 = sg[2]; t.Parent = gui
		light(sign, sg[2], 14, 1)
		door:SetAttribute("Service", kind == "b" and "heal" or "shop")
		CollectionService:AddTag(door, "ServiceDoor")
	end
	m.PrimaryPart = body
	return m
end

-- ---------- landmarks ----------
local function landmark(parent, pos, size, style, name, r)
	local m = Instance.new("Model"); m.Name = name ~= "" and name or "Landmark"; m.Parent = parent
	local s = math.max(8, size)
	local kind = math.floor(r * 4)
	part(m, {Name = "Plinth", Shape = Enum.PartType.Cylinder, Size = Vector3.new(1.4, s * 0.9, s * 0.9), CFrame = CFrame.new(pos + Vector3.new(0, 0.7, 0)) * CFrame.Angles(0, 0, math.pi / 2), Color = style.plaza:Lerp(C(0, 0, 0), 0.2), Material = style.pathMat})
	if kind == 0 then -- great lantern / beacon
		part(m, {Name = "Column", Size = Vector3.new(3, s * 1.2, 3), Position = pos + Vector3.new(0, s * 0.6 + 1.4, 0), Color = style.wall, Material = style.wallMat})
		local glow = part(m, {Name = "Light", Size = Vector3.new(5, 5, 5), Position = pos + Vector3.new(0, s * 1.2 + 4, 0), Color = style.lamp, Material = M.Neon})
		light(glow, style.lamp, 40, 2)
	elseif kind == 1 then -- fountain
		part(m, {Name = "Basin", Shape = Enum.PartType.Cylinder, Size = Vector3.new(2.4, s * 0.7, s * 0.7), CFrame = CFrame.new(pos + Vector3.new(0, 2.2, 0)) * CFrame.Angles(0, 0, math.pi / 2), Color = style.wall, Material = style.wallMat})
		part(m, {Name = "Water", Shape = Enum.PartType.Cylinder, Size = Vector3.new(0.4, s * 0.6, s * 0.6), CFrame = CFrame.new(pos + Vector3.new(0, 3.4, 0)) * CFrame.Angles(0, 0, math.pi / 2), Color = style.water, Material = M.Glass, Transparency = 0.2})
		part(m, {Name = "Spout", Size = Vector3.new(1.6, 7, 1.6), Position = pos + Vector3.new(0, 6, 0), Color = style.trim, Material = M.Metal})
	elseif kind == 2 then -- statue on a pedestal
		part(m, {Name = "Pedestal", Size = Vector3.new(5, 4, 5), Position = pos + Vector3.new(0, 3.4, 0), Color = style.wall, Material = style.wallMat})
		part(m, {Name = "Statue", Size = Vector3.new(2.6, 8, 2.6), Position = pos + Vector3.new(0, 9.4, 0), Color = style.trim, Material = M.Metal})
		part(m, {Name = "StatueHead", Shape = Enum.PartType.Ball, Size = Vector3.new(2.6, 2.6, 2.6), Position = pos + Vector3.new(0, 14.4, 0), Color = style.trim, Material = M.Metal})
	else -- crystal / obelisk cluster
		for i = 0, 4 do
			local a = i * 1.26
			local hh = s * (0.7 + 0.25 * ((i * 37) % 3))
			part(m, {Name = "Crystal", Size = Vector3.new(2.4, hh, 2.4), CFrame = CFrame.new(pos + Vector3.new(math.cos(a) * 3 * (i > 0 and 1 or 0), hh / 2 + 1.4, math.sin(a) * 3 * (i > 0 and 1 or 0))) * CFrame.Angles(math.rad(8 * (i % 2 == 0 and 1 or -1)), a, 0),
				Color = style.trim, Material = M.Neon, Transparency = 0.15})
		end
		light(m:FindFirstChild("Crystal"), style.trim, 36, 1.6)
	end
	-- name board so players learn the places
	local bb = Instance.new("BillboardGui"); bb.Size = UDim2.fromOffset(220, 36); bb.StudsOffset = Vector3.new(0, s * 1.3 + 8, 0); bb.MaxDistance = 70; bb.AlwaysOnTop = false
	bb.Adornee = m:FindFirstChild("Plinth"); bb.Parent = m
	local t = Instance.new("TextLabel"); t.Size = UDim2.fromScale(1, 1); t.BackgroundTransparency = 1; t.Text = name; t.Font = Enum.Font.FredokaOne; t.TextScaled = true
	t.TextColor3 = C(255, 255, 255); t.TextStrokeTransparency = 0.3; t.Parent = bb
	return m
end

-- ---------- one scene ----------
function WorldKit.buildScene(world, sc, root, style, origin)
	local folder = Instance.new("Folder"); folder.Name = sc.id .. " " .. sc.name; folder.Parent = root
	folder:SetAttribute("Scene", sc.id)
	local g = tileGrid(sc, style)
	buildTerrain(sc, g, style, origin)
	local base = origin + Vector3.new(sc.x * TILE, GY, sc.y * TILE)
	local function tpos(x, y) return base + Vector3.new((x + 0.5) * TILE, 0, (y + 0.5) * TILE) end
	local function rpos(r) return base + Vector3.new((r[1] + r[3] / 2) * TILE, 0, (r[2] + r[4] / 2) * TILE) end
	local rng = Random.new(sc.x * 1009 + sc.y * 31 + #sc.id)
	local town = string.find(sc.zones, "B") ~= nil

	-- paths and plazas (tiles under buildings get plaza paving too, as their yard)
	local pathFolder = Instance.new("Folder"); pathFolder.Name = "Paths"; pathFolder.Parent = folder
	for _, r in ipairs(rects(g, function(t) return t == "P" or t == "T" or t == "S" end)) do
		part(pathFolder, {Name = "Path", Size = Vector3.new(r[3] * TILE, 2, r[4] * TILE), Position = rpos(r) + Vector3.new(0, 0.6, 0),
			Color = style.path, Material = style.pathMat})
	end
	for _, r in ipairs(rects(g, function(t) return t == "L" end)) do
		part(pathFolder, {Name = "Plaza", Size = Vector3.new(r[3] * TILE, 2, r[4] * TILE), Position = rpos(r) + Vector3.new(0, 0.65, 0),
			Color = style.plaza, Material = style.pathMat})
	end
	for _, r in ipairs(rects(g, function(t) return t == "B" end)) do
		part(pathFolder, {Name = "Yard", Size = Vector3.new(r[3] * TILE, 2, r[4] * TILE), Position = rpos(r) + Vector3.new(0, 0.5, 0), Color = style.plaza:Lerp(C(0, 0, 0), 0.12), Material = style.pathMat})
	end

	-- molten lava: a glowing layer just under the crust (Pyros)
	if not style.void then
		for _, r in ipairs(rects(g, function(t) return t == "V" end)) do
			part(folder, {Name = "Lava", Size = Vector3.new(r[3] * TILE, 0.4, r[4] * TILE), Position = rpos(r) + Vector3.new(0, -2.6, 0), Color = C(255, 112, 30),
				Material = M.Neon, Transparency = 0.2, CanCollide = false, CastShadow = false, CanQuery = false})
		end
	end

	-- bridges / catwalks with rails along their long sides
	for _, r in ipairs(rects(g, function(t) return t == "K" end)) do
		local p = rpos(r)
		part(folder, {Name = "Bridge", Size = Vector3.new(r[3] * TILE, 1, r[4] * TILE), Position = p + Vector3.new(0, 1.1, 0), Color = style.prop, Material = style.propMat == M.Marble and M.Marble or M.WoodPlanks})
		if r[3] >= r[4] then
			for _, s in ipairs({-1, 1}) do part(folder, {Name = "Rail", Size = Vector3.new(r[3] * TILE, 3, 0.5), Position = p + Vector3.new(0, 2.4, s * (r[4] * TILE / 2 - 0.3)), Color = style.trim:Lerp(C(0, 0, 0), 0.3), Material = M.Metal}) end
		else
			for _, s in ipairs({-1, 1}) do part(folder, {Name = "Rail", Size = Vector3.new(0.5, 3, r[4] * TILE), Position = p + Vector3.new(s * (r[3] * TILE / 2 - 0.3), 2.4, 0), Color = style.trim:Lerp(C(0, 0, 0), 0.3), Material = M.Metal}) end
		end
	end

	-- solid hazards the terrain can't block by itself (drops, lava, void, fields, rails): invisible walls on their edges
	local function blocks(t) return t == "F" or t == "R" or t == "V" or t == "C" or t == "H" or (style.xDrop and t == "X") or (t == "W" and not style.frozen) end
	local walls = Instance.new("Folder"); walls.Name = "Barriers"; walls.Parent = folder
	for x = 0, 29 do for y = 0, 29 do
		if blocks(g[x][y]) then
			for _, d in ipairs({{1, 0}, {-1, 0}, {0, 1}, {0, -1}}) do
				local nx, ny = x + d[1], y + d[2]
				if nx >= 0 and nx < 30 and ny >= 0 and ny < 30 and WALK[g[nx][ny]] and g[nx][ny] ~= "K" then
					local c = tpos(x, y) + Vector3.new(d[1] * TILE / 2, 6, d[2] * TILE / 2)
					part(walls, {Name = "Barrier", Size = d[1] ~= 0 and Vector3.new(0.6, 14, TILE) or Vector3.new(TILE, 14, 0.6), Position = c, Transparency = 1, CanQuery = false})
				end
			end
		end
	end end

	-- fields: crop rows inside a low fence
	for _, r in ipairs(rects(g, function(t) return t == "F" end)) do
		local p = rpos(r)
		for i = 0, r[4] * 2 - 1 do
			part(folder, {Name = "Crops", Size = Vector3.new(r[3] * TILE - 2, 1.6, 1.2), Position = base + Vector3.new((r[1] + r[3] / 2) * TILE, 0.8, r[2] * TILE + (i + 0.5) * TILE / 2), Color = style.grass:Lerp(C(255, 230, 120), 0.25), Material = M.Grass, CanCollide = false})
		end
		part(folder, {Name = "Fence", Size = Vector3.new(r[3] * TILE, 2.4, 0.4), Position = p + Vector3.new(0, 1.2, -r[4] * TILE / 2), Color = style.prop, Material = M.Wood})
		part(folder, {Name = "Fence", Size = Vector3.new(r[3] * TILE, 2.4, 0.4), Position = p + Vector3.new(0, 1.2, r[4] * TILE / 2), Color = style.prop, Material = M.Wood})
	end
	-- rails
	for _, r in ipairs(rects(g, function(t) return t == "R" end)) do
		local p = rpos(r)
		local along = r[3] >= r[4]
		for _, s in ipairs({-1.4, 1.4}) do
			part(folder, {Name = "Rail", Size = along and Vector3.new(r[3] * TILE, 0.5, 0.4) or Vector3.new(0.4, 0.5, r[4] * TILE), Position = p + (along and Vector3.new(0, 0.3, s) or Vector3.new(s, 0.3, 0)), Color = C(120, 110, 100), Material = M.Metal})
		end
	end
	-- Thalassa ships: a hull over the water
	for _, r in ipairs(rects(g, function(t) return t == "H" end)) do
		local p = rpos(r)
		local hull = part(folder, {Name = "ShipHull", Size = Vector3.new(r[3] * TILE * 0.9, 6, r[4] * TILE * 0.7), Position = p + Vector3.new(0, 1, 0), Color = C(120, 80, 50), Material = M.WoodPlanks})
		part(folder, {Name = "Mast", Size = Vector3.new(1, 26, 1), Position = p + Vector3.new(0, 17, 0), Color = C(90, 60, 40), Material = M.Wood})
		part(folder, {Name = "Sail", Size = Vector3.new(r[3] * TILE * 0.5, 14, 0.4), Position = p + Vector3.new(0, 18, 0), Color = C(240, 236, 222), Material = M.Fabric, CanCollide = false})
		hull.Name = "ShipHull"
	end

	-- buildings: named ones at their zone cells, the rest one per building block
	local bFolder = Instance.new("Folder"); bFolder.Name = "Buildings"; bFolder.Parent = folder
	local taken = {}
	local function place(cx0, cx1, cy0, cy1, b)
		local x0, x1, y0, y1 = cx0 * 5, cx1 * 5 + 4, cy0 * 5, cy1 * 5 + 4
		local w = math.clamp((b and b.fw > 0 and b.fw or (x1 - x0 + 1) - 1), 4, x1 - x0 + 1)
		local d = math.clamp((b and b.fh > 0 and b.fh or (y1 - y0 + 1) - 2), 4, y1 - y0)
		local c = base + Vector3.new((x0 + x1 + 1) / 2 * TILE, 0, (y0 + y1 + 1) / 2 * TILE - TILE * 0.5)
		building(bFolder, CFrame.new(c), w * TILE, d * TILE, style, b and b.kind or "h", b and b.name or "", rng:NextNumber())
		for cx = cx0, cx1 do for cy = cy0, cy1 do taken[cx * 8 + cy] = true end end
	end
	for _, b in ipairs(sc.buildings) do
		if b.r0 and b.c0 and b.r1 and b.c1 and string.sub(sc.zones, b.r0 * 6 + b.c0 + 1, b.r0 * 6 + b.c0 + 1) == "B" and not taken[b.c0 * 8 + b.r0] then
			place(b.c0, b.c1, b.r0, b.r1, b)
		end
	end
	-- every town needs a Recovery Bay and a Supply shop: give unnamed blocks those roles first
	local hasBay, hasShop = false, false
	for _, b in ipairs(sc.buildings) do
		if b.kind == "b" and b.r0 then hasBay = true end
		if b.kind == "s" and b.r0 then hasShop = true end
	end
	for cy = 0, 5 do
		local cx = 0
		while cx <= 5 do
			if string.sub(sc.zones, cy * 6 + cx + 1, cy * 6 + cx + 1) == "B" and not taken[cx * 8 + cy] then
				local cx1 = cx
				if cx + 1 <= 5 and string.sub(sc.zones, cy * 6 + cx + 2, cy * 6 + cx + 2) == "B" and not taken[(cx + 1) * 8 + cy] and rng:NextNumber() < 0.5 then cx1 = cx + 1 end
				local nb = nil
				for _, b in ipairs(sc.buildings) do
					if not b.r0 and not b.used and (b.kind == "b" or b.kind == "s") then nb = b; b.used = true; break end
				end
				place(cx, cx1, cy, cy, nb)
				cx = cx1 + 1
			else
				cx += 1
			end
		end
	end

	-- landmark at the middle of the L cells
	local Ls = {}
	for cy = 0, 5 do for cx = 0, 5 do if string.sub(sc.zones, cy * 6 + cx + 1, cy * 6 + cx + 1) == "L" then table.insert(Ls, {cx, cy}) end end end
	if #Ls > 0 then
		local sx, sy = 0, 0
		for _, l in ipairs(Ls) do sx += l[1]; sy += l[2] end
		local cx, cy = sx / #Ls, sy / #Ls
		landmark(folder, base + Vector3.new((cx * 5 + 2.5) * TILE, 0, (cy * 5 + 2.5) * TILE), math.max(12, math.sqrt(#Ls) * 12), style, sc.landmark ~= "" and sc.landmark or sc.name, hash(sc.x, sc.y, 5))
	end

	-- decoration clusters, special spots, trainer spots
	local deco = Instance.new("Folder"); deco.Name = "Props"; deco.Parent = folder
	for cy = 0, 5 do for cx = 0, 5 do
		local z = string.sub(sc.zones, cy * 6 + cx + 1, cy * 6 + cx + 1)
		local cpos = base + Vector3.new((cx * 5 + 2.5) * TILE, 0, (cy * 5 + 2.5) * TILE)
		if z == "D" then
			for i = 1, 3 do
				local off = Vector3.new(rng:NextNumber(-7, 7), 0, rng:NextNumber(-7, 7))
				PROPS[rng:NextInteger(1, #PROPS)](deco, cpos + off, style, rng:NextNumber())
			end
		elseif z == "S" then
			local gem = part(deco, {Name = "Special", Size = Vector3.new(2, 2, 2), CFrame = CFrame.new(cpos + Vector3.new(0, 2.4, 0)) * CFrame.Angles(0.6, 0.6, 0), Color = style.trim, Material = M.Neon, CanCollide = false})
			light(gem, style.trim, 12, 1)
			CollectionService:AddTag(gem, "StorySpot")
			gem:SetAttribute("Scene", sc.id)
		elseif z == "T" then
			local spot = part(deco, {Name = "TrainerSpot", Size = Vector3.new(8, 0.2, 8), Position = cpos + Vector3.new(0, 0.1, 0), Transparency = 1, CanCollide = false, CanQuery = false})
			CollectionService:AddTag(spot, "TrainerSpot")
		end
	end end

	-- wild grass: tufts + the encounter zones (same tag/attribute Dustara uses)
	local wild = Instance.new("Folder"); wild.Name = "Wild"; wild.Parent = folder
	for _, r in ipairs(rects(g, function(t) return t == "G" end)) do
		for i = 0, r[3] - 1, 1 do for j = 0, r[4] - 1, 1 do
			if i % 2 == 0 and j % 2 == 0 then
				local p = tpos(r[1] + i, r[2] + j) + Vector3.new(rng:NextNumber(-1, 1), 0, rng:NextNumber(-1, 1))
				tuft(wild, p, style, rng:NextNumber())
			end
		end end
		local z = part(wild, {Name = "EncounterZone", Size = Vector3.new(r[3] * TILE, 6, r[4] * TILE), Position = rpos(r) + Vector3.new(0, 3, 0), Transparency = 1, CanCollide = false, CanQuery = false, CanTouch = false})
		z:SetAttribute("Area", sc.area ~= "" and sc.area or world.key)
		z:SetAttribute("World", world.key)
		CollectionService:AddTag(z, "EncounterZone")
	end

	-- lamps along the paths: every ~9 tiles, one tile off the path, staggered
	local lamps = Instance.new("Folder"); lamps.Name = "Lamps"; lamps.Parent = folder
	local n = 0
	for x = 0, 29 do for y = 0, 29 do
		if g[x][y] == "P" and (x + y * 3) % 9 == 0 then
			for _, d in ipairs({{1, 0}, {-1, 0}, {0, 1}, {0, -1}}) do
				local nx, ny = x + d[1], y + d[2]
				if nx >= 0 and nx < 30 and ny >= 0 and ny < 30 and (g[nx][ny] == "g" or g[nx][ny] == "D" or g[nx][ny] == "G") then
					lamp(lamps, tpos(nx, ny), style); n += 1
					break
				end
			end
		end
	end end
	return folder
end

-- ---------- a whole world ----------
function WorldKit.buildWorld(key, opts)
	opts = opts or {}
	local style = WorldKit.STYLES[key]
	assert(style, "no style for " .. key)
	local data = require(game:GetService("ServerStorage").Worlds:FindFirstChild(key:sub(1, 1):upper() .. key:sub(2)):Clone())
	local world = WorldKit.parse(data)
	local origin = WorldKit.ORIGINS[key]
	for mat, col in pairs(WorldKit.MATERIAL_COLORS) do workspace.Terrain:SetMaterialColor(mat, col) end
	local worlds = workspace:FindFirstChild("Worlds") or Instance.new("Folder")
	worlds.Name = "Worlds"; worlds.Parent = workspace
	local old = worlds:FindFirstChild(key)
	if old then old:Destroy() end
	local root = Instance.new("Folder"); root.Name = key; root.Parent = worlds
	root:SetAttribute("Title", style.name)
	root:SetAttribute("Origin", origin)
	-- clear the old terrain over the whole world first
	local minx, miny, maxx, maxy = math.huge, math.huge, -math.huge, -math.huge
	for _, sc in ipairs(world.list) do
		minx = math.min(minx, sc.x); miny = math.min(miny, sc.y); maxx = math.max(maxx, sc.x + 30); maxy = math.max(maxy, sc.y + 30)
	end
	workspace.Terrain:FillBlock(CFrame.new(origin + Vector3.new((minx + maxx) / 2 * TILE, 8, (miny + maxy) / 2 * TILE)), Vector3.new((maxx - minx) * TILE + 8, 96, (maxy - miny) * TILE + 8), M.Air)
	root:SetAttribute("Bounds", origin + Vector3.new(minx * TILE, 0, miny * TILE))
	root:SetAttribute("BoundsMax", origin + Vector3.new(maxx * TILE, 0, maxy * TILE))
	local count = 0
	for _, sc in ipairs(world.list) do
		if not opts.only or opts.only[sc.id] then
			WorldKit.buildScene(world, sc, root, style, origin)
			count += 1
			if count % 4 == 0 then task.wait() end
		end
	end
	-- clouds under floating worlds
	if style.clouds or style.void then
		local cf = Instance.new("Folder"); cf.Name = "Sky"; cf.Parent = root
		local r = Random.new(#key)
		for i = 1, 60 do
			local p = origin + Vector3.new(r:NextNumber(minx, maxx) * TILE, r:NextNumber(-70, -40), r:NextNumber(miny, maxy) * TILE)
			part(cf, {Name = "Cloud", Shape = Enum.PartType.Ball, Size = Vector3.new(r:NextNumber(40, 90), r:NextNumber(14, 24), r:NextNumber(40, 90)), Position = p,
				Color = style.void and C(70, 40, 110) or C(250, 250, 255), Material = M.SmoothPlastic, Transparency = 0.15, CanCollide = false, CastShadow = false})
		end
	end
	-- arrival point: the ship pad in the scene whose name says spaceport/landing/dock/port/arrival
	local arrive
	for _, sc in ipairs(world.list) do
		local n = sc.name:lower()
		if n:find("spaceport") or n:find("starport") or n:find("landing") or n:find("arrival") or n:find("dock") then arrive = sc break end
	end
	arrive = arrive or world.list[1]
	local g = tileGrid(arrive, style)
	local best, bd = nil, math.huge
	for x = 0, 29 do for y = 0, 29 do
		if g[x][y] == "P" then
			local dd = (x - 15) ^ 2 + (y - 15) ^ 2
			if dd < bd then best, bd = {x, y}, dd end
		end
	end end
	local spawn = origin + Vector3.new((arrive.x + best[1] + 0.5) * TILE, GY, (arrive.y + best[2] + 0.5) * TILE)
	local pad = part(root, {Name = "ShipPad", Size = Vector3.new(16, 0.6, 16), Position = spawn + Vector3.new(0, 0.5, 0), Color = C(40, 44, 60), Material = M.DiamondPlate})
	part(root, {Name = "ShipPadRing", Shape = Enum.PartType.Cylinder, Size = Vector3.new(0.2, 15, 15), CFrame = CFrame.new(spawn + Vector3.new(0, 0.85, 0)) * CFrame.Angles(0, 0, math.pi / 2), Color = C(255, 200, 60), Material = M.Neon, CanCollide = false})
	CollectionService:AddTag(pad, "ShipPad")
	pad:SetAttribute("World", key)
	root:SetAttribute("Spawn", spawn + Vector3.new(0, 4, 0))
	-- every world needs at least one Recovery Bay and one Supply door: if the pack named none, the doors
	-- nearest the ship pad take those jobs
	local doors, has = {}, {}
	for _, d in ipairs(root:GetDescendants()) do
		if d.Name == "Doorway" then
			table.insert(doors, d)
			local s = d:GetAttribute("Service")
			if s then has[s] = true end
		end
	end
	table.sort(doors, function(a, b) return (a.Position - spawn).Magnitude < (b.Position - spawn).Magnitude end)
	for _, need in ipairs({"heal", "shop"}) do
		if not has[need] then
			for _, d in ipairs(doors) do
				if not d:GetAttribute("Service") then
					d:SetAttribute("Service", need)
					CollectionService:AddTag(d, "ServiceDoor")
					for _, r in ipairs(d.Parent:GetChildren()) do
						if r.Name == "DoorRing" then r.Color = need == "heal" and C(255, 140, 80) or C(95, 242, 255) end
					end
					break
				end
			end
		end
	end
	return root, count
end

return WorldKit
