-- ServerStorage.RigPrep (Edit-time only). After Studio's avatar auto-setup (Development) rigs an NPC from
-- ReplicatedStorage.NpcModels, run require(game.ServerStorage.RigPrep).prep(rig) and move the rig into
-- ReplicatedStorage.NpcRigs under the model's name.
local M = {}
-- RigPrep: turns an auto-setup rig into a ready NPC: arms down from the T-pose (the rigs keep the
-- source mesh's T-pose as rest pose) and, for rigs built from a source that faced +Z, the pivot turned so
-- PivotTo(cf) makes it face cf.LookVector. Rigs made from NpcModels (already facing -Z) need no turn.
M.ARMS = {LeftShoulder = -68, RightShoulder = 68}
M.FLIP = {d003_mom = true} -- rigged before the NpcModels facing fix
function M.prep(rig)
	if not rig:GetAttribute("Prepared") then
		for _, d in ipairs(rig:GetDescendants()) do
			local deg = d:IsA("AnimationConstraint") and M.ARMS[d.Name]
			if deg and d.Attachment1 then d.Attachment1.CFrame = d.Attachment1.CFrame * CFrame.Angles(0, 0, math.rad(deg)) end
		end
		rig:SetAttribute("Prepared", true)
	end
	local root = rig:FindFirstChild("HumanoidRootPart")
	if root then
		rig.PrimaryPart = root
		root.PivotOffset = M.FLIP[rig.Name] and CFrame.Angles(0, math.pi, 0) or CFrame.new()
	end
	return rig
end
return M
