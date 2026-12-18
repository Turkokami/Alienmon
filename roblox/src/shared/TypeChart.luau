-- The 14-type chart, identical to the web game (src/template.html: TYPES, SE, eff).
local TypeChart = {}

TypeChart.TYPES = {"Plasma","Hydro","Bio","Volt","Cryo","Magma","Toxin","Swarm","Alloy","Crystal","Psi","Sonic","Gravity","Void"}

-- Type colours (main, light, dark) for UI.
TypeChart.COLORS = {
	Plasma = {"#ff8a1e","#ffd23f","#b34700"}, Hydro = {"#2e86de","#7fd3ff","#1b4f8a"}, Bio = {"#3fae49","#9be36b","#1f6b2a"},
	Volt = {"#ffd400","#5ff2ff","#b38f00"}, Cryo = {"#9fd8ff","#ffffff","#5b8fb8"}, Magma = {"#d7262e","#ff8c2a","#5a1a1a"},
	Toxin = {"#8be000","#b45cff","#3a5a00"}, Swarm = {"#d9a032","#c7c25a","#5e3d1a"}, Alloy = {"#8a95a5","#c87a3a","#4a5260"},
	Crystal = {"#e23fbf","#c9a6ff","#7a1f6a"}, Psi = {"#ff74c4","#a35cff","#7a2a6e"}, Sonic = {"#19c3b0","#ff4fa3","#0f6e64"},
	Gravity = {"#8a6a4a","#5b6b8a","#3a2b4f"}, Void = {"#4a3570","#7a4fbf","#140e22"}, None = {"#b8b0c8","#e8e0ff","#5a5070"},
}

-- attacker type beats defender type
local SE = {{"Bio","Hydro"},{"Hydro","Plasma"},{"Plasma","Bio"},{"Hydro","Magma"},{"Magma","Cryo"},{"Cryo","Bio"},{"Volt","Hydro"},{"Crystal","Volt"},{"Alloy","Crystal"},{"Crystal","Plasma"},
	{"Sonic","Crystal"},{"Magma","Alloy"},{"Psi","Toxin"},{"Void","Psi"},{"Gravity","Swarm"},{"Sonic","Void"},{"Swarm","Psi"},{"Toxin","Bio"},{"Plasma","Swarm"},{"Gravity","Volt"},{"Cryo","Gravity"},{"Volt","Alloy"},{"Toxin","Sonic"},{"Void","Gravity"}}

local beats = {}
for _, p in ipairs(SE) do
	beats[p[1]] = beats[p[1]] or {}
	beats[p[1]][p[2]] = true
end

-- Multiplier for a move of type mt hitting a defender with types dts.
function TypeChart.eff(mt, dts)
	if mt == "None" then return 1 end
	local m = 1
	for _, d in ipairs(dts) do
		if beats[mt] and beats[mt][d] then
			m = m * 2
		elseif (beats[d] and beats[d][mt]) or d == mt then
			m = m * 0.5
		end
	end
	return m
end

-- Physical types use Atk/Def; the rest use SpA/SpD (type-based split, as in the web game).
TypeChart.PHYS = {None = true, Alloy = true, Swarm = true, Gravity = true, Magma = true, Void = true, Bio = true}

function TypeChart.color(t, shade)
	local c = TypeChart.COLORS[t] or TypeChart.COLORS.None
	return Color3.fromHex(c[shade or 1])
end

return TypeChart
