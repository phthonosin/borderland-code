"""Generate high-resolution procedural PBR textures for the 3D Borderland scene.

Outputs (in blender/textures/):
  - vortex_plasma.png        (RGBA swirling crimson vortex + white-hot rim)
  - suit_black_albedo.png    (brushed dark gunmetal)
  - suit_black_emissive.png  (molten red-orange fracture cracks)
  - suit_red_albedo.png      (forged crimson anodized metal)
  - suit_red_emissive.png    (molten red-white fracture cracks)
  - suit_normal.png          (cracked brushed metal tangent normal map)
"""
import os
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter

OUT_DIR = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "textures")
os.makedirs(OUT_DIR, exist_ok=True)


def make_fbm(res, seed=42, octaves=5, base_freq=4):
    rng = np.random.default_rng(seed)
    acc = np.zeros((res, res), dtype=np.float32)
    amp = 0.5
    norm = 0.0
    for o in range(octaves):
        freq = base_freq * (2 ** o)
        grid = rng.random((freq, freq), dtype=np.float32)
        im = Image.fromarray((grid * 255).astype(np.uint8)).resize((res, res), Image.BICUBIC)
        acc += (np.asarray(im, dtype=np.float32) / 255.0) * amp
        norm += amp
        amp *= 0.5
    return np.clip(acc / norm, 0.0, 1.0)


def make_voronoi_cracks(res, num_pts=26, seed=7):
    """Return distance to nearest Voronoi cell edge in [0, 1] for crisp jagged cracks."""
    rng = np.random.default_rng(seed)
    pts = rng.random((num_pts, 2), dtype=np.float32)
    # Slight jittered warp for organic lightning-like fractures
    warp_x = (make_fbm(res, seed=seed + 11, octaves=4, base_freq=6) - 0.5) * 0.055
    warp_y = (make_fbm(res, seed=seed + 23, octaves=4, base_freq=6) - 0.5) * 0.055

    yy, xx = np.mgrid[0:res, 0:res].astype(np.float32) / res
    wx = xx + warp_x
    wy = yy + warp_y

    d1 = np.full((res, res), 99.0, dtype=np.float32)
    d2 = np.full((res, res), 99.0, dtype=np.float32)

    for px, py in pts:
        # Tileable wrapping distance
        dx = np.abs(wx - px)
        dy = np.abs(wy - py)
        dx = np.minimum(dx, 1.0 - dx)
        dy = np.minimum(dy, 1.0 - dy)
        dist = np.sqrt(dx * dx + dy * dy)
        swap = dist < d1
        d2 = np.where(swap, d1, np.minimum(d2, dist))
        d1 = np.where(swap, dist, d1)

    return np.clip(d2 - d1, 0.0, 1.0)


def height_to_normal(h, strength=3.5):
    gy, gx = np.gradient(h * strength)
    nx = -gx
    ny = gy
    nz = np.ones_like(h)
    inv_len = 1.0 / np.sqrt(nx * nx + ny * ny + nz * nz + 1e-8)
    rgb = np.stack([(nx * inv_len * 0.5 + 0.5), (ny * inv_len * 0.5 + 0.5), (nz * inv_len * 0.5 + 0.5)], axis=2)
    return Image.fromarray(np.clip(rgb * 255, 0, 255).astype(np.uint8), mode="RGB")


def generate_vortex(res=1024):
    yy, xx = np.mgrid[0:res, 0:res].astype(np.float32)
    p = (np.stack([xx, yy], axis=2) / (res - 1)) * 2.0 - 1.0
    r = np.sqrt(p[:, :, 0] ** 2 + p[:, :, 1] ** 2)
    ang = np.arctan2(p[:, :, 1], p[:, :, 0])

    # Multi-scale turbulent domain-warped plasma clouds (matching the real banner vortex!)
    n1 = make_fbm(res, seed=101, octaves=6, base_freq=4)
    n2 = make_fbm(res, seed=202, octaves=6, base_freq=6)
    n3 = make_fbm(res, seed=303, octaves=5, base_freq=10)

    # Smooth continuous swirl warp using two octaves of twist
    twist = 6.5 / (r + 0.25)
    ca, sa = np.cos(ang + twist * 0.55), np.sin(ang + twist * 0.55)
    rx = ca * (r * 0.85) + 0.5 + (n1 - 0.5) * 0.22
    ry = sa * (r * 0.85) + 0.5 + (n2 - 0.5) * 0.22
    ix = np.clip((rx * (res - 1)).astype(int), 0, res - 1)
    iy = np.clip((ry * (res - 1)).astype(int), 0, res - 1)
    swirl_a = n2[iy, ix]
    swirl_b = n3[iy, ix]

    # Secondary counter-twist for wispy fiery filament layers
    ca2, sa2 = np.cos(ang + twist * 0.32 + n1 * 1.4), np.sin(ang + twist * 0.32 + n1 * 1.4)
    ix2 = np.clip(((ca2 * r * 0.72 + 0.5) * (res - 1)).astype(int), 0, res - 1)
    iy2 = np.clip(((sa2 * r * 0.72 + 0.5) * (res - 1)).astype(int), 0, res - 1)
    filaments = np.clip((0.55 * swirl_a + 0.45 * n1[iy2, ix2] + 0.25 * swirl_b - 0.36) / 0.54, 0.0, 1.0)
    filaments = filaments ** 1.45

    void_mask = np.clip((r - 0.12) / 0.30, 0.0, 1.0)
    void_mask = void_mask * void_mask * (3.0 - 2.0 * void_mask)
    plasma_band = void_mask * np.clip((0.72 - r) / 0.22, 0.0, 1.0)

    # Crisp incandescent outer rim ring with subtle plasma arc variation
    rim_dist = np.abs(r - 0.64 + (swirl_a - 0.5) * 0.018)
    rim_core = np.exp(-((rim_dist * 58.0) ** 2))
    rim_hot = np.exp(-((rim_dist * 20.0) ** 2))
    rim_halo = np.exp(-((rim_dist * 6.8) ** 2))

    # Rich deep crimson core -> fiery scarlet tendrils -> white-hot rim
    col = np.zeros((res, res, 3), dtype=np.float32)
    col += plasma_band[:, :, None] * np.array([0.22, 0.008, 0.008])
    col += (filaments * plasma_band)[:, :, None] * np.array([1.22, 0.08, 0.05])
    col += ((filaments ** 2.4) * plasma_band)[:, :, None] * np.array([1.05, 0.42, 0.20])
    col += rim_halo[:, :, None] * np.array([0.85, 0.06, 0.04])
    col += rim_hot[:, :, None] * np.array([1.0, 0.32, 0.16])
    col += rim_core[:, :, None] * np.array([1.0, 0.90, 0.84])

    edge_fade = np.clip((0.96 - r) / 0.24, 0.0, 1.0)
    alpha = np.clip(
        (plasma_band * 0.78 + filaments * plasma_band * 0.92 + rim_halo * 0.68 + rim_hot * 0.94 + rim_core) * edge_fade,
        0.0,
        1.0,
    )
    # Pure black abyss inside core with zero grey ring
    core_black = np.clip((0.36 - r) / 0.24, 0.0, 1.0) ** 1.3
    col = col * (1.0 - core_black[:, :, None] * 0.92)
    alpha = np.maximum(alpha, core_black * 0.98)

    rgba = np.concatenate([np.clip(col, 0, 1), alpha[:, :, None]], axis=2)
    Image.fromarray((rgba * 255).astype(np.uint8), mode="RGBA").save(os.path.join(OUT_DIR, "vortex_plasma.png"))
    print("saved vortex_plasma.png")


def generate_suit_textures(res=512):
    cracks = make_voronoi_cracks(res, num_pts=24, seed=19)
    noise = make_fbm(res, seed=55, octaves=5, base_freq=8)
    # Fine horizontal brushed metal streaks
    rng = np.random.default_rng(77)
    row_noise = rng.random((res, 1), dtype=np.float32)
    brush = gaussian_filter(np.repeat(row_noise, res, axis=1) * 0.6 + noise * 0.4, sigma=(0.6, 5.0))

    # Crisp razor-thin glowing crimson fracture lines (faithful to the banner!)
    edge = np.clip((0.011 - cracks) / 0.011, 0.0, 1.0) ** 1.6
    # Break cracks naturally so metal stays dominant & moody
    mask_var = np.clip((noise - 0.34) / 0.42, 0.0, 1.0)
    crack_core = edge * (0.20 + 0.80 * mask_var)
    crack_glow = gaussian_filter(crack_core, sigma=3.0) * 0.78
    crack_groove = np.clip((0.018 - cracks) / 0.018, 0.0, 1.0)

    # Normal map from brushed metal + fine engraved fracture grooves
    height = 0.5 + (brush - 0.5) * 0.22 - crack_groove * 0.55
    height_to_normal(height, strength=3.2).save(os.path.join(OUT_DIR, "suit_normal.png"))

    # --- Black brushed gunmetal suit ---
    b_base = 0.08 + brush * 0.14 + noise * 0.04
    b_albedo = np.stack([b_base * 1.02, b_base * 1.0, b_base * 1.08], axis=2)
    b_albedo *= (1.0 - crack_groove[:, :, None] * 0.72)
    Image.fromarray(np.clip(b_albedo * 255, 0, 255).astype(np.uint8), mode="RGB").save(
        os.path.join(OUT_DIR, "suit_black_albedo.png")
    )

    b_em = np.zeros((res, res, 3), dtype=np.float32)
    b_em += crack_glow[:, :, None] * np.array([1.0, 0.04, 0.03])
    b_em += crack_core[:, :, None] * np.array([1.0, 0.18, 0.10])
    b_em += (crack_core ** 2.6)[:, :, None] * np.array([0.85, 0.52, 0.45])
    Image.fromarray(np.clip(b_em * 255, 0, 255).astype(np.uint8), mode="RGB").save(
        os.path.join(OUT_DIR, "suit_black_emissive.png")
    )

    # --- Forged crimson anodized suit ---
    r_val = 0.30 + brush * 0.26 + noise * 0.08
    r_albedo = np.stack([r_val * 1.18, r_val * 0.09, r_val * 0.08], axis=2)
    r_albedo *= (1.0 - crack_groove[:, :, None] * 0.68)
    Image.fromarray(np.clip(r_albedo * 255, 0, 255).astype(np.uint8), mode="RGB").save(
        os.path.join(OUT_DIR, "suit_red_albedo.png")
    )

    r_em = np.zeros((res, res, 3), dtype=np.float32)
    r_em += crack_glow[:, :, None] * np.array([1.0, 0.06, 0.04])
    r_em += crack_core[:, :, None] * np.array([1.0, 0.24, 0.14])
    r_em += (crack_core ** 2.5)[:, :, None] * np.array([1.0, 0.62, 0.54])
    Image.fromarray(np.clip(r_em * 255, 0, 255).astype(np.uint8), mode="RGB").save(
        os.path.join(OUT_DIR, "suit_red_emissive.png")
    )
    print("saved suit PBR textures")


if __name__ == "__main__":
    generate_vortex(1024)
    generate_suit_textures(512)
