-- ServerStorage.MonImporter (Edit-time only). Inserts an uploaded Alienmon battle model into
-- ReplicatedStorage.MonModels.<Species>, facing -Z. Usage from the command bar / MCP:
--   require(game.ServerStorage.MonImporter).add(<assetId>, "<Species>")
local M = {}
-- Raw Alienmon 3D models face +X (see Sporeholm_3D_Game/battle_rig/bt.js). Roblox looks down -Z.
-- The mesh is lifted out of Roblox's import node and its PivotOffset turned 90 deg, so
-- PivotTo(cf) makes the creature face cf.LookVector, and clones keep that.
-- M.FACING holds per-species extra turns (degrees) for any model that breaks the rule.
M.FACING = {Gearhound = 180, Coilet = 90, Magnub = 45, Coilossus = 60, Plazmet = 70, Cogglet = -90, Gleamgrub = -60,
	-- Dec 19 batch (first six worlds)
	Smeltpup = -90, Nutbug = 180, Rivetoad = -45, Railbeast = -90, Corrovore = 90, Zapfin = 90, Crabot = 60, Krillo = -90,
	Clawfort = -90, Echoleviah = 90, Bulbit = -60, Ampup = 135, Blackwatt = 180, Neonewt = 90, Filamaw = 180, Amplion = 0,
	Nullgrid = 180, Neonagon = 90, Ambroot = 45, Oraclaw = 180, Monolet = 180, Shardwolf = 180, Shardpup = 180,
	Turbinox = 0, Mosaik = 0, Echoshade = -120, Memoria = 60}
function M.orient(m, species, baseTurn)
	local pp = m:FindFirstChildWhichIsA("BasePart", true)
	for _, d in ipairs(m:GetDescendants()) do if d:IsA("BasePart") then d.Parent = m end end
	for _, c in ipairs(m:GetChildren()) do if c:IsA("Model") then c:Destroy() end end
	m.PrimaryPart = pp
	local pos = m:GetBoundingBox().Position
	local want = CFrame.new(pos) * pp.CFrame.Rotation * CFrame.Angles(0, math.rad((baseTurn or 90) + (M.FACING[species] or 0)), 0)
	pp.PivotOffset = pp.CFrame:ToObjectSpace(want)
end
-- Some imported SurfaceAppearances render plain grey even though their colour map is fine (Dec 2026, about a
-- third of the Tripo models: their JPEG colour maps never draw through a SurfaceAppearance, while the same
-- image as a plain MeshPart texture always does). So every model drops its SurfaceAppearance and wears the
-- colour map as TextureID. Losing the normal and roughness maps also suits phones.
function M.freshSkin(m)
	for _, sa in ipairs(m:GetDescendants()) do
		if sa:IsA("SurfaceAppearance") then
			local mp = sa.Parent
			if mp:IsA("MeshPart") and sa.ColorMap ~= "" then mp.TextureID = sa.ColorMap end
			sa:Destroy()
		end
	end
end
function M.add(assetId, species, folder, baseTurn)
	local lib = game.ReplicatedStorage:FindFirstChild(folder or "MonModels")
	if not lib then lib = Instance.new("Folder"); lib.Name = folder; lib.Parent = game.ReplicatedStorage end
	local old = lib:FindFirstChild(species); if old then old:Destroy() end
	local c = game:GetService("InsertService"):LoadAsset(assetId)
	local inner = c:FindFirstChildWhichIsA("Model") or c
	inner.Name = species
	M.orient(inner, species, baseTurn)
	for _, d in ipairs(inner:GetDescendants()) do
		if d:IsA("BasePart") then d.Anchored = true; d.CanCollide = false; d.CanQuery = false end
	end
	M.freshSkin(inner)
	inner:SetAttribute("AssetId", assetId)
	inner.Parent = lib
	return inner
end
return M
