-- Items, pods and shop rules, copied from the web game (src/template.html ITEMS/PODS,
-- src/progression.js SHOP_PRICE/SHOP_TIERS). The Roblox battle engine has no PP, so Ether Gel is left out.
local Items = {}

Items.list = {
	{k = "gel", n = "Med Gel", d = "Restores 30 HP.", heal = 30, use = "mon"},
	{k = "megagel", n = "Mega Gel", d = "Restores 100 HP.", heal = 100, use = "mon"},
	{k = "revive", n = "Revive Spark", d = "Revives a fainted Alienmon with half HP.", revive = 0.5, use = "mon"},
	{k = "cure", n = "Cure Spray", d = "Cures burn, poison, shock and freeze.", cure = true, use = "mon"},
	{k = "tether", n = "Tether Pulse", d = "Weakens the foe but never knocks it out. Great before a capture.", battle = "tether", use = "foe"},
	{k = "stun", n = "Stun Spray", d = "Shocks the foe. Shocked Alienmon are easier to capture.", battle = "stun", use = "foe"},
	{k = "fullgel", n = "Full Gel", d = "Fully heals your whole team.", heal = 9999, use = "team"},
	{k = "jammer", n = "Signal Jammer", d = "Weaker wild Alienmon keep away for 200 steps.", jam = 200, use = "field"},
	{k = "maxrevive", n = "Max Revive", d = "Revives a fainted Alienmon with full HP.", revive = 1, use = "mon"},
}
Items.pods = {
	{k = "stasis", n = "Stasis Pod", d = "Catches wild Alienmon. After you throw it, tune the Sync bar to lock on."},
	{k = "harmonic", n = "Harmonic Pod", d = "A stronger pod: much better odds of a catch."},
	{k = "singularity", n = "Singularity Pod", d = "The strongest pod, for tough or rare Alienmon."},
}

Items.byKey = {}
for _, it in ipairs(Items.list) do Items.byKey[it.k] = it end
for _, p in ipairs(Items.pods) do Items.byKey[p.k] = {k = p.k, n = p.n, d = p.d, pod = true} end

Items.PRICE = {jammer = 35, stasis = 50, gel = 15, cure = 20, tether = 30, stun = 30, harmonic = 150, megagel = 45,
	revive = 80, fullgel = 120, singularity = 400, maxrevive = 300}

-- {Star Shards needed, keys}: the shop's shelves fill up as the player wins Keeper shards.
Items.TIERS = {
	{0, {"stasis", "gel", "cure", "revive"}},
	{1, {"tether", "stun"}},
	{2, {"harmonic", "megagel", "jammer"}},
	{5, {"fullgel"}},
	{6, {"singularity"}},
	{8, {"maxrevive"}},
}

Items.START = {gel = 5, megagel = 2, revive = 2, cure = 3, tether = 3, stun = 2}
Items.SINGULARITY_PER_VISIT = 3

function Items.shopOpen(k, shards)
	for _, t in ipairs(Items.TIERS) do
		if (shards or 0) >= t[1] and table.find(t[2], k) then return true end
	end
	return false
end

-- shelf order: pods first, then items, as in the web shop
function Items.shelf(shards)
	local out = {}
	for _, p in ipairs(Items.pods) do if Items.shopOpen(p.k, shards) then table.insert(out, p.k) end end
	for _, it in ipairs(Items.list) do if Items.shopOpen(it.k, shards) then table.insert(out, it.k) end end
	return out
end

return Items
