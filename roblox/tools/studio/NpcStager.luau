-- ServerStorage.NpcStager (Edit-time only). Turns an uploaded NPC model into a rigged NPC:
--   stage(assetId, name, slot, -90)  inserts it, strips Tripo bones, scales to 5.4 studs, turns it to face -Z
--                                     (the GLBs face -X once inserted) and stands it in Workspace.NpcStaging
--   then run Studio's avatar auto-setup (Development, align front) on Workspace.NpcStaging.<name>
--   finish(name, keepArms)           preps the rig with RigPrep (arms down from the T-pose unless keepArms),
--                                     files it in ReplicatedStorage.NpcRigs and the static mesh in NpcModels
local M = {}
function M.stage(assetId, name, slot, turnDeg)
	local stage = workspace:FindFirstChild("NpcStaging") or Instance.new("Folder")
	stage.Name = "NpcStaging"; stage.Parent = workspace
	local old = stage:FindFirstChild(name); if old then old:Destroy() end
	local c = game:GetService("InsertService"):LoadAsset(assetId)
	local mesh = c:FindFirstChildWhichIsA("MeshPart", true)
	for _, d in ipairs(c:GetDescendants()) do if d:IsA("Bone") then d:Destroy() end end
	local out = Instance.new("Model")
	out.Name = name
	mesh.Parent = out; mesh.Name = "Body"; mesh.Anchored = true
	out.PrimaryPart = mesh
	c:Destroy()
	local _, sz = out:GetBoundingBox()
	out:ScaleTo(out:GetScale() * 5.4 / sz.Y)
	out:PivotTo(CFrame.new(slot * 12, 200, 0))
	mesh.CFrame = CFrame.new(mesh.Position) * CFrame.Angles(0, math.rad(turnDeg or 0), 0) * (mesh.CFrame - mesh.CFrame.Position)
	out.Parent = stage
	return out
end
function M.turn(name, deg)
	local out = workspace.NpcStaging[name]
	out.Body.CFrame = CFrame.new(out.Body.Position) * CFrame.Angles(0, math.rad(deg), 0) * (out.Body.CFrame - out.Body.CFrame.Position)
end
function M.finish(name, keepArms)
	local st = workspace.NpcStaging
	local rig = st:FindFirstChild(name .. "_autosetup") or workspace:FindFirstChild(name .. "_autosetup")
	local static = st:FindFirstChild(name)
	if not rig then return name .. ": no rig yet" end
	if keepArms then rig:SetAttribute("Prepared", true) end
	rig.Name = name
	require(game.ServerStorage.RigPrep).prep(rig)
	local old = game.ReplicatedStorage.NpcRigs:FindFirstChild(name); if old then old:Destroy() end
	rig.Parent = game.ReplicatedStorage.NpcRigs
	if static then
		local o2 = game.ReplicatedStorage.NpcModels:FindFirstChild(name); if o2 then o2:Destroy() end
		static.Parent = game.ReplicatedStorage.NpcModels
	end
	return name .. ": filed"
end
return M
