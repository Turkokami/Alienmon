-- Dustara's metre grid (the Alienmon 3D game's global coordinates) to Roblox studs.
-- Scene D<row><col> covers metres x = (col-1)*30 .. col*30, z = (row-A)*30 .. +30.
local World = {}

World.SCALE = 3.2 -- studs per metre (Rook is 5.6 studs tall)

function World.toStuds(x, z, y)
	return Vector3.new(48 - World.SCALE * x, y or 0, 48 - World.SCALE * z)
end

-- ground height under a stud position (terrain and the scene meshes); `ignore` is a list of instances
function World.ground(pos, ignore)
	local rp = RaycastParams.new()
	rp.FilterType = Enum.RaycastFilterType.Exclude
	rp.FilterDescendantsInstances = ignore or {}
	rp.IgnoreWater = true
	local hit = workspace:Raycast(Vector3.new(pos.X, 400, pos.Z), Vector3.new(0, -800, 0), rp)
	return hit and hit.Position.Y or pos.Y
end

-- moves a model up or down so its lowest point rests at groundY
function World.standOn(model, groundY)
	local cf, size = model:GetBoundingBox()
	model:PivotTo(model:GetPivot() + Vector3.new(0, groundY - (cf.Y - size.Y / 2), 0))
end

return World
