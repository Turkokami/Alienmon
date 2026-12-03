"""positions_patch.py <folder with game.js and assets.js> : README item 103, characters moved out of walls.

Every story character, trainer, townsperson, mission target and placed Alienmon on every world was checked in the
game (Nov 28): can they be stood next to, are they inside or behind a wall, house, rock pile or bush, is anything
over their head, and can the player walk to them. These are the spots that were wrong, moved to checked open spots:
  Ferrox: the two Cogglet kids and their two Cogglets (inside a scrap pile at the schoolhouse), three of the four
    Cogglet hiding spots (on a pipe, in scrap heaps), trainers Rail Hand Brura (trapped pocket), Scrapper Brais,
    Scrapper Chiol (boxed in), Miner Cedo, Rail Hand Don, and the Pump Keeper (behind the pump, out of reach).
  Dustara: trainer Canyon Scout (inside a thick shrub patch).
  Sporeholm: Fenna and the Botanist (standing in the fountain rim), the Traveler (inside a house wall),
    Caproof Thatcher Wyn (behind the market stall fence, inside a mushroom house).
Townsfolk: the game moves any townsperson whose spot touches a decoration to the nearest free spot within 7 m, without
checking walls, which is how the Botanist ended up on the fountain rim and the Traveler inside a wall. A new "pin"
field on a townsperson keeps a hand-checked spot as it is (patches 1 and 2 below).
Each patch must match exactly once.
"""
import sys, os
d = sys.argv[1]
GAME = [
 [
  "P(\"kids1\",{name:V,model:\"d037_desert_kite_child\",h:1.25,scene:\"FA7\",pos:()=>ae(190.2,18.6)",
  "P(\"kids1\",{name:V,model:\"d037_desert_kite_child\",h:1.25,scene:\"FA7\",pos:()=>ae(189.6,15.1)"
 ],
 [
  "P(\"kids2\",{name:\"\",model:\"d043_dune_flute_pupil\",h:1.2,scene:\"FA7\",pos:()=>ae(191.6,19.4)",
  "P(\"kids2\",{name:\"\",model:\"d043_dune_flute_pupil\",h:1.2,scene:\"FA7\",pos:()=>ae(191.1,14.9)"
 ],
 [
  "__cgS=[[94,50,\"FB4\"],[131,42,\"FB5\"],[100,24,\"FA4\"],[117,56,\"FB4\"]]",
  "__cgS=[[95.6,48.8,\"FB4\"],[131,42,\"FB5\"],[99.23,20.25,\"FA4\"],[110.5,52.2,\"FB4\"]]"
 ],
 [
  "P(\"cogK1\",{name:\"\",mon:\"Cogglet\",h:.4,scene:\"FA7\",pos:()=>ae(189.4,19.6)",
  "P(\"cogK1\",{name:\"\",mon:\"Cogglet\",h:.4,scene:\"FA7\",pos:()=>ae(188.5,14.8)"
 ],
 [
  "P(\"cogK2\",{name:\"\",mon:\"Cogglet\",h:.4,scene:\"FA7\",pos:()=>ae(192.4,20.2)",
  "P(\"cogK2\",{name:\"\",mon:\"Cogglet\",h:.4,scene:\"FA7\",pos:()=>ae(192.2,14.4)"
 ],
 [
  "scene:\"FB4\",name:\"Rail Hand Brura\",lines:[\"Let's battle! Ferrox Linkers never back down.\"],tag:\"fr\",x:97,z:52,trainer:!0",
  "scene:\"FB4\",name:\"Rail Hand Brura\",lines:[\"Let's battle! Ferrox Linkers never back down.\"],tag:\"fr\",x:100,z:48.6,trainer:!0"
 ],
 [
  "scene:\"FA4\",name:\"Scrapper Brais\",lines:[\"Let's battle! Ferrox Linkers never back down.\"],tag:\"fr\",x:97,z:17,trainer:!0",
  "scene:\"FA4\",name:\"Scrapper Brais\",lines:[\"Let's battle! Ferrox Linkers never back down.\"],tag:\"fr\",x:97.8,z:16.5,trainer:!0"
 ],
 [
  "scene:\"FE5\",name:\"Scrapper Chiol\",lines:[\"Let's battle! Ferrox Linkers never back down.\"],tag:\"fr\",x:147,z:142,trainer:!0",
  "scene:\"FE5\",name:\"Scrapper Chiol\",lines:[\"Let's battle! Ferrox Linkers never back down.\"],tag:\"fr\",x:144.5,z:137.9,trainer:!0"
 ],
 [
  "scene:\"FC4\",name:\"Miner Cedo\",lines:[\"Let's battle! Ferrox Linkers never back down.\"],tag:\"fr\",x:97,z:82,trainer:!0",
  "scene:\"FC4\",name:\"Miner Cedo\",lines:[\"Let's battle! Ferrox Linkers never back down.\"],tag:\"fr\",x:98.5,z:82.2,trainer:!0"
 ],
 [
  "scene:\"FZ3\",name:\"Rail Hand Don\",lines:[\"Let's battle! Ferrox Linkers never back down.\"],tag:\"fr\",x:67,z:-8,trainer:!0",
  "scene:\"FZ3\",name:\"Rail Hand Don\",lines:[\"Let's battle! Ferrox Linkers never back down.\"],tag:\"fr\",x:67.9,z:-8.1,trainer:!0"
 ],
 [
  "name:\"Pump Keeper\",lines:[\"Don't drink the coolant. Don't swim in the coolant. Don't even look at it too long.\"],tag:\"fr\",inside:\"x_pump\",dx:0,dz:-.8",
  "name:\"Pump Keeper\",lines:[\"Don't drink the coolant. Don't swim in the coolant. Don't even look at it too long.\"],tag:\"fr\",inside:\"x_pump\",dx:-.5,dz:.9"
 ],
 [
  "scene:\"DC8\",name:\"Canyon Scout\",lines:[\"Scouts love a windy mesa. Can you keep your footing?\"],tag:\"fr\",look:\"trainer: canyon scout with a red bandana and climbing rope (trainer spot)\",x:225.5,z:66.5,d2:\"d2_canyon_scout_dc8\",trainer:!0}",
  "scene:\"DC8\",name:\"Canyon Scout\",lines:[\"Scouts love a windy mesa. Can you keep your footing?\"],tag:\"fr\",look:\"trainer: canyon scout with a red bandana and climbing rope (trainer spot)\",x:227.2,z:67,d2:\"d2_canyon_scout_dc8\",trainer:!0}"
 ],
 [
  "if(!H)for(let Ke of p.walkins||[])",
  "if(!H&&!L.pin)for(let Ke of p.walkins||[])"
 ],
 [
  "if(!H&&(ot(I,B,.3)||!Fe(I,B)||!pe(I,B))){",
  "if(!H&&!L.pin&&(ot(I,B,.3)||!Fe(I,B)||!pe(I,B))){"
 ],
 [
  "pos:()=>C(\"B3\",14,12)",
  "pos:()=>C(\"B3\",13.5,10.5)"
 ],
 [
  "{model:\"n2_thatcher\",h:1.7,scene:\"B2\",name:\"Caproof Thatcher Wyn\",lines:[\"A cap roof needs fresh reeds every spring, or the rain finds a way in.\",\"Best view in Mirefen is from a roof. You can see the Choir Hill lanterns all the way from here.\"],tag:\"n2\",x:34,z:52}",
  "{model:\"n2_thatcher\",h:1.7,scene:\"B2\",name:\"Caproof Thatcher Wyn\",lines:[\"A cap roof needs fresh reeds every spring, or the rain finds a way in.\",\"Best view in Mirefen is from a roof. You can see the Choir Hill lanterns all the way from here.\"],tag:\"n2\",x:34.3,z:48.5,pin:!0}"
 ]
]
ASSETS = [
 [
  "\"scene\": \"B3\", \"x\": 79, \"z\": 43, \"name\": \"Botanist\"",
  "\"scene\": \"B3\", \"x\": 78.8, \"z\": 44.9, \"pin\": 1, \"name\": \"Botanist\""
 ],
 [
  "\"scene\": \"B3\", \"x\": 64, \"z\": 45, \"name\": \"Traveler\"",
  "\"scene\": \"B3\", \"x\": 65.8, \"z\": 38.5, \"pin\": 1, \"name\": \"Traveler\""
 ]
]
for name, R in (("game.js", GAME), ("assets.js", ASSETS)):
    p = os.path.join(d, name); s = open(p, encoding="utf-8").read()
    for a, b in R:
        c = s.count(a)
        if c != 1:
            sys.exit("%s: patch matched %d times: %s" % (name, c, a[:80]))
        s = s.replace(a, b)
    open(p, "w", encoding="utf-8").write(s)
print("character spots moved: %d game.js changes, %d assets.js changes" % (len(GAME), len(ASSETS)))
