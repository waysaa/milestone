"""Bake 75 bespoke 17th-18th century Maritime Port buildings across 5 disjoint world traditions
(Hanseatic-Dutch Brick, Mediterranean Stone Loggia, British Georgian Dockyard,
Spanish Colonial Coral-Stone Arcade, East Asian Canton/Macau Shophouse-Pagoda)
using era_craft.py PBR grain + normal map + 5-ray BVH AO pipeline.

Outputs:
  studies/sail-harbor/port/port-regions.glb.gz
  studies/sail-harbor/port/port-regions.json
"""
import json
import math
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parents[1] / 'era-growth'))

import bpy
from era_craft import (
    CraftWorkshop,
    TAU,
    arcade_row,
    bbox,
    chimney_stack,
    cyl,
    doorway_unit,
    dormer_unit,
    era_material_atlas,
    export_glb,
    extrude,
    gable_roof,
    hip_roof,
    init_blender_scene,
    loft,
    mansard_roof,
    pick,
    qbox,
    rng,
    rod,
    stepped_gable,
    window_unit,
)

init_blender_scene()
mat = era_material_atlas('sailing', roughness=0.83, normal_strength=0.46)
w = CraftWorkshop(mat)

# Five genuinely disjoint 17th-18th century world maritime port palettes
PORTS = {
    'hanse': dict(  # Hanseatic / Dutch Red-Brick Canal Port
        wall=['a34e3a', '964634', 'b05842'],
        wall2=['893f2e', '7b3829'],
        stone=['cfc4ae', 'c2b69f'],
        roof=['3f4a53', '53626c', '8f4a37', '4d746d'],  # slate, blue-slate, russet brick tile, verdigris
        accent='4e7d74',
        wood='593d2b',
        trim='e3dac6',
        glass='46616c',
        shutter='3e5c52',
    ),
    'med': dict(  # Mediterranean Stone Loggia Port
        wall=['e5d5b5', 'dec9a3', 'ebdcb9'],
        wall2=['d4a97d', 'c9996d'],
        stone=['cfc4ae', 'dad0bc'],
        roof=['c47c44', 'b86342', '5c6f74', 'a97249'],  # honey ochre, terracotta, weathered slate, amber tile
        accent='56857b',
        wood='6b4a33',
        trim='f0e6d2',
        glass='456672',
        shutter='4b6b59',
    ),
    'georgian': dict(  # British Georgian Royal Dockyard
        wall=['a8533f', '9e4d3a', 'b45d48'],
        wall2=['cfc8b8', 'c2baa9'],
        stone=['dbd5c6', 'cfc8b8'],
        roof=['475059', '5a6570', '6c736b', '8a5543'],  # Welsh slate, pewter, sage slate, warm clay
        accent='ece6d8',
        wood='573e2d',
        trim='efe9dc',
        glass='486573',
        shutter='2f4654',
    ),
    'spanish': dict(  # Spanish Colonial Harbor
        wall=['efe5cf', 'e8d5b0', 'e4be84'],
        wall2=['d9885b', 'cf7a4d'],
        stone=['d4c7ac', 'c5b79b'],
        roof=['c68449', '547275', 'b45f42', '9c724c'],  # sunlit ochre, coastal patina teal, terracotta, cedar
        accent='517d85',
        wood='69422b',
        trim='f4ecd9',
        glass='476670',
        shutter='46747c',
    ),
    'canton': dict(  # East Asian / South China Sea Maritime Port
        wall=['dfd8c8', 'd4cdbd', 'e6e0d2'],
        wall2=['6e7478', '61676b'],
        stone=['aba89f', '9c9990'],
        roof=['414d52', '53666c', '5e6b62', '8c553d'],  # glazed grey-green, slate-blue, moss-tile, warm clay
        accent='9e3d30',
        wood='613f2b',
        trim='c9b68e',
        glass='4b696c',
        shutter='8c372c',
    ),
}


def side_windows(wd, dp, z_levels, p, facing_sides=('left', 'right', 'back')):
    for f in facing_sides:
        if f == 'back':
            for zl in z_levels:
                for wx in (-wd * 0.25, wd * 0.25):
                    window_unit(w, wx, dp * 0.5, zl, 0.78, 0.96, facing='back',
                                glass_col=p['glass'], frame_col=p['wood'], sill_col=p['trim'])
        else:
            sx = -wd * 0.5 if f == 'left' else wd * 0.5
            for zl in z_levels:
                window_unit(w, sx, 0, zl, 0.82, 0.96, facing=f,
                            glass_col=p['glass'], frame_col=p['wood'], sill_col=p['trim'])


def canton_curved_roof(x, y, eave, wd, dp, rise, p, along_y=False, tiered=False):
    """East Asian sweeping dark-tile roof with compact winged eaves & ridged crest!"""
    rcol = pick(p['roof'])
    gable_roof(w, x, y, eave, wd, dp, rise, rcol, pick(p['wall']), p['accent'],
               along_y=along_y, overhang=0.24, courses=4)
    hw = wd * 0.5 + 0.28
    hd = dp * 0.5 + 0.28
    for sx in (-1, 1):
        for sy in (-1, 1):
            rod(w, (x + sx * (hw - 0.28), y + sy * (hd - 0.28), eave + 0.04),
                (x + sx * (hw + 0.10), y + sy * (hd + 0.10), eave + 0.28), 0.075, rcol, n=5)
    if along_y:
        for sy in (-1, 1):
            qbox(w, x, y + sy * (dp * 0.5 + 0.22), eave + rise + 0.24, 0.20, 0.24, 0.30, p['trim'])
    else:
        for sx in (-1, 1):
            qbox(w, x + sx * (wd * 0.5 + 0.22), y, eave + rise + 0.24, 0.24, 0.20, 0.30, p['trim'])
    if tiered:
        qbox(w, x, y, eave - 1.1, wd + 0.42, dp + 0.42, 0.16, rcol, quad=CraftWorkshop.ROOF)


def horse_head_walls(x, y, eave, wd, dp, rise, p):
    """Non-overlapping Southern Chinese stepped fire-gable horse-head walls (马头墙)."""
    rcol = pick(p['roof'])
    sh = rise / 4.0
    for sx in (-wd * 0.5 - 0.09, wd * 0.5 + 0.09):
        for i in range(4):
            frac = i / 4.0
            sd = dp * (1.0 - frac * 0.70)
            zz = eave + (i + 0.5) * sh
            th = 0.22 - i * 0.01
            qbox(w, x + sx, y, zz, th, sd, sh - 0.015, p['wall'])
            qbox(w, x + sx, y, eave + (i + 1) * sh + 0.04, th + 0.08, sd + 0.08, 0.085, rcol, quad=CraftWorkshop.ROOF)


def hoist_beam(x, y, z, p):
    rod(w, (x, y + 0.2, z), (x, y - 0.95, z), 0.07, p['wood'], n=5)
    rod(w, (x, y, z - 0.48), (x, y - 0.68, z), 0.05, p['wood'], n=4)
    rod(w, (x, y - 0.85, z), (x, y - 0.85, z - 1.1), 0.025, p['trim'], n=4)


def bell_gable(x, y, z0, wd, h, p):
    """Spanish colonial baroque curved/stepped mission bell-gable (espadaña) with bronze bell."""
    bbox(w, x, y, z0 + h * 0.38, wd * 0.72, 0.36, h * 0.76, p['wall'])
    bbox(w, x, y, z0 + h * 0.82, wd * 0.38, 0.36, h * 0.42, p['wall'])
    qbox(w, x, y, z0 + h * 0.52, wd * 0.26, 0.42, h * 0.36, '2d2622', quad=CraftWorkshop.TRIM)
    cyl(w, x, y, z0 + h * 0.42, z0 + h * 0.62, 0.16, 0.09, 'b89348', n=8, quad=CraftWorkshop.TRIM)
    rod(w, (x, y, z0 + h * 1.02), (x, y, z0 + h * 1.38), 0.04, p['wood'], n=4)
    rod(w, (x - 0.16, y, z0 + h * 1.24), (x + 0.16, y, z0 + h * 1.24), 0.04, p['wood'], n=4)


def dome_cupola(x, y, z0, r, h, p, copper=True):
    cyl(w, x, y, z0, z0 + h * 0.42, r, r * 0.96, p['trim'], n=10)
    loft(w, [(x, y, z0 + h * 0.40, r * 1.08, r * 1.08),
             (x, y, z0 + h * 0.82, r * 0.72, r * 0.72),
             (x, y, z0 + h * 1.12, 0.08, 0.08)],
         p['accent'] if copper else p['roof'], n=12, quad=CraftWorkshop.ROOF, smooth=True)
    rod(w, (x, y, z0 + h * 1.08), (x, y, z0 + h * 1.48), 0.04, p['trim'], n=4)


# ==================== 15 DISTINCT MARITIME ROLES PER PORT TRADITION ====================

def build_house_narrow(reg, p):
    # Narrow merchant canal/street house (gable / timber) ~4.8 x 4.6 x 5.5h
    wd, dp, hh = 4.6, 4.4, 3.8
    bbox(w, 0, 0, 0.20, wd + 0.16, dp + 0.16, 0.40, p['stone'])
    bbox(w, 0, 0, 0.4 + hh * 0.5, wd, dp, hh, p['wall'])
    doorway_unit(w, -0.95, -dp * 0.5, 0.4, 0.88, 1.75, door_col=p['wood'], frame_col=p['trim'])
    window_unit(w, 1.0, -dp * 0.5, 1.4, 1.05, 1.10, glass_col=p['glass'], frame_col=p['wood'], sill_col=p['trim'], shutters_col=p['shutter'])
    for wx in (-1.05, 1.05):
        window_unit(w, wx, -dp * 0.5, 3.15, 0.92, 1.08, glass_col=p['glass'], frame_col=p['wood'], sill_col=p['trim'], shutters_col=p['shutter'])
    if reg == 'hanse':
        gable_roof(w, 0, 0, 0.4 + hh, wd, dp, 1.95, p['roof'], p['wall'], p['trim'], along_y=True, overhang=0.14, courses=4)
        stepped_gable(w, 0, -dp * 0.5 + 0.06, 0.4 + hh - 0.08, wd, 2.05, p['wall'], p['trim'], steps=5)
        hoist_beam(0, -dp * 0.5, 0.4 + hh + 1.55, p)
    elif reg == 'med':
        hip_roof(w, 0, 0, 0.4 + hh, wd, dp, 1.35, p['roof'], overhang=0.28, courses=4)
        qbox(w, 0, -dp * 0.5 - 0.25, 2.45, 2.6, 0.45, 0.14, p['stone'])
        qbox(w, 0, -dp * 0.5 - 0.45, 2.82, 2.6, 0.08, 0.62, p['wood'])
    elif reg == 'georgian':
        qbox(w, 0, 0, 0.4 + hh, wd + 0.2, dp + 0.2, 0.22, p['trim'])
        hip_roof(w, 0, 0, 0.4 + hh + 0.1, wd, dp, 1.45, p['roof'], overhang=0.24, courses=4)
        dormer_unit(w, 0, -dp * 0.5 + 0.65, 0.4 + hh + 0.18, 1.15, 1.05, p['trim'], p['roof'], p['glass'])
        chimney_stack(w, 1.65, 0.8, 4.2, 6.2, 0.58, p['wall'], p['trim'])
    elif reg == 'spanish':
        hip_roof(w, 0, 0, 0.4 + hh, wd, dp, 1.25, p['roof'], overhang=0.32, courses=3)
        # Signature projecting dark mahogany colonial balcony!
        qbox(w, 0, -dp * 0.5 - 0.42, 2.42, wd - 0.2, 0.82, 0.14, p['wood'], quad=CraftWorkshop.WOOD)
        for bx in (-1.9, -0.65, 0.65, 1.9):
            cyl(w, bx, -dp * 0.5 - 0.76, 2.45, 3.85, 0.06, 0.055, p['wood'], n=5, quad=CraftWorkshop.WOOD)
        qbox(w, 0, -dp * 0.5 - 0.78, 2.86, wd - 0.2, 0.08, 0.62, p['accent'])
    else:
        # Canton whitewashed shophouse with crimson timber arcade + horse-head fire gables + curved dark tile roof!
        canton_curved_roof(0, 0, 0.4 + hh, wd, dp, 1.45, p, along_y=False)
        horse_head_walls(0, 0, 0.4 + hh - 0.1, wd, dp, 1.45, p)
        qbox(w, 0, -dp * 0.5 - 0.35, 2.38, wd + 0.1, 0.75, 0.14, pick(p['roof']), quad=CraftWorkshop.ROOF)
        for px in (-1.9, 0, 1.9):
            cyl(w, px, -dp * 0.5 - 0.62, 0.4, 2.38, 0.085, 0.08, p['accent'], n=6, quad=CraftWorkshop.WOOD)
    side_windows(wd, dp, [1.5, 3.15], p)


def build_house_tall(reg, p):
    # Tall 3-story merchant house / stepped-gable / chandlery (~5.0 x 4.6 x 6.8h)
    wd, dp, hh = 4.8, 4.4, 5.1
    bbox(w, 0, 0, 0.22, wd + 0.18, dp + 0.18, 0.44, p['stone'])
    bbox(w, 0, 0, 0.44 + hh * 0.5, wd, dp, hh, p['wall'])
    doorway_unit(w, -1.0, -dp * 0.5, 0.44, 0.90, 1.78, door_col=p['wood'], frame_col=p['trim'])
    for zl in (3.0, 4.6):
        for wx in (-1.15, 1.15):
            window_unit(w, wx, -dp * 0.5, zl, 0.92, 1.05, glass_col=p['glass'], frame_col=p['wood'], sill_col=p['trim'], shutters_col=p['shutter'])
    if reg == 'hanse':
        gable_roof(w, 0, 0, 0.44 + hh, wd, dp, 1.85, p['roof'], p['wall'], p['trim'], along_y=True, overhang=0.14, courses=4)
        stepped_gable(w, 0, -dp * 0.5 + 0.06, 0.44 + hh - 0.08, wd, 1.95, p['wall2'], p['trim'], steps=6)
        hoist_beam(0, -dp * 0.5, 0.44 + hh + 1.45, p)
    elif reg == 'med':
        arcade_row(w, 0, -dp * 0.5 + 0.26, 0.44, wd - 0.4, 0.68, 2.05, 2, p['stone'])
        hip_roof(w, 0, 0, 0.44 + hh, wd, dp, 1.25, p['roof'], overhang=0.30, courses=4)
        qbox(w, 0, 0, 3.8, wd + 0.14, dp + 0.14, 0.14, p['trim'])
    elif reg == 'georgian':
        qbox(w, 0, 0, 0.44 + hh, wd + 0.22, dp + 0.22, 0.24, p['trim'])
        mansard_roof(w, 0, 0, 0.44 + hh + 0.1, wd, dp, 1.45, p['roof'], p['trim'])
        for dx in (-1.1, 1.1):
            dormer_unit(w, dx, -dp * 0.5 + 0.45, 0.44 + hh + 0.22, 0.95, 0.98, p['trim'], p['roof'], p['glass'])
    elif reg == 'spanish':
        hip_roof(w, 0, 0, 0.44 + hh, wd, dp, 1.25, p['roof'], overhang=0.32, courses=3)
        for zb in (2.35, 3.95):
            qbox(w, 0, -dp * 0.5 - 0.40, zb, wd - 0.16, 0.78, 0.14, p['wood'], quad=CraftWorkshop.WOOD)
            qbox(w, 0, -dp * 0.5 - 0.74, zb + 0.38, wd - 0.16, 0.08, 0.58, p['accent'])
    else:
        # 3-story Canton waterfront guild shophouse with twin sweeping eaves & crimson timber veranda!
        canton_curved_roof(0, 0, 0.44 + hh, wd, dp, 1.45, p, along_y=False, tiered=True)
        horse_head_walls(0, 0, 0.44 + hh - 0.1, wd, dp, 1.45, p)
        qbox(w, 0, -dp * 0.5 - 0.32, 3.75, wd - 0.1, 0.62, 0.12, p['accent'], quad=CraftWorkshop.WOOD)
        qbox(w, 0, -dp * 0.5 - 0.58, 4.10, wd - 0.1, 0.08, 0.55, p['wood'])
    side_windows(wd, dp, [1.6, 3.1, 4.6], p)


def build_arcade(reg, p):
    # Shaded harborfront colonnade / loggia hall (~5.2 x 4.8 x 5.4h)
    wd, dp, hh = 5.0, 4.6, 4.2
    bbox(w, 0, 0, 0.20, wd + 0.18, dp + 0.18, 0.40, p['stone'])
    bbox(w, 0, 0.35, 0.4 + hh * 0.5, wd, dp - 0.7, hh, p['wall'])
    arcade_row(w, 0, -dp * 0.5 + 0.35, 0.4, wd - 0.2, 0.95, 2.25, 3, p['stone'] if reg != 'canton' else p['accent'])
    for wx in (-1.45, 0, 1.45):
        window_unit(w, wx, -dp * 0.5 + 0.02, 3.55, 0.88, 1.05, glass_col=p['glass'], frame_col=p['wood'], sill_col=p['trim'], shutters_col=p['shutter'])
    if reg == 'hanse':
        gable_roof(w, 0, 0.1, 0.4 + hh, wd, dp, 1.65, p['roof'], p['wall'], p['trim'], along_y=False, overhang=0.2, courses=4)
        dormer_unit(w, 0, -dp * 0.5 + 0.6, 0.4 + hh + 0.15, 1.4, 1.15, p['wall2'], p['roof'], p['glass'])
    elif reg == 'med':
        # Venetian double-tier open stone loggia!
        arcade_row(w, 0, -dp * 0.5 + 0.35, 2.65, wd - 0.2, 0.85, 1.95, 3, p['trim'])
        hip_roof(w, 0, 0.1, 0.4 + hh, wd, dp, 1.25, p['roof'], overhang=0.30, courses=4)
    elif reg == 'georgian':
        hip_roof(w, 0, 0.1, 0.4 + hh, wd, dp, 1.40, p['roof'], overhang=0.26, courses=4)
        qbox(w, 0, -dp * 0.5 + 0.2, 0.4 + hh + 0.45, 2.8, 0.45, 0.85, p['trim'])
    elif reg == 'spanish':
        hip_roof(w, 0, 0.1, 0.4 + hh, wd, dp, 1.25, p['roof'], overhang=0.34, courses=3)
        qbox(w, 0, -dp * 0.5 - 0.22, 2.75, wd - 0.1, 0.48, 0.14, p['wood'], quad=CraftWorkshop.WOOD)
        qbox(w, 0, -dp * 0.5 - 0.44, 3.12, wd - 0.1, 0.08, 0.62, p['accent'])
    else:
        # Canton 2-story crimson pillared waterfront qilou (骑楼) arcade with sweeping dark tile roof!
        canton_curved_roof(0, 0.1, 0.4 + hh, wd, dp, 1.45, p, along_y=False, tiered=True)
    side_windows(wd, dp, [3.55], p)


def build_warehouse(reg, p):
    # Tall multi-story maritime warehouse / Speicher / spice store (~5.0 x 5.2 x 6.8h)
    wd, dp, hh = 4.9, 5.0, 5.0
    bbox(w, 0, 0, 0.22, wd + 0.2, dp + 0.2, 0.44, p['stone'])
    bbox(w, 0, 0, 0.44 + hh * 0.5, wd, dp, hh, p['wall2'])
    doorway_unit(w, 0, -dp * 0.5, 0.44, 1.35, 1.95, door_col=p['wood'], frame_col=p['stone'])
    for zl in (3.1, 4.55):
        qbox(w, 0, -dp * 0.5 - 0.05, zl, 1.05, 0.10, 1.15, p['wood'], quad=CraftWorkshop.WOOD)
        for wx in (-1.45, 1.45):
            window_unit(w, wx, -dp * 0.5, zl, 0.78, 0.92, glass_col=p['glass'], frame_col=p['wood'], sill_col=p['trim'], shutters_col=p['shutter'])
    if reg == 'hanse':
        gable_roof(w, 0, 0, 0.44 + hh, wd, dp, 2.05, p['roof'], p['wall2'], p['trim'], along_y=True, overhang=0.16, courses=5)
        stepped_gable(w, 0, -dp * 0.5 + 0.06, 0.44 + hh - 0.08, wd, 2.15, p['wall'], p['trim'], steps=6)
        hoist_beam(0, -dp * 0.5, 0.44 + hh + 1.65, p)
    elif reg == 'med':
        hip_roof(w, 0, 0, 0.44 + hh, wd, dp, 1.45, p['roof'], overhang=0.28, courses=4)
        hoist_beam(0, -dp * 0.5, 0.44 + hh - 0.15, p)
    elif reg == 'georgian':
        gable_roof(w, 0, 0, 0.44 + hh, wd, dp, 1.65, p['roof'], p['wall'], p['trim'], along_y=False, overhang=0.24, courses=4)
        bbox(w, 0, -dp * 0.5 - 0.1, 0.44 + hh + 0.5, 1.75, 0.95, 1.25, p['wall'])
        gable_roof(w, 0, -dp * 0.5 - 0.1, 0.44 + hh + 1.12, 1.85, 1.1, 0.65, p['roof'], p['trim'], p['trim'], along_y=True, overhang=0.12, courses=2)
        hoist_beam(0, -dp * 0.5 - 0.5, 0.44 + hh + 1.25, p)
    elif reg == 'spanish':
        # Colonial thick louvered spice warehouse with deep shade eaves
        hip_roof(w, 0, 0, 0.44 + hh, wd, dp, 1.35, p['roof'], overhang=0.38, courses=4)
        for zb in (2.4, 3.9):
            qbox(w, 0, 0, zb, wd + 0.22, dp + 0.22, 0.16, p['trim'])
    else:
        # Canton twin-tier tea & silk timber storehouse with overhanging curved eaves!
        canton_curved_roof(0, 0, 0.44 + hh, wd, dp, 1.55, p, along_y=False, tiered=True)
        horse_head_walls(0, 0, 0.44 + hh - 0.1, wd, dp, 1.55, p)
    side_windows(wd, dp, [1.6, 3.1, 4.55], p)


def build_court(reg, p):
    # U-shaped courtyard guild / inn / merchant compound (~5.2 x 4.8 x 4.6h)
    wd, dp, hh = 5.0, 4.6, 3.4
    bbox(w, 0, 0, 0.18, wd + 0.16, dp + 0.16, 0.36, p['stone'])
    bbox(w, 0, 0.85, 0.36 + hh * 0.5, wd, 2.7, hh, p['wall'])
    for sx in (-wd * 0.5 + 0.85, wd * 0.5 - 0.85):
        bbox(w, sx, -1.15, 0.36 + hh * 0.42, 1.65, 2.0, hh * 0.84, p['wall2'])
        if reg == 'canton':
            canton_curved_roof(sx, -1.15, 0.36 + hh * 0.84, 1.65, 2.0, 0.85, p, along_y=True)
        else:
            gable_roof(w, sx, -1.15, 0.36 + hh * 0.84, 1.65, 2.0, 0.88, p['roof'], p['wall2'], p['trim'], along_y=True, overhang=0.14, courses=3)
    if reg == 'canton':
        canton_curved_roof(0, 0.85, 0.36 + hh, wd, 2.7, 1.35, p, along_y=False)
        horse_head_walls(0, 0.85, 0.36 + hh - 0.08, wd, 2.7, 1.35, p)
    elif reg in ('med', 'spanish'):
        hip_roof(w, 0, 0.85, 0.36 + hh, wd, 2.7, 1.15, p['roof'], overhang=0.28, courses=3)
    else:
        gable_roof(w, 0, 0.85, 0.36 + hh, wd, 2.7, 1.25, p['roof'], p['wall'], p['trim'], along_y=False, overhang=0.22, courses=3)
    doorway_unit(w, 0, -0.5, 0.36, 0.96, 1.75, door_col=p['wood'], frame_col=p['trim'], stoop=False)
    for wx in (-1.35, 1.35):
        window_unit(w, wx, -0.5, 2.75, 0.88, 0.96, glass_col=p['glass'], frame_col=p['wood'], sill_col=p['trim'], shutters_col=p['shutter'])


def build_hall(reg, p):
    # Port civic hall / auction house / guildhall (~5.4 x 5.0 x 6.0h)
    wd, dp, hh = 5.2, 4.8, 4.4
    bbox(w, 0, 0, 0.24, wd + 0.22, dp + 0.22, 0.48, p['stone'])
    bbox(w, 0, 0, 0.48 + hh * 0.5, wd, dp, hh, p['wall'])
    # Front portico columns
    for px in (-1.5, -0.5, 0.5, 1.5):
        cyl(w, px, -dp * 0.5 - 0.48, 0.48, 3.0, 0.14, 0.12, p['accent'] if reg == 'canton' else p['trim'], n=8)
    qbox(w, 0, -dp * 0.5 - 0.26, 3.12, 3.6, 0.88, 0.24, p['trim'] if reg != 'canton' else p['accent'])
    doorway_unit(w, 0, -dp * 0.5, 0.48, 1.15, 2.05, door_col=p['wood'], frame_col=p['trim'])
    for wx in (-1.65, 0, 1.65):
        window_unit(w, wx, -dp * 0.5, 3.85, 0.95, 1.05, glass_col=p['glass'], frame_col=p['wood'], sill_col=p['trim'], shutters_col=p['shutter'])
    if reg == 'hanse':
        gable_roof(w, 0, 0, 0.48 + hh, wd, dp, 1.75, p['roof'], p['wall'], p['trim'], along_y=False, overhang=0.2, courses=4)
        dome_cupola(0, 0, 0.48 + hh + 1.45, 0.72, 1.45, p, copper=True)
    elif reg == 'med':
        hip_roof(w, 0, 0, 0.48 + hh, wd, dp, 1.35, p['roof'], overhang=0.30, courses=4)
        dome_cupola(0, 0, 0.48 + hh + 1.15, 0.82, 1.25, p, copper=True)
    elif reg == 'georgian':
        hip_roof(w, 0, 0, 0.48 + hh, wd, dp, 1.45, p['roof'], overhang=0.28, courses=4)
        dome_cupola(0, 0, 0.48 + hh + 1.20, 0.72, 1.35, p, copper=False)
    elif reg == 'spanish':
        hip_roof(w, 0, 0, 0.48 + hh, wd, dp, 1.25, p['roof'], overhang=0.34, courses=3)
        bell_gable(0, -dp * 0.5 + 0.2, 0.48 + hh, 2.6, 1.55, p)
    else:
        canton_curved_roof(0, 0, 0.48 + hh, wd, dp, 1.55, p, along_y=False, tiered=True)
    side_windows(wd, dp, [1.8, 3.85], p)


def build_shed(reg, p):
    # Open maritime boat/sail/rigging workshop shed (~5.3 x 4.6 x 4.0h)
    wd, dp, hh = 5.1, 4.4, 2.6
    bbox(w, 0, 0, 0.14, wd + 0.14, dp + 0.14, 0.28, p['stone'])
    bbox(w, 0, 0.85, 0.28 + hh * 0.5, wd - 0.2, dp * 0.52, hh, p['wall2'])
    for px in (-wd * 0.45, -wd * 0.15, wd * 0.15, wd * 0.45):
        cyl(w, px, -dp * 0.45, 0.28, 0.28 + hh, 0.11, 0.10, p['accent'] if reg == 'canton' else p['wood'], n=6, quad=CraftWorkshop.WOOD)
    if reg == 'canton':
        canton_curved_roof(0, 0, 0.28 + hh, wd, dp, 1.32, p, along_y=False)
    elif reg in ('med', 'spanish'):
        hip_roof(w, 0, 0, 0.28 + hh, wd, dp, 1.18, p['roof'], overhang=0.32, courses=3)
    else:
        gable_roof(w, 0, 0, 0.28 + hh, wd, dp, 1.35, p['roof'], p['wall2'], p['wood'], along_y=False, overhang=0.25, courses=4)
    # Cargo crates & timber bench tucked inside the open bay
    qbox(w, -1.2, -0.7, 0.65, 0.85, 0.72, 0.72, p['wood'], quad=CraftWorkshop.WOOD)
    qbox(w, 1.1, -0.6, 0.56, 1.15, 0.65, 0.56, p['trim'], quad=CraftWorkshop.WOOD)


def build_chimney_works(reg, p):
    # Maritime smithy / dye house / glassworks / tar kiln with prominent chimney (~5.0 x 4.8 x 5.6h)
    wd, dp, hh = 4.8, 4.5, 3.2
    bbox(w, 0, 0, 0.18, wd + 0.16, dp + 0.16, 0.36, p['stone'])
    bbox(w, 0, 0, 0.36 + hh * 0.5, wd, dp, hh, p['wall'])
    doorway_unit(w, -0.9, -dp * 0.5, 0.36, 1.05, 1.85, door_col=p['wood'], frame_col=p['stone'])
    window_unit(w, 1.1, -dp * 0.5, 1.65, 1.15, 1.05, glass_col=p['glass'], frame_col=p['wood'], sill_col=p['trim'])
    if reg == 'canton':
        canton_curved_roof(0, 0, 0.36 + hh, wd, dp, 1.35, p, along_y=False)
        horse_head_walls(0, 0, 0.36 + hh - 0.08, wd, dp, 1.35, p)
    elif reg in ('med', 'spanish'):
        hip_roof(w, 0, 0, 0.36 + hh, wd, dp, 1.20, p['roof'], overhang=0.28, courses=3)
    else:
        gable_roof(w, 0, 0, 0.36 + hh, wd, dp, 1.45, p['roof'], p['wall'], p['trim'], along_y=False, overhang=0.22, courses=4)
    chimney_stack(w, 1.45, 0.95, 0.36, 5.8, 0.95, p['wall2'], p['trim'], industrial=True)
    side_windows(wd, dp, [1.65], p)


def build_kiln_bake(reg, p):
    # Domed maritime biscuit oven / pitch kiln / pottery house (~5.0 x 4.8 x 5.2h)
    wd, dp, hh = 4.6, 4.4, 2.8
    bbox(w, 0, 0, 0.18, wd + 0.16, dp + 0.16, 0.36, p['stone'])
    bbox(w, -0.65, 0, 0.36 + hh * 0.5, 3.2, dp - 0.2, hh, p['wall'])
    if reg == 'canton':
        canton_curved_roof(-0.65, 0, 0.36 + hh, 3.2, dp - 0.2, 1.25, p, along_y=True)
    else:
        gable_roof(w, -0.65, 0, 0.36 + hh, 3.2, dp - 0.2, 1.25, p['roof'], p['wall'], p['trim'], along_y=True, overhang=0.18, courses=3)
    # Domed masonry oven / kiln cylinder on +X
    loft(w, [(1.35, 0.1, 0.36, 1.15, 1.15), (1.35, 0.1, 2.45, 1.05, 1.05),
             (1.35, 0.1, 3.95, 0.55, 0.55), (1.35, 0.1, 5.15, 0.38, 0.38)], p['wall2'], n=10)
    doorway_unit(w, -0.65, -(dp - 0.2) * 0.5, 0.36, 0.96, 1.75, door_col=p['wood'], frame_col=p['trim'])


def build_cellar_flat(reg, p):
    # Low-eaved wine cellar / cistern / flat-roofed oil store (~4.8 x 4.6 x 4.4h)
    wd, dp, hh = 4.7, 4.4, 3.1
    bbox(w, 0, 0, 0.22, wd + 0.18, dp + 0.18, 0.44, p['stone'])
    bbox(w, 0, 0, 0.44 + hh * 0.5, wd, dp, hh, p['wall'])
    doorway_unit(w, 0, -dp * 0.5, 0.44, 1.25, 1.85, door_col=p['wood'], frame_col=p['stone'])
    for wx in (-1.55, 1.55):
        window_unit(w, wx, -dp * 0.5, 2.0, 0.78, 0.88, glass_col=p['glass'], frame_col=p['wood'], sill_col=p['trim'], shutters_col=p['shutter'])
    if reg == 'canton':
        canton_curved_roof(0, 0, 0.44 + hh, wd, dp, 1.22, p, along_y=False)
    elif reg in ('med', 'spanish'):
        # Flat stone balustrade parapet terrace + corner pergola!
        qbox(w, 0, 0, 0.44 + hh + 0.28, wd + 0.16, dp + 0.16, 0.56, p['trim'])
        qbox(w, 0, 0, 0.44 + hh + 0.12, wd - 0.36, dp - 0.36, 0.32, p['stone'])
    else:
        hip_roof(w, 0, 0, 0.44 + hh, wd, dp, 1.28, p['roof'], overhang=0.25, courses=4)
    side_windows(wd, dp, [2.0], p)


def build_dome_academy(reg, p):
    # Navigation Academy / Customs Rotunda / Bathhouse with grand regional dome (~4.8 x 4.8 x 9.6h)
    wd, dp, hh = 4.6, 4.6, 4.6
    bbox(w, 0, 0, 0.28, wd + 0.22, dp + 0.22, 0.56, p['stone'])
    bbox(w, 0, 0, 0.56 + hh * 0.5, wd, dp, hh, p['wall'])
    arcade_row(w, 0, -dp * 0.5 + 0.3, 0.56, wd - 0.4, 0.75, 2.25, 3, p['stone'])
    for wx in (-1.35, 0, 1.35):
        window_unit(w, wx, -dp * 0.5, 3.85, 0.85, 1.10, glass_col=p['glass'], frame_col=p['wood'], sill_col=p['trim'])
    if reg == 'canton':
        # Two-tier octagonal Chinese pavilion tower (海神阁/观星阁)!
        cyl(w, 0, 0, 0.56 + hh, 0.56 + hh + 1.85, 1.75, 1.65, p['accent'], n=8)
        cyl(w, 0, 0, 0.56 + hh + 1.8, 0.56 + hh + 3.8, 2.35, 0.14, p['roof'], n=8, quad=CraftWorkshop.ROOF)
        rod(w, (0, 0, 0.56 + hh + 3.7), (0, 0, 0.56 + hh + 4.4), 0.08, p['trim'], n=6)
    else:
        dome_cupola(0, 0, 0.56 + hh, 1.85, 3.65, p, copper=(reg != 'georgian'))
    side_windows(wd, dp, [2.1, 3.85], p)


def build_tower_clock(reg, p):
    # Harbor clock tower / observatory / signal tower (~5.0 x 4.8 x 9.8h)
    wd, dp, hh = 4.6, 4.4, 3.4
    bbox(w, 0, 0, 0.24, wd + 0.18, dp + 0.18, 0.48, p['stone'])
    bbox(w, -0.7, 0, 0.48 + hh * 0.5, 3.0, dp, hh, p['wall'])
    if reg == 'canton':
        canton_curved_roof(-0.7, 0, 0.48 + hh, 3.0, dp, 1.25, p, along_y=True)
    else:
        hip_roof(w, -0.7, 0, 0.48 + hh, 3.0, dp, 1.15, p['roof'], overhang=0.22, courses=3)
    # Tall regional clock / signal tower on +X
    tx, ty = 1.2, 0.0
    if reg == 'canton':
        # 3-tiered Chinese watch-pavilion tower!
        for t in range(3):
            tw = 2.3 - t * 0.35
            z0 = 0.48 + t * 2.4
            bbox(w, tx, ty, z0 + 1.1, tw, tw, 2.2, p['wall'] if t % 2 == 0 else p['accent'])
            cyl(w, tx, ty, z0 + 2.1, z0 + 2.65, tw * 0.88, tw * 0.56, p['roof'], n=4, phase=math.pi / 4, quad=CraftWorkshop.ROOF)
        cyl(w, tx, ty, 7.6, 9.6, 1.35, 0.08, p['roof'], n=4, phase=math.pi / 4, quad=CraftWorkshop.ROOF)
    elif reg == 'med':
        # Tall Venetian square brick campanile with open belfry & terracotta pyramid spire!
        bbox(w, tx, ty, 0.48 + 3.6, 2.2, 2.2, 7.2, p['wall2'])
        qbox(w, tx, ty, 0.48 + 7.3, 2.45, 2.45, 0.28, p['trim'])
        cyl(w, tx, ty, 0.48 + 7.45, 0.48 + 9.6, 1.48, 0.08, p['roof'], n=4, phase=math.pi / 4, quad=CraftWorkshop.ROOF)
    else:
        bbox(w, tx, ty, 0.48 + 3.5, 2.25, 2.25, 7.0, p['wall2'])
        qbox(w, tx, ty - 1.16, 6.2, 1.05, 0.10, 1.05, p['trim'])
        dome_cupola(tx, ty, 0.48 + 7.0, 1.02, 2.25, p, copper=(reg in ('hanse', 'spanish')))
    doorway_unit(w, -0.7, -dp * 0.5, 0.48, 0.92, 1.78, door_col=p['wood'], frame_col=p['trim'])


def build_chapel(reg, p):
    # Harbor chapel / sea-goddess temple (~5.0 x 4.8 x 7.8h)
    wd, dp, hh = 4.8, 4.6, 4.0
    bbox(w, 0, 0, 0.24, wd + 0.18, dp + 0.18, 0.48, p['stone'])
    bbox(w, 0, 0, 0.48 + hh * 0.5, wd, dp, hh, p['wall'])
    doorway_unit(w, 0, -dp * 0.5, 0.48, 1.15, 2.15, door_col=p['wood'], frame_col=p['trim'])
    if reg == 'hanse':
        gable_roof(w, 0, 0, 0.48 + hh, wd, dp, 2.05, p['roof'], p['wall'], p['trim'], along_y=True, overhang=0.16, courses=4)
        stepped_gable(w, 0, -dp * 0.5 + 0.06, 0.48 + hh - 0.08, wd, 2.15, p['wall'], p['trim'], steps=5)
        cyl(w, 0, 0.8, 0.48 + hh + 1.8, 0.48 + hh + 3.6, 0.55, 0.05, p['accent'], n=8, quad=CraftWorkshop.ROOF)
    elif reg == 'med':
        gable_roof(w, 0, 0, 0.48 + hh, wd, dp, 1.55, p['roof'], p['wall'], p['trim'], along_y=True, overhang=0.28, courses=4)
        dome_cupola(0, 0.6, 0.48 + hh + 1.1, 1.15, 2.25, p, copper=True)
    elif reg == 'georgian':
        gable_roof(w, 0, 0, 0.48 + hh, wd, dp, 1.65, p['roof'], p['wall'], p['trim'], along_y=True, overhang=0.24, courses=4)
        dome_cupola(0, -1.2, 0.48 + hh + 1.1, 0.85, 2.45, p, copper=False)
    elif reg == 'spanish':
        gable_roof(w, 0, 0, 0.48 + hh, wd, dp, 1.45, p['roof'], p['wall'], p['trim'], along_y=True, overhang=0.30, courses=3)
        bell_gable(0, -dp * 0.5 + 0.14, 0.48 + hh + 0.2, 3.2, 2.45, p)
    else:
        # Canton Mazu Sea-Goddess Temple (天后宫) with double sweeping curved roofs & crimson entrance!
        canton_curved_roof(0, 0, 0.48 + hh, wd, dp, 1.75, p, along_y=False, tiered=True)
        bbox(w, 0, 0, 0.48 + hh + 1.55, 2.8, 2.4, 1.1, p['accent'])
        canton_curved_roof(0, 0, 0.48 + hh + 2.65, 2.9, 2.5, 1.15, p, along_y=False)
    side_windows(wd, dp, [2.4], p)


def build_beacon(reg, p):
    # Tall headland lighthouse (~4.4 x 4.2 x 19.6h)
    bbox(w, 0, 0, 0.75, 4.2, 4.0, 1.5, p['stone'])
    if reg == 'canton':
        # 5-tier octagonal Ming/Qing coastal navigation pagoda lighthouse (宝塔灯楼)!
        for t in range(5):
            r = 1.95 - t * 0.24
            z0 = 1.5 + t * 3.1
            cyl(w, 0, 0, z0, z0 + 2.55, r, r * 0.94, p['wall'] if t % 2 == 0 else p['accent'], n=8)
            cyl(w, 0, 0, z0 + 2.45, z0 + 3.15, r * 1.32, r * 0.86, p['roof'], n=8, quad=CraftWorkshop.ROOF)
        cyl(w, 0, 0, 17.0, 19.6, 1.05, 0.08, p['roof'], n=8, quad=CraftWorkshop.ROOF)
    elif reg == 'spanish':
        # Battered Morro-Castle colonial fortified lighthouse tower with sentry turrets!
        loft(w, [(0, 0, 1.5, 2.05, 2.05), (0, 0, 14.5, 1.48, 1.48)], p['wall'], n=10)
        cyl(w, 0, 0, 14.4, 15.2, 1.78, 1.78, p['stone'], n=10)
        cyl(w, 0, 0, 15.2, 17.6, 1.18, 1.15, p['glass'], n=10, quad=CraftWorkshop.TRIM)
        dome_cupola(0, 0, 17.5, 1.24, 2.0, p, copper=True)
    else:
        col_top = p['wall'] if reg == 'hanse' else (p['trim'] if reg == 'georgian' else p['stone'])
        loft(w, [(0, 0, 1.5, 1.92, 1.92), (0, 0, 14.8, 1.28, 1.28)], col_top, n=12)
        if reg == 'georgian':
            # Iconic Georgian red-and-white horizontal daymark bands proud of tapered shaft!
            for zb in (5.2, 10.2):
                r_lo = 1.92 + (1.28 - 1.92) * ((zb - 1.5) / 13.3) + 0.06
                r_hi = 1.92 + (1.28 - 1.92) * ((zb + 2.2 - 1.5) / 13.3) + 0.06
                cyl(w, 0, 0, zb, zb + 2.2, r_lo, r_hi, p['wall'], n=12)
        cyl(w, 0, 0, 14.7, 15.3, 1.65, 1.65, p['trim'], n=12)
        cyl(w, 0, 0, 15.3, 17.6, 1.12, 1.10, p['glass'], n=10, quad=CraftWorkshop.TRIM)
        dome_cupola(0, 0, 17.5, 1.20, 2.1, p, copper=(reg != 'georgian'))


def build_gate(reg, p):
    # Harbor customs archway gatehouse with clean non-coplanar upper lintel (~5.2 x 3.8 x 5.8h)
    wd, dp, hh = 5.0, 3.6, 4.2
    for sx in (-1.75, 1.75):
        bbox(w, sx, 0, 0.2 + hh * 0.5, 1.48, dp, hh, p['wall2'])
    bbox(w, 0, 0, 3.55, wd - 0.06, dp - 0.10, 1.65, p['wall'])
    if reg == 'canton':
        canton_curved_roof(0, 0, 4.35, wd + 0.2, dp + 0.2, 1.45, p, along_y=False)
    elif reg == 'hanse':
        for sx in (-1.75, 1.75):
            cyl(w, sx, 0, 4.2, 6.0, 0.92, 0.08, p['accent'], n=8, quad=CraftWorkshop.ROOF)
        gable_roof(w, 0, 0, 4.35, 2.4, dp, 1.15, p['roof'], p['wall'], p['trim'], along_y=False, overhang=0.14, courses=3)
    else:
        hip_roof(w, 0, 0, 4.35, wd, dp, 1.35, p['roof'], overhang=0.26, courses=3)
        if reg == 'spanish':
            bell_gable(0, -dp * 0.5 + 0.14, 4.4, 2.2, 1.4, p)


# ==================== GENERATE ALL 75 REGIONAL PORT MODELS ====================

ROLES = [
    ('house_narrow', build_house_narrow),
    ('house_tall', build_house_tall),
    ('arcade', build_arcade),
    ('warehouse', build_warehouse),
    ('court', build_court),
    ('hall', build_hall),
    ('shed', build_shed),
    ('chimney_works', build_chimney_works),
    ('kiln_bake', build_kiln_bake),
    ('cellar_flat', build_cellar_flat),
    ('dome_academy', build_dome_academy),
    ('tower_clock', build_tower_clock),
    ('chapel', build_chapel),
    ('beacon', build_beacon),
    ('gate', build_gate),
]

exported_objs = []
manifest = {}
total_tris = 0

for reg, p in PORTS.items():
    for role, builder in ROLES:
        key = f'{reg}_{role}'
        rng.seed(key)
        builder(reg, p)
        obj = w.build(f'PORT_{key}', ambient=True, uv_scale=2.4, resolve_overlaps=True)
        tris = sum(max(1, len(poly.vertices) - 2) for poly in obj.data.polygons)
        total_tris += tris
        exported_objs.append(obj)
        xs = [v.co.x for v in obj.data.vertices]
        ys = [v.co.y for v in obj.data.vertices]
        zs = [v.co.z for v in obj.data.vertices]
        manifest[key] = dict(
            region=reg, role=role,
            size=[round(max(xs) - min(xs), 3), round(max(zs) - min(zs), 3), round(max(ys) - min(ys), 3)],
            tris=tris,
        )

out_glb = HERE / 'port-regions.glb.gz'
out_json = HERE / 'port-regions.json'
export_glb(exported_objs, out_glb, compress_gz=True)
out_json.write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
print(f'Baked {len(exported_objs)} Sailing regional models -> {out_glb.name} '
      f'({out_glb.stat().st_size / 1024:.1f} KB gz), avg {total_tris // len(exported_objs)} tris/model')
