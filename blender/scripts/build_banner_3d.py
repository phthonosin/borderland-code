"""Build the full Borderland Protocol banner scene in 3D (Blender 5.2.3 LTS)
and export as a self-contained glTF binary (.glb) for Three.js.

Rebuilds:
  - 4 multi-tiered beveled, recessed, cracked metallic 3D suits:
      Suit_Spade (black gunmetal, top-left)
      Suit_Heart (crimson metallic, top-right)
      Suit_Diamond (crimson metallic, bottom-left)
      Suit_Club (black gunmetal, bottom-right)
  - Vortex_Swirl plasma disc (1024x1024 turbulent crimson texture)
  - Portal_Ring_Main, Portal_Ring_TechA, Portal_Ring_TechB (3D HUD rings, arc brackets, ticks)
  - Reticle_Left, Reticle_Right (nested 3D mini sub-reticles)
  - Lasers_Group (piercing diagonal white-hot core + crimson bloom cylinders)
  - Shards_Group (34 faceted floating dark-metallic debris shards)
  - ZERO bottom text

Run:
    blender -b --factory-startup --python blender/scripts/build_banner_3d.py -- --render
"""
import math
import os
import random
import sys

import bmesh
import bpy
from mathutils import Euler, Matrix, Vector

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
BLENDER_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TEX_DIR = os.path.join(BLENDER_DIR, "textures")
RENDERS_DIR = os.path.join(BLENDER_DIR, "renders")
MODELS_DIR = os.path.join(ROOT, "app", "static", "models")
BLEND_PATH = os.path.join(BLENDER_DIR, "borderland_banner_3d.blend")
GLB_PATH = os.path.join(MODELS_DIR, "borderland_scene.glb")

os.makedirs(RENDERS_DIR, exist_ok=True)
os.makedirs(MODELS_DIR, exist_ok=True)
random.seed(2026)


def reset_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.unit_settings.system = "METRIC"
    return scene


def load_image(filename, colorspace="sRGB"):
    path = os.path.join(TEX_DIR, filename)
    img = bpy.data.images.load(path, check_existing=True)
    img.colorspace_settings.name = colorspace
    try:
        img.pack()
    except Exception:
        pass
    return img


def make_clean_suit_material(name, color, metallic=0.92, roughness=0.22, emission_color=(0.0, 0.0, 0.0), emission_strength=0.0, coat_weight=1.0, coat_roughness=0.04):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Base Color"].default_value = (*color, 1.0)
    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Emission Color"].default_value = (*emission_color, 1.0)
    bsdf.inputs["Emission Strength"].default_value = emission_strength
    if "Coat Weight" in bsdf.inputs:
        bsdf.inputs["Coat Weight"].default_value = coat_weight
        bsdf.inputs["Coat Roughness"].default_value = coat_roughness
        bsdf.inputs["Coat IOR"].default_value = 1.56
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    return mat


def make_emissive_material(name, color, strength=4.0, alpha=1.0):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Base Color"].default_value = (*color, 1.0)
    bsdf.inputs["Metallic"].default_value = 0.2
    bsdf.inputs["Roughness"].default_value = 0.25
    bsdf.inputs["Emission Color"].default_value = (*color, 1.0)
    bsdf.inputs["Emission Strength"].default_value = strength
    bsdf.inputs["Alpha"].default_value = alpha
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    if alpha < 0.999:
        mat.blend_method = "BLEND" if hasattr(mat, "blend_method") else "HASHED"
    return mat


def make_metal_material(name, color, metallic=0.92, roughness=0.28, coat_weight=0.85, coat_roughness=0.05):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Base Color"].default_value = (*color, 1.0)
    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["Roughness"].default_value = roughness
    if "Coat Weight" in bsdf.inputs:
        bsdf.inputs["Coat Weight"].default_value = coat_weight
        bsdf.inputs["Coat Roughness"].default_value = coat_roughness
        bsdf.inputs["Coat IOR"].default_value = 1.56
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    return mat


def make_vortex_material():
    mat = bpy.data.materials.new("Mat_Vortex_Plasma")
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Roughness"].default_value = 1.0
    bsdf.inputs["Specular IOR Level"].default_value = 0.0
    bsdf.inputs["Emission Strength"].default_value = 2.1

    tex = nt.nodes.new("ShaderNodeTexImage")
    tex.image = load_image("vortex_plasma.png", "sRGB")
    tex.extension = "CLIP"
    nt.links.new(tex.outputs["Color"], bsdf.inputs["Base Color"])
    nt.links.new(tex.outputs["Color"], bsdf.inputs["Emission Color"])
    nt.links.new(tex.outputs["Alpha"], bsdf.inputs["Alpha"])
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    return mat


# --------------------------------------------------------------------------
# Planar XY UV projection helper so packed crack textures wrap cleanly
# --------------------------------------------------------------------------
def assign_planar_uv(obj, scale=2.2):
    mesh = obj.data
    bm = bmesh.new()
    bm.from_mesh(mesh)
    uv_layer = bm.loops.layers.uv.verify()
    for face in bm.faces:
        for loop in face.loops:
            co = loop.vert.co
            u = (co.x / scale) + 0.5
            v = (co.y / scale) + 0.5
            loop[uv_layer].uv = (u, v)
    bm.to_mesh(mesh)
    bm.free()
    mesh.update()


# --------------------------------------------------------------------------
# Smooth cubic bezier SVG curve sampling into 2D polygon points (in XY plane)
# --------------------------------------------------------------------------
S = 9.0
def svg_pt(x, y):
    return ((x - 12.0) / S, -(y - 12.0) / S)


def sample_cubic(p0, p1, p2, p3, n=12):
    pts = []
    for i in range(1, n + 1):
        t = i / n
        mt = 1.0 - t
        x = mt**3 * p0[0] + 3 * mt**2 * t * p1[0] + 3 * mt * t**2 * p2[0] + t**3 * p3[0]
        y = mt**3 * p0[1] + 3 * mt**2 * t * p1[1] + 3 * mt * t**2 * p2[1] + t**3 * p3[1]
        pts.append((x, y))
    return pts


def spade_contours():
    p0 = svg_pt(12, 2.0)
    body = [p0]
    body += sample_cubic(p0, svg_pt(9.8, 5.8), svg_pt(3.2, 9.7), svg_pt(3.2, 14.2), 14)
    body += sample_cubic(svg_pt(3.2, 14.2), svg_pt(3.2, 17.2), svg_pt(5.4, 19.3), svg_pt(8.1, 19.3), 10)
    body += sample_cubic(svg_pt(8.1, 19.3), svg_pt(9.7, 19.3), svg_pt(11.0, 18.6), svg_pt(12.0, 17.4), 8)
    body += sample_cubic(svg_pt(12.0, 17.4), svg_pt(13.0, 18.6), svg_pt(14.3, 19.3), svg_pt(15.9, 19.3), 8)
    body += sample_cubic(svg_pt(15.9, 19.3), svg_pt(18.6, 19.3), svg_pt(20.8, 17.2), svg_pt(20.8, 14.2), 10)
    body += sample_cubic(svg_pt(20.8, 14.2), svg_pt(20.8, 9.7), svg_pt(14.2, 5.8), p0, 14)
    body.pop()

    s0 = svg_pt(12, 15.6)
    stem = [s0]
    stem += sample_cubic(s0, svg_pt(11.4, 18.1), svg_pt(9.9, 20.2), svg_pt(7.2, 21.8), 10)
    stem.append(svg_pt(16.8, 21.8))
    stem += sample_cubic(svg_pt(16.8, 21.8), svg_pt(14.1, 20.2), svg_pt(12.6, 18.1), s0, 10)
    stem.pop()
    return [body, stem]


def heart_contours():
    p0 = svg_pt(12, 21.2)
    pts = [p0]
    pts += sample_cubic(p0, svg_pt(10.6, 20.0), svg_pt(2.3, 14.4), svg_pt(2.3, 8.3), 14)
    pts += sample_cubic(svg_pt(2.3, 8.3), svg_pt(2.3, 5.1), svg_pt(4.6, 2.8), svg_pt(7.6, 2.8), 10)
    pts += sample_cubic(svg_pt(7.6, 2.8), svg_pt(9.6, 2.8), svg_pt(11.1, 3.8), svg_pt(12.0, 5.4), 8)
    pts += sample_cubic(svg_pt(12.0, 5.4), svg_pt(12.9, 3.8), svg_pt(14.4, 2.8), svg_pt(16.4, 2.8), 8)
    pts += sample_cubic(svg_pt(16.4, 2.8), svg_pt(19.4, 2.8), svg_pt(21.7, 5.1), svg_pt(21.7, 8.3), 10)
    pts += sample_cubic(svg_pt(21.7, 8.3), svg_pt(21.7, 14.4), svg_pt(13.4, 20.0), p0, 14)
    pts.pop()
    return [pts]


def diamond_contours():
    return [[svg_pt(12, 1.7), svg_pt(20.4, 12), svg_pt(12, 22.3), svg_pt(3.6, 12)]]


def circle_contour(cx, cy, r, n=28):
    pts = []
    for i in range(n):
        a = 2.0 * math.pi * i / n
        pts.append(svg_pt(cx + math.cos(a) * r, cy + math.sin(a) * r))
    return pts


def club_contours():
    top = circle_contour(12, 7.1, 4.35, 30)
    left = circle_contour(6.2, 13.7, 4.1, 30)
    right = circle_contour(17.8, 13.7, 4.1, 30)
    s0 = svg_pt(12, 12.6)
    stem = [s0]
    stem += sample_cubic(s0, svg_pt(11.4, 16.7), svg_pt(9.3, 19.7), svg_pt(5.9, 21.7), 10)
    stem.append(svg_pt(18.1, 21.7))
    stem += sample_cubic(svg_pt(18.1, 21.7), svg_pt(14.7, 19.7), svg_pt(12.6, 16.7), s0, 10)
    stem.pop()
    return [top, left, right, stem]


def create_curve_extrude(name, contours, depth, bevel_depth, bevel_res, mat, scale_xy=1.0, z_offset=0.0):
    cdata = bpy.data.curves.new(name + "_curve", type="CURVE")
    cdata.dimensions = "2D"
    cdata.fill_mode = "BOTH"
    cdata.extrude = depth
    cdata.bevel_depth = bevel_depth
    cdata.bevel_resolution = bevel_res
    cdata.resolution_u = 12

    for contour in contours:
        sp = cdata.splines.new("POLY")
        sp.points.add(len(contour) - 1)
        for i, (x, y) in enumerate(contour):
            sp.points[i].co = (x * scale_xy, y * scale_xy, 0.0, 1.0)
        sp.use_cyclic_u = True

    cobj = bpy.data.objects.new(name + "_tmp", cdata)
    bpy.context.collection.objects.link(cobj)

    bpy.ops.object.select_all(action="DESELECT")
    cobj.select_set(True)
    bpy.context.view_layer.objects.active = cobj
    bpy.ops.object.convert(target="MESH")
    obj = bpy.context.active_object
    obj.name = name
    obj.location.z = z_offset
    obj.data.materials.append(mat)
    # Smooth shading for clean metallic bevel highlights
    for poly in obj.data.polygons:
        poly.use_smooth = True
    assign_planar_uv(obj, scale=2.2)
    return obj


def build_sculpted_suit(name, contours, body_mat, rim_mat, glow_mat, groove_mat, coll, loc, rot_deg, scale=1.0):
    """Build a CNC hard-surface multi-tiered beveled, clearcoated 3D suit."""
    parent = bpy.data.objects.new(name, None)
    parent.location = loc
    parent.rotation_euler = Euler([math.radians(a) for a in rot_deg], "XYZ")
    parent.scale = (scale, scale, scale)
    coll.objects.link(parent)

    # 1. Outer heavy chamfered armor chassis
    outer = create_curve_extrude(f"{name}_Chassis", contours, depth=0.145, bevel_depth=0.052, bevel_res=4, mat=rim_mat, scale_xy=1.0)
    # 2. Recessed dark machined step bezel for crisp hard-surface panel separation
    step = create_curve_extrude(f"{name}_Bezel", contours, depth=0.158, bevel_depth=0.024, bevel_res=2, mat=groove_mat, scale_xy=0.925)
    # 3. Thin glowing crimson inlay seam tucked inside the step groove
    seam = create_curve_extrude(f"{name}_Seam", contours, depth=0.168, bevel_depth=0.015, bevel_res=1, mat=glow_mat, scale_xy=0.885)
    # 4. Raised clearcoated hero armor core plate (catches crisp studio reflections)
    inner = create_curve_extrude(f"{name}_Core", contours, depth=0.192, bevel_depth=0.028, bevel_res=3, mat=body_mat, scale_xy=0.82)

    for part in (outer, step, seam, inner):
        for c in list(part.users_collection):
            c.objects.unlink(part)
        coll.objects.link(part)
        part.parent = parent

    return parent


# --------------------------------------------------------------------------
# Segmented 3D HUD arcs + radial compass ticks + nested mini sub-reticles
# --------------------------------------------------------------------------
def add_arc_mesh(name, radius, width, height, a0_deg, a1_deg, mat, coll, z=0.0, segs=24):
    verts = []
    faces = []
    r0 = radius - width * 0.5
    r1 = radius + width * 0.5
    hz = height * 0.5
    for i in range(segs + 1):
        a = math.radians(a0_deg + (a1_deg - a0_deg) * (i / segs))
        ca, sa = math.cos(a), math.sin(a)
        verts += [
            (ca * r0, sa * r0, -hz),
            (ca * r1, sa * r1, -hz),
            (ca * r1, sa * r1, hz),
            (ca * r0, sa * r0, hz),
        ]
    for i in range(segs):
        b = i * 4
        nb = (i + 1) * 4
        faces += [
            (b, nb, nb + 1, b + 1),
            (b + 1, nb + 1, nb + 2, b + 2),
            (b + 2, nb + 2, nb + 3, b + 3),
            (b + 3, nb + 3, nb, b),
        ]
    faces += [(0, 1, 2, 3), (segs * 4 + 3, segs * 4 + 2, segs * 4 + 1, segs * 4)]

    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(verts, [], faces)
    mesh.update()
    obj = bpy.data.objects.new(name, mesh)
    obj.location.z = z
    obj.data.materials.append(mat)
    coll.objects.link(obj)
    return obj


def make_torus(name, major_r, minor_r, mat, coll, z=0.0, major_seg=96, minor_seg=14):
    bpy.ops.mesh.primitive_torus_add(
        major_radius=major_r,
        minor_radius=minor_r,
        major_segments=major_seg,
        minor_segments=minor_seg,
        location=(0, 0, z),
    )
    obj = bpy.context.active_object
    obj.name = name
    for c in list(obj.users_collection):
        c.objects.unlink(obj)
    coll.objects.link(obj)
    obj.data.materials.append(mat)
    for poly in obj.data.polygons:
        poly.use_smooth = True
    return obj


def build_mini_reticle(name, loc, scale, mat_bright, mat_dim, coll):
    parent = bpy.data.objects.new(name, None)
    parent.location = loc
    parent.scale = (scale, scale, scale)
    coll.objects.link(parent)

    r1 = make_torus(f"{name}_Ring1", 1.0, 0.022, mat_dim, coll, 0.0, 64, 10)
    r2 = make_torus(f"{name}_Ring2", 0.72, 0.018, mat_bright, coll, 0.02, 64, 10)
    r3 = make_torus(f"{name}_Ring3", 0.42, 0.015, mat_dim, coll, 0.04, 48, 8)
    for o in (r1, r2, r3):
        o.parent = parent

    for i, (a0, a1) in enumerate([(15, 105), (140, 225), (260, 335)]):
        arc = add_arc_mesh(f"{name}_Arc{i}", 0.86, 0.055, 0.03, a0, a1, mat_bright, coll, 0.03, 18)
        arc.parent = parent

    for i in range(16):
        ang = i * (2 * math.pi / 16)
        bpy.ops.mesh.primitive_cube_add(size=1.0, location=(math.cos(ang) * 0.56, math.sin(ang) * 0.56, 0.02))
        tk = bpy.context.active_object
        tk.name = f"{name}_Tick{i}"
        tk.scale = (0.09, 0.016, 0.015)
        tk.rotation_euler = (0, 0, ang)
        for c in list(tk.users_collection):
            c.objects.unlink(tk)
        coll.objects.link(tk)
        tk.data.materials.append(mat_bright)
        tk.parent = parent
    return parent


def make_laser(name, p1, p2, core_r, glow_r, mat_core, mat_glow, coll):
    v1, v2 = Vector(p1), Vector(p2)
    mid = (v1 + v2) * 0.5
    diff = v2 - v1
    length = diff.length
    quat = Vector((0, 0, 1)).rotation_difference(diff.normalized())

    for suffix, rad, mat in (("Core", core_r, mat_core), ("Glow", glow_r, mat_glow)):
        bpy.ops.mesh.primitive_cylinder_add(vertices=12, radius=rad, depth=length, location=mid)
        cyl = bpy.context.active_object
        cyl.name = f"{name}_{suffix}"
        cyl.rotation_mode = "QUATERNION"
        cyl.rotation_quaternion = quat
        for c in list(cyl.users_collection):
            c.objects.unlink(cyl)
        coll.objects.link(cyl)
        cyl.data.materials.append(mat)
        for poly in cyl.data.polygons:
            poly.use_smooth = True


def build_scene():
    scene = reset_scene()
    coll = bpy.data.collections.new("Borderland_3D")
    scene.collection.children.link(coll)

    # World: deep obsidian void
    world = bpy.data.worlds.new("Borderland_World")
    scene.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes.get("Background")
    if bg:
        bg.inputs["Color"].default_value = (0.004, 0.001, 0.001, 1.0)
        bg.inputs["Strength"].default_value = 0.4

    # Clean, simple metallic suit materials (no cracks)
    mat_suit_black = make_clean_suit_material(
        "Mat_Suit_Black", (0.09, 0.10, 0.13), metallic=0.94, roughness=0.20,
        emission_color=(0.14, 0.015, 0.015), emission_strength=0.18,
    )
    mat_suit_red = make_clean_suit_material(
        "Mat_Suit_Red", (0.58, 0.04, 0.035), metallic=0.90, roughness=0.18,
        emission_color=(0.75, 0.06, 0.04), emission_strength=0.32,
    )
    mat_rim_black = make_metal_material("Mat_Rim_Black", (0.34, 0.37, 0.44), metallic=0.96, roughness=0.16, coat_weight=1.0, coat_roughness=0.035)
    mat_rim_red = make_metal_material("Mat_Rim_Red", (0.85, 0.16, 0.12), metallic=0.94, roughness=0.15, coat_weight=1.0, coat_roughness=0.035)
    mat_groove = make_metal_material("Mat_Groove_Dark", (0.04, 0.04, 0.05), metallic=0.90, roughness=0.34, coat_weight=0.4, coat_roughness=0.12)
    mat_seam_glow = make_emissive_material("Mat_Seam_Glow", (1.0, 0.14, 0.07), strength=3.4)

    mat_portal_core = make_emissive_material("Mat_Portal_Core", (1.0, 0.56, 0.38), strength=7.2)
    mat_portal_red = make_emissive_material("Mat_Portal_Red", (1.0, 0.11, 0.07), strength=4.2)
    mat_portal_dim = make_emissive_material("Mat_Portal_Dim", (0.68, 0.06, 0.05), strength=2.2)
    mat_housing = make_metal_material("Mat_Housing_Dark", (0.07, 0.05, 0.06), metallic=0.88, roughness=0.34)
    mat_vortex = make_vortex_material()

    mat_laser_core = make_emissive_material("Mat_Laser_Core", (1.0, 0.88, 0.82), strength=9.5)
    mat_laser_glow = make_emissive_material("Mat_Laser_Glow", (1.0, 0.09, 0.05), strength=3.6, alpha=0.45)

    mat_shard = make_metal_material("Mat_Shard_Dark", (0.14, 0.12, 0.14), metallic=0.82, roughness=0.36)

    # ------------------------------------------------------------------
    # 1. Vortex swirl disc
    # ------------------------------------------------------------------
    bpy.ops.mesh.primitive_plane_add(size=6.2, location=(0, 0.2, -0.55))
    vortex = bpy.context.active_object
    vortex.name = "Vortex_Swirl"
    for c in list(vortex.users_collection):
        c.objects.unlink(vortex)
    coll.objects.link(vortex)
    vortex.data.materials.append(mat_vortex)

    # ------------------------------------------------------------------
    # 2. Concentric 3D Portal Rings, HUD Arc Brackets & Radial Ticks
    # ------------------------------------------------------------------
    portal_main = bpy.data.objects.new("Portal_Ring_Main", None)
    portal_main.location = (0, 0.2, -0.35)
    coll.objects.link(portal_main)
    for obj in [
        make_torus("Portal_Main_Core", 1.98, 0.048, mat_portal_core, coll, 0.02, 128, 16),
        make_torus("Portal_Main_Halo", 2.02, 0.095, mat_portal_red, coll, -0.04, 128, 16),
        make_torus("Portal_Main_Housing", 2.15, 0.062, mat_housing, coll, -0.08, 128, 16),
    ]:
        obj.parent = portal_main
    # Hard-surface machined armor collar clamps around the main portal ring
    for ci in range(8):
        ang = ci * (2 * math.pi / 8) + math.pi / 8
        bpy.ops.mesh.primitive_cube_add(size=1.0, location=(math.cos(ang) * 2.18, math.sin(ang) * 2.18, -0.06))
        cl = bpy.context.active_object
        cl.name = f"Portal_Clamp_{ci}"
        cl.scale = (0.18, 0.42, 0.14)
        cl.rotation_euler = (0, 0, ang)
        bev = cl.modifiers.new("Bevel", "BEVEL")
        bev.width = 0.04
        bev.segments = 2
        bpy.ops.object.modifier_apply(modifier=bev.name)
        for poly in cl.data.polygons:
            poly.use_smooth = True
        for c in list(cl.users_collection):
            c.objects.unlink(cl)
        coll.objects.link(cl)
        cl.data.materials.append(mat_rim_black)
        cl.parent = portal_main

    tech_a = bpy.data.objects.new("Portal_Ring_TechA", None)
    tech_a.location = (0, 0.2, -0.42)
    coll.objects.link(tech_a)
    make_torus("TechA_Track", 2.42, 0.015, mat_portal_dim, coll, 0.0, 128, 8).parent = tech_a
    for i, (a0, a1) in enumerate([(8, 66), (88, 146), (176, 232), (264, 336)]):
        arc = add_arc_mesh(f"TechA_Arc{i}", 2.42, 0.14, 0.06, a0, a1, mat_portal_red, coll, 0.02, 24)
        arc.parent = tech_a
    for i in range(48):
        ang = i * (2 * math.pi / 48)
        bpy.ops.mesh.primitive_cube_add(size=1.0, location=(math.cos(ang) * 2.66, math.sin(ang) * 2.66, 0.0))
        tk = bpy.context.active_object
        tk.name = f"TechA_Tick{i}"
        long_t = (i % 4 == 0)
        tk.scale = (0.16 if long_t else 0.085, 0.026 if long_t else 0.016, 0.03)
        tk.rotation_euler = (0, 0, ang)
        for c in list(tk.users_collection):
            c.objects.unlink(tk)
        coll.objects.link(tk)
        tk.data.materials.append(mat_portal_core if long_t else mat_portal_dim)
        tk.parent = tech_a

    tech_b = bpy.data.objects.new("Portal_Ring_TechB", None)
    tech_b.location = (0, 0.2, -0.52)
    coll.objects.link(tech_b)
    make_torus("TechB_Track", 2.98, 0.018, mat_portal_dim, coll, 0.0, 128, 8).parent = tech_b
    for i, (a0, a1) in enumerate([(20, 95), (125, 200), (235, 315)]):
        arc = add_arc_mesh(f"TechB_Arc{i}", 3.12, 0.10, 0.05, a0, a1, mat_portal_dim, coll, 0.01, 24)
        arc.parent = tech_b

    # Dual upper mini sub-reticles matching the banner
    build_mini_reticle("Reticle_Left", (-2.05, 1.92, -0.45), 0.72, mat_portal_red, mat_portal_dim, coll)
    build_mini_reticle("Reticle_Right", (2.05, 1.92, -0.45), 0.72, mat_portal_red, mat_portal_dim, coll)

    # ------------------------------------------------------------------
    # 3. Full-Screen Diagonal 3D Laser Beams (extend far past 21:9 edges)
    # ------------------------------------------------------------------
    lasers_group = bpy.data.objects.new("Lasers_Group", None)
    coll.objects.link(lasers_group)
    laser_specs = [
        ((-18.0, 10.6, -0.68), (18.0, -9.8, -0.68), 0.012, 0.052),
        ((-18.0, -9.8, -0.68), (18.0, 10.6, -0.68), 0.012, 0.052),
        ((-14.0, 12.6, -0.74), (10.0, -11.4, -0.74), 0.010, 0.042),
        ((14.0, 12.6, -0.74), (-10.0, -11.4, -0.74), 0.010, 0.042),
        ((-19.0, 2.2, -0.78), (19.0, -2.6, -0.78), 0.008, 0.036),
        ((-1.2, -0.2, -0.66), (-11.0, -11.6, -0.66), 0.008, 0.032),
        ((1.2, -0.2, -0.66), (11.0, -11.6, -0.66), 0.008, 0.032),
    ]
    before = set(coll.objects)
    for i, (p1, p2, rc, rg) in enumerate(laser_specs):
        make_laser(f"Laser_{i}", p1, p2, rc, rg, mat_laser_core, mat_laser_glow, coll)
    for obj in set(coll.objects) - before:
        obj.parent = lasers_group

    # ------------------------------------------------------------------
    # 4. Four Hard-Surface Clearcoated Metallic 3D Card Suits (facing viewer)
    # ------------------------------------------------------------------
    build_sculpted_suit(
        "Suit_Spade", spade_contours(), mat_suit_black, mat_rim_black, mat_seam_glow, mat_groove, coll,
        loc=(-2.62, 0.78, 0.95), rot_deg=(0, 6, -12), scale=0.78,
    )
    build_sculpted_suit(
        "Suit_Heart", heart_contours(), mat_suit_red, mat_rim_red, mat_seam_glow, mat_groove, coll,
        loc=(2.62, 0.80, 0.95), rot_deg=(0, -6, 10), scale=0.76,
    )
    build_sculpted_suit(
        "Suit_Diamond", diamond_contours(), mat_suit_red, mat_rim_red, mat_seam_glow, mat_groove, coll,
        loc=(-1.92, -1.28, 1.0), rot_deg=(0, 5, -10), scale=0.74,
    )
    build_sculpted_suit(
        "Suit_Club", club_contours(), mat_suit_black, mat_rim_black, mat_seam_glow, mat_groove, coll,
        loc=(1.96, -1.28, 1.0), rot_deg=(0, -5, 10), scale=0.78,
    )

    # ------------------------------------------------------------------
    # 5. Faceted Hard-Surface Beveled Armor Debris Shards
    # ------------------------------------------------------------------
    shards_grp = bpy.data.objects.new("Shards_Group", None)
    coll.objects.link(shards_grp)
    for i in range(34):
        ang = random.uniform(0, 2 * math.pi)
        rad = random.uniform(1.4, 4.1)
        x = math.cos(ang) * rad
        y = math.sin(ang) * rad * 0.85 + 0.1
        z = random.uniform(-0.3, 1.5)
        bpy.ops.mesh.primitive_cube_add(size=random.uniform(0.11, 0.24), location=(x, y, z))
        sh = bpy.context.active_object
        sh.name = f"Shard_{i}"
        sh.scale = (random.uniform(0.45, 1.5), random.uniform(0.30, 1.0), random.uniform(0.18, 0.42))
        sh.rotation_euler = (random.uniform(0, 6.28), random.uniform(0, 6.28), random.uniform(0, 6.28))
        bev = sh.modifiers.new("Bevel", "BEVEL")
        bev.width = 0.032
        bev.segments = 1
        bpy.ops.object.modifier_apply(modifier=bev.name)
        for c in list(sh.users_collection):
            c.objects.unlink(sh)
        coll.objects.link(sh)
        sh.data.materials.append(mat_shard)
        sh.parent = shards_grp

    # ------------------------------------------------------------------
    # 6. Camera & Dramatic Red/Chrome Key Lighting (for Blender preview)
    # ------------------------------------------------------------------
    cam_data = bpy.data.cameras.new("Camera")
    cam_data.lens = 42
    cam = bpy.data.objects.new("Camera", cam_data)
    cam.location = (0, 0.15, 11.4)
    cam.rotation_euler = (0, 0, 0)
    coll.objects.link(cam)
    scene.camera = cam

    for lname, lloc, color, energy, size in [
        ("Key_White", (2.8, 3.8, 6.5), (1.0, 0.90, 0.84), 480, 4.0),
        ("Rim_Crimson", (0.0, 0.4, 0.8), (1.0, 0.14, 0.08), 650, 3.5),
        ("Fill_Cool", (-4.5, -2.0, 5.2), (0.68, 0.74, 0.95), 220, 4.5),
    ]:
        ldata = bpy.data.lights.new(lname, type="AREA")
        ldata.color = color
        ldata.energy = energy
        ldata.size = size
        lobj = bpy.data.objects.new(lname, ldata)
        lobj.location = lloc
        direction = Vector((0, 0, 0.4)) - lobj.location
        lobj.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()
        coll.objects.link(lobj)

    bpy.ops.wm.save_as_mainfile(filepath=BLEND_PATH)
    print(f"Saved {BLEND_PATH}")

    # Export clean self-contained GLB (geometry + packed PBR textures + emissives)
    bpy.ops.object.select_all(action="DESELECT")
    for obj in coll.objects:
        if obj.type in ("MESH", "EMPTY"):
            obj.select_set(True)

    bpy.ops.export_scene.gltf(
        filepath=GLB_PATH,
        export_format="GLB",
        use_selection=True,
        export_apply=True,
        export_texcoords=True,
        export_normals=True,
        export_materials="EXPORT",
        export_cameras=False,
        export_lights=False,
    )
    print(f"Exported {GLB_PATH} ({os.path.getsize(GLB_PATH) / 1024:.1f} KB)")

    if "--render" in sys.argv:
        scene.render.engine = "BLENDER_EEVEE_NEXT" if "BLENDER_EEVEE_NEXT" in {e.identifier for e in bpy.types.RenderSettings.bl_rna.properties["engine"].enum_items} else "BLENDER_EEVEE"
        scene.render.resolution_x = 1280
        scene.render.resolution_y = 800
        scene.render.filepath = os.path.join(RENDERS_DIR, "banner_3d_preview.png")
        scene.view_settings.view_transform = "AgX" if "AgX" in [i.identifier for i in scene.view_settings.bl_rna.properties["view_transform"].enum_items] else "Standard"
        bpy.ops.render.render(write_still=True)
        print(f"Rendered {scene.render.filepath}")


if __name__ == "__main__":
    build_scene()

