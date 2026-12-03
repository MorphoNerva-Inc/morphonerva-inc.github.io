"""Hero: abstract neuromorphic core die with a tile field. Illustrative concept render, not measured hardware.
Usage: blender -b -P tools/blender/core_die.py -- theme=dark w=1600 h=900 samples=48 out=public/assets/renders/core-die-dark
"""
import os, sys
sys.path.insert(0, os.path.dirname(__file__))
from common import *

a = parse_args()
theme = a.get("theme", "dark")
reset_scene()
setup_render(int(a.get("w", 1600)), int(a.get("h", 900)), theme, engine="CYCLES", samples=int(a.get("samples", 48)))
mats, P = standard_mats(theme)
tile_field(20, 20, 0.34, 0.26, 0.10, mats, seed=11)
add_slab("die", (7.4, 7.4), 0.25, make_pbr_material("die", P["substrate"], 0.7, 0.2, coat_weight=0.6), z=0.0)
add_slab("package", (9.4, 9.4), 0.35, make_pbr_material("pkg", P["surface"], 0.3, 0.5), z=-0.25)
add_studio_lighting(theme)
add_camera((9.5, -12.0, 8.5), (0, 0.2, 0), lens=55, fstop=4.0)
render_still(a.get("out", f"public/assets/renders/core-die-{theme}") + ".png")
