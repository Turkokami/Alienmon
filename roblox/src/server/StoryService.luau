-- Story state machine (Book 1, Dustara). Each player's step lives in their save (d.story).
-- The server decides when a scene starts (reached a spot, talked to an actor, finished a battle) and
-- applies its effects; the client only plays the scene and reports back. Steps and scenes are data in
-- Shared.Data.StoryDustara (generated from the Alienmon 3D story).
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")

local Shared = ReplicatedStorage:WaitForChild("Shared")
local Story = require(Shared.Data.StoryDustara)
local World = require(Shared.World)
local Growth = require(Shared.Growth)

local StoryService = {}

local STARTERS = {"Plazmo", "Gloopa", "Sporix"}
local COUNTER = {Plazmo = "Gloopa", Gloopa = "Sporix", Sporix = "Plazmo"} -- Sola takes the one that beats yours
local NIGHT_STEPS = {bridge = true, home2 = true}

local STEP = {}
for i, s in ipairs(Story.steps) do STEP[s.id] = s; s.index = i end
local ACTOR = {}
for _, a in ipairs(Story.actors) do ACTOR[a.id] = a end

local deps -- {DataService, startTrainer, setFrozen, isBusy}
local remotes = {}
local pending = {} -- [player] = {scene = id, onDone = fn}

local function ctxFor(d, extra)
	local s = d.starter
	local ctx = {starter = s, rival = s and COUNTER[s], third = nil}
	if s then for _, n in ipairs(STARTERS) do if n ~= s and n ~= ctx.rival then ctx.third = n end end end
	if extra then for k, v in pairs(extra) do ctx[k] = v end end
	return ctx
end

local function fill(text, ctx)
	return (text:gsub("{(%w+)}", function(k) return ctx[k] or k end))
end

local function targetPos(step)
	local t = step.target
	if not t then return nil end
	local p = Story.spots[t] or ACTOR[t]
	return p and World.toStuds(p.x, p.z) or nil
end

-- tell the client where the story is: objective, compass target, night, which actors to show
local function pushState(player)
	local d = deps.DataService.get(player)
	if not d or not d.story then return end
	local step = STEP[d.story.step]
	local ctx = ctxFor(d)
	remotes.StoryState:FireClient(player, {
		step = d.story.step,
		objective = step and step.objective ~= "" and fill(step.objective, ctx) or nil,
		target = step and targetPos(step),
		night = NIGHT_STEPS[d.story.step] == true,
		flags = d.story.flags,
		ctx = ctx,
	})
end
StoryService.pushState = pushState

local function setStep(player, id)
	local d = deps.DataService.get(player)
	d.story.step = id
	pushState(player)
end

local function play(player, sceneId, onDone, extra)
	local d = deps.DataService.get(player)
	pending[player] = {scene = sceneId, onDone = onDone}
	deps.setFrozen(player, true)
	remotes.StoryScene:FireClient(player, sceneId, ctxFor(d, extra))
end

-- what finishing each step's scene does, beyond moving to `next`
local AFTER = {
	starter = function(player, d)
		-- the client chose through StoryChoose mid-scene; make sure there is a partner either way
		if not d.starter then d.starter = "Plazmo"; deps.DataService.addMon(player, Growth.newMon("Plazmo", 6, Random.new())); deps.DataService.starterKit(player) end
	end,
	zibArrives = function(_, d) d.story.flags.zib = true end,
	bayScene = function(player, d)
		deps.DataService.healAll(player)
		d.pods.stasis = (d.pods.stasis or 0) + 10
		d.story.flags.linker = true
	end,
}

local function runStep(player, step)
	local d = deps.DataService.get(player)
	play(player, step.scene, function()
		if AFTER[step.scene] then AFTER[step.scene](player, d) end
		if step.id == "rival" then
			setStep(player, "rivalB")
			local rival = ctxFor(d).rival
			deps.startTrainer(player, {
				name = "Sola", team = {{rival, 6}}, canLose = true,
				intro = {"Sola wants to battle!", "Sola sent out " .. rival .. "!"},
				onEnd = function(result)
					local won = result == "win"
					d.story.flags.rival = won and 2 or 1
					play(player, won and "afterRivalWon" or "afterRivalLost", function() setStep(player, "bay") end)
				end,
			})
			return
		end
		if step.next then setStep(player, step.next) end
		if step.next == "garden" then play(player, "actEnd", function() end) end
	end)
end

-- talk prompts on client-side story actors
local function onTalk(player, actorId)
	if pending[player] or deps.isBusy(player) then return end
	local d = deps.DataService.get(player)
	local a = ACTOR[actorId]
	local char = player.Character
	local root = char and char:FindFirstChild("HumanoidRootPart")
	if not d or not d.story or not a or not root then return end
	if (root.Position - World.toStuds(a.x, a.z, root.Position.Y)).Magnitude > 30 then return end -- must actually be there
	local step = STEP[d.story.step]
	if step and step.trigger.kind == "talk" and step.trigger.actor == actorId then runStep(player, step); return end
	-- side lines: DX-4's morning bit before the starter, otherwise the actor's idle line
	if actorId == "dx4" and (d.story.step == "intro" or d.story.step == "lab") then play(player, "dxMorning", function() end); return end
	local lines = Story.talk[actorId]
	if lines then
		local k = math.random(#lines)
		local v = Story.talkVoice and Story.talkVoice[actorId] and Story.talkVoice[actorId][k]
		remotes.StoryLine:FireClient(player, a.name, lines[k], v ~= "" and v or nil)
	end
end

-- one spoken line in the story box (townsfolk, idle talk); voice is a recording's file name or nil
function StoryService.say(player, speaker, line, voice)
	if pending[player] then return end
	remotes.StoryLine:FireClient(player, speaker, line, voice)
end

function StoryService.init(dependencies)
	deps = dependencies
	local folder = ReplicatedStorage:WaitForChild("Remotes")
	local function re(n) local r = Instance.new("RemoteEvent"); r.Name = n; r.Parent = folder; remotes[n] = r; return r end
	local function rf(n) local r = Instance.new("RemoteFunction"); r.Name = n; r.Parent = folder; remotes[n] = r; return r end
	re("StoryState")  -- server -> client: {step, objective, target, night, flags, ctx}
	re("StoryScene")  -- server -> client: sceneId, ctx
	re("StoryLine")   -- server -> client: speaker, line, voice (idle talk)
	re("StoryDone")   -- client -> server: sceneId
	re("StoryTalk")   -- client -> server: actorId
	rf("StoryChoose") -- client -> server: species -> ctx

	remotes.StoryDone.OnServerEvent:Connect(function(player, sceneId)
		local p = pending[player]
		if not p or p.scene ~= sceneId then return end
		pending[player] = nil
		deps.setFrozen(player, false)
		p.onDone()
	end)
	remotes.StoryTalk.OnServerEvent:Connect(function(player, actorId)
		if type(actorId) == "string" then onTalk(player, actorId) end
	end)
	remotes.StoryChoose.OnServerInvoke = function(player, species)
		local d = deps.DataService.get(player)
		local p = pending[player]
		if not d or not p or p.scene ~= "starter" or d.starter or not COUNTER[species] then return nil end
		d.starter = species
		deps.DataService.addMon(player, Growth.newMon(species, 6, Random.new())) -- Unreal: the first partner starts at level 6
		deps.DataService.starterKit(player)
		return ctxFor(d)
	end

	-- reach-a-spot triggers
	task.spawn(function()
		while true do
			task.wait(0.3)
			for _, player in ipairs(Players:GetPlayers()) do
				local d = deps.DataService.get(player)
				local root = player.Character and player.Character:FindFirstChild("HumanoidRootPart")
				if d and d.story and root and not pending[player] and not deps.isBusy(player) then
					local step = STEP[d.story.step]
					local t = step and step.trigger
					local flat = Vector3.new(root.Position.X, 0, root.Position.Z)
					local a = ACTOR.dx4n
					if d.story.step == "bridge" and not d.story.flags.dxNight and (flat - World.toStuds(a.x, a.z)).Magnitude < 5 * World.SCALE then
						-- DX-4 waits on the path to the bridge (a side scene; the step does not change)
						d.story.flags.dxNight = true
						play(player, "dxNight", function() end)
					elseif t and t.kind == "near" then
						local s = Story.spots[t.spot]
						if (flat - World.toStuds(s.x, s.z)).Magnitude < t.r * World.SCALE then runStep(player, step) end
					end
				end
			end
		end
	end)
end

-- called once the player's save is loaded and their character exists
function StoryService.playerReady(player)
	local d = deps.DataService.get(player)
	if not d then return end
	if not d.story then
		-- saves from before the story: a partner already chosen skips the starter scene
		d.story = {step = d.starter and "home1" or "intro", flags = {}}
	end
	d.story.flags = d.story.flags or {}
	if d.story.step == "rivalB" then d.story.step = "rival" end -- left mid-battle: Sola waits again
	pushState(player)
	if d.story.step == "intro" then
		task.delay(2, function()
			if player.Parent and d.story.step == "intro" and not pending[player] then runStep(player, STEP.intro) end
		end)
	end
end

function StoryService.release(player) pending[player] = nil end

return StoryService
