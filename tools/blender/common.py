"""Shared Blender (bpy) scene, material, lighting, and render helpers for MorphoNerva Website v3.1.

All outputs are abstract/stylised 3D concept renders (illustrative, not measured hardware).
"""

import math
import os
import bpy
from mathutils import Vector


def hex_to_linear(hex_str: str) -> tuple[float, float, float, float]:
    """Convert #RRGGBB hex string to linear-space RGBA tuple for Blender."""
    s = hex_str.lstrip("#")
    r, g, b = (int(s[i : i + 2], 16) / 255.0 for i in (0, 2, 4))

    def srgb_to_lin(c: float) -> float:
        return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4

    return (srgb_to_lin(r), srgb_to_lin(g), srgb_to_lin(b), 1.0)


PALETTE = {
    "dark": {
        "bg": "#070b14",
        "surface": "#0e1525",
        "substrate": "#090f1d",
        "metal_dark": "#141e33",
        "metal_light": "#475569",
        "accent_cyan": "#38bdf8",
        "accent_teal": "#2dd4bf",
        "accent_violet": "#a78bfa",
        "signal_amber": "#f59e0b",
        "copper": "#c88a4b",
    },
    "light": {
        "bg": "#eef2f7",
        "surface": "#e2e8f0",
        "substrate": "#cbd5e1",
        "metal_dark": "#334155",
        "metal_light": "#94a3b8",
        "accent_cyan": "#0284c7",
        "accent_teal": "#0f766e",
        "accent_violet": "#6d28d9",
        "signal_amber": "#d97706",
        "copper": "#b47335",
    },
}


def reset_scene() -> None:
    """Reset Blender to a clean empty scene."""
    bpy.ops.wm.read_factory_settings(use_empty=True)


def ensure_collection(name: str) -> bpy.types.Collection:
    col = bpy.data.collections.get(name)
    if col is None:
        col = bpy.data.collections.new(name)
        bpy.context.scene.collection.children.link(col)
    return col


def link_obj(obj: bpy.types.Object, collection: bpy.types.Collection | None = None) -> None:
    target = collection or bpy.context.scene.collection
    if obj.name not in target.objects:
        target.objects.link(obj)
    for col in list(obj.users_collection):
        if col != target:
            col.objects.unlink(obj)


def setup_render(
    width: int = 1600,
    height: int = 900,
    theme: str = "dark",
    engine: str = "EEVEE",
    samples: int = 48,
    glare_mix: float = -0.65,
) -> None:
    """Configure render engine, AgX color management, world background, and compositor bloom."""
    scene = bpy.context.scene

    if engine.upper() == "CYCLES":
        scene.render.engine = "CYCLES"
        scene.cycles.samples = samples
        scene.cycles.use_denoising = True
    else:
        # Blender 4.2 uses BLENDER_EEVEE_NEXT
        if "BLENDER_EEVEE_NEXT" in bpy.types.RenderSettings.bl_rna.properties["engine"].enum_items.keys():
            scene.render.engine = "BLENDER_EEVEE_NEXT"
        else:
            scene.render.engine = "BLENDER_EEVEE"
        if hasattr(scene, "eevee"):
            scene.eevee.taa_render_samples = samples
            if hasattr(scene.eevee, "use_raytracing"):
                scene.eevee.use_raytracing = True

    scene.render.resolution_x = width
    scene.render.resolution_y = height
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGB"

    # AgX filmic color management
    scene.view_settings.view_transform = "AgX"
    try:
        scene.view_settings.look = "AgX - Medium High Contrast"
    except Exception:
        scene.view_settings.look = "None"
    scene.view_settings.exposure = 0.0

    # World background
    world = bpy.data.worlds.new("MorphoWorld")
    scene.world = world
    world.use_nodes = True
    nodes = world.node_tree.nodes
    links = world.node_tree.links
    nodes.clear()
    bg_node = nodes.new("ShaderNodeBackground")
    bg_node.inputs["Color"].default_value = hex_to_linear(PALETTE[theme]["bg"])
    bg_node.inputs["Strength"].default_value = 1.0 if theme == "dark" else 0.85
    out_node = nodes.new("ShaderNodeOutputWorld")
    links.new(bg_node.outputs["Background"], out_node.inputs["Surface"])

    # Optional bloom: Blender 5.x replaced scene.node_tree with compositing node groups.
    # Glow is baked into emissive materials instead, so no compositor is required.
    scene.use_nodes = False if hasattr(scene, "use_nodes") and not hasattr(scene, "node_tree") else getattr(scene, "use_nodes", False)


def make_pbr_material(
    name: str,
    base_hex: str,
    metallic: float = 0.2,
    roughness: float = 0.35,
    coat_weight: float = 0.0,
    emission_hex: str | None = None,
    emission_strength: float = 0.0,
    alpha: float = 1.0,
) -> bpy.types.Material:
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Base Color"].default_value = hex_to_linear(base_hex)
    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["Roughness"].default_value = roughness
    if "Coat Weight" in bsdf.inputs:
        bsdf.inputs["Coat Weight"].default_value = coat_weight
    if "Alpha" in bsdf.inputs:
        bsdf.inputs["Alpha"].default_value = alpha
    if emission_hex and emission_strength > 0.0:
        bsdf.inputs["Emission Color"].default_value = hex_to_linear(emission_hex)
        bsdf.inputs["Emission Strength"].default_value = emission_strength
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    return mat


def add_bevel(obj: bpy.types.Object, width: float = 0.02, segments: int = 2) -> None:
    mod = obj.modifiers.new(name="Bevel", type="BEVEL")
    mod.width = width
    mod.segments = segments
    mod.limit_method = "ANGLE"


def add_area_light(
    name: str,
    location: tuple[float, float, float],
    target: tuple[float, float, float],
    energy: float,
    size: float,
    color_hex: str = "#ffffff",
) -> bpy.types.Object:
    light_data = bpy.data.lights.new(name=name, type="AREA")
    light_data.energy = energy
    light_data.size = size
    light_data.color = hex_to_linear(color_hex)[:3]
    light_obj = bpy.data.objects.new(name=name, object_data=light_data)
    bpy.context.scene.collection.objects.link(light_obj)
    light_obj.location = Vector(location)
    direction = Vector(target) - Vector(location)
    light_obj.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()
    return light_obj


def add_studio_lighting(theme: str = "dark", target: tuple[float, float, float] = (0.0, 0.0, 0.0)) -> None:
    if theme == "dark":
        add_area_light("KeyLight", (6.5, -5.5, 7.5), target, energy=420.0, size=5.0, color_hex="#e0f2fe")
        add_area_light("RimLight", (-6.0, 5.5, 4.5), target, energy=320.0, size=4.0, color_hex="#38bdf8")
        add_area_light("FillLight", (-5.0, -6.0, 3.0), target, energy=110.0, size=6.0, color_hex="#94a3b8")
    else:
        add_area_light("KeyLight", (6.5, -5.5, 8.0), target, energy=680.0, size=6.0, color_hex="#ffffff")
        add_area_light("RimLight", (-6.0, 5.5, 5.0), target, energy=260.0, size=5.0, color_hex="#bae6fd")
        add_area_light("FillLight", (-5.0, -6.0, 3.5), target, energy=240.0, size=7.0, color_hex="#f8fafc")


def add_camera(
    location: tuple[float, float, float],
    target: tuple[float, float, float] = (0.0, 0.0, 0.0),
    lens: float = 52.0,
    fstop: float = 3.2,
    use_dof: bool = True,
) -> tuple[bpy.types.Object, bpy.types.Object]:
    empty = bpy.data.objects.new("CameraTarget", None)
    bpy.context.scene.collection.objects.link(empty)
    empty.location = Vector(target)

    cam_data = bpy.data.cameras.new("MainCamera")
    cam_data.lens = lens
    cam_data.clip_start = 0.05
    cam_data.clip_end = 200.0
    if use_dof:
        cam_data.dof.use_dof = True
        cam_data.dof.focus_object = empty
        cam_data.dof.aperture_fstop = fstop

    cam_obj = bpy.data.objects.new("MainCamera", cam_data)
    bpy.context.scene.collection.objects.link(cam_obj)
    cam_obj.location = Vector(location)

    track = cam_obj.constraints.new(type="TRACK_TO")
    track.target = empty
    track.track_axis = "TRACK_NEGATIVE_Z"
    track.up_axis = "UP_Y"

    bpy.context.scene.camera = cam_obj
    return cam_obj, empty


def render_still(output_path: str) -> None:
    os.makedirs(os.path.dirname(os.path.abspath(output_path)), exist_ok=True)
    bpy.context.scene.render.filepath = os.path.abspath(output_path)
    bpy.ops.render.render(write_still=True)


def render_frames(output_dir: str, frame_start: int = 1, frame_end: int = 96) -> None:
    os.makedirs(os.path.abspath(output_dir), exist_ok=True)
    scene = bpy.context.scene
    scene.frame_start = frame_start
    scene.frame_end = frame_end
    scene.render.filepath = os.path.join(os.path.abspath(output_dir), "frame_")
    bpy.ops.render.render(animation=True)


def parse_args() -> dict:
    """Parse `-- key=value` args passed after Blender's `--` separator."""
    import sys

    argv = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
    out = {}
    for a in argv:
        k, _, v = a.partition("=")
        out[k] = v
    return out


def tile_field(cols, rows, pitch, size, height, mats, seed=7, active_frac=0.18):
    """Build a grid of beveled tiles as ONE mesh per material (fast). Returns active-tile centres."""
    import random

    import bmesh

    rnd = random.Random(seed)
    meshes = {k: bmesh.new() for k in mats}
    centres = []
    for i in range(cols):
        for j in range(rows):
            x = (i - (cols - 1) / 2) * pitch
            y = (j - (rows - 1) / 2) * pitch
            r = rnd.random()
            kind = "active" if r < active_frac else ("accent" if r < active_frac + 0.12 else "base")
            h = height * (1.0 + (0.5 if kind != "base" else 0.0))
            bm = meshes[kind]
            res = bmesh.ops.create_cube(bm, size=1.0)
            for v in res["verts"]:
                v.co.x = v.co.x * size + x
                v.co.y = v.co.y * size + y
                v.co.z = v.co.z * h + h / 2
            if kind == "active":
                centres.append((x, y, h))
    objs = []
    for k, bm in meshes.items():
        me = bpy.data.meshes.new(f"tiles_{k}")
        bm.to_mesh(me)
        bm.free()
        o = bpy.data.objects.new(f"tiles_{k}", me)
        bpy.context.scene.collection.objects.link(o)
        o.data.materials.append(mats[k])
        add_bevel(o, 0.012, 2)
        objs.append(o)
    return centres


def add_slab(name, size_xy, thickness, mat, z=0.0):
    me = bpy.data.meshes.new(name)
    import bmesh

    bm = bmesh.new()
    res = bmesh.ops.create_cube(bm, size=1.0)
    for v in res["verts"]:
        v.co.x *= size_xy[0]
        v.co.y *= size_xy[1]
        v.co.z = v.co.z * thickness + z - thickness / 2
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(o)
    o.data.materials.append(mat)
    add_bevel(o, 0.03, 3)
    return o


def standard_mats(theme):
    P = PALETTE[theme]
    return {
        "base": make_pbr_material("tile_base", P["metal_dark"], 0.6, 0.35),
        "accent": make_pbr_material("tile_accent", P["metal_light"], 0.8, 0.25),
        "active": make_pbr_material("tile_active", P["accent_cyan"], 0.0, 0.3, emission_hex=P["accent_cyan"], emission_strength=2.2 if theme == "dark" else 1.2),
    }, P


def finish(args, name, theme_default="dark"):
    """Common main: render still(s) to out dir. args: theme, w, h, out, samples."""
    w = int(args.get("w", 1600))
    h = int(args.get("h", 900))
    out = args.get("out", f"public/assets/renders/{name}")
    render_still(out + ".png")
