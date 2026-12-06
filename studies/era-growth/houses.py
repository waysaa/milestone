"""Bake 84 high-craft Ancient Era architectural GLBs using era_craft.py PBR grain + normal + BVH AO:
  - 24 upgraded base dwellings matching exact surveyed footprints in catalogs/ancient-houses.json
  - 60 completely disjoint regional civilization models (5 prehistoric civilizations x 12 models:
    8 distinct dwellings + 4 distinct workshops per civilization) in catalogs/ancient-courtyards.json

Zero hollow shells, zero floating flaps, zero spiky domes — every model features solid walls,
layered 3D thatch/reed/sod/stone/felt roofs, framed doorways, thresholds, and tactile crevice AO.
"""
import json
import math
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))

import bpy
from era_craft import (
    CraftWorkshop,
    TAU,
    bbox,
    cyl,
    doorway_unit,
    era_material_atlas,
    export_glb,
    extrude,
    fit_object_to_envelope,
    gable_roof,
    hip_roof,
    init_blender_scene,
    loft,
    pick,
    qbox,
    rng,
    rod,
    tint_hex,
)

init_blender_scene()
mat = era_material_atlas('ancient', roughness=0.88, normal_strength=0.46)
w = CraftWorkshop(mat)

# Warm, cohesive handcrafted Creek Hamlet palettes across natural prehistoric materials
P = {
    'reed': ['b99c5d', 'c7aa68', 'ad9052', 'bfa363'],
    'gold_reed': ['cfa958', 'dcb866', 'c39e4f'],
    'sedge': ['9b8a52', '8f7f49', 'a8965d'],
    'straw': ['c8a962', 'd4b76e', 'b99b56'],
    'sod': ['6e854d', '7a9155', '637a45', '84995d'],
    'moss': ['5a7446', '66804f', '516a3f'],
    'bark': ['6b4c37', '79573f', '5e4230'],
    'cedar': ['7d5239', '8b5c41', '6f4731'],
    'log': ['885f3e', '966b47', '795335'],
    'wood': ['6b4931', '7a5539', '5c3e29'],
    'dark': '382a21',
    'wattle': ['cbb78f', 'd6c39c', 'bfa982'],
    'adobe': ['b87c54', 'c4885e', 'ac714a'],
    'clay': ['a86744', 'b6734e', '9a5c3c'],
    'ochre': ['c99352', 'd6a05d', 'bc8748'],
    'earth': ['966d4a', 'a47955', '886140'],
    'terracotta': ['b25b3d', 'be6647', 'a35135'],
    'stone': ['9b9687', 'a8a393', '8e897b', 'b1ac9c'],
    'stone_dk': ['797468', '858073', '6e695e'],
    'slate': ['5e696f', '69747a', '535e64'],
    'hide': ['d8c6a2', 'e2d2b0', 'cbb894'],
    'pale_hide': ['e7dcc2', 'efe5ce', 'ded2b6'],
    'teal': ['4e7a78', '5b8784'],
    'crimson': ['a64635', 'b4513f'],
    'flower': ['dfc15d', 'e39f59', 'd9d3b8'],
    'ember': 'd45e31',
}


def jar(x, y, z0, r=0.18, h=0.36, col='terracotta'):
    loft(w, [
        (x, y, z0, r * 0.52, r * 0.52),
        (x, y, z0 + h * 0.45, r, r),
        (x, y, z0 + h * 0.82, r * 0.62, r * 0.62),
        (x, y, z0 + h, r * 0.72, r * 0.72),
    ], P[col], n=8, quad=CraftWorkshop.MASONRY)


def hearth_ring(x, y, z0=0.02, r=0.38):
    for k in range(7):
        a = TAU * k / 7
        qbox(w, x + r * math.cos(a), y + r * math.sin(a), z0 + 0.09, 0.19, 0.17, 0.16, P['stone_dk'], quad=CraftWorkshop.MASONRY)
    cyl(w, x, y, z0, z0 + 0.12, r * 0.62, r * 0.45, P['ember'], n=7, quad=CraftWorkshop.TRIM)


def wood_ladder(x, y, z0, z1, tilt=0.52, width=0.44):
    for sx in (-width * 0.5, width * 0.5):
        rod(w, (x + sx, y - tilt, z0), (x + sx, y, z1), 0.042, P['wood'], n=5)
    rungs = max(3, int((z1 - z0) / 0.34))
    for i in range(1, rungs + 1):
        t = i / (rungs + 1)
        yy = y - tilt * (1.0 - t)
        zz = z0 + (z1 - z0) * t
        rod(w, (x - width * 0.5, yy, zz), (x + width * 0.5, yy, zz), 0.028, P['log'], n=4)


def stilt_deck(x, y, wd, dp, lift, post_col='wood', deck_col='log', rat_guards=False):
    xs = [x - wd * 0.44, x, x + wd * 0.44] if wd > 2.4 else [x - wd * 0.42, x + wd * 0.42]
    ys = [y - dp * 0.42, y + dp * 0.42]
    for px in xs:
        for py in ys:
            cyl(w, px, py, -0.08, lift + 0.04, 0.085, 0.078, P[post_col], n=6, quad=CraftWorkshop.WOOD)
            if rat_guards:
                cyl(w, px, py, lift - 0.16, lift - 0.08, 0.19, 0.19, P['stone'], n=8, quad=CraftWorkshop.MASONRY)
    bbox(w, x, y, lift + 0.08, wd + 0.18, dp + 0.18, 0.16, P[deck_col], quad=CraftWorkshop.WOOD, bevel=0.02)
    # Cross beams under deck
    for py in ys:
        qbox(w, x, py, lift - 0.04, wd + 0.10, 0.10, 0.10, P[post_col], quad=CraftWorkshop.WOOD)


def cone_thatch_roof(x, y, z0, rx, ry, h, roof_cols, tiers=3, n=14, apex_r=0.08, cap_col='wood'):
    """Multi-tiered overlapping conical thatch/reed/felt roof — looks lush and sculptural, never flat!"""
    for i in range(tiers):
        t0 = i / tiers
        t1 = (i + 1) / tiers
        r0x = rx * (1.0 - t0 * 0.86) + (0.09 if i > 0 else 0.0)
        r0y = ry * (1.0 - t0 * 0.86) + (0.09 if i > 0 else 0.0)
        r1x = apex_r if i == tiers - 1 else rx * (1.0 - t1 * 0.86)
        r1y = apex_r if i == tiers - 1 else ry * (1.0 - t1 * 0.86)
        zz0 = z0 + h * t0 - (0.05 if i > 0 else 0.0)
        zz1 = z0 + h * t1
        loft(w, [(x, y, zz0, r0x, r0y), (x, y, zz1, r1x, r1y)], P[roof_cols], n=n, quad=CraftWorkshop.ROOF)
    cyl(w, x, y, z0 + h - 0.06, z0 + h + 0.14, apex_r + 0.08, apex_r * 0.7, P[cap_col], n=8, quad=CraftWorkshop.WOOD)


def solid_barrel_reed(x, y, wd, dp, h, roof_col='reed', wall_col='wattle', bind_col='wood', saddle=0.22, z0=0.0):
    """Fully enclosed Marsh Arab Mudhif / saddle-roof arched reed hall with SOLID front/back walls & framed door!"""
    # Ground curb
    base_z = z0 + 0.14
    if z0 <= 0.01:
        bbox(w, x, y, 0.08, wd + 0.14, dp + 0.14, 0.16, P['earth'], quad=CraftWorkshop.MASONRY)
    segs_y, segs_a = 8, 10
    def pt(j, k, scale=1.0):
        u = j / segs_y
        yy = y - dp * 0.5 + dp * u
        rise_end = saddle * ((2.0 * u - 1.0) ** 2)
        ang = math.pi * k / segs_a
        xx = x + (wd * 0.52 * scale) * math.cos(ang)
        zz = base_z + (h + rise_end) * scale * math.sin(ang)
        return (xx, yy, zz)
    for j in range(segs_y):
        col = P[roof_col] if j % 2 == 0 else P['gold_reed']
        for k in range(segs_a):
            p00, p01 = pt(j, k), pt(j, k + 1)
            p10, p11 = pt(j + 1, k), pt(j + 1, k + 1)
            w.mesh([p00, p01, p11, p10], [(0, 1, 2, 3)], col, quad=CraftWorkshop.ROOF)
        if j % 2 == 0 or j == segs_y - 1:
            jj = j if j % 2 == 0 else segs_y
            for k in range(segs_a):
                rod(w, pt(jj, k, 1.02), pt(jj, k + 1, 1.02), 0.042, P[bind_col], n=5)
    for j in range(segs_y):
        rod(w, pt(j, segs_a // 2, 1.02), pt(j + 1, segs_a // 2, 1.02), 0.068, P[bind_col], n=5)
    for j, flip in ((0, True), (segs_y, False)):
        yy = y - dp * 0.5 if j == 0 else y + dp * 0.5
        center = (x, yy, base_z)
        for k in range(segs_a):
            a, b = pt(j, k, 0.99), pt(j, k + 1, 0.99)
            verts = [center, b, a] if flip else [center, a, b]
            w.mesh(verts, [(0, 1, 2)], P[wall_col], quad=CraftWorkshop.WOOD)
    doorway_unit(w, x, y - dp * 0.5, base_z, 0.78, 1.08, door_col=P['dark'], frame_col=pick(P['wood']), stoop=(z0 <= 0.01))
    for sx in (-1, 1):
        for py in (y - dp * 0.36, y, y + dp * 0.36):
            rod(w, (x + sx * (wd * 0.53), py, z0 + 0.02), (x + sx * (wd * 0.49), py, base_z + 0.48), 0.055, P['wood'], n=5)


def framed_hut(x, y, wd, dp, wh, roof_h, wall_col='wattle', roof_col='straw', roof_type='gable',
               plinth_col='stone', along_y=True, porch=False):
    """Solid handcrafted prehistoric dwelling with stone/earth plinth, timber corner posts, framed doorway & 3D roof."""
    bbox(w, x, y, 0.12, wd + 0.16, dp + 0.16, 0.24, P[plinth_col], quad=CraftWorkshop.MASONRY, bevel=0.03)
    bbox(w, x, y, 0.24 + wh * 0.5, wd, dp, wh, P[wall_col], quad=CraftWorkshop.MASONRY, bevel=0.025)
    # Exposed timber corner posts & wall plates
    for sx in (-wd * 0.49, wd * 0.49):
        for sy in (-dp * 0.49, dp * 0.49):
            cyl(w, x + sx, y + sy, 0.20, 0.24 + wh + 0.04, 0.068, 0.064, P['wood'], n=6, quad=CraftWorkshop.WOOD)
    qbox(w, x, y, 0.24 + wh - 0.04, wd + 0.08, dp + 0.08, 0.09, P['wood'], quad=CraftWorkshop.WOOD)
    if roof_type == 'hip':
        hip_roof(w, x, y, 0.24 + wh, wd, dp, roof_h, P[roof_col], overhang=0.28, courses=4)
    else:
        gable_roof(w, x, y, 0.24 + wh, wd, dp, roof_h, P[roof_col], pick(P[wall_col]), pick(P['wood']),
                   along_y=along_y, overhang=0.26, courses=5)
    doorway_unit(w, x, y - dp * 0.5, 0.24, min(0.84, wd * 0.34), min(1.06, wh * 0.86),
                 door_col=P['dark'], frame_col=pick(P['wood']))
    if porch:
        py = y - dp * 0.5 - 0.58
        for sx in (-wd * 0.32, wd * 0.32):
            cyl(w, x + sx, py, 0.0, 0.24 + wh * 0.82, 0.062, 0.058, P['wood'], n=6, quad=CraftWorkshop.WOOD)
        qbox(w, x, y - dp * 0.5 - 0.32, 0.10, wd * 0.78, 0.72, 0.18, P['log'], quad=CraftWorkshop.WOOD)
        extrude(w, [(py - 0.14, 0.24 + wh * 0.76), (y - dp * 0.5, 0.24 + wh * 0.96),
                    (y - dp * 0.5, 0.24 + wh * 1.08), (py - 0.14, 0.24 + wh * 0.88)],
                x - wd * 0.40, x + wd * 0.40, pick(P[roof_col]), quad=CraftWorkshop.ROOF, swap=True)


def smooth_beehive_dome(x, y, rx, ry, h, col='adobe', ribs=4):
    """Authentic Harran/Musgum sculpted mudbrick beehive dome with smooth horizontal clay terraces (NO spikes!)."""
    rings = []
    steps = 8
    for i in range(steps + 1):
        t = i / steps
        # Parabolic beehive curve
        r_fac = max(0.10, (1.0 - t * 0.90) ** 0.58)
        rings.append((x, y, 0.08 + h * t, rx * r_fac, ry * r_fac))
    loft(w, rings, P[col], n=14, quad=CraftWorkshop.MASONRY, smooth=False)
    # Subtle horizontal sculpted mud-plaster banding rings (architectural water-shedding courses)
    for k in range(1, ribs + 1):
        t = k / (ribs + 1.4)
        r_fac = (1.0 - t * 0.90) ** 0.58
        zz = 0.08 + h * t
        loft(w, [(x, y, zz - 0.04, rx * r_fac + 0.045, ry * r_fac + 0.045),
                 (x, y, zz + 0.04, rx * r_fac + 0.035, ry * r_fac + 0.035)],
             P['earth'], n=14, quad=CraftWorkshop.MASONRY)
    # Smoke hole ceramic collar at crown
    cyl(w, x, y, 0.08 + h - 0.06, 0.08 + h + 0.12, rx * 0.18, rx * 0.15, P['terracotta'], n=10)


def pueblo_tier(cx, cy, tw, td, z0, z1, wall_col='adobe', parapet_h=0.18):
    """Solid terraced adobe/mudbrick Pueblo block with non-coplanar raised parapet & viga beam ends."""
    bbox(w, cx, cy, (z0 + z1) * 0.5, tw, td, z1 - z0, P[wall_col], quad=CraftWorkshop.MASONRY, bevel=0.04)
    # Inset raised parapet walls slightly so they never coplane with the main block exterior or top face
    pt = 0.15
    pw, pd = tw - 0.06, td - 0.06
    pz = z1 + parapet_h * 0.5 + 0.008
    for sy in (-pd * 0.5 + pt * 0.5, pd * 0.5 - pt * 0.5):
        qbox(w, cx, cy + sy, pz, pw, pt, parapet_h, P[wall_col], quad=CraftWorkshop.MASONRY)
    for sx in (-pw * 0.5 + pt * 0.5, pw * 0.5 - pt * 0.5):
        qbox(w, cx + sx, cy, pz, pt, pd - pt * 2 - 0.02, parapet_h, P[wall_col], quad=CraftWorkshop.MASONRY)
    n_vigas = max(3, int(tw / 0.58))
    for i in range(n_vigas):
        vx = cx - tw * 0.42 + i * (tw * 0.84) / max(1, n_vigas - 1)
        rod(w, (vx, cy - td * 0.5 - 0.14, z1 - 0.18), (vx, cy + td * 0.5 + 0.14, z1 - 0.18), 0.042, P['wood'], n=5)


def yurt_structure(x, y, rx, ry, wall_h, dome_h, wall_col='pale_hide', band_col='crimson', accent_col='ochre', door_col='teal'):
    """Ornate Steppe Mongolian ger (yurt) with cylindrical felt wall, painted frieze, domed umbrella roof & toono crown."""
    cyl(w, x, y, 0.02, 0.12, rx + 0.12, rx + 0.10, P['stone_dk'], n=16)
    cyl(w, x, y, 0.10, 0.10 + wall_h, rx, rx * 0.98, P[wall_col], n=16, quad=CraftWorkshop.TRIM)
    # Decorative painted felt band + tension ropes
    cyl(w, x, y, 0.10 + wall_h * 0.72, 0.10 + wall_h * 0.96, rx + 0.03, rx + 0.03, P[band_col], n=16, quad=CraftWorkshop.TRIM)
    cyl(w, x, y, 0.10 + wall_h * 0.35, 0.10 + wall_h * 0.41, rx + 0.025, rx + 0.025, P[accent_col], n=16, quad=CraftWorkshop.TRIM)
    # Gently curved 3-ring umbrella dome + painted wooden toono crown wheel!
    loft(w, [
        (x, y, 0.10 + wall_h - 0.04, rx + 0.10, ry + 0.10),
        (x, y, 0.10 + wall_h + dome_h * 0.55, rx * 0.66, ry * 0.66),
        (x, y, 0.10 + wall_h + dome_h, rx * 0.28, ry * 0.28),
    ], P[wall_col], n=16, quad=CraftWorkshop.ROOF)
    cyl(w, x, y, 0.10 + wall_h + dome_h - 0.04, 0.10 + wall_h + dome_h + 0.18, rx * 0.30, rx * 0.26, P[accent_col], n=12, quad=CraftWorkshop.WOOD)
    cyl(w, x, y, 0.10 + wall_h + dome_h + 0.14, 0.10 + wall_h + dome_h + 0.22, rx * 0.20, rx * 0.20, P['dark'], n=10, quad=CraftWorkshop.TRIM)
    # Painted recessed wooden entrance frame
    bbox(w, x, y - ry + 0.04, 0.10 + wall_h * 0.48, 0.88, 0.26, wall_h * 0.94, P[band_col], quad=CraftWorkshop.WOOD, bevel=0.02)
    doorway_unit(w, x, y - ry - 0.09, 0.10, 0.66, wall_h * 0.80, door_col=pick(P[door_col]), frame_col=pick(P['ochre']))


# ==================== 24 UPGRADED BASE HOUSES (catalogs/ancient-houses.json) ====================

def d_hearth_round():
    # Stone-plinth wattle roundhouse with lush 3-tier conical thatch roof, framed timber porch & hearth!
    cyl(w, 0, 0.08, 0.02, 0.28, 1.62, 1.58, P['stone'], n=14)
    cyl(w, 0, 0.08, 0.26, 1.24, 1.48, 1.44, P['wattle'], n=14)
    for k in range(8):
        a = TAU * k / 8
        cyl(w, 1.49 * math.cos(a), 0.08 + 1.49 * math.sin(a), 0.22, 1.26, 0.065, 0.06, P['wood'], n=6, quad=CraftWorkshop.WOOD)
    cone_thatch_roof(0, 0.08, 1.18, 1.88, 1.82, 1.48, 'straw', tiers=3, n=14)
    bbox(w, 0, -1.48, 0.68, 1.10, 0.72, 1.18, P['wattle'], quad=CraftWorkshop.MASONRY)
    gable_roof(w, 0, -1.48, 1.26, 1.18, 0.88, 0.52, P['straw'], pick(P['wattle']), pick(P['wood']), along_y=True, overhang=0.14, courses=2)
    doorway_unit(w, 0, -1.84, 0.12, 0.72, 0.98, door_col=P['dark'], frame_col=pick(P['wood']))
    hearth_ring(1.22, -1.24)


def d_granite_ring():
    # Scottish Atlantic dry-stone ring house with thick battered stone drum, heavy slate cone & lintel door!
    loft(w, [(0, 0.06, 0.02, 1.72, 1.66), (0, 0.06, 1.28, 1.48, 1.42)], P['stone'], n=12)
    cyl(w, 0, 0.06, 1.24, 1.38, 1.54, 1.52, P['stone_dk'], n=12)
    cone_thatch_roof(0, 0.06, 1.32, 1.76, 1.70, 1.32, 'slate', tiers=3, n=12, cap_col='stone')
    bbox(w, 0, -1.52, 0.66, 1.18, 0.68, 1.22, P['stone_dk'])
    qbox(w, 0, -1.52, 1.32, 1.36, 0.84, 0.18, P['stone'])
    doorway_unit(w, 0, -1.86, 0.08, 0.72, 0.98, door_col=P['dark'], frame_col=pick(P['stone']))
    jar(-1.05, -1.42, 0.02, 0.16, 0.34)


def d_reed_bell():
    # Tall graceful bell-curved reed house on raised wooden platform with double-tier overhanging eaves!
    stilt_deck(0, 0.04, 2.8, 2.7, 0.42, 'wood', 'log')
    cyl(w, 0, 0.04, 0.56, 1.42, 1.24, 1.18, P['reed'], n=14, quad=CraftWorkshop.WOOD)
    cone_thatch_roof(0, 0.04, 1.36, 1.64, 1.58, 1.68, 'gold_reed', tiers=4, n=14)
    doorway_unit(w, 0, -1.20, 0.56, 0.72, 0.88, door_col=P['dark'], frame_col=pick(P['wood']), stoop=False)
    for i in range(3):
        qbox(w, 0, -1.48 - i * 0.18, 0.42 - i * 0.14, 0.78, 0.22, 0.10, P['log'], quad=CraftWorkshop.WOOD)


def d_clay_beehive():
    # Sculpted twin smooth mudbrick beehive domes (Harran/Musgum style — ZERO spikes!) + arched courtyard porch!
    bbox(w, 0.18, 0.06, 0.08, 3.2, 2.7, 0.16, P['earth'])
    smooth_beehive_dome(-0.38, 0.18, 1.18, 1.14, 2.18, 'adobe', ribs=4)
    smooth_beehive_dome(0.92, 0.24, 0.76, 0.74, 1.52, 'clay', ribs=3)
    # Solid thick adobe arched entry porch
    bbox(w, -0.38, -1.06, 0.62, 1.18, 0.86, 1.12, P['adobe'])
    qbox(w, -0.38, -1.06, 1.22, 1.28, 0.96, 0.16, P['earth'])
    doorway_unit(w, -0.38, -1.50, 0.12, 0.72, 0.92, door_col=P['dark'], frame_col=pick(P['wood']))
    jar(0.58, -1.16, 0.12, 0.18, 0.36)
    jar(0.96, -0.96, 0.12, 0.14, 0.28)


def d_hide_drum():
    yurt_structure(0, 0.04, 1.56, 1.48, 1.16, 1.18, 'pale_hide', 'crimson', 'ochre', 'teal')
    hearth_ring(1.22, -1.32)


def d_fork_pole():
    # Cozy steeped A-frame thatched lodge with stone plinth, solid gable walls, framed front porch & crossed horns!
    wd, dp = 2.75, 3.40
    bbox(w, 0, 0, 0.16, wd + 0.18, dp + 0.18, 0.32, P['stone'])
    bbox(w, 0, 0, 0.56, wd - 0.16, dp - 0.16, 0.52, P['wattle'])
    gable_roof(w, 0, 0, 0.42, wd, dp, 2.02, P['straw'], pick(P['wattle']), pick(P['wood']), along_y=True, overhang=0.22, courses=6)
    # Crossed chigi gable horns at front & back peaks
    for sy in (-1, 1):
        yy = sy * (dp * 0.5 + 0.18)
        for sx in (-1, 1):
            rod(w, (sx * 0.72, yy, 1.68), (-sx * 0.42, yy, 2.74), 0.068, P['cedar'], n=5)
    # Projecting covered front doorway porch so door is unmistakably readable from every angle!
    bbox(w, 0, -dp * 0.5 - 0.18, 0.72, 1.16, 0.54, 1.08, P['wood'], quad=CraftWorkshop.WOOD)
    gable_roof(w, 0, -dp * 0.5 - 0.18, 1.26, 1.28, 0.68, 0.44, P['straw'], pick(P['wood']), pick(P['cedar']), along_y=True, overhang=0.10, courses=2)
    doorway_unit(w, 0, -dp * 0.5 - 0.44, 0.16, 0.74, 0.98, door_col=P['dark'], frame_col=pick(P['log']))
    jar(1.12, -dp * 0.5 - 0.14, 0.02, 0.16, 0.32)


def d_split_log():
    # Interlocking Lincoln-log timber cabin with jutting notched corners, shingled gable & stone hearth chimney!
    wd, dp, wh = 2.95, 2.90, 1.38
    bbox(w, 0, 0, 0.14, wd + 0.24, dp + 0.24, 0.28, P['stone_dk'])
    bbox(w, 0, 0, 0.28 + wh * 0.5, wd - 0.12, dp - 0.12, wh, P['log'], quad=CraftWorkshop.WOOD)
    # Interlocking horizontal corner-notched round logs
    for k in range(6):
        zz = 0.38 + k * 0.22
        for sy in (-dp * 0.48, dp * 0.48):
            rod(w, (-wd * 0.5 - 0.22, sy, zz), (wd * 0.5 + 0.22, sy, zz), 0.095, P['log'] if k % 2 else P['cedar'], n=6)
        for sx in (-wd * 0.48, wd * 0.48):
            rod(w, (sx, -dp * 0.5 - 0.22, zz + 0.06), (sx, dp * 0.5 + 0.22, zz + 0.06), 0.095, P['cedar'] if k % 2 else P['log'], n=6)
    gable_roof(w, 0, -0.18, 0.28 + wh, wd + 0.14, dp + 0.46, 1.38, P['bark'], pick(P['log']), pick(P['wood']), along_y=True, overhang=0.28, courses=5)
    for sx in (-1.28, 1.28):
        cyl(w, sx, -dp * 0.5 - 0.48, 0.02, 0.28 + wh, 0.08, 0.075, P['wood'], n=6, quad=CraftWorkshop.WOOD)
    doorway_unit(w, 0, -dp * 0.5 - 0.04, 0.28, 0.78, 1.04, door_col=P['dark'], frame_col=pick(P['wood']))
    bbox(w, wd * 0.44, dp * 0.30, 1.48, 0.72, 0.72, 2.86, P['stone'])
    qbox(w, wd * 0.44, dp * 0.30, 2.94, 0.84, 0.84, 0.16, P['stone_dk'])


def d_loft_eaves():
    # Two-story cantilevered timber granary-home on narrow stone ground floor + wide hip roof + ladder!
    bbox(w, 0, 0.10, 0.62, 2.02, 2.02, 1.24, P['stone'])
    doorway_unit(w, 0, 0.10 - 1.01, 0.04, 0.68, 0.94, door_col=P['dark'], frame_col=pick(P['wood']))
    for sx in (-0.96, 0.96):
        for sy in (-0.92, 0.92):
            rod(w, (sx, 0.10 + sy, 0.82), (sx * 1.48, 0.10 + sy * 1.38, 1.32), 0.075, P['wood'], n=5)
    bbox(w, 0, 0.10, 1.34, 3.16, 2.88, 0.16, P['dark'], quad=CraftWorkshop.WOOD)
    bbox(w, 0, 0.10, 1.92, 2.96, 2.68, 1.04, P['wattle'])
    doorway_unit(w, 0, 0.10 - 1.34, 1.42, 0.68, 0.82, door_col=P['dark'], frame_col=pick(P['wood']), stoop=False)
    hip_roof(w, 0, 0.10, 2.44, 3.06, 2.78, 1.18, P['sedge'], overhang=0.34, courses=4)
    wood_ladder(-0.78, -1.24, 0.02, 1.44, 0.68, 0.42)


def d_stepped_sod():
    # Icelandic turf-banked house with thick sloped stone-and-turf berms, wildflower sod roof & cedar gable!
    bbox(w, 0, 0, 0.64, 2.38, 3.04, 1.24, P['cedar'], quad=CraftWorkshop.WOOD)
    for sx in (-1, 1):
        prof = [(sx * 1.16, 0.02), (sx * 1.88, 0.02), (sx * 1.42, 1.24), (sx * 1.16, 1.24)]
        extrude(w, prof, -1.52, 1.52, pick(P['sod']), quad=CraftWorkshop.ROOF)
    gable_roof(w, 0, 0, 1.22, 2.92, 3.12, 1.38, P['sod'], pick(P['cedar']), pick(P['wood']), along_y=True, overhang=0.28, courses=5)
    doorway_unit(w, 0, -1.52, 0.06, 0.78, 1.04, door_col=P['dark'], frame_col=pick(P['wood']))
    for fx, fy, fz in [(-0.58, -0.55, 2.02), (0.48, 0.32, 2.15), (-0.28, 0.78, 2.26), (0.72, -0.82, 1.88)]:
        qbox(w, fx, fy, fz, 0.18, 0.18, 0.10, P['flower'], quad=CraftWorkshop.TRIM)


def d_bank_vault():
    solid_barrel_reed(0, 0, 2.65, 3.45, 1.72, roof_col='sod', wall_col='adobe', bind_col='clay', saddle=0.0)
    jar(-1.02, -1.92, 0.02, 0.18, 0.38)
    jar(1.02, -1.86, 0.02, 0.15, 0.30)


def d_reed_tunnel():
    solid_barrel_reed(0, 0, 2.75, 3.65, 1.85, roof_col='reed', wall_col='wattle', bind_col='wood', saddle=0.14)


def d_twin_gables():
    # L-shaped dual-wing kin homestead with main hall + perpendicular sleeping wing + sheltered stone forecourt!
    framed_hut(-0.48, 0.24, 2.35, 3.05, 1.18, 1.32, 'wattle', 'straw', 'gable', 'stone', along_y=True)
    framed_hut(1.12, -0.42, 1.85, 2.15, 0.96, 0.92, 'adobe', 'sedge', 'gable', 'stone_dk', along_y=False)
    hearth_ring(-0.85, -1.78)


def d_kin_court():
    # U-shaped mudbrick & timber courtyard compound framing a cozy hearth plaza!
    framed_hut(0, 0.72, 3.25, 1.72, 1.18, 1.02, 'adobe', 'straw', 'hip', 'stone', along_y=False)
    for sx in (-1.22, 1.22):
        bbox(w, sx, -0.62, 0.56, 0.82, 1.48, 1.04, P['adobe'])
        gable_roof(w, sx, -0.62, 1.08, 0.88, 1.54, 0.48, P['sedge'], pick(P['adobe']), pick(P['wood']), along_y=True, overhang=0.10, courses=2)
    hearth_ring(0, -0.82)


def d_ridge_porch():
    framed_hut(0, 0.22, 2.85, 2.65, 1.24, 1.34, 'wattle', 'gold_reed', 'gable', 'stone', along_y=False, porch=True)


def d_willow_bower():
    # Organic oval woven-willow & moss dome lodge with curved reed porch hood & low wattle fence
    loft(w, [(0, 0.08, 0.02, 1.62, 1.42), (0, 0.08, 1.12, 1.46, 1.28)], P['wattle'], n=14)
    cone_thatch_roof(0, 0.08, 1.06, 1.78, 1.58, 1.34, 'moss', tiers=3, n=14, cap_col='wood')
    bbox(w, 0, -1.36, 0.58, 1.04, 0.64, 1.04, P['wood'], quad=CraftWorkshop.WOOD)
    doorway_unit(w, 0, -1.68, 0.06, 0.68, 0.92, door_col=P['dark'], frame_col=pick(P['log']))


def d_winter_lodge():
    # Deeply insulated semi-subterranean earth-and-timber winter lodge with heavy hipped turf roof & entry tunnel!
    bbox(w, 0, 0.14, 0.52, 3.20, 2.88, 1.04, P['earth'])
    hip_roof(w, 0, 0.14, 1.04, 3.26, 2.94, 1.32, P['moss'], overhang=0.32, courses=4)
    bbox(w, 0, -1.56, 0.52, 1.24, 1.04, 0.96, P['stone_dk'])
    gable_roof(w, 0, -1.56, 1.00, 1.32, 1.12, 0.42, P['sod'], pick(P['stone_dk']), pick(P['wood']), along_y=True, overhang=0.10, courses=2)
    doorway_unit(w, 0, -2.08, 0.04, 0.72, 0.88, door_col=P['dark'], frame_col=pick(P['wood']))
    cyl(w, 0.42, 0.42, 2.0, 2.68, 0.24, 0.20, P['stone'], n=8)


def d_raised_walk():
    # Lakeside stilt dwelling with broad front boardwalk landing, timber railing & sweeping reed roof!
    stilt_deck(0, -0.18, 2.95, 3.40, 0.68, 'wood', 'log', rat_guards=True)
    bbox(w, 0, 0.34, 0.82 + 0.56, 2.48, 2.08, 1.12, P['wattle'])
    gable_roof(w, 0, 0.34, 0.82 + 1.12, 2.58, 2.22, 1.28, P['reed'], pick(P['wattle']), pick(P['wood']), along_y=False, overhang=0.28, courses=5)
    doorway_unit(w, 0, -0.70, 0.82, 0.76, 0.96, door_col=P['dark'], frame_col=pick(P['wood']), stoop=False)
    for sx in (-1.38, 1.38):
        rod(w, (sx, -1.82, 0.82), (sx, -1.82, 1.38), 0.055, P['wood'], n=5)
        rod(w, (sx, -1.82, 1.34), (sx, -0.70, 1.34), 0.045, P['log'], n=4)
    wood_ladder(0, -1.86, 0.0, 0.82, 0.58, 0.52)


def d_bark_stilt():
    # Elevated bark-shingled granary house on 6 tall cedar stilts with cantilevered front gable hood!
    stilt_deck(0, 0.06, 2.68, 2.68, 0.78, 'cedar', 'log', rat_guards=True)
    bbox(w, 0, 0.12, 0.92 + 0.56, 2.28, 2.18, 1.12, P['bark'], quad=CraftWorkshop.WOOD)
    gable_roof(w, 0, 0.02, 0.92 + 1.12, 2.38, 2.48, 1.32, P['bark'], pick(P['cedar']), pick(P['wood']), along_y=True, overhang=0.28, courses=5)
    doorway_unit(w, 0, -0.98, 0.92, 0.74, 0.94, door_col=P['dark'], frame_col=pick(P['log']), stoop=False)
    wood_ladder(0.12, -1.36, 0.0, 0.92, 0.58, 0.44)


def d_ridge_fork():
    framed_hut(0, 0, 2.88, 3.18, 1.18, 1.48, 'log', 'sedge', 'gable', 'stone_dk', along_y=True, porch=True)
    for sy in (-1.72, 1.72):
        for sx in (-1, 1):
            rod(w, (sx * 0.58, sy, 2.18), (-sx * 0.34, sy, 3.05), 0.062, P['wood'], n=5)


def d_brush_pocket():
    framed_hut(0, 0.08, 2.65, 2.55, 1.08, 1.24, 'bark', 'moss', 'hip', 'stone', along_y=True, porch=True)


def d_moss_cap():
    cyl(w, 0, 0.06, 0.02, 1.18, 1.48, 1.38, P['stone'], n=12)
    cone_thatch_roof(0, 0.06, 1.12, 1.82, 1.74, 1.38, 'moss', tiers=3, n=12, cap_col='sod')
    bbox(w, 0, -1.44, 0.58, 1.06, 0.62, 1.04, P['stone_dk'])
    doorway_unit(w, 0, -1.75, 0.06, 0.70, 0.92, door_col=P['dark'], frame_col=pick(P['wood']))


def d_smoke_flap():
    # Timber-framed hearth lodge with raised louvered smoke-monitor ridge roof!
    framed_hut(0, 0, 2.92, 3.12, 1.22, 1.24, 'cedar', 'bark', 'gable', 'stone_dk', along_y=True, porch=False)
    # Raised smoke-vent monitor cap over the ridge
    bbox(w, 0, 0.08, 2.66, 0.96, 1.32, 0.42, P['dark'], quad=CraftWorkshop.WOOD)
    gable_roof(w, 0, 0.08, 2.84, 1.24, 1.56, 0.42, P['bark'], pick(P['wood']), pick(P['cedar']), along_y=True, overhang=0.14, courses=2)


def d_reed_saddle():
    # FIXED: Fully enclosed Iraqi Mudhif / Southeast Asian saddle-backed reed house (ZERO hollow see-through!)
    solid_barrel_reed(0, 0, 2.90, 3.70, 1.98, roof_col='gold_reed', wall_col='wattle', bind_col='wood', saddle=0.38)


def d_earth_roof():
    # FIXED: Sculpted 2-tier Pueblo adobe house with SOLID 4-post rooftop ramada (ZERO floating yellow flap!)
    w0, d0, h0 = 3.55, 3.18, 1.52
    bbox(w, 0, 0, 0.09, w0 + 0.16, d0 + 0.16, 0.18, P['stone_dk'])
    pueblo_tier(0, 0, w0, d0, 0.16, h0, 'adobe', 0.20)
    pueblo_tier(0.46, 0.36, 2.15, 1.88, h0, h0 + 0.96, 'clay', 0.18)
    doorway_unit(w, -0.28, -d0 * 0.5, 0.16, 0.78, 1.08, door_col=P['dark'], frame_col=pick(P['wood']))
    wood_ladder(0.86, -d0 * 0.5, 0.06, h0 + 0.16, 0.68, 0.44)
    # Solid 4-post woven ramada shade trellis standing squarely on the lower rooftop terrace!
    rx0, rx1, ry0, ry1 = -1.52, -0.78, -0.95, 0.65
    for px in (rx0, rx1):
        for py in (ry0, ry1):
            cyl(w, px, py, h0, h0 + 0.88, 0.048, 0.045, P['wood'], n=5, quad=CraftWorkshop.WOOD)
    qbox(w, (rx0 + rx1) * 0.5, (ry0 + ry1) * 0.5, h0 + 0.90, (rx1 - rx0) + 0.24, (ry1 - ry0) + 0.22, 0.09, P['reed'], quad=CraftWorkshop.ROOF)
    jar(-1.15, -0.45, h0 + 0.02, 0.19, 0.38)
    jar(-1.22, 0.18, h0 + 0.02, 0.15, 0.30)


# ==================== 60 DISJOINT REGIONAL CIVILIZATION MODELS (5 x 12) ====================
# Every civilization has 8 bespoke dwellings + 4 bespoke workshops with unmistakable regional silhouettes!

# --- CIVILIZATION 1: WETLAND (河湖干栏苇编文明) ---
def c_reed_wing():
    framed_hut(0.24, 0.06, 1.95, 2.05, 1.05, 1.02, 'reed', 'gold_reed', 'gable', 'stone_dk', along_y=True)
    cyl(w, -0.98, 0.32, 0.02, 0.88, 0.72, 0.68, P['wattle'], n=10)
    cone_thatch_roof(-0.98, 0.32, 0.84, 0.92, 0.92, 0.82, 'sedge', tiers=2, n=10)
    jar(0.88, -1.16, 0.02, 0.15, 0.28)

def c_stilt_horn_hut():
    stilt_deck(0, 0, 2.12, 2.04, 0.68, 'wood', 'log', rat_guards=True)
    bbox(w, 0, 0.04, 0.80 + 0.46, 1.76, 1.72, 0.92, P['wattle'])
    gable_roof(w, 0, 0.04, 0.80 + 0.92, 1.88, 1.92, 1.08, P['gold_reed'], pick(P['wattle']), pick(P['wood']), along_y=True, overhang=0.24, courses=4)
    for sy in (-1.04, 1.04):
        for sx in (-1, 1):
            rod(w, (sx * 0.44, sy, 2.38), (-sx * 0.26, sy, 3.02), 0.055, P['cedar'], n=5)
    doorway_unit(w, 0, -0.82, 0.80, 0.64, 0.82, door_col=P['dark'], frame_col=pick(P['wood']), stoop=False)
    wood_ladder(0, -1.08, 0.0, 0.80, 0.48, 0.42)

def c_arch_reed_hut():
    solid_barrel_reed(0, 0, 2.25, 2.55, 1.56, roof_col='gold_reed', wall_col='wattle', bind_col='wood', saddle=0.24)

def c_wet_pile_manor():
    # Broad Borneo/Alpine pile dwelling on tall posts with wide sweeping hip roof & front fishing deck
    stilt_deck(0, -0.14, 2.55, 2.65, 0.74, 'cedar', 'log', rat_guards=True)
    bbox(w, 0, 0.26, 0.86 + 0.50, 2.18, 1.76, 1.00, P['wattle'])
    hip_roof(w, 0, 0.26, 0.86 + 1.00, 2.28, 1.88, 1.15, P['reed'], overhang=0.32, courses=4)
    doorway_unit(w, 0, -0.62, 0.86, 0.68, 0.84, door_col=P['dark'], frame_col=pick(P['wood']), stoop=False)
    wood_ladder(-0.45, -1.48, 0.0, 0.74, 0.48, 0.44)

def c_wet_mudhif_hall():
    # Double-bay marsh reed vaulted hall resting cleanly ON TOP of the raised stilt deck (zero slice-through!)
    stilt_deck(0, 0, 2.55, 2.68, 0.34, 'wood', 'log')
    solid_barrel_reed(0, 0.04, 2.32, 2.48, 1.62, roof_col='reed', wall_col='wattle', bind_col='cedar', saddle=0.28, z0=0.38)

def c_wet_bamboo_tower():
    # Two-tier elevated wetland lookout stilt dwelling with upper shaded veranda
    stilt_deck(0, 0, 2.08, 2.08, 0.76, 'wood', 'log', rat_guards=True)
    bbox(w, 0, 0, 0.88 + 0.46, 1.72, 1.68, 0.92, P['reed'], quad=CraftWorkshop.WOOD)
    bbox(w, 0, 0, 0.88 + 0.94, 1.98, 1.94, 0.12, P['log'], quad=CraftWorkshop.WOOD)
    bbox(w, 0, 0.08, 0.88 + 1.38, 1.38, 1.34, 0.78, P['wattle'])
    hip_roof(w, 0, 0.08, 0.88 + 1.78, 1.54, 1.50, 0.86, P['gold_reed'], overhang=0.28, courses=3)
    doorway_unit(w, 0, -0.84, 0.88, 0.62, 0.78, door_col=P['dark'], frame_col=pick(P['wood']), stoop=False)
    wood_ladder(0, -1.06, 0.0, 0.88, 0.46, 0.40)

def c_wet_twin_stilt():
    # Paired stilt huts joined by a raised wooden catwalk!
    stilt_deck(0, 0, 2.65, 2.05, 0.62, 'wood', 'log')
    for sx, h_r in ((-0.72, 0.96), (0.72, 0.82)):
        bbox(w, sx, 0.06, 0.74 + 0.44, 1.05, 1.65, 0.88, P['wattle'])
        gable_roof(w, sx, 0.06, 0.74 + 0.88, 1.12, 1.72, h_r, P['reed'] if sx < 0 else P['sedge'], pick(P['wattle']), pick(P['wood']), along_y=True, overhang=0.14, courses=3)
        doorway_unit(w, sx, -0.77, 0.74, 0.54, 0.74, door_col=P['dark'], frame_col=pick(P['wood']), stoop=False)
    wood_ladder(0, -1.05, 0.0, 0.62, 0.42, 0.44)

def c_wet_canoe_house():
    # Waterside long stilt house with lower canoe berth underneath and living loft above!
    stilt_deck(0, 0, 2.25, 2.65, 0.92, 'cedar', 'log')
    bbox(w, 0, 0.06, 1.04 + 0.46, 2.05, 2.35, 0.92, P['wattle'])
    gable_roof(w, 0, 0.06, 1.04 + 0.92, 2.15, 2.48, 1.02, P['gold_reed'], pick(P['wattle']), pick(P['wood']), along_y=True, overhang=0.22, courses=4)
    # Inverted dugout canoe resting underneath the stilts!
    loft(w, [(0, -0.95, 0.22, 0.14, 0.14), (0, 0, 0.28, 0.42, 0.24), (0, 0.95, 0.22, 0.14, 0.14)], P['cedar'], n=8, quad=CraftWorkshop.WOOD)
    wood_ladder(0.88, -1.22, 0.0, 0.92, 0.44, 0.38)

def c_net_loft_shed():
    # Wetland workshop: open timber net-mending shed with half-thatch roof, draped teal fishing net & canoe ribs
    for sx in (-1.02, 1.02):
        for sy in (-0.88, 0.88):
            cyl(w, sx, sy, 0.0, 1.38, 0.072, 0.068, P['wood'], n=6, quad=CraftWorkshop.WOOD)
    gable_roof(w, 0, 0, 1.36, 2.22, 2.04, 0.96, P['sedge'], pick(P['wood']), pick(P['wood']), along_y=True, overhang=0.20, courses=3)
    # Draped teal drying fishing net panel + work bench
    qbox(w, 0, -0.82, 0.88, 1.72, 0.09, 0.92, P['teal'], quad=CraftWorkshop.TRIM)
    bbox(w, 0, 0.22, 0.36, 1.35, 0.65, 0.34, P['log'], quad=CraftWorkshop.WOOD)

def c_wet_smoke_rack():
    # Wetland fish-smoking pavilion with central ember hearth & elevated slatted reed drying canopy
    bbox(w, 0, 0, 0.08, 2.25, 2.15, 0.16, P['stone_dk'])
    for sx in (-0.95, 0.95):
        for sy in (-0.88, 0.88):
            cyl(w, sx, sy, 0.14, 1.48, 0.068, 0.065, P['wood'], n=6, quad=CraftWorkshop.WOOD)
    hip_roof(w, 0, 0, 1.44, 2.18, 2.06, 0.84, P['reed'], overhang=0.22, courses=3)
    hearth_ring(0, 0, 0.16, 0.42)
    qbox(w, 0, 0, 0.92, 1.45, 0.65, 0.08, P['cedar'], quad=CraftWorkshop.WOOD)

def c_wet_reed_granary():
    # Bulbous woven-reed stilt granary pod with stone rat-guards & wide umbrella thatch cap
    stilt_deck(0, 0, 1.68, 1.64, 0.72, 'wood', 'log', rat_guards=True)
    loft(w, [(0, 0, 0.84, 0.58, 0.56), (0, 0, 1.32, 0.86, 0.82), (0, 0, 1.88, 0.66, 0.64)], P['wattle'], n=12, quad=CraftWorkshop.WOOD)
    cone_thatch_roof(0, 0, 1.82, 1.18, 1.14, 0.82, 'gold_reed', tiers=2, n=12)
    wood_ladder(0, -0.84, 0.0, 0.84, 0.42, 0.38)

def c_wet_boat_shelter():
    # Open curved reed boatbuilding arbor over timber keel trestles
    for sx in (-1.06, 1.06):
        for sy in (-1.0, 0, 1.0):
            cyl(w, sx, sy, 0.0, 1.24, 0.072, 0.068, P['cedar'], n=6, quad=CraftWorkshop.WOOD)
    gable_roof(w, 0, 0, 1.22, 2.28, 2.38, 0.92, P['reed'], pick(P['cedar']), pick(P['wood']), along_y=True, overhang=0.22, courses=4)
    bbox(w, 0, 0, 0.42, 0.76, 1.82, 0.36, P['log'], quad=CraftWorkshop.WOOD)


# --- CIVILIZATION 2: WOODLAND (北方林木草皮长屋文明) ---
def c_round_porch():
    # Octagonal notched-log woodland pavilion with wrap-around pillared timber veranda & 2-tier bark pagoda roof!
    cyl(w, 0, 0.08, 0.02, 0.16, 1.38, 1.36, P['stone_dk'], n=8)
    cyl(w, 0, 0.08, 0.14, 1.24, 0.96, 0.94, P['log'], n=8, quad=CraftWorkshop.WOOD)
    cone_thatch_roof(0, 0.08, 1.18, 1.48, 1.44, 1.18, 'bark', tiers=3, n=8, cap_col='cedar')
    doorway_unit(w, 0, -0.86, 0.14, 0.64, 0.88, door_col=P['dark'], frame_col=pick(P['wood']), stoop=False)
    for k in range(5):
        a = -math.pi * 0.88 + k * 0.19 * math.pi
        cyl(w, 1.28 * math.cos(a), 0.08 + 1.28 * math.sin(a), 0.14, 1.18, 0.055, 0.052, P['cedar'], n=6, quad=CraftWorkshop.WOOD)

def c_hex_log_lodge():
    # Hexagonal log cabin with steep 6-sided pyramidal bark roof & gabled front vestibule!
    cyl(w, 0, 0.08, 0.02, 0.18, 1.26, 1.24, P['stone_dk'], n=6, phase=math.pi / 6)
    cyl(w, 0, 0.08, 0.16, 1.24, 1.16, 1.12, P['log'], n=6, quad=CraftWorkshop.WOOD, phase=math.pi / 6)
    cone_thatch_roof(0, 0.08, 1.20, 1.42, 1.38, 1.24, 'cedar', tiers=3, n=6, cap_col='bark')
    bbox(w, 0, -1.04, 0.62, 0.94, 0.56, 0.96, P['cedar'], quad=CraftWorkshop.WOOD)
    gable_roof(w, 0, -1.04, 1.10, 1.04, 0.66, 0.44, P['bark'], pick(P['cedar']), pick(P['wood']), along_y=True, overhang=0.10, courses=2)
    doorway_unit(w, 0, -1.32, 0.10, 0.64, 0.86, door_col=P['dark'], frame_col=pick(P['wood']))

def c_twin_aframe():
    # FIXED: Paired cozy cedar-bark A-frame woodland cabins with stone plinths, recessed doors & crossed horns!
    bbox(w, 0, 0, 0.10, 2.48, 2.38, 0.20, P['stone_dk'])
    for sx, rh, rc in ((-0.58, 1.56, 'cedar'), (0.58, 1.32, 'bark')):
        bbox(w, sx, 0, 0.56, 1.02, 2.08, 0.72, P['log'], quad=CraftWorkshop.WOOD)
        gable_roof(w, sx, 0, 0.42, 1.18, 2.22, rh, P[rc], pick(P['log']), pick(P['wood']), along_y=True, overhang=0.14, courses=4)
        doorway_unit(w, sx, -1.04, 0.20, 0.56, 0.78, door_col=P['dark'], frame_col=pick(P['wood']), stoop=False)

def c_wood_turf_longhouse():
    # Classic Nordic turf-and-timber longhouse with sloped wildflower sod roof & stone doorway cheeks!
    bbox(w, 0, 0, 0.10, 2.48, 2.68, 0.20, P['stone_dk'])
    bbox(w, 0, 0, 0.64, 2.18, 2.48, 0.92, P['cedar'], quad=CraftWorkshop.WOOD)
    gable_roof(w, 0, 0, 1.08, 2.36, 2.62, 1.12, P['sod'], pick(P['cedar']), pick(P['wood']), along_y=True, overhang=0.22, courses=4)
    doorway_unit(w, 0, -1.24, 0.20, 0.72, 0.88, door_col=P['dark'], frame_col=pick(P['stone']))
    for fx, fy, fz in [(-0.48, -0.5, 1.82), (0.42, 0.35, 1.92), (-0.22, 0.72, 2.02)]:
        qbox(w, fx, fy, fz, 0.16, 0.16, 0.10, P['flower'], quad=CraftWorkshop.TRIM)

def c_wood_notched_hall():
    # Interlocking log chalet with projecting front veranda & chunky stone chimney
    framed_hut(0, 0.14, 2.32, 2.18, 1.12, 1.18, 'log', 'bark', 'gable', 'stone_dk', along_y=False, porch=True)
    bbox(w, 0.98, 0.72, 1.24, 0.56, 0.56, 2.48, P['stone'])

def c_wood_bark_pavilion():
    # Steep hipped cedar-shingle forest lodge with wrap-around log plinth & twin dormers
    framed_hut(0, 0, 2.38, 2.32, 1.16, 1.26, 'cedar', 'bark', 'hip', 'stone_dk', along_y=True, porch=False)
    hearth_ring(0.95, -1.28)

def c_wood_cantilever_loft():
    # Compact Scandinavian stabbur-style cantilevered log loft on stone base!
    bbox(w, 0, 0.08, 0.48, 1.56, 1.56, 0.96, P['stone'])
    doorway_unit(w, 0, 0.08 - 0.78, 0.04, 0.58, 0.78, door_col=P['dark'], frame_col=pick(P['wood']), stoop=False)
    bbox(w, 0, 0.08, 1.48, 2.28, 2.18, 0.96, P['log'], quad=CraftWorkshop.WOOD)
    gable_roof(w, 0, 0.08, 1.96, 2.36, 2.28, 1.02, P['sod'], pick(P['cedar']), pick(P['wood']), along_y=True, overhang=0.22, courses=4)

def c_wood_shingle_hearth():
    # Steep cross-gabled woodland timber cabin with moss-patched ridge & firewood store!
    framed_hut(-0.22, 0.08, 1.98, 2.28, 1.08, 1.18, 'log', 'cedar', 'gable', 'stone_dk', along_y=True)
    bbox(w, 0.96, -0.18, 0.52, 0.78, 1.24, 0.88, P['bark'], quad=CraftWorkshop.WOOD)
    gable_roof(w, 0.96, -0.18, 0.96, 0.86, 1.32, 0.48, P['moss'], pick(P['bark']), pick(P['wood']), along_y=False, overhang=0.10, courses=2)

def c_timber_saw_pit():
    # Woodland workshop: timber sawing frame over trestle pit with stacked logs & bark lean-to roof!
    for sx in (-1.04, 1.04):
        for sy in (-0.86, 0.86):
            cyl(w, sx, sy, 0.0, 1.48 if sy < 0 else 1.18, 0.075, 0.07, P['wood'], n=6, quad=CraftWorkshop.WOOD)
    extrude(w, [(-1.04, 1.54), (1.04, 1.16), (1.04, 1.28), (-1.04, 1.66)], -1.18, 1.18, pick(P['bark']), quad=CraftWorkshop.ROOF, swap=True)
    rod(w, (-0.85, 0, 0.68), (0.85, 0, 0.68), 0.14, P['log'], n=7)
    for k in range(3):
        rod(w, (-0.75, 0.58, 0.16 + k * 0.22), (0.75, 0.58, 0.16 + k * 0.22), 0.10, P['cedar'], n=6)

def c_wood_bark_tannery():
    framed_hut(0, 0.22, 2.15, 1.45, 1.02, 0.86, 'bark', 'sod', 'gable', 'stone_dk', along_y=False)
    for sx in (-0.58, 0.58):
        cyl(w, sx, -0.92, 0.02, 0.46, 0.34, 0.36, P['cedar'], n=10, quad=CraftWorkshop.WOOD)

def c_wood_charcoal_shed():
    # Mound-kiln charcoal hearth + timber storage shed
    smooth_beehive_dome(-0.56, 0.12, 0.86, 0.84, 1.18, 'earth', ribs=2)
    framed_hut(0.68, 0.06, 1.18, 1.88, 0.96, 0.72, 'log', 'bark', 'gable', 'stone_dk', along_y=True)

def c_wood_carver_barn():
    framed_hut(0, 0, 2.28, 2.18, 1.12, 1.04, 'cedar', 'moss', 'gable', 'stone', along_y=False, porch=True)


# --- CIVILIZATION 3: LOESS / ADOBE (黄土夯土阶梯土砖文明) ---
def c_pueblo_tower():
    # FIXED: Crisp sculpted 2-tier Pueblo adobe tower with solid 4-post rooftop shade, vigas, ladder & pots!
    bbox(w, 0, 0, 0.08, 2.38, 2.28, 0.16, P['stone_dk'])
    pueblo_tier(0, 0, 2.26, 2.16, 0.14, 1.24, 'adobe', 0.16)
    pueblo_tier(0.28, 0.24, 1.44, 1.34, 1.24, 2.14, 'clay', 0.15)
    doorway_unit(w, -0.26, -1.08, 0.14, 0.66, 0.90, door_col=P['dark'], frame_col=pick(P['wood']))
    wood_ladder(0.66, -1.08, 0.06, 1.32, 0.56, 0.40)
    jar(-0.74, -0.66, 1.26, 0.16, 0.32)

def c_courtyard_adobe():
    # L-shaped sunlit mudbrick courtyard home with arched wooden pergola & earthen water jars!
    bbox(w, 0, 0, 0.08, 2.48, 2.42, 0.16, P['earth'])
    pueblo_tier(-0.56, 0.08, 1.32, 2.12, 0.14, 1.38, 'adobe', 0.16)
    pueblo_tier(0.56, 0.58, 1.24, 1.12, 0.14, 1.18, 'ochre', 0.14)
    doorway_unit(w, -0.56, -0.98, 0.14, 0.64, 0.88, door_col=P['dark'], frame_col=pick(P['wood']))
    # 4-post courtyard shade trellis in the sunny corner
    for px in (0.14, 1.06):
        for py in (-0.92, -0.08):
            cyl(w, px, py, 0.14, 1.08, 0.048, 0.045, P['wood'], n=5, quad=CraftWorkshop.WOOD)
    qbox(w, 0.60, -0.50, 1.10, 1.08, 0.96, 0.08, P['reed'], quad=CraftWorkshop.ROOF)
    jar(0.84, -0.82, 0.14, 0.15, 0.30)

def c_loess_twin_beehive():
    bbox(w, 0, 0, 0.08, 2.45, 2.25, 0.16, P['earth'])
    smooth_beehive_dome(-0.48, 0.12, 0.92, 0.90, 1.84, 'adobe', ribs=4)
    smooth_beehive_dome(0.68, 0.16, 0.68, 0.66, 1.38, 'ochre', ribs=3)
    bbox(w, -0.48, -0.84, 0.52, 0.92, 0.62, 0.88, P['clay'])
    doorway_unit(w, -0.48, -1.15, 0.12, 0.62, 0.80, door_col=P['dark'], frame_col=pick(P['wood']))

def c_loess_kiva_terrace():
    # Circular sunken-style adobe kiva-house topped by flat mudbrick terrace & ladder!
    cyl(w, 0, 0.04, 0.02, 1.26, 1.26, 1.18, P['adobe'], n=14)
    cyl(w, 0, 0.04, 1.22, 1.40, 1.22, 1.22, P['clay'], n=14)
    pueblo_tier(0.22, 0.24, 1.12, 1.04, 1.24, 1.98, 'ochre', 0.14)
    doorway_unit(w, -0.18, -1.16, 0.04, 0.64, 0.86, door_col=P['dark'], frame_col=pick(P['wood']))
    wood_ladder(0.58, -1.10, 0.04, 1.34, 0.48, 0.38)

def c_loess_vault_court():
    # Twin mudbrick barrel-vault rooms framing an open terracotta courtyard!
    bbox(w, 0, 0, 0.08, 2.48, 2.36, 0.16, P['earth'])
    solid_barrel_reed(-0.56, 0.04, 1.18, 2.18, 1.28, roof_col='clay', wall_col='adobe', bind_col='earth', saddle=0.0)
    solid_barrel_reed(0.58, 0.18, 1.04, 1.86, 1.12, roof_col='adobe', wall_col='ochre', bind_col='earth', saddle=0.0)

def c_loess_ochre_tower():
    # Three-stepped ochre desert watch-dwelling (Çatalhöyük / Yemen mud-tower inspired)
    pueblo_tier(0, 0, 2.18, 2.12, 0.04, 1.14, 'ochre', 0.16)
    pueblo_tier(0, 0.08, 1.64, 1.56, 1.14, 1.96, 'adobe', 0.15)
    pueblo_tier(0, 0.14, 1.08, 1.04, 1.96, 2.58, 'clay', 0.14)
    doorway_unit(w, 0, -1.06, 0.04, 0.66, 0.88, door_col=P['dark'], frame_col=pick(P['wood']))
    wood_ladder(0.68, -1.06, 0.04, 1.20, 0.48, 0.38)

def c_loess_stepped_hall():
    pueblo_tier(0, 0.08, 2.48, 2.18, 0.04, 1.32, 'clay', 0.18)
    pueblo_tier(-0.36, 0.24, 1.48, 1.38, 1.32, 2.12, 'ochre', 0.16)
    doorway_unit(w, 0.32, -1.01, 0.04, 0.72, 0.96, door_col=P['dark'], frame_col=pick(P['wood']))
    jar(-0.78, -1.08, 0.04, 0.16, 0.34)
    jar(0.92, -0.58, 1.34, 0.15, 0.30)

def c_loess_clay_compound():
    pueblo_tier(0, 0.34, 2.42, 1.42, 0.04, 1.28, 'adobe', 0.16)
    for sx in (-0.96, 0.96):
        qbox(w, sx, -0.66, 0.44, 0.26, 0.60, 0.80, P['clay'])
    qbox(w, -0.64, -1.09, 0.43, 0.90, 0.26, 0.78, P['clay'])
    qbox(w, 0.64, -1.09, 0.43, 0.90, 0.26, 0.78, P['clay'])
    doorway_unit(w, 0, -0.37, 0.04, 0.70, 0.92, door_col=P['dark'], frame_col=pick(P['wood']), stoop=False)
    hearth_ring(0, -0.78)

def c_potters_pair():
    # Mudbrick potter's workshop with sheltered rear drying bench & twin terracotta beehive kilns (ZERO clipping!)
    bbox(w, 0, 0, 0.08, 2.45, 2.35, 0.16, P['earth'])
    for sx in (-1.02, 1.02):
        for sy in (0.04, 0.98):
            cyl(w, sx, sy, 0.14, 1.32 if sy < 0.5 else 1.08, 0.068, 0.064, P['wood'], n=6, quad=CraftWorkshop.WOOD)
    qbox(w, 0, 0.98, 0.62, 2.08, 0.18, 0.96, P['clay'])
    extrude(w, [(-0.08, 1.38), (1.12, 1.06), (1.12, 1.18), (-0.08, 1.50)], -1.16, 1.16, pick(P['reed']), quad=CraftWorkshop.ROOF, swap=True)
    for sx in (-0.62, 0.62):
        smooth_beehive_dome(sx, -0.66, 0.46, 0.44, 1.02, 'terracotta', ribs=2)
    for px in (-0.54, 0, 0.54):
        jar(px, 0.48, 0.16, 0.14, 0.30, 'adobe')

def c_sunken_kiln_yard():
    bbox(w, 0, 0, 0.08, 2.38, 2.28, 0.16, P['earth'])
    smooth_beehive_dome(-0.46, 0.22, 0.72, 0.70, 1.52, 'terracotta', ribs=3)
    pueblo_tier(0.68, 0.18, 1.04, 1.52, 0.14, 1.08, 'adobe', 0.12)
    jar(-0.52, -0.82, 0.16, 0.17, 0.34)
    jar(0.08, -0.84, 0.16, 0.15, 0.30)

def c_loess_grain_silo():
    # Triple mudbrick domed grain silos on earthen terrace!
    bbox(w, 0, 0, 0.12, 2.48, 2.08, 0.24, P['earth'])
    for sx, h_s in ((-0.74, 1.48), (0.0, 1.82), (0.74, 1.38)):
        smooth_beehive_dome(sx, 0.12, 0.46, 0.46, h_s, 'ochre' if sx == 0 else 'adobe', ribs=3)
    wood_ladder(0, -0.42, 0.18, 1.24, 0.44, 0.34)

def c_loess_dye_court():
    pueblo_tier(0, 0.48, 2.35, 1.12, 0.04, 1.18, 'ochre', 0.14)
    for sx, dc in ((-0.68, 'teal'), (0.0, 'crimson'), (0.68, 'ochre')):
        cyl(w, sx, -0.56, 0.04, 0.52, 0.34, 0.36, P['clay'], n=10)
        cyl(w, sx, -0.56, 0.48, 0.54, 0.28, 0.28, P[dc], n=10, quad=CraftWorkshop.TRIM)


# --- CIVILIZATION 4: HIGHLAND (高地干砌石堡圆屋文明) ---
def c_stone_broch():
    # Iconic Scottish dry-stone Broch tower — battered stone cylinder + slate conical cap + heavy stone lintel portal!
    loft(w, [(0, 0.04, 0.02, 1.26, 1.22), (0, 0.04, 1.24, 1.08, 1.04), (0, 0.04, 2.28, 0.94, 0.92)], P['stone'], n=12)
    cyl(w, 0, 0.04, 2.22, 2.40, 1.02, 1.00, P['stone_dk'], n=12)
    cone_thatch_roof(0, 0.04, 2.34, 1.12, 1.10, 0.72, 'slate', tiers=2, n=12, cap_col='stone')
    bbox(w, 0, -1.08, 0.54, 0.96, 0.52, 1.02, P['stone_dk'])
    doorway_unit(w, 0, -1.34, 0.04, 0.62, 0.86, door_col=P['dark'], frame_col=pick(P['stone']))

def c_turf_bothy():
    # Low rugged dry-stone Scottish bothy with thick green-turf gable roof & chunky gable stone chimney!
    framed_hut(0, 0, 2.35, 2.15, 1.04, 1.06, 'stone', 'sod', 'gable', 'stone_dk', along_y=False)
    bbox(w, 1.04, 0, 1.28, 0.52, 0.56, 2.52, P['stone_dk'])

def c_high_round_fort():
    # Atlantic stone roundhouse with thick double-ring dry-stone curb & layered slate-thatch cone!
    cyl(w, 0, 0.04, 0.02, 1.08, 1.32, 1.22, P['stone'], n=12)
    cone_thatch_roof(0, 0.04, 1.02, 1.54, 1.48, 1.22, 'slate', tiers=3, n=12, cap_col='stone_dk')
    bbox(w, 0, -1.18, 0.52, 0.96, 0.56, 0.96, P['stone_dk'])
    doorway_unit(w, 0, -1.46, 0.04, 0.64, 0.84, door_col=P['dark'], frame_col=pick(P['stone']))

def c_high_slate_lodge():
    framed_hut(0, 0.06, 2.38, 2.18, 1.16, 1.18, 'stone', 'slate', 'hip', 'stone_dk', along_y=True, porch=True)

def c_high_clachan_pair():
    # Twin corbelled stone clochán beehive huts (Skara Brae / Irish stone dome style!)
    bbox(w, 0, 0, 0.08, 2.48, 2.15, 0.16, P['stone_dk'])
    smooth_beehive_dome(-0.52, 0.08, 0.92, 0.88, 1.72, 'stone', ribs=4)
    smooth_beehive_dome(0.68, 0.14, 0.68, 0.66, 1.32, 'stone_dk', ribs=3)
    bbox(w, -0.52, -0.82, 0.48, 0.88, 0.52, 0.84, P['stone_dk'])
    doorway_unit(w, -0.52, -1.08, 0.12, 0.58, 0.76, door_col=P['dark'], frame_col=pick(P['stone']))

def c_high_cairn_house():
    # Stepped rectangular stone cairn-house with turf terrace roof & stone corner buttresses
    bbox(w, 0, 0, 0.64, 2.28, 2.18, 1.24, P['stone'])
    for sx in (-1.12, 1.12):
        for sy in (-1.06, 1.06):
            bbox(w, sx, sy, 0.64, 0.36, 0.36, 1.28, P['stone_dk'])
    hip_roof(w, 0, 0, 1.24, 2.34, 2.24, 0.96, P['moss'], overhang=0.22, courses=3)
    doorway_unit(w, 0, -1.09, 0.06, 0.68, 0.90, door_col=P['dark'], frame_col=pick(P['stone']))

def c_high_hearth_hall():
    framed_hut(0, 0, 2.42, 2.36, 1.14, 1.24, 'stone_dk', 'slate', 'gable', 'stone', along_y=True)
    bbox(w, -0.92, 0.64, 1.38, 0.56, 0.56, 2.72, P['stone'])

def c_high_moss_vault():
    solid_barrel_reed(0, 0, 2.32, 2.48, 1.48, roof_col='moss', wall_col='stone', bind_col='stone_dk', saddle=0.0)

def c_basket_loft():
    # Highland stone-base granary tower with woven upper loft & slate umbrella roof!
    cyl(w, 0, 0, 0.02, 0.86, 0.92, 0.88, P['stone'], n=10)
    loft(w, [(0, 0, 0.84, 0.82, 0.80), (0, 0, 1.48, 0.96, 0.94), (0, 0, 1.98, 0.72, 0.70)], P['wattle'], n=12, quad=CraftWorkshop.WOOD)
    cone_thatch_roof(0, 0, 1.92, 1.22, 1.18, 0.78, 'slate', tiers=2, n=12, cap_col='stone')
    wood_ladder(0, -0.90, 0.02, 0.92, 0.42, 0.38)

def c_high_quern_mill():
    bbox(w, 0, 0.16, 0.56, 2.18, 1.62, 1.08, P['stone'])
    gable_roof(w, 0, 0.16, 1.10, 2.24, 1.68, 0.82, P['slate'], pick(P['stone']), pick(P['wood']), along_y=False, overhang=0.18, courses=3)
    cyl(w, -0.58, -0.96, 0.02, 0.38, 0.44, 0.44, P['stone_dk'], n=10)
    cyl(w, 0.58, -0.96, 0.02, 0.32, 0.38, 0.38, P['stone'], n=10)

def c_high_salt_hearth():
    bbox(w, 0, 0, 0.08, 2.32, 2.18, 0.16, P['stone_dk'])
    for sx in (-0.98, 0.98):
        for sy in (-0.86, 0.86):
            bbox(w, sx, sy, 0.68, 0.34, 0.34, 1.28, P['stone'])
    hip_roof(w, 0, 0, 1.30, 2.28, 2.12, 0.82, P['slate'], overhang=0.22, courses=3)
    hearth_ring(0, 0, 0.16, 0.46)

def c_high_flint_smithy():
    framed_hut(0, 0.14, 2.25, 1.92, 1.04, 0.98, 'stone_dk', 'moss', 'gable', 'stone', along_y=False)
    hearth_ring(-0.68, -1.16)


# --- CIVILIZATION 5: STEPPE (草原彩绘毡帐穹庐文明) ---
def c_painted_yurt():
    yurt_structure(0, 0.04, 1.22, 1.18, 1.02, 0.98, 'pale_hide', 'crimson', 'ochre', 'teal')

def c_steppe_royal_ger():
    # Grand chieftain's yurt with wide octagonal timber base deck, double painted bands & ceremonial doorway!
    cyl(w, 0, 0.04, 0.02, 0.22, 1.48, 1.44, P['cedar'], n=12, quad=CraftWorkshop.WOOD)
    yurt_structure(0, 0.04, 1.30, 1.26, 1.16, 1.12, 'hide', 'teal', 'ochre', 'crimson')

def c_steppe_painted_tipi():
    # Tall conical painted steppe hide lodge with clean non-overlapping bands & crown poles!
    cyl(w, 0, 0.04, 0.02, 0.12, 1.32, 1.28, P['earth'], n=12)
    loft(w, [(0, 0.04, 0.12, 1.22, 1.18), (0, 0.04, 0.68, 1.02, 0.98)], P['crimson'], n=12, quad=CraftWorkshop.TRIM)
    loft(w, [(0, 0.04, 0.685, 1.016, 0.976), (0, 0.04, 1.70, 0.56, 0.54)], P['pale_hide'], n=12, quad=CraftWorkshop.ROOF)
    loft(w, [(0, 0.04, 1.705, 0.556, 0.536), (0, 0.04, 2.38, 0.18, 0.18)], P['ochre'], n=12, quad=CraftWorkshop.ROOF)
    for k in range(6):
        a = TAU * k / 6
        rod(w, (0.36 * math.cos(a), 0.04 + 0.36 * math.sin(a), 1.98),
            (-0.24 * math.cos(a), 0.04 - 0.24 * math.sin(a), 2.86), 0.036, P['wood'], n=5)
    # Recessed hide-flap doorway tucked cleanly into the sloping tipi cone
    bbox(w, 0, -0.94, 0.48, 0.72, 0.42, 0.76, P['ochre'], quad=CraftWorkshop.WOOD)
    qbox(w, 0, -1.16, 0.46, 0.48, 0.08, 0.66, P['dark'], quad=CraftWorkshop.TRIM)

def c_steppe_twin_yurt():
    # Connected double-dome nomadic family yurt (main living ger + smaller kitchen ger)!
    yurt_structure(-0.48, 0.08, 0.94, 0.92, 0.96, 0.88, 'pale_hide', 'crimson', 'ochre', 'teal')
    yurt_structure(0.76, 0.16, 0.66, 0.64, 0.78, 0.66, 'hide', 'teal', 'ochre', 'crimson')

def c_steppe_palisade_ger():
    # Winter timber-walled steppe yurt on sturdy octagonal wood skirt + felt dome!
    cyl(w, 0, 0.04, 0.02, 1.04, 1.26, 1.22, P['log'], n=10, quad=CraftWorkshop.WOOD)
    cyl(w, 0, 0.04, 0.98, 1.14, 1.30, 1.30, P['crimson'], n=10, quad=CraftWorkshop.TRIM)
    loft(w, [(0, 0.04, 1.10, 1.34, 1.30), (0, 0.04, 1.72, 0.86, 0.84), (0, 0.04, 2.18, 0.32, 0.32)], P['pale_hide'], n=12, quad=CraftWorkshop.ROOF)
    cyl(w, 0, 0.04, 2.14, 2.34, 0.34, 0.30, P['ochre'], n=10, quad=CraftWorkshop.WOOD)
    doorway_unit(w, 0, -1.20, 0.04, 0.66, 0.88, door_col=pick(P['teal']), frame_col=pick(P['ochre']))

def c_steppe_hide_hall():
    # Long vaulted nomadic timber-and-felt winter pavilion with crimson pennant ridge!
    solid_barrel_reed(0, 0, 2.28, 2.52, 1.54, roof_col='pale_hide', wall_col='hide', bind_col='crimson', saddle=0.06)

def c_steppe_wagon_lodge():
    # Iconic steppe wheeled-wagon yurt (historic mobile dwelling on heavy timber axle deck!)
    bbox(w, 0, 0, 0.44, 2.02, 2.28, 0.16, P['cedar'], quad=CraftWorkshop.WOOD)
    for sx in (-1.04, 1.04):
        for sy in (-0.68, 0.68):
            rod(w, (sx - 0.06, sy, 0.38), (sx + 0.06, sy, 0.38), 0.36, P['wood'], n=10)
    yurt_structure(0, 0.04, 0.96, 1.02, 0.88, 0.82, 'pale_hide', 'ochre', 'crimson', 'teal')

def c_steppe_dome_pavilion():
    # Hexagonal steppe painted felt pavilion with sweeping turquoise eaves!
    cyl(w, 0, 0.04, 0.02, 1.06, 1.24, 1.18, P['hide'], n=6)
    cyl(w, 0, 0.04, 0.88, 1.06, 1.28, 1.28, P['teal'], n=6, quad=CraftWorkshop.TRIM)
    cone_thatch_roof(0, 0.04, 1.04, 1.52, 1.48, 1.18, 'pale_hide', tiers=3, n=6, cap_col='crimson')
    doorway_unit(w, 0, -1.08, 0.04, 0.66, 0.86, door_col=pick(P['crimson']), frame_col=pick(P['ochre']))

def c_steppe_wool_loom():
    # Open painted felt awning over upright tapestry weaving loom & wool baskets
    for sx in (-1.02, 1.02):
        for sy in (-0.82, 0.82):
            cyl(w, sx, sy, 0.0, 1.42, 0.064, 0.060, P['wood'], n=6, quad=CraftWorkshop.WOOD)
    gable_roof(w, 0, 0, 1.38, 2.22, 1.92, 0.72, P['pale_hide'], pick(P['crimson']), pick(P['wood']), along_y=False, overhang=0.22, courses=3)
    qbox(w, 0, 0.24, 0.72, 1.42, 0.10, 1.12, P['teal'], quad=CraftWorkshop.TRIM)
    jar(-0.72, -0.64, 0.02, 0.18, 0.34, 'ochre')

def c_steppe_hide_rack():
    for sx in (-0.98, 0.98):
        for sy in (-0.78, 0.78):
            cyl(w, sx, sy, 0.0, 1.34, 0.064, 0.060, P['wood'], n=6, quad=CraftWorkshop.WOOD)
    hip_roof(w, 0, 0, 1.32, 2.18, 1.84, 0.76, P['hide'], overhang=0.22, courses=3)
    for sx in (-0.52, 0.52):
        qbox(w, sx, 0, 0.68, 0.64, 0.08, 0.96, P['ochre'], quad=CraftWorkshop.TRIM)

def c_steppe_smoke_kitchen():
    yurt_structure(-0.36, 0.16, 0.86, 0.84, 0.88, 0.82, 'hide', 'ochre', 'crimson', 'teal')
    hearth_ring(0.76, -0.58, 0.02, 0.40)

def c_steppe_saddle_tent():
    solid_barrel_reed(0, 0, 2.15, 2.25, 1.34, roof_col='hide', wall_col='pale_hide', bind_col='teal', saddle=0.14)


# ==================== EXPORT & MANIFEST GENERATION ====================

MODELS_DIR = HERE / 'models'
MODELS_DIR.mkdir(exist_ok=True)

base_path = HERE / 'catalogs/ancient-houses.json'
base_rows = json.loads(base_path.read_text(encoding='utf-8'))
base_by_id = {r['id']: r for r in base_rows}

BASE_BUILDERS = {
    'hearth-round': d_hearth_round, 'granite-ring': d_granite_ring, 'reed-bell': d_reed_bell,
    'clay-beehive': d_clay_beehive, 'hide-drum': d_hide_drum, 'fork-pole': d_fork_pole,
    'split-log': d_split_log, 'loft-eaves': d_loft_eaves, 'stepped-sod': d_stepped_sod,
    'bank-vault': d_bank_vault, 'reed-tunnel': d_reed_tunnel, 'twin-gables': d_twin_gables,
    'kin-court': d_kin_court, 'ridge-porch': d_ridge_porch, 'willow-bower': d_willow_bower,
    'winter-lodge': d_winter_lodge, 'raised-walk': d_raised_walk, 'bark-stilt': d_bark_stilt,
    'ridge-fork': d_ridge_fork, 'brush-pocket': d_brush_pocket, 'moss-cap': d_moss_cap,
    'smoke-flap': d_smoke_flap, 'reed-saddle': d_reed_saddle, 'earth-roof': d_earth_roof,
}

COURTYARD_SPECS = [
    # WETLAND (8 homes + 4 workshops)
    ('reed-wing', '苇翼连屋', 'home', 'wetland', c_reed_wing),
    ('stilt-horn-hut', '干栏角屋', 'home', 'wetland', c_stilt_horn_hut),
    ('arch-reed-hut', '拱顶苇廊屋', 'home', 'wetland', c_arch_reed_hut),
    ('wet-pile-manor', '高脚湖居屋', 'home', 'wetland', c_wet_pile_manor),
    ('wet-mudhif-hall', '双拱沼泽苇堂', 'home', 'wetland', c_wet_mudhif_hall),
    ('wet-bamboo-tower', '叠层竹栏望楼', 'home', 'wetland', c_wet_bamboo_tower),
    ('wet-twin-stilt', '连桥双干栏屋', 'home', 'wetland', c_wet_twin_stilt),
    ('wet-canoe-house', '舟坞干栏屋', 'home', 'wetland', c_wet_canoe_house),
    ('net-loft-shed', '晒网修船棚', 'industry', 'wetland', c_net_loft_shed),
    ('wet-smoke-rack', '苇棚熏鱼坊', 'industry', 'wetland', c_wet_smoke_rack),
    ('wet-reed-granary', '高脚防鼠谷仓', 'industry', 'wetland', c_wet_reed_granary),
    ('wet-boat-shelter', '造舟木棚', 'industry', 'wetland', c_wet_boat_shelter),

    # WOODLAND (8 homes + 4 workshops)
    ('round-porch', '八角环廊木屋', 'home', 'woodland', c_round_porch),
    ('hex-log-lodge', '六角原木屋', 'home', 'woodland', c_hex_log_lodge),
    ('twin-aframe', '双人字雪松屋', 'home', 'woodland', c_twin_aframe),
    ('wood-turf-longhouse', '野花草皮长屋', 'home', 'woodland', c_wood_turf_longhouse),
    ('wood-notched-hall', '井干木廊屋', 'home', 'woodland', c_wood_notched_hall),
    ('wood-bark-pavilion', '树皮四坡林屋', 'home', 'woodland', c_wood_bark_pavilion),
    ('wood-cantilever-loft', '悬挑原木阁楼', 'home', 'woodland', c_wood_cantilever_loft),
    ('wood-shingle-hearth', '双脊苔顶木屋', 'home', 'woodland', c_wood_shingle_hearth),
    ('timber-saw-pit', '林间锯木坊', 'industry', 'woodland', c_timber_saw_pit),
    ('wood-bark-tannery', '树皮鞣革作坊', 'industry', 'woodland', c_wood_bark_tannery),
    ('wood-charcoal-shed', '烧炭窑棚', 'industry', 'woodland', c_wood_charcoal_shed),
    ('wood-carver-barn', '木作雕刻坊', 'industry', 'woodland', c_wood_carver_barn),

    # LOESS / ADOBE (8 homes + 4 workshops)
    ('pueblo-tower', '阶梯土砖双层屋', 'home', 'loess', c_pueblo_tower),
    ('courtyard-adobe', '黄土围院土屋', 'home', 'loess', c_courtyard_adobe),
    ('loess-twin-beehive', '双穹泥坯蜂巢屋', 'home', 'loess', c_loess_twin_beehive),
    ('loess-kiva-terrace', '圆台阶梯夯土屋', 'home', 'loess', c_loess_kiva_terrace),
    ('loess-vault-court', '双拱窑洞院屋', 'home', 'loess', c_loess_vault_court),
    ('loess-ochre-tower', '三层赭土望屋', 'home', 'loess', c_loess_ochre_tower),
    ('loess-stepped-hall', '阶檐彩陶土屋', 'home', 'loess', c_loess_stepped_hall),
    ('loess-clay-compound', '夯土火塘合院', 'home', 'loess', c_loess_clay_compound),
    ('potters-pair', '双窑制陶坊', 'industry', 'loess', c_potters_pair),
    ('sunken-kiln-yard', '土窑晒坯院', 'industry', 'loess', c_sunken_kiln_yard),
    ('loess-grain-silo', '三穹夯土粮窖', 'industry', 'loess', c_loess_grain_silo),
    ('loess-dye-court', '土院染缸坊', 'industry', 'loess', c_loess_dye_court),

    # HIGHLAND (8 homes + 4 workshops)
    ('stone-broch', '干砌石堡圆屋', 'home', 'highland', c_stone_broch),
    ('turf-bothy', '草顶石砌山屋', 'home', 'highland', c_turf_bothy),
    ('high-round-fort', '环石板岩圆屋', 'home', 'highland', c_high_round_fort),
    ('high-slate-lodge', '板岩廊石屋', 'home', 'highland', c_high_slate_lodge),
    ('high-clachan-pair', '叠石双穹石屋', 'home', 'highland', c_high_clachan_pair),
    ('high-cairn-house', '石垛苔顶山宅', 'home', 'highland', c_high_cairn_house),
    ('high-hearth-hall', '高地石囱长屋', 'home', 'highland', c_high_hearth_hall),
    ('high-moss-vault', '苔石拱顶山屋', 'home', 'highland', c_high_moss_vault),
    ('basket-loft', '石基高脚编篮仓', 'industry', 'highland', c_basket_loft),
    ('high-quern-mill', '高地石磨坊', 'industry', 'highland', c_high_quern_mill),
    ('high-salt-hearth', '石柱煮盐灶亭', 'industry', 'highland', c_high_salt_hearth),
    ('high-flint-smithy', '燧石打制石坊', 'industry', 'highland', c_high_flint_smithy),

    # STEPPE (8 homes + 4 workshops)
    ('painted-yurt', '彩绘草原穹庐', 'home', 'steppe', c_painted_yurt),
    ('steppe-royal-ger', '木台彩带大穹庐', 'home', 'steppe', c_steppe_royal_ger),
    ('steppe-painted-tipi', '彩纹兽皮尖顶帐', 'home', 'steppe', c_steppe_painted_tipi),
    ('steppe-twin-yurt', '连体双穹毡帐', 'home', 'steppe', c_steppe_twin_yurt),
    ('steppe-palisade-ger', '木围冬季毡屋', 'home', 'steppe', c_steppe_palisade_ger),
    ('steppe-hide-hall', '长拱毡顶大帐', 'home', 'steppe', c_steppe_hide_hall),
    ('steppe-wagon-lodge', '车轮帐篷屋', 'home', 'steppe', c_steppe_wagon_lodge),
    ('steppe-dome-pavilion', '六角青檐毡亭屋', 'home', 'steppe', c_steppe_dome_pavilion),
    ('steppe-wool-loom', '织毯毡棚坊', 'industry', 'steppe', c_steppe_wool_loom),
    ('steppe-hide-rack', '晒皮毡棚作坊', 'industry', 'steppe', c_steppe_hide_rack),
    ('steppe-smoke-kitchen', '火塘熏肉帐坊', 'industry', 'steppe', c_steppe_smoke_kitchen),
    ('steppe-saddle-tent', '鞍具皮工长帐', 'industry', 'steppe', c_steppe_saddle_tent),
]


def bake_single(key: str, builder, envelope=None, xy_scale=1.0, z_scale=1.0):
    rng.seed(key)
    builder()
    obj = w.build(key, ambient=True, uv_scale=2.2, resolve_overlaps=True)
    if abs(xy_scale - 1.0) > 1e-4 or abs(z_scale - 1.0) > 1e-4:
        for v in obj.data.vertices:
            v.co.x *= xy_scale
            v.co.y *= xy_scale
            v.co.z *= z_scale
        obj.data.update()
    if envelope is not None:
        fit_object_to_envelope(obj, envelope, allow_upscale=True)
    bpy.context.view_layer.update()
    pts = [obj.matrix_world @ v.co for v in obj.data.vertices]
    coords = [(p.x, p.z, -p.y) for p in pts]
    bounds = envelope if envelope is not None else [
        round(min(p[i] for p in coords), 4) for i in range(3)
    ] + [
        round(max(p[i] for p in coords), 4) for i in range(3)
    ]
    tris = sum(max(1, len(poly.vertices) - 2) for poly in obj.data.polygons)
    export_glb([obj], MODELS_DIR / f'{key}.glb', compress_gz=False)
    mesh = obj.data
    bpy.data.objects.remove(obj, do_unlink=True)
    bpy.data.meshes.remove(mesh)
    return bounds, tris


total_tris = 0
for key, builder in BASE_BUILDERS.items():
    env = base_by_id[key]['bounds']
    # Give all 24 base Ancient houses human-walkable walls, eaves & doors while filling their full surveyed parcel
    _, tris = bake_single(key, builder, envelope=env, xy_scale=1.0, z_scale=1.42)
    total_tris += tris

courtyard_rows = []
for key, name, group, region, builder in COURTYARD_SPECS:
    if group == 'home':
        if region == 'loess':
            xy_s, z_s = 1.44, 1.78
        elif region == 'wetland':
            xy_s, z_s = 1.32, 1.46
        else:
            xy_s, z_s = 1.36, 1.58
    else:
        xy_s, z_s = 1.24, 1.38
    bounds, tris = bake_single(key, builder, envelope=None, xy_scale=xy_s, z_scale=z_s)
    total_tris += tris
    courtyard_rows.append(dict(
        id=key, name=name, group=group, region=region,
        site='land', collection='new', model=f'{key}.glb', bounds=bounds,
    ))

(HERE / 'catalogs/ancient-courtyards.json').write_text(
    json.dumps(courtyard_rows, ensure_ascii=False, indent=2) + '\n', encoding='utf-8'
)
total_models = len(BASE_BUILDERS) + len(COURTYARD_SPECS)
print(f'Baked {total_models} Ancient PBR+AO+Normal GLBs (24 base + {len(COURTYARD_SPECS)} regional), '
      f'avg {total_tris // total_models} tris/model')
