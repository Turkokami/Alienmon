-- ServerStorage.MonImporter (Edit-time only). Inserts an uploaded Alienmon battle model into
-- ReplicatedStorage.MonModels.<Species>, facing -Z. Usage from the command bar / MCP:
--   require(game.ServerStorage.MonImporter).add(<assetId>, "<Species>")
local M = {}
-- Raw Alienmon 3D models face +X (see Sporeholm_3D_Game/battle_rig/bt.js). Roblox looks down -Z.
-- The mesh is lifted out of Roblox's import node and its PivotOffset turned 90 deg, so
-- PivotTo(cf) makes the creature face cf.LookVector, and clones keep that.
-- (A WorldPivot set on a model whose PrimaryPart sits in a nested node is lost on Clone.)
-- M.FACING holds per-species extra turns (degrees) for any model that breaks the rule.
M.FACING = {Gearhound = 180, Coilet = 90, Magnub = 45, Coilossus = 60, Plazmet = 70, Cogglet = -90, Gleamgrub = -60}
function M.orient(m, species)
	local pp = m:FindFirstChildWhichIsA("BasePart", true)
	for _, d in ipairs(m:GetDescendants()) do if d:IsA("BasePart") then d.Parent = m end end
	for _, c in ipairs(m:GetChildren()) do if c:IsA("Model") then c:Destroy() end end
	m.PrimaryPart = pp
	local pos = m:GetBoundingBox().Position
	local want = CFrame.new(pos) * pp.CFrame.Rotation * CFrame.Angles(0, math.rad(90 + (M.FACING[species] or 0)), 0)
	pp.PivotOffset = pp.CFrame:ToObjectSpace(want)
end
function M.add(assetId, species)
	local lib = game.ReplicatedStorage:FindFirstChild("MonModels")
	local old = lib:FindFirstChild(species); if old then old:Destroy() end
	local c = game:GetService("InsertService"):LoadAsset(assetId)
	local inner = c:FindFirstChildWhichIsA("Model") or c
	inner.Name = species
	M.orient(inner, species)
	for _, d in ipairs(inner:GetDescendants()) do
		if d:IsA("BasePart") then d.Anchored = true; d.CanCollide = false; d.CanQuery = false end
	end
	inner:SetAttribute("AssetId", assetId)
	inner.Parent = lib
	return inner
end
return M
