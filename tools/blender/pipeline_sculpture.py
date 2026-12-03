"""Pipeline sculpture: stacked layers (encode -> tile fabric -> readout) as floating plates. Abstract; no layout detail."""
import os, sys
sys.path.insert(0, os.path.dirname(__file__))
from common import *

a = parse_args()
theme = a.get("theme", "dark")
reset_scene()
setup_render(int(a.get("w", 1600)), int(a.get("h", 900)), theme, engine="CYCLES", samples=int(a.get("samples", 48)))
mats, P = standard_mats(theme)
for k, (dz, cols, seed) in enumerate([(-1.6, 6, 1), (0.0, 12, 2), (1.6, 6, 3)]):
    tile_field(cols, cols, 0.42 * 12 / cols * 0.5 + 0.2, 0.2, 0.06, mats, seed=seed)
    for o in list(bpy.context.scene.objects)[-3:]:
        o.location.z = dz
    s = add_slab(f"plate{k}", (cols * 0.45 + 0.8, cols * 0.45 + 0.8), 0.06, make_pbr_material(f"pl{k}", P["substrate"], 0.4, 0.3, coat_weight=0.4), z=dz)
for z0 in (-0.8, 0.8):
    for dx in (-1.5, 0, 1.5):
        add_slab(f"link{z0}{dx}", (0.05, 0.05), 1.4, make_pbr_material("lk", P["accent_violet"], 0, 0.3, emission_hex=P["accent_violet"], emission_strength=4.0), z=z0).location.x = dx
add_studio_lighting(theme)
add_camera((13.0, -15.0, 7.0), (0, 0, 0), lens=50, fstop=6.0)
render_still(a.get("out", f"public/assets/renders/pipeline-sculpture-{theme}") + ".png")
