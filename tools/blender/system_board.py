"""Abstract neuromorphic edge module: package + support blocks on a carrier board. Illustrative concept render, not measured hardware."""
import os, sys
sys.path.insert(0, os.path.dirname(__file__))
from common import *

a = parse_args()
theme = a.get("theme", "dark")
reset_scene()
setup_render(int(a.get("w", 1600)), int(a.get("h", 900)), theme, engine="CYCLES", samples=int(a.get("samples", 48)))
mats, P = standard_mats(theme)
add_slab("carrier", (10.0, 6.4), 0.2, make_pbr_material("carrier", P["substrate"], 0.1, 0.55), z=0.0)
# central package with small tile field
tile_field(10, 10, 0.3, 0.22, 0.08, mats, seed=3)
add_slab("pkg", (3.4, 3.4), 0.2, make_pbr_material("pkg", P["surface"], 0.6, 0.3, coat_weight=0.5), z=0.0)
# support blocks (memory, power, I/O) as plain slabs, trace lines as thin emissive bars
blk = make_pbr_material("blk", P["metal_dark"], 0.7, 0.3)
trace = make_pbr_material("trace", P["accent_teal"], 0.0, 0.4, emission_hex=P["accent_teal"], emission_strength=3.0)
import random
rnd = random.Random(5)
for i, (x, y, sx, sy) in enumerate([(-3.6, 1.8, 1.2, 0.8), (-3.6, -1.8, 1.2, 0.8), (3.6, 1.6, 1.0, 1.0), (3.6, -1.6, 1.0, 0.7), (0, 2.5, 1.6, 0.5)]):
    s = add_slab(f"blk{i}", (sx, sy), 0.25, blk, z=0.22); s.location.x, s.location.y = x, y
    t = add_slab(f"tr{i}", (abs(x) - 1.7 if x else 0.04, 0.03) if x else (0.03, 2.5 - 1.7), 0.02, trace, z=0.2)
    t.location.x = x / 2 if x else 0.0; t.location.y = y if x else (y + 1.7) / 2
add_studio_lighting(theme)
add_camera((9.0, -11.5, 10.0), (0, 0, 0), lens=55, fstop=5.0)
render_still(a.get("out", f"public/assets/renders/system-board-{theme}") + ".png")
