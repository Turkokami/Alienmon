-- Items, pods and shop rules, copied from the web game (src/template.html ITEMS/PODS,
-- src/progression.js SHOP_PRICE/SHOP_TIERS), checked against the Unreal game's Data/Items.csv (2026-12-31: prices and effects match;
-- Ether Gel is back now that moves have PP).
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
	{k = "ether", n = "Ether Gel", d = "Restores 10 PP to each of an Alienmon's moves.", pp = 10, use = "mon"},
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
	revive = 80, fullgel = 120, singularity = 400, maxrevive = 300, ether = 60}

-- The Unreal shop (Data/Items.csv ShopOrder): one fixed shelf in this order, the same in every Supply.
-- Full Gel, Max Revive and the Singularity Pod are not sold (found or given only).
Items.SHELF = {"stasis", "gel", "cure", "revive", "tether", "stun", "harmonic", "megagel", "ether", "jammer"}

Items.START = {gel = 3, revive = 1, cure = 2}
Items.SINGULARITY_PER_VISIT = 3

function Items.shopOpen(k)
	return table.find(Items.SHELF, k) ~= nil
end

function Items.shelf()
	return table.clone(Items.SHELF)
end

return Items
