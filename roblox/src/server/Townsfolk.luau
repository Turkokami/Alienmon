-- Dustara townsfolk (Act 1 area), shared by everyone: models from the Alienmon 3D game, each with a
-- Talk prompt that reads out their lines (with their recorded voice). Story cast (Mom, Dr. Vashti, Sola...) are per-player and live
-- on the client (StoryClient), because each player sees the cast of their own chapter.
-- A rigged R15 version in ReplicatedStorage.NpcRigs is used when there is one (idle animation);
-- otherwise the static mesh from ReplicatedStorage.NpcModels.
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Shared = ReplicatedStorage:WaitForChild("Shared")
local Story = require(Shared.Data.StoryDustara)
local World = require(Shared.World)

local Townsfolk = {}

local HEIGHT = 5.4 -- studs, a grown-up next to Rook (5.6)
local KID = {d014_sheepish_kid = 0.72, d037_desert_kite_child = 0.72, d011_rock_girl = 0.8, d043_dune_flute_pupil = 0.8, d010_bram = 0.72}
Townsfolk.IDLE = "rbxassetid://507766388" -- Roblox's R15 idle

-- places a character model standing at metre (x, z), facing `face` (a stud position) or the plaza
function Townsfolk.place(modelName, x, z, parent, face, ignore)
	local rigs = ReplicatedStorage:FindFirstChild("NpcRigs")
	local lib = ReplicatedStorage:FindFirstChild("NpcModels")
	local src = (rigs and rigs:FindFirstChild(modelName)) or (lib and lib:FindFirstChild(modelName))
	if not src then return nil end
	local m = src:Clone()
	local rigged = m:FindFirstChildOfClass("Humanoid") ~= nil
	local _, size = m:GetBoundingBox()
	m:ScaleTo(m:GetScale() * HEIGHT * (KID[modelName] or 1) / math.max(size.Y, 0.1))
	local pos = World.toStuds(x, z)
	local groundY = World.ground(pos, ignore or {})
	local at = Vector3.new(pos.X, groundY, pos.Z)
	local look = face or World.toStuds(45, 45, groundY)
	look = Vector3.new(look.X, groundY, look.Z)
	if (look - at).Magnitude < 0.1 then look = at + Vector3.new(0, 0, -1) end
	m:PivotTo(CFrame.lookAt(at, look))
	World.standOn(m, groundY)
	for _, d in ipairs(m:GetDescendants()) do
		if d:IsA("BasePart") then d.Anchored = true; d.CanCollide = false; d.CanQuery = true end
	end
	m.Parent = parent
	if rigged then
		local hum = m:FindFirstChildOfClass("Humanoid")
		local root = m:FindFirstChild("HumanoidRootPart")
		if root then root.Anchored = true end
		for _, d in ipairs(m:GetDescendants()) do if d:IsA("BasePart") and d ~= root then d.Anchored = false end end
		local animator = hum:FindFirstChildOfClass("Animator") or Instance.new("Animator", hum)
		local anim = Instance.new("Animation"); anim.AnimationId = Townsfolk.IDLE
		local ok, track = pcall(function() return animator:LoadAnimation(anim) end)
		if ok and track then track.Looped = true; track:Play(0.2, 1, 0.8 + math.random() * 0.4) end
	end
	return m
end

function Townsfolk.build(say) -- say(player, speaker, line, voiceFile)
	local folder = Instance.new("Folder")
	folder.Name = "Townsfolk"
	folder.Parent = workspace
	for i, n in ipairs(Story.town) do
		local m = Townsfolk.place(n.model, n.x, n.z, folder, nil, {folder})
		if m then
			m.Name = n.name
			local anchor = m.PrimaryPart or m:FindFirstChild("HumanoidRootPart") or m:FindFirstChildWhichIsA("BasePart")
			local prompt = Instance.new("ProximityPrompt")
			prompt.ActionText = "Talk"
			prompt.ObjectText = n.name
			prompt.HoldDuration = 0
			prompt.MaxActivationDistance = 12
			prompt.RequiresLineOfSight = false
			prompt.Parent = anchor
			local k = 0
			prompt.Triggered:Connect(function(player)
				if #n.lines == 0 then return end
				k = k % #n.lines + 1
				local v = n.voices and n.voices[k]
				say(player, n.name, n.lines[k], v ~= "" and v or nil)
			end)
		end
		if i % 6 == 0 then task.wait() end
	end
end

return Townsfolk
