"""Build the Borderland Protocol 3D key art in Blender (procedural, no external assets).

Run:
    blender -b --factory-startup --python blender/scripts/build_borderland_scene.py
    blender -b --factory-startup --python blender/scripts/build_borderland_scene.py -- --render

Produces:
    blender/borderland_arena.blend
    blender/renders/arena_red.png
    blender/renders/arena_black.png
    blender/renders/symbols_sheet.png   (with --render)

Scenes in the .blend:
    Arena_Red      - hero poster scene, all 4 symbols in red anodized metal
    Arena_Black    - same scene, all 4 symbols in black gunmetal
    Symbols_Sheet  - clean showroom grid with all 8 symbol variants
"""
import math
import os
import random
import sys

import bmesh
import bpy
from mathutils import Matrix, Vector
from mathutils.geometry import tessellate_polygon

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
BLENDER_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RENDERS_DIR = os.path.join(BLENDER_DIR, "renders")
BLEND_PATH = os.path.join(BLENDER_DIR, "borderland_arena.blend")
FONT_TITLE = "/home/abhijit/.local/share/fonts/Audiowide-Regular.ttf"
FONT_MONO = "/usr/share/fonts/truetype/jetbrains-mono/JetBrainsMono-Bold.ttf"

random.seed(1907)


# --------------------------------------------------------------------------
# Basic helpers
# --------------------------------------------------------------------------
def make_collection(name, parent=None):
    coll = bpy.data.collections.new(name)
    if parent is not None:
        parent.children.link(coll)
    return coll


def link_object(obj, coll):
    coll.objects.link(obj)
    return obj


def select_only(obj):
    for o in bpy.context.view_layer.objects:
        if o is not None:
            o.select_set(False)
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj


def apply_modifier(obj, mod):
    select_only(obj)
    with bpy.context.temp_override(
        object=obj,
        active_object=obj,
        selected_objects=[obj],
        selected_editable_objects=[obj],
    ):
        bpy.ops.object.modifier_apply(modifier=mod.name)


def mesh_object(name, verts, faces, coll, materials=None):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(verts, [], faces)
    mesh.validate(clean_customdata=True)
    mesh.update()
    # Recalculate outward normals.
    bm = bmesh.new()
    bm.from_mesh(mesh)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    coll.objects.link(obj)
    if materials:
        for mat in materials:
            mesh.materials.append(mat)
    return obj


def bm_object(bm, name, coll, materials=None):
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    mesh.update()
    obj = bpy.data.objects.new(name, mesh)
    coll.objects.link(obj)
    if materials:
        for mat in materials:
            mesh.materials.append(mat)
    return obj


def add_arc_curve(name, radius, a0, a1, y, zc, mat, coll, bevel=0.018, steps=56):
    curve = bpy.data.curves.new(name, "CURVE")
    curve.dimensions = "3D"
    curve.resolution_u = 2
    curve.bevel_depth = bevel
    curve.bevel_resolution = 2
    curve.fill_mode = "FULL"
    spline = curve.splines.new("POLY")
    spline.points.add(steps)
    for i in range(steps + 1):
        ang = math.radians(a0 + (a1 - a0) * i / steps)
        spline.points[i].co = (
            radius * math.cos(ang),
            y,
            zc + radius * math.sin(ang),
            1.0,
        )
    obj = bpy.data.objects.new(name, curve)
    coll.objects.link(obj)
    curve.materials.append(mat)
    return obj


def add_spiral_curve(name, turns, r0, r1, y, zc, mat, coll, bevel=0.018, steps=180, phase=0.0):
    curve = bpy.data.curves.new(name, "CURVE")
    curve.dimensions = "3D"
    curve.resolution_u = 2
    curve.bevel_depth = bevel
    curve.bevel_resolution = 2
    curve.fill_mode = "FULL"
    spline = curve.splines.new("POLY")
    spline.points.add(steps)
    for i in range(steps + 1):
        t = i / steps
        ang = phase + t * turns * math.tau
        r = r0 + (r1 - r0) * (t ** 0.8)
        spline.points[i].co = (
            r * math.cos(ang),
            y,
            zc + r * math.sin(ang),
            1.0,
        )
    obj = bpy.data.objects.new(name, curve)
    coll.objects.link(obj)
    curve.materials.append(mat)
    return obj


def add_beam(name, angle_deg, length, width, y, zc, mat, coll, start_r=0.0):
    """Thin emissive blade lying in the XZ plane."""
    a = math.radians(angle_deg)
    direction = Vector((math.cos(a), 0.0, math.sin(a)))
    center = Vector((0.0, y, zc)) + direction * (start_r + length * 0.5)
    sx, sy, sz = length * 0.5, 0.006, width * 0.5
    verts = [
        (-sx, -sy, -sz), (sx, -sy, -sz), (sx, sy, -sz), (-sx, sy, -sz),
        (-sx, -sy, sz), (sx, -sy, sz), (sx, sy, sz), (-sx, sy, sz),
    ]
    faces = [
        (0, 1, 2, 3), (4, 7, 6, 5), (0, 4, 5, 1),
        (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0),
    ]
    obj = mesh_object(name, verts, faces, coll, [mat])
    obj.location = center
    obj.rotation_euler = (0.0, -a, 0.0)
    return obj


# --------------------------------------------------------------------------
# Materials
# --------------------------------------------------------------------------
def principled_set(node, **kwargs):
    for key, value in kwargs.items():
        if key in node.inputs:
            node.inputs[key].default_value = value


def make_emission_mat(name, color, strength):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    em = nt.nodes.new("ShaderNodeEmission")
    em.inputs["Color"].default_value = (*color, 1.0)
    em.inputs["Strength"].default_value = strength
    nt.links.new(em.outputs[0], out.inputs["Surface"])
    return mat


def make_simple_pbr(name, base, metallic, roughness, coat=0.0, emission=None, em_strength=0.0):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    principled_set(
        bsdf,
        **{
            "Base Color": (*base, 1.0),
            "Metallic": metallic,
            "Roughness": roughness,
            "Coat Weight": coat,
            "Coat Roughness": 0.06,
        },
    )
    if emission is not None:
        principled_set(
            bsdf,
            **{
                "Emission Color": (*emission, 1.0),
                "Emission Strength": em_strength,
            },
        )
    nt.links.new(bsdf.outputs[0], out.inputs["Surface"])
    return mat


def _hover_value(nodes, location=(-760, -340)):
    node = nodes.new("ShaderNodeValue")
    node.name = "Hover"
    node.label = "Hover (0-1)"
    node.outputs[0].default_value = 0.0
    node.location = location
    return node


def _hover_strength(nodes, links, hover, base_strength, hover_boost, location=(-500, -240)):
    mult = nodes.new("ShaderNodeMath")
    mult.name = "HoverEmissionBoost"
    mult.operation = "MULTIPLY_ADD"
    mult.inputs[1].default_value = hover_boost
    mult.inputs[2].default_value = base_strength
    mult.location = location
    links.new(hover.outputs[0], mult.inputs[0])
    return mult


def _symbol_bump(nodes, links, bsdf):
    """Subtle brushed-metal micro surface (kept gentle to avoid glitter noise)."""
    tex = nodes.new("ShaderNodeTexCoord")
    tex.location = (-1120, -40)
    mapping = nodes.new("ShaderNodeMapping")
    mapping.location = (-940, -40)
    mapping.inputs["Scale"].default_value = (56.0, 2.0, 1.0)
    links.new(tex.outputs["Object"], mapping.inputs["Vector"])
    noise = nodes.new("ShaderNodeTexNoise")
    noise.location = (-760, -40)
    noise.inputs["Scale"].default_value = 1.0
    noise.inputs["Detail"].default_value = 1.5
    noise.inputs["Roughness"].default_value = 0.5
    noise.inputs["Distortion"].default_value = 0.0
    links.new(mapping.outputs["Vector"], noise.inputs["Vector"])
    bump = nodes.new("ShaderNodeBump")
    bump.location = (-520, -40)
    bump.inputs["Strength"].default_value = 0.035
    bump.inputs["Distance"].default_value = 0.004
    links.new(noise.outputs["Fac"], bump.inputs["Height"])
    links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
    return noise


def make_symbol_material(name, variant, part):
    """Per-symbol material with a Hover value node driving shine + emission."""
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    out.location = (320, 0)
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.location = (0, 0)

    is_red = variant == "Red"
    if part == "shell":
        base = (0.34, 0.010, 0.007) if is_red else (0.010, 0.012, 0.017)
        metallic = 1.0
        rough = 0.17 if is_red else 0.12
        coat = 0.0
        hover_boost = 2.4
        base_em = 0.02
        hover_rough = 0.03
    elif part == "inset":
        base = (0.052, 0.0015, 0.0015) if is_red else (0.003, 0.004, 0.006)
        metallic = 1.0
        rough = 0.12 if is_red else 0.10
        coat = 0.0
        hover_boost = 2.6
        base_em = 0.02
        hover_rough = 0.015
    else:  # edge glow / inlay lines
        base = (0.62, 0.045, 0.015) if is_red else (0.55, 0.03, 0.01)
        metallic = 0.25
        rough = 0.28
        coat = 0.0
        hover_boost = 8.5
        base_em = 0.8 if is_red else 1.05
        hover_rough = 0.06

    emission_color = (1.0, 0.022, 0.005) if part == "edge" else (1.0, 0.02, 0.005)
    principled_set(
        bsdf,
        **{
            "Base Color": (*base, 1.0),
            "Metallic": metallic,
            "Coat Weight": coat,
            "Coat Roughness": 0.6,
            "Anisotropic": 0.35,
            "Anisotropic Rotation": 0.0,
            "Emission Color": (*emission_color, 1.0),
            "Emission Strength": base_em,
        },
    )
    nt.links.new(bsdf.outputs[0], out.inputs["Surface"])

    hover = _hover_value(nt.nodes)
    em = _hover_strength(nt.nodes, nt.links, hover, base_em, hover_boost)
    nt.links.new(em.outputs[0], bsdf.inputs["Emission Strength"])

    rmap = nt.nodes.new("ShaderNodeMapRange")
    rmap.name = "HoverRoughness"
    rmap.location = (-500, 80)
    rmap.inputs[1].default_value = 0.0
    rmap.inputs[2].default_value = 1.0
    rmap.inputs[3].default_value = rough
    rmap.inputs[4].default_value = hover_rough
    nt.links.new(hover.outputs[0], rmap.inputs[0])
    nt.links.new(rmap.outputs[0], bsdf.inputs["Roughness"])

    # Clean polished metal: the layered bevels carry the detail instead of a
    # noisy bump texture, which also keeps Cycles highlights grain-free.
    return mat


def make_vortex_mat():
    mat = bpy.data.materials.new("MAT_Vortex_Core")
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    em = nt.nodes.new("ShaderNodeEmission")
    em.inputs["Strength"].default_value = 2.2
    tex = nt.nodes.new("ShaderNodeTexCoord")
    mapping = nt.nodes.new("ShaderNodeMapping")
    mapping.inputs["Rotation"].default_value = (0.0, 0.0, 0.0)
    noise = nt.nodes.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = 2.4
    noise.inputs["Detail"].default_value = 4.0
    noise.inputs["Roughness"].default_value = 0.55
    noise.inputs["Distortion"].default_value = 1.7
    ramp = nt.nodes.new("ShaderNodeValToRGB")
    cr = ramp.color_ramp
    cr.elements.remove(cr.elements[1])
    e0 = cr.elements[0]
    e0.position = 0.42
    e0.color = (0.0, 0.0, 0.0, 1.0)
    e1 = cr.elements.new(0.56)
    e1.color = (0.12, 0.0012, 0.0005, 1.0)
    e2 = cr.elements.new(0.70)
    e2.color = (0.55, 0.016, 0.004, 1.0)
    e3 = cr.elements.new(0.86)
    e3.color = (1.0, 0.19, 0.055, 1.0)
    nt.links.new(tex.outputs["Object"], mapping.inputs["Vector"])
    nt.links.new(mapping.outputs["Vector"], noise.inputs["Vector"])
    nt.links.new(noise.outputs["Fac"], ramp.inputs["Fac"])
    nt.links.new(ramp.outputs["Color"], em.inputs["Color"])
    nt.links.new(em.outputs[0], out.inputs["Surface"])
    return mat


def make_backdrop_mat():
    """Near-black backdrop that ignores scene lights so it stays ink-dark."""
    return make_emission_mat("MAT_Backdrop", (0.0045, 0.0007, 0.0007), 0.45)


def make_title_mat():
    """Clean chrome-gradient emission: glossy metal read with zero specular fireflies."""
    mat = bpy.data.materials.new("MAT_Title_Chrome")
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    em = nt.nodes.new("ShaderNodeEmission")
    layer = nt.nodes.new("ShaderNodeLayerWeight")
    layer.inputs["Blend"].default_value = 0.42
    ramp = nt.nodes.new("ShaderNodeValToRGB")
    cr = ramp.color_ramp
    cr.elements.remove(cr.elements[1])
    e0 = cr.elements[0]
    e0.position = 0.05
    e0.color = (0.10, 0.10, 0.12, 1.0)
    e1 = cr.elements.new(0.45)
    e1.color = (0.62, 0.64, 0.70, 1.0)
    e2 = cr.elements.new(0.78)
    e2.color = (1.0, 0.78, 0.74, 1.0)
    nt.links.new(layer.outputs["Facing"], ramp.inputs["Fac"])
    nt.links.new(ramp.outputs["Color"], em.inputs["Color"])
    em.inputs["Strength"].default_value = 1.25
    nt.links.new(em.outputs[0], out.inputs["Surface"])
    return mat


# --------------------------------------------------------------------------
# Suit geometry
# --------------------------------------------------------------------------
def heart_points(samples=160):
    pts = []
    for i in range(samples):
        t = math.tau * i / samples
        x = 16.0 * max(0.0, math.sin(t)) ** 3 if False else 16.0 * (math.sin(t) ** 3)
        y = 13.0 * math.cos(t) - 5.0 * math.cos(2 * t) - 2.0 * math.cos(3 * t) - math.cos(4 * t)
        pts.append((x, y))
    return normalize_points(pts, target_h=1.0)


def normalize_points(pts, target_h=1.0):
    xs = [p[0] for p in pts]
    ys = [p[1] for p in pts]
    cx = 0.5 * (min(xs) + max(xs))
    cy = 0.5 * (min(ys) + max(ys))
    h = max(ys) - min(ys)
    scale = target_h / h
    return [((x - cx) * scale, (y - cy) * scale) for x, y in pts]


def diamond_points():
    return [(0.0, 0.58), (0.39, 0.0), (0.0, -0.58), (-0.39, 0.0)]


def club_parts():
    # Three lobes + flared stem, normalized as a group.
    circles = [
        (0.0, 0.19, 0.205),
        (-0.205, -0.09, 0.205),
        (0.205, -0.09, 0.205),
    ]
    stem = [
        (-0.066, -0.16), (0.066, -0.16),
        (0.092, -0.37), (0.245, -0.50),
        (0.25, -0.56), (-0.25, -0.56),
        (-0.245, -0.50), (-0.092, -0.37),
    ]
    return circles, stem


def spade_parts():
    heart = heart_points(160)
    rotated = [(-x, -y) for x, y in heart]  # point on top, lobes bottom
    stem = [
        (-0.064, -0.16), (0.064, -0.16),
        (0.086, -0.36), (0.235, -0.50),
        (0.24, -0.55), (-0.24, -0.55),
        (-0.235, -0.50), (-0.086, -0.36),
    ]
    return rotated, stem


def _scale_pts(pts, s):
    return [(x * s, y * s) for x, y in pts]


def _circle_pts(cx, cy, r, n=72):
    return [(cx + r * math.cos(math.tau * i / n), cy + r * math.sin(math.tau * i / n)) for i in range(n)]


def prism_object(name, pts2d, z0, z1, coll, materials, material_index=0):
    pts = [(float(x), float(y)) for x, y in pts2d]
    n = len(pts)
    tris = tessellate_polygon([[Vector((x, y, 0.0)) for x, y in pts]])
    verts = [(x, y, z0) for x, y in pts] + [(x, y, z1) for x, y in pts]
    faces = []
    for tri in tris:
        a, b, c = [int(i) for i in tri]
        faces.append((a, c, b))
        faces.append((n + a, n + b, n + c))
    for i in range(n):
        j = (i + 1) % n
        faces.append((i, j, n + j, n + i))
    obj = mesh_object(name, verts, faces, coll, materials)
    for poly in obj.data.polygons:
        poly.material_index = material_index
    return obj


def boolean_union(target, other, coll):
    mod = target.modifiers.new("Union", "BOOLEAN")
    mod.operation = "UNION"
    mod.solver = "EXACT"
    mod.object = other
    apply_modifier(target, mod)
    bpy.data.objects.remove(other, do_unlink=True)
    return target


def bevel_mesh(obj, width, segments=3, material_index=1):
    mod = obj.modifiers.new("Bevel", "BEVEL")
    mod.width = width
    mod.segments = segments
    mod.limit_method = "ANGLE"
    mod.angle_limit = math.radians(25.0)
    mod.material = material_index
    apply_modifier(obj, mod)
    try:
        wn = obj.modifiers.new("WeightedNormal", "WEIGHTED_NORMAL")
        wn.keep_sharp = True
        apply_modifier(obj, wn)
    except Exception:
        pass
    return obj


def build_suit_base(kind, target_h, coll, dummy_mats, scale=1.0, depth=0.26, bevel_width=0.036,
                    z_center=0.0, material_index=0, bevel_segments=3):
    """Return a centered solid suit object (no materials assigned beyond dummies)."""
    inv_scale = 1.0 / scale

    def sc(pts):
        pts = normalize_points(pts, target_h=target_h)
        return _scale_pts(pts, scale)

    z0 = z_center - depth * 0.5
    z1 = z_center + depth * 0.5
    if kind == "heart":
        obj = prism_object("tmp_suit", sc(heart_points()), z0, z1, coll, dummy_mats, material_index)
    elif kind == "diamond":
        obj = prism_object("tmp_suit", sc(diamond_points()), z0, z1, coll, dummy_mats, material_index)
    elif kind == "club":
        circles, stem = club_parts()
        # Normalize the whole club group by its own bounding box.
        all_pts = []
        for cx, cy, r in circles:
            all_pts.extend(_circle_pts(cx, cy, r, 48))
        all_pts.extend(stem)
        normed = normalize_points(all_pts, target_h=1.0)

        def norm_pt(p):
            # Map via same transform as all_pts.
            xs = [q[0] for q in all_pts]
            ys = [q[1] for q in all_pts]
            cx = 0.5 * (min(xs) + max(xs))
            cy = 0.5 * (min(ys) + max(ys))
            h = max(ys) - min(ys)
            f = 1.0 / h
            return ((p[0] - cx) * f * scale, (p[1] - cy) * f * scale)

        parts = []
        for idx, (cx, cy, r) in enumerate(circles):
            pts = [norm_pt((cx + r * math.cos(math.tau * i / 64), cy + r * math.sin(math.tau * i / 64)))
                   for i in range(64)]
            parts.append(prism_object(f"club_lobe_{idx}", pts, z0, z1, coll, dummy_mats, material_index))
        stem_pts = [norm_pt(p) for p in stem]
        parts.append(prism_object("club_stem", stem_pts, z0, z1, coll, dummy_mats, material_index))
        obj = parts[0]
        for other in parts[1:]:
            boolean_union(obj, other, coll)
    elif kind == "spade":
        heart, stem = spade_parts()
        all_pts = list(heart) + list(stem)
        xs = [p[0] for p in all_pts]
        ys = [p[1] for p in all_pts]
        cx = 0.5 * (min(xs) + max(xs))
        cy = 0.5 * (min(ys) + max(ys))
        h = max(ys) - min(ys)
        f = 1.0 / h

        def norm_pt(p):
            return ((p[0] - cx) * f * scale, (p[1] - cy) * f * scale)

        heart_obj = prism_object("spade_heart", [norm_pt(p) for p in heart], z0, z1,
                                 coll, dummy_mats, material_index)
        stem_obj = prism_object("spade_stem", [norm_pt(p) for p in stem], z0, z1,
                                coll, dummy_mats, material_index)
        obj = heart_obj
        boolean_union(obj, stem_obj, coll)
    else:
        raise ValueError(kind)

    if bevel_width > 0:
        bevel_mesh(obj, bevel_width, segments=bevel_segments, material_index=1)
    return obj


def build_suit_mesh(kind, temp_coll, dummy_mats):
    """Build one combined layered suit mesh (material indices 0 shell, 1 edge, 2 inset)."""
    target_h = 1.15 if kind == "diamond" else 1.06
    body = build_suit_base(
        kind, target_h, temp_coll, dummy_mats,
        scale=1.0, depth=0.26, bevel_width=0.034, z_center=0.0,
    )
    mid = build_suit_base(
        kind, target_h, temp_coll, dummy_mats,
        scale=0.72, depth=0.062, bevel_width=0.014, z_center=0.145,
        material_index=2, bevel_segments=2,
    )
    core = build_suit_base(
        kind, target_h, temp_coll, dummy_mats,
        scale=0.43, depth=0.042, bevel_width=0.010, z_center=0.196,
        material_index=2, bevel_segments=2,
    )
    # Join mid + core into body.
    for part in (mid, core):
        for p in part.data.polygons:
            if p.material_index != 1:
                p.material_index = 2
    select_only(body)
    mid.select_set(True)
    core.select_set(True)
    with bpy.context.temp_override(
        object=body,
        active_object=body,
        selected_objects=[body, mid, core],
        selected_editable_objects=[body, mid, core],
    ):
        bpy.ops.object.join()
    body.name = f"BASE_{kind}"
    body.data.name = f"BASE_{kind}"
    return body


def create_symbol_object(kind, variant, name, base_mesh, coll, loc, rot_deg=(0, 0, 0),
                         scale=1.0, mats=None):
    mesh = base_mesh.copy()
    mesh.name = name + "_mesh"
    for i, mat in enumerate(mats):
        if i < len(mesh.materials):
            mesh.materials[i] = mat
        else:
            mesh.materials.append(mat)
    obj = bpy.data.objects.new(name, mesh)
    coll.objects.link(obj)
    obj["symbol_kind"] = kind
    obj["symbol_variant"] = variant
    obj["is_symbol"] = True
    obj.rotation_mode = "XYZ"
    # Local XY plane -> stand up, facing camera on -Y.
    obj.rotation_euler = (
        math.radians(90.0 + rot_deg[0]),
        math.radians(rot_deg[1]),
        math.radians(rot_deg[2]),
    )
    obj.location = Vector(loc)
    obj.scale = (scale, scale, scale)
    return obj


# --------------------------------------------------------------------------
# Environment scene
# --------------------------------------------------------------------------
def build_environment(env_coll, temp_coll):
    mats = {
        "beam_red": make_emission_mat("MAT_Beam_Red", (1.0, 0.022, 0.006), 6.0),
        "beam_hot": make_emission_mat("MAT_Beam_Hot", (1.0, 0.12, 0.04), 13.0),
        "beam_dim": make_emission_mat("MAT_Beam_Dim", (0.75, 0.016, 0.005), 1.8),
        "ring_hot": make_emission_mat("MAT_Ring_Hot", (1.0, 0.09, 0.03), 9.0),
        "ring_red": make_emission_mat("MAT_Ring_Red", (1.0, 0.022, 0.006), 5.0),
        "ring_dim": make_emission_mat("MAT_Ring_Dim", (0.5, 0.012, 0.004), 1.4),
        "hud_dim": make_emission_mat("MAT_Hud_Dim", (0.42, 0.010, 0.005), 0.85),
        "hud_red": make_emission_mat("MAT_Hud_Red", (1.0, 0.028, 0.009), 2.6),
        "metal_dark": make_simple_pbr("MAT_Dark_Steel", (0.022, 0.024, 0.03), 0.95, 0.18, coat=0.65),
        "metal_red": make_simple_pbr("MAT_Red_Steel", (0.16, 0.012, 0.012), 0.95, 0.17, coat=0.75,
                                     emission=(1.0, 0.025, 0.008), em_strength=0.12),
        "shard": make_simple_pbr("MAT_Shard", (0.018, 0.02, 0.026), 0.95, 0.14, coat=0.8,
                                 emission=(0.3, 0.006, 0.003), em_strength=0.25),
        "vortex": make_vortex_mat(),
        "backdrop": make_backdrop_mat(),
    }

    zc = 0.36
    portal_y = 1.85

    # Backdrop wall.
    back = mesh_object(
        "Backdrop_Wall",
        [(-16, 5.5, -12), (16, 5.5, -12), (16, 5.5, 12), (-16, 5.5, 12)],
        [(0, 1, 2, 3)],
        env_coll,
        [mats["backdrop"]],
    )
    # Make sure the plane faces the camera (normal -Y).
    back.rotation_euler = (0, 0, 0)

    # Subtle tech grid on the back wall.
    grid_bm = bmesh.new()
    thickness = 0.012
    for i in range(-14, 15):
        x = i * 0.55
        bmesh.ops.create_cube(
            grid_bm, size=1.0,
            matrix=Matrix.Translation((x, 5.25, 0.0)) @ Matrix.Diagonal((thickness, 0.01, 14.0, 1.0)),
        )
    for j in range(-10, 11):
        z = j * 0.55
        bmesh.ops.create_cube(
            grid_bm, size=1.0,
            matrix=Matrix.Translation((0.0, 5.2, z)) @ Matrix.Diagonal((16.0, 0.01, thickness, 1.0)),
        )
    grid = bm_object(grid_bm, "Back_Wall_Grid", env_coll, [mats["hud_dim"]])

    # Vortex sphere.
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=64, v_segments=40, radius=1.32)
    bmesh.ops.scale(bm, vec=(1.0, 0.5, 1.0), verts=bm.verts)
    vortex = bm_object(bm, "Vortex_Core", env_coll, [mats["vortex"]])
    vortex.location = (0.0, 1.7, zc)

    # Portal rings (torus faces camera via rot X=90).
    def torus(name, radius, minor, y, mat, seg_major=128, seg_minor=12):
        bpy.ops.mesh.primitive_torus_add(
            major_radius=radius, minor_radius=minor,
            major_segments=seg_major, minor_segments=seg_minor,
            location=(0.0, y, zc), rotation=(math.pi / 2.0, 0.0, 0.0),
        )
        obj = bpy.context.active_object
        obj.name = name
        for c in list(obj.users_collection):
            c.objects.unlink(obj)
        env_coll.objects.link(obj)
        obj.data.materials.append(mat)
        return obj

    torus("Portal_Frame_Outer", 2.02, 0.085, portal_y + 0.55, mats["metal_dark"], 160, 16)
    torus("Portal_Frame_Inner", 1.92, 0.04, portal_y + 0.35, mats["metal_red"], 144, 12)
    torus("Portal_Ring_Blaze", 1.66, 0.045, portal_y + 0.1, mats["ring_hot"], 160, 14)
    torus("Portal_Ring_Red", 1.52, 0.024, portal_y + 0.02, mats["ring_red"], 144, 12)
    torus("Portal_Ring_Inner", 1.28, 0.016, portal_y - 0.08, mats["ring_red"], 144, 10)
    torus("Portal_Frame_Far", 2.34, 0.028, portal_y + 0.75, mats["metal_red"], 160, 10)
    torus("Portal_Frame_Far2", 2.78, 0.02, portal_y + 0.95, mats["metal_dark"], 160, 8)

    # Swirl arms around vortex.
    for i in range(4):
        add_spiral_curve(
            f"Vortex_Arm_{i}", turns=1.12, r0=0.42, r1=1.58,
            y=portal_y - 0.18 - i * 0.015, zc=zc,
            mat=mats["ring_hot"] if i % 2 == 0 else mats["metal_red"],
            coll=env_coll, bevel=0.022 if i % 2 == 0 else 0.032,
            steps=150, phase=i * math.tau / 4.0,
        )
    for i in range(5):
        add_spiral_curve(
            f"Vortex_Wisp_{i}", turns=1.6, r0=0.2, r1=1.42,
            y=portal_y - 0.1, zc=zc, mat=mats["beam_dim"],
            coll=env_coll, bevel=0.009, steps=140,
            phase=i * math.tau / 5.0 + 0.4,
        )

    # HUD arcs & ticks.
    arc_specs = [
        (2.58, 8, 64, "hud_red", 0.013),
        (2.58, 74, 132, "hud_dim", 0.010),
        (2.58, 142, 170, "hud_red", 0.013),
        (2.58, 180, 246, "hud_dim", 0.010),
        (2.58, 254, 306, "hud_red", 0.013),
        (2.58, 314, 352, "hud_dim", 0.010),
        (2.98, 20, 78, "hud_dim", 0.008),
        (2.98, 100, 148, "hud_red", 0.011),
        (2.98, 190, 256, "hud_dim", 0.008),
        (2.98, 280, 338, "hud_red", 0.011),
        (3.42, 132, 224, "hud_dim", 0.007),
        (3.42, 316, 366, "hud_dim", 0.007),
        (1.12, 202, 242, "hud_red", 0.010),
        (1.12, 22, 58, "hud_red", 0.010),
    ]
    for idx, (rad, a0, a1, mat_key, bev) in enumerate(arc_specs):
        add_arc_curve(
            f"HUD_Arc_{idx}", rad, a0, a1, y=portal_y + 0.85, zc=zc,
            mat=mats[mat_key], coll=env_coll, bevel=bev, steps=48,
        )

    # Radial tick marks combined into one mesh.
    ticks_bm = bmesh.new()
    for deg in range(0, 360, 4):
        a = math.radians(deg)
        major = deg % 20 == 0
        r = 2.62
        length = 0.20 if major else 0.07
        width = 0.010 if major else 0.006
        pos = Vector((math.cos(a) * (r + length * 0.5), portal_y + 0.8, zc + math.sin(a) * (r + length * 0.5)))
        mat = (
            Matrix.Translation(pos)
            @ Matrix.Rotation(-a, 4, "Y")
            @ Matrix.Diagonal((length, 0.01, width, 1.0))
        )
        bmesh.ops.create_cube(ticks_bm, size=1.0, matrix=mat)
    ticks = bm_object(ticks_bm, "HUD_Ticks", env_coll, [mats["hud_dim"]])

    # Circuit traces on the sides of the back wall.
    trace_lines = [
        [(-7.5, 4.8, 2.6), (-4.6, 4.8, 2.6), (-4.2, 4.8, 2.2), (-3.5, 4.8, 2.2)],
        [(-8.0, 4.8, -1.4), (-5.0, 4.8, -1.4), (-4.7, 4.8, -1.1), (-4.0, 4.8, -1.1)],
        [(7.5, 4.8, 2.2), (4.8, 4.8, 2.2), (4.4, 4.8, 2.6), (3.6, 4.8, 2.6)],
        [(8.0, 4.8, -2.2), (5.2, 4.8, -2.2), (4.9, 4.8, -1.9), (4.1, 4.8, -1.9)],
        [(-6.5, 4.8, -3.3), (-4.2, 4.8, -3.3), (-3.9, 4.8, -3.0)],
        [(6.5, 4.8, 3.6), (4.3, 4.8, 3.6), (3.9, 4.8, 3.2)],
    ]
    for idx, pts in enumerate(trace_lines):
        curve = bpy.data.curves.new(f"Circuit_Trace_{idx}", "CURVE")
        curve.dimensions = "3D"
        curve.bevel_depth = 0.012
        curve.bevel_resolution = 2
        curve.fill_mode = "FULL"
        spline = curve.splines.new("POLY")
        spline.points.add(len(pts) - 1)
        for i, p in enumerate(pts):
            spline.points[i].co = (*p, 1.0)
        obj = bpy.data.objects.new(f"Circuit_Trace_{idx}", curve)
        env_coll.objects.link(obj)
        curve.materials.append(mats["hud_dim"])

    # Radial beams (behind symbols, some across vortex).
    beam_specs = [
        # angle, length, width, y offset, mat, start_r
        (17, 13.0, 0.045, 0.42, "beam_red", 0.2),
        (38, 14.0, 0.075, 0.55, "beam_hot", 0.0),
        (61, 12.0, 0.03, 0.35, "beam_red", 0.6),
        (84, 12.5, 0.038, 0.5, "beam_red", 0.3),
        (112, 13.0, 0.032, 0.45, "beam_red", 0.5),
        (136, 14.0, 0.085, 0.6, "beam_hot", 0.0),
        (158, 12.5, 0.036, 0.4, "beam_red", 0.5),
        (176, 13.5, 0.062, 0.5, "beam_red", 0.0),
        (204, 12.5, 0.030, 0.42, "beam_red", 0.5),
        (228, 14.0, 0.090, 0.58, "beam_hot", 0.0),
        (251, 12.0, 0.034, 0.36, "beam_red", 0.5),
        (274, 12.5, 0.040, 0.45, "beam_red", 0.2),
        (302, 13.0, 0.032, 0.4, "beam_red", 0.5),
        (322, 14.0, 0.070, 0.55, "beam_red", 0.0),
        (343, 12.5, 0.036, 0.38, "beam_red", 0.5),
        # shorter flecks near portal
        (28, 3.2, 0.018, 0.25, "beam_hot", 1.9),
        (122, 2.8, 0.016, 0.25, "beam_hot", 1.8),
        (207, 3.4, 0.020, 0.25, "beam_hot", 1.9),
        (286, 2.9, 0.015, 0.25, "beam_hot", 1.8),
    ]
    for idx, (ang, length, width, yoff, mat_key, start_r) in enumerate(beam_specs):
        add_beam(
            f"Light_Beam_{idx}", ang, length, width,
            y=portal_y + yoff, zc=zc, mat=mats[mat_key],
            coll=env_coll, start_r=start_r,
        )

    # Floating shards cluster (one combined mesh).
    shard_bm = bmesh.new()
    for i in range(46):
        # Bias placements around the portal ring / symbols.
        ang = random.uniform(0, math.tau)
        rad = random.uniform(1.15, 3.35)
        y = random.uniform(0.25, 2.0)
        pos = Vector((math.cos(ang) * rad * 0.92, y, zc + math.sin(ang) * rad * 1.02))
        if abs(pos.x) < 0.55 and abs(pos.z - (-3.1)) < 0.4:
            pos.z += 1.8
        scale = random.uniform(0.045, 0.17)
        geom = bmesh.new()
        bmesh.ops.create_icosphere(geom, subdivisions=1, radius=1.0)
        for v in geom.verts:
            v.co.x *= random.uniform(0.45, 1.5)
            v.co.y *= random.uniform(0.4, 1.2)
            v.co.z *= random.uniform(0.5, 1.65)
        rot = Matrix.Rotation(random.uniform(0, math.tau), 4, "X")
        rot = Matrix.Rotation(random.uniform(0, math.tau), 4, "Y") @ rot
        mat = (
            Matrix.Translation(pos)
            @ rot
            @ Matrix.Diagonal((scale, scale, scale, 1.0))
        )
        geom.transform(mat)
        temp_mesh = bpy.data.meshes.new("tmp_shard")
        geom.to_mesh(temp_mesh)
        geom.free()
        shard_bm.from_mesh(temp_mesh)
        bpy.data.meshes.remove(temp_mesh)
    shards = bm_object(shard_bm, "Floating_Shards", env_coll, [mats["shard"]])

    # Small red emissive fragments.
    ember_bm = bmesh.new()
    for i in range(70):
        ang = random.uniform(0, math.tau)
        rad = random.uniform(0.25, 3.8)
        y = random.uniform(0.1, 2.2)
        z = zc + math.sin(ang) * rad * 1.22
        if abs(z + 3.1) < 0.5 and rad < 1.0:
            z += 1.0
        pos = Vector((math.cos(ang) * rad, y, z))
        s = random.uniform(0.008, 0.032)
        geom = bmesh.new()
        bmesh.ops.create_icosphere(geom, subdivisions=1, radius=1.0)
        rot = Matrix.Rotation(random.uniform(0, 6.28), 4, "X")
        mat = Matrix.Translation(pos) @ rot @ Matrix.Diagonal((s, s, s, 1.0))
        geom.transform(mat)
        temp_mesh = bpy.data.meshes.new("tmp_ember")
        geom.to_mesh(temp_mesh)
        geom.free()
        ember_bm.from_mesh(temp_mesh)
        bpy.data.meshes.remove(temp_mesh)
    embers = bm_object(ember_bm, "Embers", env_coll, [mats["beam_hot"]])

    # Title + tagline.
    title_mat = make_title_mat()
    tag_mat = make_emission_mat("MAT_Tagline", (1.0, 0.16, 0.08), 3.0)
    title_font = bpy.data.fonts.load(FONT_TITLE) if os.path.exists(FONT_TITLE) else None
    mono_font = bpy.data.fonts.load(FONT_MONO) if os.path.exists(FONT_MONO) else None

    def text_obj(name, body, font, width, size, extrude, bevel, mat, loc, tracking=1.0):
        cu = bpy.data.curves.new(name, "FONT")
        cu.body = body
        if font:
            cu.font = font
        cu.size = size
        cu.extrude = extrude
        cu.bevel_depth = bevel
        cu.bevel_resolution = 5
        cu.resolution_u = 12
        cu.align_x = "CENTER"
        cu.align_y = "CENTER"
        cu.space_character = tracking
        ob = bpy.data.objects.new(name, cu)
        env_coll.objects.link(ob)
        cu.materials.append(mat)
        # Rotate to face camera (-Y), local Y becomes world Z.
        ob.rotation_euler = (math.pi / 2.0, 0.0, 0.0)
        bpy.context.view_layer.update()
        cur_w = ob.dimensions.x
        if cur_w > 0:
            f = width / cur_w
            ob.scale = (f, f, f)
        ob.location = Vector(loc)
        return ob

    title1 = text_obj("Title_BORDERLAND", "BORDERLAND", title_font, 5.55, 0.9, 0.045, 0.010,
                      title_mat, (0.0, -0.2, -2.55), tracking=1.05)
    title2 = text_obj("Title_PROTOCOL", "PROTOCOL", title_font, 4.78, 0.9, 0.045, 0.010,
                      title_mat, (0.0, -0.2, -3.17), tracking=1.08)
    tagline = text_obj("Tagline_ENTER_THE_ARENA", "ENTER THE ARENA", mono_font, 2.35, 0.2, 0.012, 0.004,
                       tag_mat, (0.0, -0.25, -3.72), tracking=1.45)
    # Thin lines flanking tagline.
    for side in (-1, 1):
        x = side * 2.06
        bar = mesh_object(
            "Tagline_Line_" + ("L" if side < 0 else "R"),
            [(x - 0.64, -0.25, -3.73), (x + 0.64, -0.25, -3.73),
             (x + 0.64, -0.25, -3.715), (x - 0.64, -0.25, -3.715)],
            [(0, 1, 2, 3)],
            env_coll, [tag_mat],
        )

    return mats


def add_area_light(name, loc, target, energy, color, size, size_y=None, coll=None):
    data = bpy.data.lights.new(name, "AREA")
    data.energy = energy
    data.color = color
    data.shape = "RECTANGLE" if size_y else "SQUARE"
    data.size = size
    if size_y:
        data.size_y = size_y
    obj = bpy.data.objects.new(name, data)
    coll.objects.link(obj)
    obj.location = Vector(loc)
    direction = Vector(target) - obj.location
    obj.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()
    return obj


def add_point_light(name, loc, energy, color, radius, coll):
    data = bpy.data.lights.new(name, "POINT")
    data.energy = energy
    data.color = color
    data.shadow_soft_size = radius
    obj = bpy.data.objects.new(name, data)
    coll.objects.link(obj)
    obj.location = Vector(loc)
    return obj


def build_arena(scene, env_coll, red_coll, black_coll, base_meshes, temp_coll):
    build_environment(env_coll, temp_coll)

    # Key / rim / strip lights.
    warm = (1.0, 0.86, 0.80)
    cool = (0.80, 0.87, 1.0)
    red = (1.0, 0.04, 0.02)
    add_area_light("Key_Front_Left", (-4.6, -6.2, 4.7), (0, 0, 0.2), 820, warm, 4.4, None, env_coll)
    add_area_light("Fill_Front_Right", (4.8, -5.4, 1.0), (0, 0, 0.0), 420, cool, 3.8, None, env_coll)
    add_area_light("Top_Front", (0.2, -5.8, 5.6), (0, 0, 0.7), 520, warm, 3.2, None, env_coll)
    add_area_light("Rim_Left_Red", (-4.3, 2.9, 2.8), (0, 0, 0.2), 520, red, 3.0, None, env_coll)
    add_area_light("Rim_Right_Red", (4.3, 2.9, 2.7), (0, 0, 0.1), 520, red, 3.0, None, env_coll)
    add_area_light("Rim_Top_Red", (0.0, 3.0, 4.6), (0, 0, 0.0), 420, red, 3.4, None, env_coll)
    add_area_light("Rim_Bottom_Red", (0.0, 2.9, -3.6), (0, 0, -1.0), 300, red, 3.0, None, env_coll)
    # Long strip lights give long specular highlights on the metal faces.
    add_area_light("Strip_Left", (-3.7, -4.8, 1.8), (-1.4, 0, 1.0), 640, (1.0, 0.92, 0.88), 0.34, 5.2, env_coll)
    add_area_light("Strip_Right", (3.9, -4.6, 0.4), (1.5, 0, 0.0), 600, (1.0, 0.92, 0.88), 0.34, 4.8, env_coll)
    add_area_light("Strip_TopHot", (0.6, -3.9, 4.4), (0, 0, 1.0), 360, (1.0, 0.55, 0.45), 5.0, 0.26, env_coll)
    # Reflection strips near the camera axis draw long glossy highlights over
    # the flat metal faces (mirror metals otherwise reflect only the dark world).
    add_area_light("Reflect_Key_Strip", (-2.2, -8.0, 1.8), (0, 0, 0.2), 260, (1.0, 0.92, 0.88), 0.5, 5.0, env_coll)
    add_area_light("Reflect_Fill_Strip", (2.6, -8.0, -1.6), (0, 0, -0.2), 180, (0.85, 0.9, 1.0), 0.45, 4.6, env_coll)
    add_area_light("Reflect_Base", (0.0, -8.8, 0.5), (0, 0, 0.1), 90, (1.0, 0.92, 0.88), 3.0, None, env_coll)
    add_point_light("Portal_Core_Light", (0.0, 0.85, 0.36), 150, (1.0, 0.06, 0.02), 0.7, env_coll)
    add_point_light("Title_Back_Glow", (0.0, 0.7, -3.0), 60, (1.0, 0.035, 0.015), 1.2, env_coll)

    # Camera.
    cam_data = bpy.data.cameras.new("Cam_Arena")
    cam_data.lens = 53.0
    cam_data.sensor_width = 36.0
    cam = bpy.data.objects.new("Cam_Arena", cam_data)
    env_coll.objects.link(cam)
    cam.location = Vector((0.0, -12.3, -0.92))
    target = Vector((0.0, 0.0, -0.56))
    cam.rotation_euler = (target - cam.location).to_track_quat("-Z", "Y").to_euler()
    scene.camera = cam

    # Symbol placement around the portal.
    placements = {
        "spade": ((-1.62, -0.35, 1.15), (-6, -15, 12), 1.48),
        "heart": ((1.66, -0.22, 1.18), (4, 13, -10), 1.44),
        "diamond": ((-1.52, -0.15, -1.18), (-5, 16, -15), 1.42),
        "club": ((1.56, -0.08, -1.24), (5, -14, 9), 1.46),
    }

    def make_symbols(coll, variant):
        mats_for = {"variant": variant, "mats": {}}
        for kind in ("spade", "heart", "diamond", "club"):
            shell = make_symbol_material(f"MAT_{variant}_{kind}_shell", variant, "shell")
            inset = make_symbol_material(f"MAT_{variant}_{kind}_inset", variant, "inset")
            edge = make_symbol_material(f"MAT_{variant}_{kind}_edge", variant, "edge")
            mats_for["mats"][kind] = [shell, edge, inset]
            loc, rot, sc = placements[kind]
            create_symbol_object(
                kind, variant, f"SYM_{kind.title()}_{variant}",
                base_meshes[kind], coll, loc, rot, sc,
                mats=[shell, edge, inset],
            )
        return mats_for

    make_symbols(red_coll, "Red")
    make_symbols(black_coll, "Black")

    # Render / world config.
    setup_render(scene, 1080, 1350, samples=96, filepath=os.path.join(RENDERS_DIR, "arena_red.png"))
    scene.world = make_world("World_Arena", (0.0018, 0.0009, 0.0011), 0.18)


def setup_render(scene, rx, ry, samples, filepath):
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.samples = samples
    scene.cycles.use_adaptive_sampling = True
    scene.cycles.adaptive_threshold = 0.02
    scene.cycles.use_denoising = False
    scene.cycles.max_bounces = 5
    scene.cycles.diffuse_bounces = 2
    scene.cycles.glossy_bounces = 4
    scene.cycles.transmission_bounces = 2
    scene.cycles.transparent_max_bounces = 4
    scene.cycles.volume_bounces = 0
    scene.cycles.sample_clamp_indirect = 4.0
    scene.cycles.sample_clamp_direct = 8.0
    scene.render.resolution_x = rx
    scene.render.resolution_y = ry
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGBA"
    scene.render.film_transparent = False
    scene.render.filepath = filepath
    scene.render.threads_mode = "AUTO"
    scene.view_settings.view_transform = "Standard"
    try:
        scene.view_settings.look = "None"
    except Exception:
        pass
    scene.view_settings.exposure = -0.15


def make_world(name, color, strength):
    world = bpy.data.worlds.new(name)
    world.use_nodes = True
    nt = world.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputWorld")
    bg = nt.nodes.new("ShaderNodeBackground")
    bg.inputs["Color"].default_value = (*color, 1.0)
    bg.inputs["Strength"].default_value = strength
    nt.links.new(bg.outputs[0], out.inputs["Surface"])
    return world


def setup_compositor(scene, name="Borderland_Compositor"):
    ng = bpy.data.node_groups.new(name, "CompositorNodeTree")
    ng.interface.new_socket(name="Image", in_out="OUTPUT", socket_type="NodeSocketColor")
    rl = ng.nodes.new("CompositorNodeRLayers")
    rl.location = (-420, 0)
    rl.scene = scene
    glare = ng.nodes.new("CompositorNodeGlare")
    glare.location = (-120, 0)
    glare.inputs["Type"].default_value = "Fog Glow"
    glare.inputs["Quality"].default_value = "High"
    glare.inputs["Threshold"].default_value = 1.1
    glare.inputs["Smoothness"].default_value = 0.3
    glare.inputs["Size"].default_value = 0.42
    glare.inputs["Strength"].default_value = 0.58
    out = ng.nodes.new("NodeGroupOutput")
    out.location = (220, 0)
    ng.links.new(rl.outputs["Image"], glare.inputs["Image"])
    ng.links.new(glare.outputs["Image"], out.inputs["Image"])
    return ng


# --------------------------------------------------------------------------
# Showroom sheet scene
# --------------------------------------------------------------------------
def build_sheet_scene(sheet_coll, base_meshes, sheet_scene):
    backdrop_mat = make_emission_mat("MAT_Sheet_Backdrop", (0.0055, 0.0038, 0.0048), 0.55)
    wall = mesh_object(
        "Sheet_Backdrop",
        [(-12, 3.0, -8), (12, 3.0, -8), (12, 3.0, 8), (-12, 3.0, 8)],
        [(0, 1, 2, 3)],
        sheet_coll, [backdrop_mat],
    )

    def sheet_plane(name, x0, x1, z0, z1, y, mat):
        return mesh_object(
            name,
            [(x0, y, z0), (x1, y, z0), (x1, y, z1), (x0, y, z1)],
            [(0, 1, 2, 3)],
            sheet_coll, [mat],
        )

    title_font = bpy.data.fonts.load(FONT_TITLE) if os.path.exists(FONT_TITLE) else None
    mono_font = bpy.data.fonts.load(FONT_MONO) if os.path.exists(FONT_MONO) else None

    def sheet_text(name, body, font, size, mat, loc, tracking=1.0, align="CENTER",
                   width=None, extrude=0.0, bevel=0.0):
        cu = bpy.data.curves.new(name, "FONT")
        cu.body = body
        if font:
            cu.font = font
        cu.size = size
        cu.extrude = extrude
        cu.bevel_depth = bevel
        cu.bevel_resolution = 2
        cu.resolution_u = 12
        cu.align_x = align
        cu.align_y = "CENTER"
        cu.space_character = tracking
        ob = bpy.data.objects.new(name, cu)
        sheet_coll.objects.link(ob)
        cu.materials.append(mat)
        ob.rotation_euler = (math.pi / 2.0, 0.0, 0.0)
        bpy.context.view_layer.update()
        if width is not None and ob.dimensions.x > 0:
            f = width / ob.dimensions.x
            ob.scale = (f, f, f)
        ob.location = Vector(loc)
        return ob

    title_mat = make_emission_mat("MAT_Sheet_Title", (0.86, 0.84, 0.82), 0.85)
    sub_mat = make_emission_mat("MAT_Sheet_Sub", (1.0, 0.04, 0.015), 1.05)
    red_text = make_emission_mat("MAT_Sheet_Text_Red", (1.0, 0.035, 0.012), 0.95)
    black_text = make_emission_mat("MAT_Sheet_Text_Black", (0.74, 0.75, 0.82), 0.85)
    rule_red = make_emission_mat("MAT_Sheet_Rule_Red", (0.85, 0.025, 0.01), 0.75)
    rule_dim = make_emission_mat("MAT_Sheet_Rule_Dim", (0.32, 0.03, 0.02), 0.55)

    # Header block.
    sheet_text("Sheet_Title", "BORDERLAND PROTOCOL", title_font, 0.35, title_mat,
               (0.0, -0.2, 1.95), tracking=1.06, width=4.2)
    sheet_text("Sheet_Subtitle", "SUIT ARCHIVE  //  RED + BLACK SERIES", mono_font, 0.12, sub_mat,
               (0.0, -0.2, 1.62), tracking=1.5, width=2.9)
    for side in (-1, 1):
        sheet_plane(f"Sheet_Header_Line_{side}", side * 1.72, side * 2.62, 1.615, 1.625, -0.2, rule_red)
    sheet_plane("Sheet_Header_Rule", -3.25, 3.25, 1.42, 1.427, 0.6, rule_red)

    # Suit order and geometry.
    xs = {"spade": -2.45, "heart": -0.82, "diamond": 0.82, "club": 2.45}
    rows = (("Red", 0.78, red_text), ("Black", -0.78, black_text))
    for variant, z, label_mat in rows:
        for kind, x in xs.items():
            shell = make_symbol_material(f"MAT_{variant}_{kind}_sheet_shell", variant, "shell")
            inset = make_symbol_material(f"MAT_{variant}_{kind}_sheet_inset", variant, "inset")
            edge = make_symbol_material(f"MAT_{variant}_{kind}_sheet_edge", variant, "edge")
            sc = 0.90 if kind != "diamond" else 0.88
            create_symbol_object(
                kind, variant, f"SYM_{kind.title()}_{variant}_Sheet",
                base_meshes[kind], sheet_coll,
                (x, 0.0, z), rot_deg=(0, 10 if variant == "Red" else -10, 0),
                scale=sc, mats=[shell, edge, inset],
            )
            label_mat_suit = red_text if variant == "Red" else black_text
            sheet_text(
                f"Sheet_Label_{variant}_{kind.title()}", kind.upper(),
                mono_font, 0.095, label_mat_suit,
                (x, -0.15, z - 0.57), tracking=1.35,
            )
        sheet_text(
            f"Sheet_RowLabel_{variant}", variant.upper(),
            title_font, 0.17, label_mat, (-3.04, -0.15, z),
            tracking=1.1, align="RIGHT",
        )
    sheet_plane("Sheet_Mid_Rule", -3.25, 3.25, -0.18, -0.175, 0.6, rule_dim)

    # Soft studio lights: neutral keys reveal the true red / black finishes.
    warm = (1.0, 0.90, 0.85)
    cool = (0.78, 0.86, 1.0)
    red = (1.0, 0.06, 0.03)
    add_area_light("Sheet_Key_Top", (-3.0, -7.0, 4.5), (0, 0, 0.2), 480, warm, 5.2, None, sheet_coll)
    add_area_light("Sheet_Key_Right", (4.5, -6.0, 1.8), (0, 0, 0.2), 320, cool, 4.2, None, sheet_coll)
    add_area_light("Sheet_Strip_Top", (0.0, -3.5, 4.2), (0, 0, 0.2), 320, (1.0, 0.9, 0.86), 6.0, 0.34, sheet_coll)
    add_area_light("Sheet_Strip_Bottom", (0.0, -4.2, -3.8), (0, 0, -0.2), 140, cool, 6.0, 0.30, sheet_coll)
    add_area_light("Sheet_Rim_Left", (-5.0, 2.6, 2.2), (0, 0, 0.2), 480, cool, 3.0, None, sheet_coll)
    add_area_light("Sheet_Rim_Right", (5.0, 2.6, -1.2), (0, 0, -0.2), 260, red, 3.0, None, sheet_coll)
    # Camera-side reflection strips create glossy metal streaks on the faces.
    add_area_light("Sheet_Reflect_Key", (-1.9, -8.0, 1.4), (0, 0, 0.2), 220, warm, 0.5, 5.4, sheet_coll)
    add_area_light("Sheet_Reflect_Fill", (2.4, -8.0, -1.5), (0, 0, -0.2), 160, cool, 0.45, 5.0, sheet_coll)
    add_area_light("Sheet_Reflect_Base", (0.0, -8.8, 0.4), (0, 0, 0.1), 80, warm, 3.2, None, sheet_coll)
    add_point_light("Sheet_Back_Glow", (0.0, 2.2, 0.4), 45, red, 1.2, sheet_coll)

    cam_data = bpy.data.cameras.new("Cam_Sheet")
    cam_data.type = "ORTHO"
    cam_data.ortho_scale = 7.8
    cam = bpy.data.objects.new("Cam_Sheet", cam_data)
    sheet_coll.objects.link(cam)
    cam.location = Vector((0.0, -12.0, 0.08))
    cam.rotation_euler = (math.radians(90.0), 0.0, 0.0)
    sheet_scene.camera = cam

    setup_render(sheet_scene, 1400, 900, samples=80, filepath=os.path.join(RENDERS_DIR, "symbols_sheet.png"))
    sheet_scene.world = make_world("World_Sheet", (0.0016, 0.0012, 0.0015), 0.15)
    sheet_scene.compositing_node_group = setup_compositor(sheet_scene, "Borderland_Comp_Symbols_Sheet")


# --------------------------------------------------------------------------
# Main
# --------------------------------------------------------------------------
def main():
    render = "--render" in sys.argv
    bpy.ops.wm.read_factory_settings(use_empty=True)
    os.makedirs(RENDERS_DIR, exist_ok=True)

    scene = bpy.context.scene
    scene.name = "Arena_Red"
    root = scene.collection

    env_coll = make_collection("ENVIRONMENT")
    red_coll = make_collection("SYMBOLS_RED")
    black_coll = make_collection("SYMBOLS_BLACK")
    temp_coll = make_collection("_TEMP")
    for coll in (env_coll, red_coll, black_coll, temp_coll):
        root.children.link(coll)

    dummy_mats = [
        bpy.data.materials.new("_tmp_shell"),
        bpy.data.materials.new("_tmp_edge"),
        bpy.data.materials.new("_tmp_inset"),
    ]
    base_meshes = {}
    base_objs = {}
    for kind in ("spade", "heart", "diamond", "club"):
        base_obj = build_suit_mesh(kind, temp_coll, dummy_mats)
        base_meshes[kind] = base_obj.data
        base_objs[kind] = base_obj

    build_arena(scene, env_coll, red_coll, black_coll, base_meshes, temp_coll)

    scene.compositing_node_group = setup_compositor(scene, "Borderland_Comp_Arena_Red")
    scene.use_nodes = True

    # Duplicate the arena scene for the black variant.
    black_scene = scene.copy()
    black_scene.name = "Arena_Black"
    black_scene.use_fake_user = True
    black_scene.render.filepath = os.path.join(RENDERS_DIR, "arena_black.png")
    black_scene.compositing_node_group = setup_compositor(black_scene, "Borderland_Comp_Arena_Black")

    def set_collection_exclude(sc, coll_name, exclude):
        vl = sc.view_layers[0]
        for child in vl.layer_collection.children:
            if child.collection.name == coll_name:
                child.exclude = exclude
                return True
        return False

    set_collection_exclude(scene, "SYMBOLS_BLACK", True)
    set_collection_exclude(scene, "SYMBOLS_RED", False)
    set_collection_exclude(black_scene, "SYMBOLS_RED", True)
    set_collection_exclude(black_scene, "SYMBOLS_BLACK", False)

    # Remove temp objects and collection from master; the black scene copy has
    # its own layer referencing the same collection, so clear it first there.
    for sc in (scene, black_scene):
        set_collection_exclude(sc, "_TEMP", True)
    for obj in list(temp_coll.objects):
        bpy.data.objects.remove(obj, do_unlink=True)
    for sc in (scene, black_scene):
        for child in list(sc.collection.children):
            if child == temp_coll:
                sc.collection.children.unlink(child)
    for sc in (scene, black_scene):
        lc = sc.view_layers[0].layer_collection
        for child in list(lc.children):
            if child.collection == temp_coll:
                lc.children.unlink(child)
    bpy.data.collections.remove(temp_coll)

    for mat in dummy_mats:
        if mat.users == 0:
            bpy.data.materials.remove(mat)

    # Showroom sheet scene.
    sheet_scene = bpy.data.scenes.new("Symbols_Sheet")
    sheet_scene.use_fake_user = True
    sheet_coll = make_collection("SHOWROOM")
    sheet_scene.collection.children.link(sheet_coll)
    build_sheet_scene(sheet_coll, base_meshes, sheet_scene)
    sheet_scene.use_nodes = True

    # Keep base meshes hidden in a library collection so users can edit the
    # source mesh if desired? The objects were deleted, so store base meshes as
    # orphan data referenced by symbols. Remove unused base objects cleanly.
    for obj in base_objs.values():
        try:
            bpy.data.objects.remove(obj, do_unlink=True)
        except Exception:
            pass

    # Embed the interactive hover script as a text datablock.
    script_path = os.path.join(BLENDER_DIR, "scripts", "interactive_shine.py")
    if os.path.exists(script_path):
        with open(script_path, encoding="utf-8") as fh:
            txt = bpy.data.texts.new("interactive_shine.py")
            txt.write(fh.read())
        info = bpy.data.texts.new("START_HERE.txt")
        info.write(
            "BORDERLAND PROTOCOL - ARENA SCENE\n"
            "=================================\n\n"
            "Scenes (top bar): Arena_Red | Arena_Black | Symbols_Sheet\n"
            "Collections: SYMBOLS_RED and SYMBOLS_BLACK hold the 4 suit symbols each.\n\n"
            "Interactive cursor shine:\n"
            "  1. Switch to the Scripting workspace.\n"
            "  2. Open text 'interactive_shine.py' and press Run Script.\n"
            "  3. Move the mouse over a suit symbol in the 3D viewport.\n"
            "     Only the hovered symbol ignites / becomes glossy.\n"
            "  4. Press ESC to stop.\n\n"
            "Or launch from a terminal:\n"
            "  blender blender/borderland_arena.blend --python blender/scripts/interactive_shine.py\n"
        )

    # Default visibility in UI for convenience.
    try:
        bpy.context.window.scene = scene
    except Exception:
        pass
    # Set active object to none to keep viewport clean.
    for o in bpy.context.view_layer.objects:
        if o is not None:
            o.select_set(False)
    bpy.context.view_layer.objects.active = None

    bpy.ops.wm.save_as_mainfile(filepath=BLEND_PATH)
    print(f"Saved {BLEND_PATH}")

    if render:
        # Render hero scenes.
        win = bpy.context.window
        for sc, name in ((scene, "arena_red"), (black_scene, "arena_black")):
            if win is not None:
                win.scene = sc
            sc.camera = scene.camera
            sc.render.filepath = os.path.join(RENDERS_DIR, name + ".png")
            bpy.ops.render.render(scene=sc.name, write_still=True)
            print(f"Rendered {sc.render.filepath}")
        if win is not None:
            win.scene = sheet_scene
        sheet_scene.render.filepath = os.path.join(RENDERS_DIR, "symbols_sheet.png")
        bpy.ops.render.render(scene=sheet_scene.name, write_still=True)
        print(f"Rendered {sheet_scene.render.filepath}")


if __name__ == "__main__":
    main()
