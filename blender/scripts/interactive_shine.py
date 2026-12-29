"""Interactive cursor-hover shine for the Borderland Protocol symbol meshes.

How to use inside Blender:
  1. Open blender/borderland_arena.blend.
  2. Switch to the Scripting workspace, choose text 'interactive_shine.py',
     press Run Script (or Alt+P).
  3. Move the pointer over any suit symbol in the 3D viewport. Only the
     hovered symbol ignites: its emissive inlay brightens and its metal
     polishes toward a wet mirror gloss.
  4. Press ESC while the viewport has focus to stop and reset.

Or from a terminal:
    blender blender/borderland_arena.blend --python blender/scripts/interactive_shine.py

The operator animates the 'Hover' Value node found in each symbol material
(MAT_<Variant>_<suit>_shell / _inset / _edge).  Hover = 0 is the resting look,
Hover = 1 is the fully lit / glossy look, so the .blend can also be animated
or rendered with the same controls without this script.
"""
import math
import time

import bpy
from bpy_extras.view3d_utils import region_2d_to_origin_3d, region_2d_to_vector_3d

OPERATOR_ID = "BORDERLAND_OT_hover_shine"
SMOOTH_SPEED = 16.0
TIMER_STEP = 1.0 / 60.0


def _hover_nodes(mat):
    if not mat or not mat.use_nodes or not mat.node_tree:
        return []
    nodes = []
    for node in mat.node_tree.nodes:
        if node.bl_idname == "ShaderNodeValue" and (
            node.name == "Hover" or node.label.startswith("Hover")
        ):
            nodes.append(node)
    return nodes


def _all_hover_materials():
    for mat in bpy.data.materials:
        if _hover_nodes(mat):
            yield mat


def _reset_all_hover():
    for mat in _all_hover_materials():
        for node in _hover_nodes(mat):
            node.outputs[0].default_value = 0.0
        mat.node_tree.update_tag()


def _set_object_hover(obj, value):
    for slot in obj.material_slots:
        mat = slot.material
        for node in _hover_nodes(mat):
            node.outputs[0].default_value = value
        if mat and mat.node_tree:
            mat.node_tree.update_tag()


def _visible_symbols(scene, view_layer):
    objs = []
    for obj in view_layer.objects:
        if obj.type != "MESH" or not obj.get("is_symbol"):
            continue
        if obj.name not in scene.objects:
            continue
        if obj.hide_get() or not obj.visible_get(view_layer=view_layer):
            continue
        objs.append(obj)
    return objs


def _viewport_at(window, mouse_x, mouse_y):
    """Return (area, region) for the 3D viewport under a window-space cursor."""
    try:
        areas = window.screen.areas
    except Exception:
        return None, None
    for area in areas:
        if area.type != "VIEW_3D":
            continue
        if not (area.x <= mouse_x < area.x + area.width and
                area.y <= mouse_y < area.y + area.height):
            continue
        for region in area.regions:
            if region.type == "WINDOW":
                return area, region
    # Fallback: first viewport in the workspace.
    for area in areas:
        if area.type == "VIEW_3D":
            for region in area.regions:
                if region.type == "WINDOW":
                    return area, region
    return None, None


def _raycast_symbol(area, region, rx, ry, symbols):
    rv3d = area.spaces.active.region_3d
    if rv3d is None:
        return None
    coord = (rx, ry)
    try:
        origin = region_2d_to_origin_3d(region, rv3d, coord)
        direction = region_2d_to_vector_3d(region, rv3d, coord)
    except Exception:
        return None

    best_obj = None
    best_dist = None
    for obj in symbols:
        inv = obj.matrix_world.inverted()
        local_origin = inv @ origin
        local_dir = inv.to_3x3() @ direction
        try:
            hit, loc, _normal, _index = obj.ray_cast(local_origin, local_dir)
        except Exception:
            hit = False
        if not hit:
            continue
        world_loc = obj.matrix_world @ loc
        dist = (world_loc - origin).length
        if best_dist is None or dist < best_dist:
            best_dist = dist
            best_obj = obj
    return best_obj


class BORDERLAND_OT_hover_shine(bpy.types.Operator):
    """Cursor-hover glow + gloss for the Borderland suit symbols (ESC exits)"""

    bl_idname = "borderland.hover_shine"
    bl_label = "Borderland Hover Shine"
    bl_options = {"REGISTER"}

    def invoke(self, context, event):
        window = context.window
        if window is None:
            self.report({"ERROR"}, "Open the .blend in Blender's GUI to use hover shine")
            return {"CANCELLED"}

        self._mouse = None
        self._symbols = []
        self._scene_name = None
        self._current = {}
        self._last_time = time.monotonic()
        self._timer = None
        self._status_owner = None
        self._prev_shading = []

        # Make sure the glossy metal is actually visible in the viewport.
        try:
            for area in window.screen.areas:
                if area.type != "VIEW_3D":
                    continue
                shading = area.spaces.active.shading
                if shading.type == "SOLID":
                    self._prev_shading.append((area, shading.type))
                    shading.type = "MATERIAL"
                try:
                    shading.use_scene_lights = True
                    shading.use_scene_world = True
                except Exception:
                    pass
        except Exception:
            pass

        # Hint in the workspace status bar.
        try:
            window.workspace.status_text_set(
                "BORDERLAND HOVER SHINE  |  hover a symbol to ignite it  |  ESC to stop"
            )
            self._status_owner = window.workspace
        except Exception:
            pass

        if context.area is not None:
            context.area.tag_redraw()

        self._timer = window.manager.event_timer_add(TIMER_STEP, window=window)
        window.manager.modal_handler_add(self)
        return {"RUNNING_MODAL"}

    def _refresh_scene(self, context):
        scene = context.scene
        view_layer = context.view_layer
        if scene.name != self._scene_name:
            self._scene_name = scene.name
            self._symbols = _visible_symbols(scene, view_layer)
            self._current = {obj.name: 0.0 for obj in self._symbols}

    def _set_target(self, hovered):
        # Hovered symbol -> 1, everything else -> 0.  Targets are stored as
        # transient attributes on the operator instance.
        self._target_name = hovered.name if hovered is not None else None

    def modal(self, context, event):
        if event.type in {"ESC", "WINDOW_DEACTIVATE"}:
            self._finish(context)
            return {"CANCELLED"}

        if event.type == "MOUSEMOVE":
            self._mouse = (event.mouse_x, event.mouse_y)
            return {"RUNNING_MODAL"}

        if event.type == "TIMER":
            now = time.monotonic()
            dt = max(0.0, min(0.1, now - self._last_time))
            self._last_time = now

            if context.window is None:
                self._finish(context)
                return {"CANCELLED"}
            if context.area is not None and context.area.type != "VIEW_3D":
                pass

            self._refresh_scene(context)
            self._target_name = None
            hovered = None
            redraw_area = None
            if self._mouse is not None and self._symbols:
                mx, my = self._mouse
                area, region = _viewport_at(context.window, mx, my)
                if area is not None and region is not None:
                    rx = mx - region.x
                    ry = my - region.y
                    if 0 <= rx <= region.width and 0 <= ry <= region.height:
                        hovered = _raycast_symbol(area, region, rx, ry, self._symbols)
                        redraw_area = area
            self._target_name = hovered.name if hovered is not None else None

            factor = 1.0 - math.exp(-SMOOTH_SPEED * dt)
            for obj in self._symbols:
                target = 1.0 if obj.name == self._target_name else 0.0
                cur = self._current.get(obj.name, 0.0)
                nxt = cur + (target - cur) * factor
                if abs(nxt - target) < 0.002:
                    nxt = target
                if abs(nxt - cur) > 1e-4:
                    self._current[obj.name] = nxt
                    _set_object_hover(obj, nxt)
            return {"RUNNING_MODAL"}

        return {"RUNNING_MODAL"}

    def _finish(self, context):
        if self._timer is not None:
            try:
                bpy.context.window_manager.event_timer_remove(self._timer)
            except Exception:
                pass
            self._timer = None

        # Snap everything back to rest pose.
        for obj in getattr(self, "_symbols", []):
            try:
                _set_object_hover(obj, 0.0)
            except Exception:
                pass
        _reset_all_hover()

        if self._status_owner is not None:
            try:
                self._status_owner.status_text_set(None)
            except Exception:
                pass
            self._status_owner = None

        for area, prev_type in getattr(self, "_prev_shading", []):
            try:
                area.spaces.active.shading.type = prev_type
            except Exception:
                pass

        if context.area is not None:
            context.area.tag_redraw()


def register():
    if not hasattr(bpy.types, OPERATOR_ID):
        bpy.utils.register_class(BORDERLAND_OT_hover_shine)


def unregister():
    if hasattr(bpy.types, OPERATOR_ID):
        bpy.utils.unregister_class(BORDERLAND_OT_hover_shine)
    _reset_all_hover()


if __name__ == "__main__":
    register()
    # Blender's Text Editor sets __name__ == "__main__", and CLI --python too.
    if bpy.context.window is not None:
        _reset_all_hover()
        bpy.ops.borderland.hover_shine("INVOKE_DEFAULT")
    else:
        print("Borderland hover shine registered. Run in Blender GUI to use it.")
