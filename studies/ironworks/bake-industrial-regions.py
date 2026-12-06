"""Bake 80 high-craft 19th-century Industrial Revolution buildings across 5 architectural traditions
(Victorian Brick & Terracotta, Hanseatic/Ruhr Steel & Copper, Pennine Honey-Stone & Slate,
New England Mill-Town Georgian, Continental Belle-Epoque Iron-Glass) using era_craft.py
multi-material PBR (world-tiling masonry/roof/wood, metallic iron/steel, reflective glass,
warm night-lit windows) + BVH AO pipeline.

Outputs:
  studies/ironworks/industrial-regions.glb.gz
  studies/ironworks/industrial-regions.json
"""
import json
import math
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.dont_write_bytecode = True
sys.path.insert(0, str(HERE.parent / 'era-growth'))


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
    era_material_set,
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
    sawtooth_roof,
    stepped_gable,
    tint_hex,
    window_unit,
)

init_blender_scene()
mats = era_material_set('industrial')
w = CraftWorkshop(mats)

# Rich, varied 19th-century industrial palettes with authentic terracotta, Welsh blue-slate,
# oxidized verdigris copper, warm cedar/ochre tile, and Parisian blue-zinc roofs.
PALETTES = {
    'lan': dict(  # Victorian Brick, Sandstone & Terracotta (Manchester / Saltaire / Stoke)
        wall=['b05b42', 'a4523b', 'bc674a'],
        wall2=['c9b99c', 'd4c5a8'],  # warm ashlar sandstone contrast
        wall3=['994a36', 'b56e4e'],  # ochre/kiln brick bay variation
        stone=['c7baa2', 'bab099'],
        roof=['a3533c', 'b56246', '8f4936'],       # warm Victorian terracotta clay tile
        roof_alt=['4b5d6e', '57697a', '455666'],   # Welsh blue-slate
        roof_copper='4c8678',                       # verdigris copper spires/domes
        accent='467468',   # heritage cast-iron green / verdigris
        shutter='3e5b54',  # refined deep heritage green
        iron='333a40',
        glass='446270',
        lit='e0a856',
        trim='cfc3ac',
        wood='5c3f2c',
        brick_dk='7d3c2d',
    ),
    'ruh': dict(  # Hanseatic / Ruhr Clinker-Brick, Steel & Patinated Copper (Essen / Hamburg)
        wall=['94503c', '854534', 'a45b43'],
        wall2=['c6b9a2', 'b8aa92'],  # warm limestone / buff brick contrast
        wall3=['7a3f30', 'a86a4c'],
        stone=['a59c8b', '968e7e'],
        roof=['4b7d73', '568a7f', '456f68'],       # patinated copper-teal roofs
        roof_alt=['984c38', 'ab5b43', '445362'],   # burnt clay pantile & slate blue
        roof_copper='558f82',
        accent='b35234',   # riveted oxide-red iron trusses
        shutter='3c4a52',
        iron='2e353b',
        glass='486775',
        lit='dfa452',
        trim='bfb39e',
        wood='4e3628',
        brick_dk='623025',
    ),
    'pen': dict(  # Yorkshire Honey-Sandstone & Blue Slate (Halifax / Bath / Cotswold)
        wall=['c4b292', 'b8a585', 'cfbe9e'],
        wall2=['a99b82', 'b5a78d'],
        wall3=['ba7958', 'c99f78'],  # warm ochre-brick companion bay
        stone=['b9ae99', 'c7bca7'],
        roof=['4c5e6f', '586b7d', '455564'],       # classic Welsh blue-grey slate
        roof_alt=['9a5c44', '7a7158', '5b6e66'],   # mossy stone-tile & russet ridge
        roof_copper='4f8275',
        accent='446e5e',   # bottle-green Victorian ironwork
        shutter='3e5a4f',
        iron='353c42',
        glass='46616e',
        lit='e2ad5c',
        trim='d6cbb6',
        wood='614734',
        brick_dk='7d6f5c',
    ),
    'neg': dict(  # New England Georgian Brick, Cream Clapboard & Cedar/Tin Roofs (Lowell / Salem)
        wall=['b65e46', 'c36b52', 'a8543e'],
        wall2=['e0d7c3', 'd6ccb6'],  # warm painted timber clapboard
        wall3=['c9aa80', 'd4ba92'],  # colonial mustard/ochre timber
        stone=['aaa59a', '9e998e'],
        roof=['8a5e40', '9c6c4a', '7a5237'],       # warm cedar / russet shingle
        roof_alt=['4e7364', '9c513e', '4b5b6b'],   # standing-seam sage tin & terracotta
        roof_copper='528273',
        accent='e5decb',   # crisp ivory cupolas & cornices
        shutter='3c5450',  # refined colonial dark-sage shutters (never glaring white!)
        iron='363f45',
        glass='486878',
        lit='e5af5d',
        trim='ddd4c0',
        wood='6a4b34',
        brick_dk='8a4433',
    ),
    'bel': dict(  # Continental Belle-Epoque Limestone, Mansard & Art-Nouveau Iron-Glass (Paris / Vienna)
        wall=['dfd1b4', 'd6c6a6', 'e6d9be'],
        wall2=['cf9e74', 'c48f64'],  # warm apricot/sandstone facade
        wall3=['c7b699', 'd4a882'],
        stone=['c4b9a3', 'b8ad97'],
        roof=['4b5e70', '566b7e', '487d73'],       # Parisian blue-zinc & copper green
        roof_alt=['a95d44', '548b7e', '606e7c'],   # warm clay tile & verdigris
        roof_copper='4b8a7c',
        accent='4e887b',   # verdigris copper domes & pavilions
        shutter='465f68',  # French slate-blue shutters
        iron='323c44',
        glass='567e8e',
        lit='e8b361',
        trim='e4dac4',
        wood='614734',
        brick_dk='9b6a4e',
    ),
}


def pick_roof(p, alt=False):
    return pick(p['roof_alt'] if alt else p['roof'])


def facade_windows(x, y_front, z_levels, xs, ww, wh, p, facing='front', shutters=False, lit_chance=0.22):
    """Refined 19th-century sash windows with dark iron/timber frames and occasional warm lit panes."""
    for zl in z_levels:
        for wx in xs:
            is_lit = rng.random() < lit_chance
            window_unit(
                w, x + wx, y_front, zl, ww, wh, facing=facing,
                glass_col=p['lit'] if is_lit else p['glass'],
                frame_col=p['iron'],
                sill_col=p['stone'],
                shutters_col=p['shutter'] if shutters else None,
                glass_quad=CraftWorkshop.LIT if is_lit else CraftWorkshop.GLASS,
            )


def bay_projection(x, y_front, z0, bw, bh, depth, wall_col, p, roof_col=None):
    """Projecting Victorian bay window with hipped/sloped hood cap and warm sash windows."""
    bbox(w, x, y_front - depth * 0.5, z0 + bh * 0.5, bw, depth, bh, wall_col, quad=CraftWorkshop.MASONRY, bevel=0.04)
    qbox(w, x, y_front - depth * 0.5, z0 + 0.22, bw + 0.14, depth + 0.12, 0.42, p['stone'], quad=CraftWorkshop.MASONRY)
    # Sloped bay cap roof
    rc = roof_col or p['roof_copper']
    extrude(
        w,
        [(y_front - depth - 0.14, z0 + bh), (y_front + 0.04, z0 + bh),
         (y_front + 0.04, z0 + bh + 0.48), (y_front - depth * 0.45, z0 + bh + 0.34)],
        x - bw * 0.5 - 0.12, x + bw * 0.5 + 0.12, rc, quad=CraftWorkshop.ROOF, swap=True,
    )
    levels = (bh * 0.28, bh * 0.72) if bh > 2.8 else (bh * 0.52,)
    for z_off in levels:
        is_lit = rng.random() < 0.28
        window_unit(
            w, x, y_front - depth, z0 + z_off, bw * 0.60, min(1.22, bh * 0.32 if bh > 2.8 else bh * 0.52),
            facing='front',
            glass_col=p['lit'] if is_lit else p['glass'],
            frame_col=p['iron'], sill_col=p['stone'],
            glass_quad=CraftWorkshop.LIT if is_lit else CraftWorkshop.GLASS,
        )


def factory_glazing_wall(x, y, z0, length, height, bays, p, facing='front', arched=True):
    """Tall multi-pane cast-iron factory windows with brick pilasters & warm interior lit panes."""
    s = -1 if facing == 'front' else 1
    step = length / bays
    for i in range(bays + 1):
        px = x - length * 0.5 + i * step
        qbox(w, px, y + s * 0.11, z0 + height * 0.5, 0.36, 0.22, height + 0.24, p['brick_dk'], quad=CraftWorkshop.MASONRY)
    for i in range(bays):
        bx = x - length * 0.5 + (i + 0.5) * step
        ww = step * 0.64
        wh = height * 0.74
        zc = z0 + height * 0.52
        is_lit = rng.random() < 0.26
        qbox(w, bx, y + s * 0.04, zc, ww, 0.05, wh, p['lit'] if is_lit else p['glass'],
             quad=CraftWorkshop.LIT if is_lit else CraftWorkshop.GLASS)
        # Cast-iron metallic grid mullions (clean depth separation: glass 0.04, V-bars 0.08, H-bars 0.105)
        for dx in (-ww * 0.26, 0, ww * 0.26):
            qbox(w, bx + dx, y + s * 0.08, zc, 0.06, 0.03, wh - 0.02, p['iron'], quad=CraftWorkshop.METAL)
        for dz in (-wh * 0.26, 0, wh * 0.26):
            qbox(w, bx, y + s * 0.105, zc + dz, ww - 0.02, 0.028, 0.06, p['iron'], quad=CraftWorkshop.METAL)
        qbox(w, bx, y + s * 0.14, zc - wh * 0.52, ww + 0.22, 0.22, 0.16, p['stone'], quad=CraftWorkshop.MASONRY)
        if arched:
            qbox(w, bx, y + s * 0.13, zc + wh * 0.54, ww + 0.20, 0.18, 0.22, p['trim'], quad=CraftWorkshop.TRIM)


def cupola_belfry(x, y, z0, rw, h, p, dome=False):
    """Rooftop clock/bell cupola with glazed lantern and verdigris copper dome or slate spire."""
    bbox(w, x, y, z0 + h * 0.28, rw * 1.12, rw * 1.12, h * 0.56, p['trim'], quad=CraftWorkshop.MASONRY, bevel=0.03)
    for side in (-1, 1):
        qbox(w, x + side * (rw * 0.56 + 0.03), y, z0 + h * 0.30, 0.06, rw * 0.50, h * 0.34, p['lit'], quad=CraftWorkshop.LIT)
        qbox(w, x, y + side * (rw * 0.56 + 0.03), z0 + h * 0.30, rw * 0.50, 0.06, h * 0.34, p['lit'], quad=CraftWorkshop.LIT)
    cyl(w, x, y, z0 + h * 0.56, z0 + h * 0.86, rw * 0.52, rw * 0.48, p['trim'], n=8, quad=CraftWorkshop.TRIM)
    if dome:
        loft(w, [(x, y, z0 + h * 0.84, rw * 0.58, rw * 0.58),
                 (x, y, z0 + h * 1.12, rw * 0.42, rw * 0.42),
                 (x, y, z0 + h * 1.34, 0.06, 0.06)], p['roof_copper'], n=10, quad=CraftWorkshop.ROOF, smooth=True)
    else:
        cyl(w, x, y, z0 + h * 0.86, z0 + h * 1.42, rw * 0.62, 0.05, pick_roof(p), n=8, quad=CraftWorkshop.ROOF)
    rod(w, (x, y, z0 + h * 1.32), (x, y, z0 + h * 1.76), 0.045, p['iron'], n=5, quad=CraftWorkshop.METAL)


# ==================== 1. HOUSING BUILDERS (5 regions x 6 = 30 models) ====================

def build_row_a(reg, p):
    # Charming two-family artisan townhouses / cottages (fits rail_cottages ~8.7 x 6.3 x 6.9h)
    wd, dp, hh = 8.4, 5.8, 4.4
    bbox(w, 0, 0, 0.28, wd + 0.18, dp + 0.18, 0.56, p['stone'])
    if reg == 'lan':
        # Two-tone Victorian red-brick & sandstone paired bay-window townhouses with terracotta roof
        bbox(w, -wd * 0.25, 0, 0.56 + hh * 0.5, wd * 0.50, dp, hh, p['wall'])
        bbox(w, wd * 0.25, 0.18, 0.56 + hh * 0.54, wd * 0.50, dp - 0.36, hh * 1.08, p['wall3'])
        gable_roof(w, -wd * 0.25, 0, 0.56 + hh, wd * 0.52, dp, 1.85, p['roof'], p['wall'], p['trim'], along_y=False, overhang=0.22, courses=4)
        gable_roof(w, wd * 0.25, 0.18, 0.56 + hh * 1.08, wd * 0.52, dp - 0.36, 1.85, p['roof_alt'], p['wall3'], p['trim'], along_y=True, overhang=0.20, courses=4)
        bay_projection(-2.2, -dp * 0.5, 0.56, 2.0, 3.6, 0.68, p['wall2'], p, roof_col=p['roof_copper'])
        bay_projection(2.2, -dp * 0.5 + 0.18, 0.56, 2.0, 1.95, 0.62, p['wall'], p, roof_col=p['roof_copper'])
        doorway_unit(w, -0.65, -dp * 0.5, 0.56, 0.92, 1.95, door_col=p['accent'], frame_col=p['trim'])
        doorway_unit(w, 0.72, -dp * 0.5 + 0.18, 0.56, 0.92, 1.95, door_col=p['wood'], frame_col=p['trim'])
        facade_windows(2.2, -dp * 0.5 + 0.18, [3.8], [0], 1.22, 1.25, p)
        chimney_stack(w, -3.5, 0.3, 4.8, 7.2, 0.68, p['brick_dk'], p['trim'])
        chimney_stack(w, 3.5, 0.3, 5.1, 7.4, 0.68, p['brick_dk'], p['trim'])
    elif reg == 'ruh':
        # Hanseatic stepped-gable twin merchant cottages in warm clinker brick & copper-teal roof
        bbox(w, 0, 0, 0.56 + hh * 0.5, wd, dp, hh, p['wall'])
        gable_roof(w, 0, 0, 0.56 + hh, wd - 0.2, dp, 2.05, p['roof'], p['wall'], p['iron'], along_y=True, overhang=0.14, courses=4)
        for sx in (-2.1, 2.1):
            stepped_gable(w, sx, -dp * 0.5 - 0.12, 0.56 + hh - 0.05, 4.0, 2.05, p['wall'] if sx < 0 else p['wall2'], p['trim'], steps=5)
            doorway_unit(w, sx - 0.85, -dp * 0.5, 0.56, 0.94, 2.0, door_col=p['accent'], frame_col=p['trim'])
            facade_windows(sx, -dp * 0.5, [1.75, 3.65], [0.75], 1.12, 1.25, p, shutters=True)
        facade_windows(0, -dp * 0.5, [3.65], [-2.95, 1.25], 1.05, 1.20, p, shutters=True)
        chimney_stack(w, 0, 1.4, 5.0, 7.3, 0.72, p['brick_dk'], p['stone'])
    elif reg == 'pen':
        # Yorkshire honey-sandstone weavers' cottages with projecting gabled porch & slate roof
        bbox(w, 0, 0, 0.56 + hh * 0.5, wd, dp, hh, p['wall'])
        gable_roof(w, 0, 0, 0.56 + hh, wd, dp, 1.85, p['roof'], p['wall'], p['stone'], along_y=False, overhang=0.22, courses=4)
        # Central projecting timbered-stone porch + upper attic dormer gable
        bbox(w, 0, -dp * 0.5 - 0.42, 0.56 + 1.25, 2.35, 0.92, 2.5, p['wall2'])
        gable_roof(w, 0, -dp * 0.5 - 0.42, 0.56 + 2.5, 2.5, 1.1, 0.95, p['roof_alt'], p['wall2'], p['stone'], along_y=True, overhang=0.16, courses=2)
        dormer_unit(w, -2.2, -dp * 0.5 + 0.65, 0.56 + hh + 0.1, 1.45, 1.25, p['wall2'], p['roof'], p['glass'])
        dormer_unit(w, 2.2, -dp * 0.5 + 0.65, 0.56 + hh + 0.1, 1.45, 1.25, p['wall2'], p['roof'], p['glass'])
        doorway_unit(w, 0, -dp * 0.5 - 0.88, 0.56, 0.98, 1.98, door_col=p['accent'], frame_col=p['stone'])
        facade_windows(0, -dp * 0.5, [1.80, 3.70], [-2.75, 2.75], 1.35, 1.18, p, shutters=True)
        facade_windows(0, -dp * 0.5, [3.70], [0], 1.15, 1.15, p)
        chimney_stack(w, -3.6, 0.2, 5.1, 7.2, 0.74, p['stone'], p['trim'])
        chimney_stack(w, 3.6, 0.2, 5.1, 7.2, 0.74, p['stone'], p['trim'])
    elif reg == 'neg':
        # New England clapboard cottage with full-width timber porch, warm cedar roof & front dormer
        bbox(w, 0, 0.35, 0.56 + hh * 0.48, wd, dp - 0.9, hh * 0.96, p['wall2'])
        gable_roof(w, 0, 0.35, 0.56 + hh * 0.96, wd, dp - 0.9, 2.05, p['roof'], p['wall2'], p['trim'], along_y=False, overhang=0.28, courses=4)
        qbox(w, 0, -dp * 0.5 + 0.52, 0.52, wd - 0.25, 1.35, 0.22, p['wood'], quad=CraftWorkshop.WOOD)
        for px in (-3.6, -1.2, 1.2, 3.6):
            qbox(w, px, -dp * 0.5 + 0.05, 1.75, 0.18, 0.18, 2.35, p['trim'], quad=CraftWorkshop.WOOD)
        extrude(w, [(-dp * 0.5 - 0.15, 2.85), (-dp * 0.5 + 1.15, 3.45), (-dp * 0.5 + 1.15, 3.60), (-dp * 0.5 - 0.15, 2.98)],
                -wd * 0.5 + 0.05, wd * 0.5 - 0.05, pick_roof(p, alt=True), quad=CraftWorkshop.ROOF, swap=True)
        doorway_unit(w, 0, 0.35 - (dp - 0.9) * 0.5, 0.56, 1.05, 2.05, door_col=p['wall'], frame_col=p['trim'], stoop=False)
        facade_windows(0, 0.35 - (dp - 0.9) * 0.5, [1.8, 3.65], [-2.5, 2.5], 1.10, 1.25, p, shutters=True)
        dormer_unit(w, 0, -1.15, 5.05, 1.75, 1.35, p['wall2'], p['roof'], p['glass'])
        chimney_stack(w, 0, 0.6, 5.2, 7.4, 0.72, p['wall'], p['trim'])
    else:
        # Belle-Epoque Parisian cream-limestone townhouse with steep blue-zinc mansard & wrought-iron balconies
        bbox(w, 0, 0, 0.56 + hh * 0.5, wd, dp, hh, p['wall'])
        qbox(w, 0, 0, 0.56 + hh * 0.52, wd + 0.16, dp + 0.16, 0.18, p['trim'])
        mansard_roof(w, 0, 0, 0.56 + hh, wd, dp, 1.95, p['roof'], p['trim'])
        for dx in (-2.2, 0, 2.2):
            dormer_unit(w, dx, -dp * 0.5 + 0.45, 0.56 + hh + 0.16, 1.22, 1.32, p['trim'], p['roof_copper'], p['glass'])
        doorway_unit(w, 0, -dp * 0.5, 0.56, 1.12, 2.15, door_col=p['accent'], frame_col=p['trim'])
        facade_windows(0, -dp * 0.5, [1.85], [-2.6, 2.6], 1.08, 1.35, p, shutters=True)
        facade_windows(0, -dp * 0.5, [3.75], [-2.6, 0, 2.6], 1.08, 1.30, p, shutters=True)
        for bx in (-2.6, 0, 2.6):
            qbox(w, bx, -dp * 0.5 - 0.22, 3.22, 1.28, 0.26, 0.54, p['iron'], quad=CraftWorkshop.METAL)
    facade_windows(0, dp * 0.5, [1.85, 3.7], [-2.4, 0, 2.4], 1.02, 1.15, p, facing='back')
    for sf in ('left', 'right'):
        sx = -wd * 0.5 if sf == 'left' else wd * 0.5
        facade_windows(sx, 0, [1.85, 3.70], [0], 1.12, 1.15, p, facing=sf)


def build_row_b(reg, p):
    # Articulated 4-townhouse European/Victorian street terrace (fits coal_terraces ~19.9 x 4.95 x 6.0h)
    # Deliberately broken into stepped heights, alternating wall colors, varied roofs & gables — ZERO barracks!
    wd, dp, hh = 19.2, 4.6, 4.2
    bays = 4
    step = wd / bays
    bbox(w, 0, 0, 0.25, wd + 0.2, dp + 0.2, 0.50, p['stone'])
    wall_cycle = [p['wall'], p['wall2'], p['wall3'], p['wall']]
    roof_cycle = [p['roof'], p['roof_alt'], p['roof'], p['roof_alt']]
    if reg == 'lan':
        # Varied Victorian red-brick & ochre townhouses with alternating bay windows, cross-gables & terracotta/slate roofs
        heights_h = [4.1, 4.75, 4.35, 4.05]
        for i in range(bays):
            bx = -wd * 0.5 + (i + 0.5) * step
            hi = heights_h[i]
            col = wall_cycle[i]
            rc = roof_cycle[i]
            bbox(w, bx, 0, 0.5 + hi * 0.5, step - 0.04, dp, hi, col)
            if i % 2 == 1:
                gable_roof(w, bx, 0, 0.5 + hi, step - 0.06, dp, 1.65, rc, col, p['trim'], along_y=True, overhang=0.16, courses=3)
            else:
                gable_roof(w, bx, 0, 0.5 + hi, step - 0.04, dp, 1.48, rc, col, p['trim'], along_y=False, overhang=0.16, courses=3)
                dormer_unit(w, bx, -dp * 0.5 + 0.55, 0.5 + hi + 0.08, 1.32, 1.08, p['trim'], rc, p['glass'])
            doorway_unit(w, bx - 1.12, -dp * 0.5, 0.5, 0.88, 1.88, door_col=p['accent'] if i % 2 == 0 else p['wood'], frame_col=p['trim'])
            bay_projection(bx + 0.88, -dp * 0.5, 0.5, 1.85, 2.05 if i % 2 == 0 else 3.65, 0.52, p['wall2'] if i % 2 == 0 else col, p)
            facade_windows(bx, -dp * 0.5, [3.55], [-1.05] + ([0.88] if i % 2 == 0 else []), 1.0, 1.15, p)
            if i < bays - 1:
                chimney_stack(w, bx + step * 0.5, 0.15, 4.6, 6.75, 0.62, p['brick_dk'], p['trim'])
    elif reg == 'ruh':
        # Hanseatic stepped-gable merchant row with copper-teal & clay-tile roofs and warm sandstone accents
        heights_h = [4.05, 4.75, 4.55, 4.15]
        for i in range(bays):
            bx = -wd * 0.5 + (i + 0.5) * step
            hi = heights_h[i]
            col = wall_cycle[i]
            rc = roof_cycle[i]
            bbox(w, bx, 0, 0.5 + hi * 0.5, step - 0.04, dp, hi, col)
            gable_roof(w, bx, 0, 0.5 + hi, step - 0.1, dp, 1.55, rc, col, p['iron'], along_y=True, overhang=0.10, courses=3)
            stepped_gable(w, bx, -dp * 0.5 - 0.10, 0.5 + hi - 0.05, step - 0.16, 1.62, col, p['trim'], steps=4)
            doorway_unit(w, bx - 1.05, -dp * 0.5, 0.5, 0.90, 1.88, door_col=p['accent'] if i % 2 == 1 else p['wood'], frame_col=p['trim'])
            facade_windows(bx, -dp * 0.5, [1.7, 3.50], [0.85], 1.12, 1.20, p, shutters=True)
            facade_windows(bx, -dp * 0.5, [3.50], [-1.02], 1.0, 1.15, p, shutters=True)
    elif reg == 'pen':
        # Cotswold / Yorkshire honey-stone row with projecting central gabled house & alternating dormers
        heights_h = [4.0, 4.65, 4.65, 4.0]
        for i in range(bays):
            bx = -wd * 0.5 + (i + 0.5) * step
            hi = heights_h[i]
            dy = -0.28 if i in (1, 2) else 0.0
            col = p['wall'] if i in (0, 3) else p['wall3']
            rc = p['roof'] if i in (0, 3) else p['roof_alt']
            bbox(w, bx, dy, 0.5 + hi * 0.5, step - 0.04, dp + (0.45 if dy else 0), hi, col)
            gable_roof(w, bx, dy, 0.5 + hi, step - 0.04, dp + (0.45 if dy else 0), 1.55, rc, col, p['stone'], along_y=(i in (1, 2)), overhang=0.18, courses=3)
            if i in (0, 3):
                dormer_unit(w, bx, -dp * 0.5 + 0.55, 0.5 + hi + 0.08, 1.35, 1.08, p['wall2'], rc, p['glass'])
            doorway_unit(w, bx - 1.0, -dp * 0.5 + dy - (0.22 if dy else 0), 0.5, 0.88, 1.88, door_col=p['accent'], frame_col=p['stone'])
            facade_windows(bx, -dp * 0.5 + dy - (0.22 if dy else 0), [1.75, 3.55], [0.85], 1.35, 1.12, p, shutters=True)
        chimney_stack(w, -6.5, 0, 4.6, 6.7, 0.68, p['stone'], p['trim'])
        chimney_stack(w, 6.5, 0, 4.6, 6.7, 0.68, p['stone'], p['trim'])
    elif reg == 'neg':
        # New England mixed clapboard & warm brick townhouse row with porch hoods, dormers & varied cedar/tin roofs
        heights_h = [4.25, 4.05, 4.55, 4.15]
        for i in range(bays):
            bx = -wd * 0.5 + (i + 0.5) * step
            hi = heights_h[i]
            col = wall_cycle[i]
            rc = roof_cycle[i]
            bbox(w, bx, 0, 0.5 + hi * 0.5, step - 0.04, dp, hi, col)
            gable_roof(w, bx, 0, 0.5 + hi, step - 0.04, dp, 1.58, rc, col, p['trim'], along_y=(i == 2), overhang=0.20, courses=3)
            doorway_unit(w, bx - 0.95, -dp * 0.5, 0.5, 0.94, 1.92, door_col=p['shutter'], frame_col=p['trim'])
            # Pitched wooden porch hood
            qbox(w, bx - 0.95, -dp * 0.5 - 0.34, 2.58, 1.45, 0.72, 0.14, p['roof_copper'], quad=CraftWorkshop.ROOF)
            facade_windows(bx, -dp * 0.5, [1.75, 3.52], [0.95], 1.02, 1.18, p, shutters=True)
            facade_windows(bx, -dp * 0.5, [3.52], [-0.95], 0.98, 1.15, p, shutters=True)
            if i != 2:
                dormer_unit(w, bx, -dp * 0.5 + 0.60, 0.5 + hi + 0.10, 1.28, 1.12, p['wall2'], rc, p['glass'])
        for sx in (-wd * 0.45, 0, wd * 0.45):
            chimney_stack(w, sx, 0.2, 4.8, 6.9, 0.64, p['wall'], p['trim'])
    else:
        # Belle-Epoque stepped cream & apricot Parisian townhouse row with copper/zinc mansards & iron balconies
        heights_h = [4.0, 4.55, 4.55, 4.05]
        for i in range(bays):
            bx = -wd * 0.5 + (i + 0.5) * step
            hi = heights_h[i]
            col = wall_cycle[i]
            rc = p['roof_copper'] if i in (1, 2) else pick(p['roof'])
            bbox(w, bx, 0, 0.5 + hi * 0.5, step - 0.04, dp, hi, col)
            mansard_roof(w, bx, 0, 0.5 + hi, step - 0.06, dp, 1.58, rc, p['trim'])
            doorway_unit(w, bx - 1.0, -dp * 0.5, 0.5, 0.94, 1.95, door_col=p['accent'], frame_col=p['trim'])
            facade_windows(bx, -dp * 0.5, [1.75, 3.48], [0.95], 1.02, 1.22, p, shutters=True)
            facade_windows(bx, -dp * 0.5, [3.48], [-1.0], 1.02, 1.22, p, shutters=True)
            qbox(w, bx, -dp * 0.5 - 0.22, 2.95, 2.8, 0.28, 0.48, p['iron'], quad=CraftWorkshop.METAL)
            dormer_unit(w, bx, -dp * 0.5 + 0.42, 0.5 + hi + 0.14, 1.22, 1.15, p['trim'], rc, p['glass'])
    facade_windows(0, dp * 0.5, [1.75, 3.45], [-6.5, -2.2, 2.2, 6.5], 1.02, 1.15, p, facing='back')


def build_loft(reg, p):
    # Artisan / craftsman workshop loft (fits weaver_lofts ~13.0 x 6.4 x 8.95h & lodgings)
    wd, dp, hh = 12.6, 6.0, 6.2
    bbox(w, 0, 0, 0.30, wd + 0.2, dp + 0.2, 0.60, p['stone'])
    if reg == 'lan':
        # Victorian 3-story brick artisan loft with terracotta/slate sawtooth skylight studio & corner turret
        bbox(w, 0, 0, 0.6 + hh * 0.5, wd, dp, hh, p['wall'])
        qbox(w, 0, 0, 0.6 + hh + 0.15, wd + 0.24, dp + 0.24, 0.32, p['trim'])
        sawtooth_roof(w, 0, 0, 0.6 + hh + 0.25, wd - 0.4, dp - 0.4, 1.85, 3, p['roof'], p['glass'], p['iron'])
        for sx in (-3.6, 3.6):
            doorway_unit(w, sx, -dp * 0.5, 0.6, 1.05, 2.05, door_col=p['accent'], frame_col=p['trim'])
        facade_windows(0, -dp * 0.5, [1.85], [-1.2, 1.2], 1.32, 1.32, p)
        facade_windows(0, -dp * 0.5, [3.85, 5.75], [-4.2, -1.4, 1.4, 4.2], 1.48, 1.28, p)
    elif reg == 'ruh':
        # Hanseatic brick loft with projecting glazed stair tower & patinated copper roof
        bbox(w, 0, 0, 0.6 + hh * 0.5, wd, dp, hh, p['wall'])
        gable_roof(w, 0, 0, 0.6 + hh, wd, dp, 2.05, p['roof'], p['wall'], p['iron'], along_y=False, overhang=0.20, courses=4)
        bbox(w, 0, -dp * 0.5 - 0.35, 0.6 + hh * 0.56, 2.8, 1.4, hh * 1.12, p['wall2'])
        hip_roof(w, 0, -dp * 0.5 - 0.35, 0.6 + hh * 1.12, 2.9, 1.5, 1.15, p['roof_copper'], overhang=0.16, courses=2)
        qbox(w, 0, -dp * 0.5 - 1.08, 4.5, 1.15, 0.05, 4.7, p['lit'], quad=CraftWorkshop.LIT)
        for zbar in (2.8, 3.8, 4.8, 5.8):
            qbox(w, 0, -dp * 0.5 - 1.12, zbar, 1.22, 0.04, 0.10, p['iron'], quad=CraftWorkshop.METAL)
        doorway_unit(w, 0, -dp * 0.5 - 1.05, 0.6, 1.15, 2.1, door_col=p['accent'], frame_col=p['trim'])
        facade_windows(0, -dp * 0.5, [1.85, 3.85, 5.75], [-4.3, -2.5, 2.5, 4.3], 1.08, 1.28, p, shutters=True)
    elif reg == 'pen':
        # Yorkshire honey-stone weaver loom-house with hoisting gable & slate roof
        bbox(w, 0, 0, 0.6 + hh * 0.5, wd, dp, hh, p['wall'])
        gable_roof(w, 0, 0, 0.6 + hh, wd, dp, 2.10, p['roof'], p['wall'], p['stone'], along_y=False, overhang=0.22, courses=4)
        bbox(w, 0, -dp * 0.5 + 0.8, 0.6 + hh + 0.65, 2.9, 1.8, 1.5, p['wall2'])
        gable_roof(w, 0, -dp * 0.5 + 0.8, 0.6 + hh + 1.4, 3.0, 2.0, 1.05, p['roof_alt'], p['wall2'], p['stone'], along_y=True, overhang=0.16, courses=2)
        rod(w, (0, -dp * 0.5, 0.6 + hh + 1.65), (0, -dp * 0.5 - 1.25, 0.6 + hh + 1.65), 0.09, p['wood'], n=5, quad=CraftWorkshop.WOOD)
        # Ribbon weaver attic window with stone mullions
        qbox(w, 0, -dp * 0.5 - 0.04, 5.75, 10.6, 0.08, 1.28, p['stone'])
        qbox(w, 0, -dp * 0.5 - 0.09, 5.75, 10.2, 0.04, 0.98, p['glass'], quad=CraftWorkshop.GLASS)
        for mx in (-3.4, -1.7, 0, 1.7, 3.4):
            qbox(w, mx, -dp * 0.5 - 0.13, 5.75, 0.14, 0.06, 1.04, p['stone'])
        for sx in (-3.4, 3.4):
            doorway_unit(w, sx, -dp * 0.5, 0.6, 0.98, 1.98, door_col=p['accent'], frame_col=p['stone'])
        facade_windows(0, -dp * 0.5, [1.85, 3.80], [-5.0, -1.2, 1.2, 5.0], 1.22, 1.22, p, shutters=True)
    elif reg == 'neg':
        # New England brick & clapboard boarding loft with cedar hip roof & white clock cupola
        bbox(w, 0, 0, 0.6 + hh * 0.45, wd, dp, hh * 0.9, p['wall'])
        qbox(w, 0, 0, 0.6 + hh * 0.9, wd + 0.24, dp + 0.24, 0.24, p['trim'])
        hip_roof(w, 0, 0, 0.6 + hh * 0.9 + 0.1, wd, dp, 1.90, p['roof'], overhang=0.28, courses=4)
        cupola_belfry(0, 0, 0.6 + hh * 0.9 + 1.75, 1.68, 1.85, p, dome=True)
        for sx in (-3.2, 3.2):
            doorway_unit(w, sx, -dp * 0.5, 0.6, 1.05, 2.02, door_col=p['shutter'], frame_col=p['trim'])
        facade_windows(0, -dp * 0.5, [1.85, 3.75, 5.35], [-4.8, -1.6, 1.6, 4.8], 1.02, 1.22, p, shutters=True)
    else:
        # Belle-Epoque Parisian cream-stone atelier loft with iron balcony railings & curved copper mansard
        bbox(w, 0, 0, 0.6 + hh * 0.48, wd, dp, hh * 0.96, p['wall'])
        mansard_roof(w, 0, 0, 0.6 + hh * 0.96, wd, dp, 2.15, p['roof'], p['trim'])
        for dx in (-4.0, -1.35, 1.35, 4.0):
            dormer_unit(w, dx, -dp * 0.5 + 0.45, 0.6 + hh * 0.96 + 0.18, 1.25, 1.45, p['trim'], p['roof_copper'], p['glass'])
        qbox(w, 0, -dp * 0.5 - 0.36, 3.05, wd - 0.3, 0.72, 0.18, p['trim'])
        qbox(w, 0, -dp * 0.5 - 0.68, 3.48, wd - 0.3, 0.09, 0.68, p['iron'], quad=CraftWorkshop.METAL)
        arcade_row(w, 0, -dp * 0.5 + 0.3, 0.6, wd - 0.6, 0.85, 2.45, 4, p['stone'])
        facade_windows(0, -dp * 0.5, [4.25, 5.85], [-4.2, -1.4, 1.4, 4.2], 1.12, 1.32, p, shutters=True)
    facade_windows(0, dp * 0.5, [1.9, 3.85, 5.65], [-4.2, -1.4, 1.4, 4.2], 1.08, 1.20, p, facing='back')
    for sf in ('left', 'right'):
        sx = -wd * 0.5 if sf == 'left' else wd * 0.5
        facade_windows(sx, 0, [1.9, 3.85, 5.65], [0], 1.20, 1.20, p, facing=sf)


def build_flats_a(reg, p):
    # Grand multi-story apartment block (fits company_flats ~15.2 x 8.8 x 12.5h)
    wd, dp, hh = 14.6, 8.2, 9.2
    bbox(w, 0, 0, 0.40, wd + 0.24, dp + 0.24, 0.80, p['stone'])
    if reg == 'lan':
        # Victorian 4-story corner-turret apartment block with terracotta hip roof & verdigris copper spire
        bbox(w, 0, 0, 0.8 + hh * 0.5, wd, dp, hh, p['wall'])
        for zb in (3.2, 6.2, 9.8):
            qbox(w, 0, 0, zb, wd + 0.24, dp + 0.24, 0.22, p['trim'])
        hip_roof(w, 0, 0, 0.8 + hh, wd, dp, 2.45, p['roof'], overhang=0.26, courses=5)
        tx, ty = wd * 0.5 - 0.35, -dp * 0.5 + 0.35
        cyl(w, tx, ty, 0.0, 0.8 + hh + 0.6, 1.80, 1.75, p['wall2'], n=12)
        cyl(w, tx, ty, 0.8 + hh + 0.55, 0.8 + hh + 3.1, 1.98, 0.08, p['roof_copper'], n=12, quad=CraftWorkshop.ROOF, smooth=True)
        for zt in (2.2, 4.7, 7.2, 9.3):
            cyl(w, tx, ty, zt - 0.08, zt + 0.08, 1.86, 1.86, p['trim'], n=12)
        doorway_unit(w, -1.5, -dp * 0.5, 0.8, 1.45, 2.35, door_col=p['accent'], frame_col=p['trim'])
        facade_windows(0, -dp * 0.5, [2.1, 4.6, 7.1, 9.1], [-5.2, -3.2, 0.8, 2.8], 1.15, 1.50, p)
        chimney_stack(w, -4.5, 1.8, 9.5, 12.6, 0.85, p['brick_dk'], p['trim'])
        chimney_stack(w, 2.5, 1.8, 9.5, 12.6, 0.85, p['brick_dk'], p['trim'])
    elif reg == 'ruh':
        # U-shaped Hanseatic brick courtyard Hof with arched gatehouse & copper/clay twin stepped gables
        bbox(w, 0, 1.8, 0.8 + hh * 0.5, wd, 4.6, hh, p['wall'])
        for sx in (-wd * 0.5 + 2.3, wd * 0.5 - 2.3):
            bbox(w, sx, -1.8, 0.8 + hh * 0.45, 4.6, 4.6, hh * 0.9, p['wall2'])
            gable_roof(w, sx, -1.8, 0.8 + hh * 0.9, 4.6, 4.6, 2.15, p['roof'], p['wall2'], p['iron'], along_y=True, overhang=0.16, courses=4)
            stepped_gable(w, sx, -4.1 - 0.12, 0.8 + hh * 0.9 - 0.05, 4.5, 2.25, p['wall2'], p['trim'], steps=5)
            facade_windows(sx, -4.1, [2.1, 4.5, 6.9, 8.6], [-1.0, 1.0], 1.05, 1.40, p, shutters=True)
        gable_roof(w, 0, 1.8, 0.8 + hh, wd, 4.6, 2.2, p['roof_alt'], p['wall'], p['iron'], along_y=False, overhang=0.18, courses=4)
        arcade_row(w, 0, -3.7, 0.8, 5.4, 0.8, 3.0, 3, p['wall'])
        facade_windows(0, -0.5, [4.6, 7.1, 9.1], [-2.0, 0, 2.0], 1.15, 1.45, p)
    elif reg == 'pen':
        # Pennine monumental honey-sandstone block with ground arcade, twin projecting gables & blue-slate roof
        bbox(w, 0, 0, 0.8 + hh * 0.5, wd, dp, hh, p['wall'])
        arcade_row(w, 0, -dp * 0.5 + 0.35, 0.8, wd - 1.2, 0.85, 2.75, 5, p['stone'])
        gable_roof(w, 0, 0, 0.8 + hh, wd, dp, 2.35, p['roof'], p['wall'], p['stone'], along_y=False, overhang=0.22, courses=5)
        for sx in (-3.6, 3.6):
            bbox(w, sx, -dp * 0.5 + 1.0, 0.8 + hh + 0.4, 3.6, 2.4, 1.4, p['wall2'])
            gable_roof(w, sx, -dp * 0.5 + 1.0, 0.8 + hh + 1.1, 3.6, 2.5, 1.35, p['roof_alt'], p['wall2'], p['stone'], along_y=True, overhang=0.16, courses=3)
        facade_windows(0, -dp * 0.5, [4.6, 7.1, 9.0], [-5.2, -2.6, 0, 2.6, 5.2], 1.20, 1.45, p, shutters=True)
        chimney_stack(w, -6.4, 0, 9.2, 12.6, 0.88, p['stone'], p['trim'])
        chimney_stack(w, 6.4, 0, 9.2, 12.6, 0.88, p['stone'], p['trim'])
    elif reg == 'neg':
        # New England grand brick & ivory-portico boarding house with warm roof & clock belfry
        bbox(w, 0, 0, 0.8 + hh * 0.46, wd, dp, hh * 0.92, p['wall'])
        qbox(w, 0, 0, 0.8 + hh * 0.92, wd + 0.3, dp + 0.3, 0.28, p['trim'])
        hip_roof(w, 0, 0, 0.8 + hh * 0.92 + 0.14, wd, dp, 2.15, p['roof_alt'], overhang=0.30, courses=5)
        cupola_belfry(0, -0.46, 0.8 + hh * 0.92 + 1.95, 2.15, 2.15, p, dome=True)
        for px in (-1.9, -0.7, 0.7, 1.9):
            cyl(w, px, -dp * 0.5 - 0.75, 0.8, 3.5, 0.18, 0.16, p['trim'], n=8, quad=CraftWorkshop.TRIM)
        qbox(w, 0, -dp * 0.5 - 0.42, 3.62, 4.4, 1.25, 0.32, p['trim'])
        doorway_unit(w, 0, -dp * 0.5, 0.8, 1.45, 2.35, door_col=p['wood'], frame_col=p['trim'])
        facade_windows(0, -dp * 0.5, [2.1, 4.6, 7.0, 8.8], [-5.4, -3.2, 3.2, 5.4], 1.05, 1.42, p, shutters=True)
        facade_windows(0, -dp * 0.5, [4.6, 7.0, 8.8], [0], 1.22, 1.42, p, shutters=True)
    else:
        # Haussmann Belle-Epoque grand Parisian apartment block with verdigris copper corner domes & balconies
        bbox(w, 0, 0, 0.8 + hh * 0.48, wd, dp, hh * 0.96, p['wall'])
        mansard_roof(w, 0, 0, 0.8 + hh * 0.96, wd, dp, 2.55, p['roof'], p['trim'])
        for zb in (3.4, 6.2, 9.4):
            qbox(w, 0, -dp * 0.5 - 0.32, zb, wd - 0.4, 0.65, 0.16, p['trim'])
            qbox(w, 0, -dp * 0.5 - 0.62, zb + 0.42, wd - 0.4, 0.08, 0.65, p['iron'], quad=CraftWorkshop.METAL)
        for dx in (-4.8, -1.6, 1.6, 4.8):
            dormer_unit(w, dx, -dp * 0.5 + 0.52, 0.8 + hh * 0.96 + 0.2, 1.35, 1.65, p['trim'], p['roof_copper'], p['glass'])
        for sx in (-wd * 0.5 + 1.2, wd * 0.5 - 1.2):
            cyl(w, sx, -dp * 0.5 + 1.2, 0.8 + hh * 0.96, 0.8 + hh * 0.96 + 2.95, 1.40, 0.16, p['roof_copper'], n=10, quad=CraftWorkshop.ROOF, smooth=True)
        arcade_row(w, 0, -dp * 0.5 + 0.35, 0.8, wd - 0.8, 0.85, 2.6, 5, p['stone'])
        facade_windows(0, -dp * 0.5, [4.5, 7.3], [-5.2, -2.6, 0, 2.6, 5.2], 1.18, 1.58, p, shutters=True)
    facade_windows(0, dp * 0.5, [2.2, 4.7, 7.2, 9.0], [-5.0, -1.8, 1.8, 5.0], 1.12, 1.40, p, facing='back')
    for sf in ('left', 'right'):
        sx = -wd * 0.5 if sf == 'left' else wd * 0.5
        facade_windows(sx, 0, [2.2, 4.7, 7.2, 9.0], [-1.8, 1.8], 1.12, 1.35, p, facing=sf)


def build_flats_b(reg, p):
    # Tall corner apartment / stair lodging house (fits stair_flats ~12.7 x 8.3 x 13.3h)
    wd, dp, hh = 12.2, 7.8, 9.8
    bbox(w, 0, 0, 0.38, wd + 0.22, dp + 0.22, 0.76, p['stone'])
    if reg == 'lan':
        bbox(w, 0, 0, 0.76 + hh * 0.5, wd, dp, hh, p['wall'])
        gable_roof(w, 0, 0, 0.76 + hh, wd, dp, 2.30, p['roof_alt'], p['wall'], p['trim'], along_y=False, overhang=0.22, courses=5)
        for sx in (-3.8, 3.8):
            bay_projection(sx, -dp * 0.5, 0.76, 3.0, 8.8, 0.85, p['wall2'], p, roof_col=p['roof'])
            gable_roof(w, sx, -dp * 0.5 - 0.1, 0.76 + 8.95, 3.2, 1.6, 1.35, p['roof'], p['wall2'], p['trim'], along_y=True, overhang=0.14, courses=3)
        doorway_unit(w, 0, -dp * 0.5, 0.76, 1.45, 2.4, door_col=p['accent'], frame_col=p['trim'])
        facade_windows(0, -dp * 0.5, [4.6, 7.2, 9.4], [0], 1.60, 1.60, p)
    elif reg == 'ruh':
        # Stepped terracotta-and-limestone apartment tower with corner balconies & hipped penthouse roof
        bbox(w, 0, 0, 0.76 + hh * 0.50, wd, dp, hh, p['wall'])
        bbox(w, 0, 0.4, 0.76 + hh + 0.9, wd * 0.64, dp * 0.68, 1.8, p['wall2'])
        hip_roof(w, 0, 0.4, 0.76 + hh + 1.8, wd * 0.66, dp * 0.70, 1.45, p['roof_copper'], overhang=0.20, courses=3)
        qbox(w, 0, 0, 0.76 + hh + 0.10, wd + 0.24, dp + 0.24, 0.24, p['trim'])
        for zb in (3.4, 6.2, 9.0):
            for sx in (-4.4, 4.4):
                qbox(w, sx, -dp * 0.5 - 0.35, zb, 2.8, 0.75, 0.22, p['stone'])
                qbox(w, sx, -dp * 0.5 - 0.68, zb + 0.42, 2.8, 0.08, 0.62, p['iron'], quad=CraftWorkshop.METAL)
        doorway_unit(w, 0, -dp * 0.5, 0.76, 1.45, 2.35, door_col=p['accent'], frame_col=p['trim'])
        facade_windows(0, -dp * 0.5, [2.1, 4.7, 7.4, 9.8], [-4.2, -1.6, 1.6, 4.2], 1.15, 1.42, p)
    elif reg == 'pen':
        # Honey-stone twin-gable tenement with external octagonal stone stair turret & copper spire
        bbox(w, 0, 0, 0.76 + hh * 0.5, wd, dp, hh, p['wall'])
        for sx in (-3.05, 3.05):
            gable_roof(w, sx, 0, 0.76 + hh, wd * 0.5, dp, 2.35, p['roof'], p['wall'], p['stone'], along_y=True, overhang=0.18, courses=4)
        cyl(w, 0, -dp * 0.5 - 0.2, 0.0, 0.76 + hh + 0.9, 1.48, 1.45, p['wall2'], n=8)
        cyl(w, 0, -dp * 0.5 - 0.2, 0.76 + hh + 0.85, 0.76 + hh + 2.85, 1.68, 0.08, p['roof_copper'], n=8, quad=CraftWorkshop.ROOF)
        doorway_unit(w, 0, -dp * 0.5 - 1.55, 0.76, 1.15, 2.2, door_col=p['accent'], frame_col=p['stone'])
        facade_windows(0, -dp * 0.5, [2.2, 4.8, 7.4, 9.5], [-4.2, -2.4, 2.4, 4.2], 1.08, 1.40, p, shutters=True)
    elif reg == 'neg':
        # New England brick & clapboard lodging house with warm cedar hip roof & projecting gable dormer
        bbox(w, 0, 0, 0.76 + hh * 0.48, wd, dp, hh * 0.96, p['wall3'])
        hip_roof(w, 0, 0, 0.76 + hh * 0.96, wd, dp, 2.35, p['roof'], overhang=0.28, courses=5)
        bbox(w, 0, -dp * 0.5 + 0.8, 0.76 + hh * 0.96 + 0.6, 4.2, 2.2, 1.4, p['wall2'])
        gable_roof(w, 0, -dp * 0.5 + 0.8, 0.76 + hh * 0.96 + 1.3, 4.3, 2.4, 1.35, p['roof_alt'], p['wall2'], p['trim'], along_y=True, overhang=0.18, courses=3)
        doorway_unit(w, 0, -dp * 0.5, 0.76, 1.45, 2.35, door_col=p['shutter'], frame_col=p['trim'])
        facade_windows(0, -dp * 0.5, [2.1, 4.6, 7.1, 9.2], [-4.2, -1.8, 1.8, 4.2], 1.05, 1.42, p, shutters=True)
    else:
        # Belle-Epoque limestone flats with terracotta/zinc mansard & copper central cupola
        bbox(w, 0, 0, 0.76 + hh * 0.48, wd, dp, hh * 0.96, p['wall2'])
        mansard_roof(w, 0, 0, 0.76 + hh * 0.96, wd, dp, 2.45, p['roof_alt'], p['trim'])
        cupola_belfry(0, -1.2, 0.76 + hh * 0.96 + 2.25, 2.1, 2.05, p, dome=True)
        for dx in (-3.6, 0, 3.6):
            dormer_unit(w, dx, -dp * 0.5 + 0.48, 0.76 + hh * 0.96 + 0.18, 1.35, 1.65, p['trim'], p['roof_copper'], p['glass'])
        doorway_unit(w, 0, -dp * 0.5, 0.76, 1.55, 2.55, door_col=p['accent'], frame_col=p['trim'])
        facade_windows(0, -dp * 0.5, [2.2, 4.8, 7.4, 9.4], [-4.2, -1.8, 1.8, 4.2], 1.12, 1.48, p, shutters=True)
    facade_windows(0, dp * 0.5, [2.2, 4.8, 7.4, 9.4], [-4.0, 0, 4.0], 1.12, 1.40, p, facing='back')
    for sf in ('left', 'right'):
        sx = -wd * 0.5 if sf == 'left' else wd * 0.5
        facade_windows(sx, 0, [2.2, 4.8, 7.4, 9.4], [-1.6, 1.6], 1.10, 1.35, p, facing=sf)


def build_villa(reg, p):
    # Engineer / foreman garden villa (fits garden_villas ~8.6x9.0x7.9h & timber_bungalows ~7.7x7.7x5.5h)
    wd, dp, hh = 7.4, 6.8, 4.0
    bbox(w, 0, 0, 0.28, wd + 0.20, dp + 0.20, 0.56, p['stone'])
    if reg == 'lan':
        # Arts-and-Crafts warm brick & cream stucco cross-gabled villa with terracotta tile roof
        bbox(w, -0.7, 0.35, 0.56 + hh * 0.5, 5.6, 5.4, hh, p['wall2'])
        gable_roof(w, -0.7, 0.35, 0.56 + hh, 5.6, 5.4, 2.05, p['roof'], p['trim'], p['wood'], along_y=False, overhang=0.28, courses=4)
        bbox(w, 1.7, -0.95, 0.56 + hh * 0.52, 3.4, 4.4, hh * 1.04, p['wall'])
        gable_roof(w, 1.7, -0.95, 0.56 + hh * 1.04, 3.4, 4.4, 2.05, p['roof'], p['trim'], p['wood'], along_y=True, overhang=0.26, courses=4)
        bay_projection(1.7, -3.15, 0.56, 2.2, 3.5, 0.58, p['wall2'], p, roof_col=p['roof_copper'])
        doorway_unit(w, -1.5, -2.35, 0.56, 1.05, 2.0, door_col=p['accent'], frame_col=p['trim'])
        facade_windows(-1.5, -2.35, [3.35], [-0.4, 1.1], 1.05, 1.15, p, shutters=True)
        chimney_stack(w, -3.3, 0.7, 4.5, 7.1, 0.72, p['brick_dk'], p['trim'])
    elif reg == 'ruh':
        # Brick-and-glass garden villa with sunlit conservatory & pitched copper-teal roof
        bbox(w, -0.4, 0.35, 0.56 + hh * 0.52, 6.2, 5.2, hh * 1.04, p['wall'])
        hip_roof(w, -0.4, 0.35, 0.56 + hh * 1.04, 6.2, 5.2, 1.95, p['roof'], overhang=0.26, courses=4)
        # Glazed front Victorian conservatory wing
        qbox(w, 1.85, -2.2, 1.75, 2.9, 2.0, 2.4, p['glass'], quad=CraftWorkshop.GLASS)
        hip_roof(w, 1.85, -2.2, 2.95, 3.0, 2.1, 0.82, p['roof_copper'], overhang=0.14, courses=2)
        for gx in (0.45, 1.4, 2.35, 3.25):
            qbox(w, gx, -3.22, 1.75, 0.08, 0.08, 2.4, p['iron'], quad=CraftWorkshop.METAL)
        doorway_unit(w, -1.4, -2.25, 0.56, 1.08, 2.05, door_col=p['accent'], frame_col=p['trim'])
        facade_windows(-1.4, -2.25, [3.45], [-0.8, 0.8], 1.15, 1.25, p, shutters=True)
    elif reg == 'pen':
        # Cotswold honey-stone cottage villa with gabled porch & slate/russet roof
        bbox(w, -0.2, 0.2, 0.56 + hh * 0.48, 6.4, 5.6, hh * 0.96, p['wall'])
        hip_roof(w, -0.2, 0.2, 0.56 + hh * 0.96, 6.4, 5.6, 2.15, p['roof_alt'], overhang=0.28, courses=5)
        bbox(w, 0.0, -2.85, 1.65, 2.2, 1.15, 2.2, p['wall2'])
        gable_roof(w, 0.0, -2.85, 2.75, 2.3, 1.35, 0.90, p['roof'], p['wall2'], p['stone'], along_y=True, overhang=0.14, courses=2)
        doorway_unit(w, 0.0, -3.42, 0.56, 1.02, 1.98, door_col=p['accent'], frame_col=p['stone'])
        facade_windows(-0.2, -2.6, [1.75, 3.45], [-2.0, 2.0], 1.15, 1.20, p, shutters=True)
        chimney_stack(w, -3.0, 1.0, 4.8, 7.1, 0.72, p['stone'], p['trim'])
    elif reg == 'neg':
        # Queen-Anne clapboard villa with corner octagonal turret & wrap-around veranda
        bbox(w, -0.35, 0.35, 0.56 + hh * 0.48, 6.2, 5.4, hh * 0.96, p['wall2'])
        gable_roof(w, -0.35, 0.35, 0.56 + hh * 0.96, 6.2, 5.4, 2.05, p['roof'], p['wall2'], p['trim'], along_y=False, overhang=0.28, courses=4)
        cyl(w, 2.35, -1.95, 0.56, 4.95, 1.38, 1.35, p['wall3'], n=8)
        cyl(w, 2.35, -1.95, 4.90, 7.15, 1.60, 0.06, p['roof_copper'], n=8, quad=CraftWorkshop.ROOF)
        qbox(w, -0.75, -2.6, 0.54, 5.0, 1.5, 0.22, p['wood'], quad=CraftWorkshop.WOOD)
        for px in (-3.1, -1.5, 0.1, 1.45):
            qbox(w, px, -3.28, 1.68, 0.16, 0.16, 2.25, p['trim'], quad=CraftWorkshop.WOOD)
        qbox(w, -0.75, -2.65, 2.85, 5.2, 1.65, 0.18, pick_roof(p, alt=True), quad=CraftWorkshop.ROOF)
        doorway_unit(w, -1.1, -2.35, 0.56, 1.02, 2.0, door_col=p['wall'], frame_col=p['trim'], stoop=False)
        facade_windows(-0.35, -2.35, [3.40], [-1.9, 0.3], 1.10, 1.20, p, shutters=True)
    else:
        # Belle-Epoque chalet-mansard villa with copper dome pavilion & apricot stucco walls
        bbox(w, 0, 0.2, 0.56 + hh * 0.48, 6.8, 5.6, hh * 0.96, p['wall2'])
        mansard_roof(w, 0, 0.2, 0.56 + hh * 0.96, 6.8, 5.6, 1.95, p['roof'], p['trim'])
        cupola_belfry(0, -0.35, 0.56 + hh * 0.96 + 1.75, 1.55, 1.65, p, dome=True)
        for dx in (-1.85, 1.85):
            dormer_unit(w, dx, -2.25, 0.56 + hh * 0.96 + 0.16, 1.18, 1.28, p['trim'], p['roof_copper'], p['glass'])
        doorway_unit(w, 0, -2.6, 0.56, 1.18, 2.10, door_col=p['accent'], frame_col=p['trim'])
        facade_windows(0, -2.6, [1.75, 3.45], [-2.1, 2.1], 1.12, 1.25, p, shutters=True)
    facade_windows(0, 2.9, [1.8, 3.45], [-1.8, 1.8], 1.05, 1.18, p, facing='back')


# ==================== 2. CORE FACTORY & HEAVY INDUSTRY BUILDERS (5 regions x 6 = 30 models) ====================

def build_mill(reg, p):
    # Major industrial mill / factory complex (fits cotton_mill ~29.8x10.8x18.2 & works_hall)
    wd, dp, hh = 26.0, 10.2, 11.2
    bbox(w, 0, 0, 0.45, wd + 0.3, dp + 0.3, 0.90, p['stone'])
    if reg == 'lan':
        # Saltaire / Manchester Italianate red-brick textile mill + campanile water tower + sawtooth weave shed + tall stack
        bbox(w, -2.5, 0, 0.9 + hh * 0.5, 19.5, dp, hh, p['wall'])
        hip_roof(w, -2.5, 0, 0.9 + hh, 19.5, dp, 2.4, p['roof'], overhang=0.28, courses=4)
        bbox(w, 10.2, 0, 0.9 + 2.8, 5.8, dp, 5.6, p['wall2'])
        sawtooth_roof(w, 10.2, 0, 0.9 + 5.6, 5.8, dp, 2.2, 3, p['roof_alt'], p['glass'], p['iron'])
        bbox(w, -10.8, -3.5, 0.9 + 7.2, 3.6, 3.6, 14.4, p['wall3'])
        qbox(w, -10.8, -3.5, 0.9 + 14.6, 4.1, 4.1, 0.65, p['trim'])
        hip_roof(w, -10.8, -3.5, 0.9 + 14.9, 3.8, 3.8, 2.0, p['roof_copper'], overhang=0.24, courses=3)
        factory_glazing_wall(-1.5, -dp * 0.5, 1.3, 16.5, 9.8, 6, p, facing='front')
        factory_glazing_wall(-1.5, dp * 0.5, 1.3, 16.5, 9.8, 6, p, facing='back')
        chimney_stack(w, 10.5, 3.6, 0.9, 17.8, 1.95, p['brick_dk'], p['trim'], industrial=True)
    elif reg == 'ruh':
        # Ruhr steel-truss hall with full-length glazed monitor clerestory, riveted oxide steel ribs & twin stacks
        bbox(w, 0, 0, 0.9 + hh * 0.45, wd, dp, hh * 0.9, p['wall'])
        bbox(w, 0, 0, 0.9 + hh * 0.9 + 1.5, wd - 2.0, 4.2, 3.0, p['iron'], quad=CraftWorkshop.METAL)
        qbox(w, 0, -2.14, 0.9 + hh * 0.9 + 1.5, wd - 2.4, 0.08, 2.2, p['lit'], quad=CraftWorkshop.LIT)
        qbox(w, 0, 2.14, 0.9 + hh * 0.9 + 1.5, wd - 2.4, 0.08, 2.2, p['glass'], quad=CraftWorkshop.GLASS)
        hip_roof(w, 0, 0, 0.9 + hh * 0.9 + 3.0, wd - 1.8, 4.5, 1.15, p['roof'], overhang=0.22, courses=3)
        for rx in (-10, -5, 0, 5, 10):
            qbox(w, rx, 0, 0.9 + hh * 0.9 + 3.05, 0.45, dp + 0.25, 0.35, p['accent'], quad=CraftWorkshop.METAL)
            qbox(w, rx, -dp * 0.5 - 0.14, 0.9 + hh * 0.45, 0.45, 0.35, hh * 0.9, p['accent'], quad=CraftWorkshop.METAL)
        factory_glazing_wall(0, -dp * 0.5, 1.2, wd - 1.5, hh * 0.82, 8, p, facing='front', arched=False)
        factory_glazing_wall(0, dp * 0.5, 1.2, wd - 1.5, hh * 0.82, 8, p, facing='back', arched=False)
        for sx in (-10.8, 10.8):
            chimney_stack(w, sx, 3.6, 0.9, 17.6, 1.75, p['brick_dk'], p['stone'], industrial=True)
    elif reg == 'pen':
        # Yorkshire honey-stone 4-story mill with twin blue-slate gables, wheelhouse annex & stone stack
        bbox(w, 0, 0, 0.9 + hh * 0.5, wd - 2.0, dp, hh, p['wall'])
        for sy in (-dp * 0.25, dp * 0.25):
            gable_roof(w, 0, sy, 0.9 + hh, wd - 2.0, dp * 0.5, 2.55, p['roof'], p['wall'], p['stone'], along_y=False, overhang=0.22, courses=4)
        bbox(w, -wd * 0.5 + 0.8, 0, 0.9 + 4.2, 3.6, 6.2, 8.4, p['wall2'])
        gable_roof(w, -wd * 0.5 + 0.8, 0, 0.9 + 8.4, 3.6, 6.2, 1.9, p['roof_alt'], p['wall2'], p['stone'], along_y=True, overhang=0.18, courses=3)
        factory_glazing_wall(1.0, -dp * 0.5, 1.3, wd - 5.0, 9.6, 7, p, facing='front')
        factory_glazing_wall(1.0, dp * 0.5, 1.3, wd - 5.0, 9.6, 7, p, facing='back')
        chimney_stack(w, wd * 0.5 - 1.6, 3.2, 0.9, 17.8, 2.1, p['stone'], p['trim'], industrial=True)
    elif reg == 'neg':
        # Lowell New England red-brick & granite river mill with central projecting white-cupola bell tower
        bbox(w, 0, 0, 0.9 + hh * 0.48, wd, dp, hh * 0.96, p['wall'])
        qbox(w, 0, 0, 0.9 + hh * 0.96, wd + 0.35, dp + 0.35, 0.35, p['trim'])
        gable_roof(w, 0, 0, 0.9 + hh * 0.96 + 0.15, wd, dp, 2.65, p['roof'], p['wall'], p['trim'], along_y=False, overhang=0.28, courses=5)
        bbox(w, 0, -dp * 0.5 - 0.8, 0.9 + 6.4, 4.4, 3.2, 12.8, p['wall'])
        cupola_belfry(0, -dp * 0.5 - 0.8, 0.9 + 12.8, 2.6, 3.6, p, dome=True)
        factory_glazing_wall(-7.6, -dp * 0.5, 1.4, 9.8, 9.4, 4, p, facing='front')
        factory_glazing_wall(7.6, -dp * 0.5, 1.4, 9.8, 9.4, 4, p, facing='front')
        factory_glazing_wall(0, dp * 0.5, 1.4, wd - 2.0, 9.4, 8, p, facing='back')
        chimney_stack(w, 11.2, 3.4, 0.9, 17.4, 1.85, p['wall'], p['trim'], industrial=True)
    else:
        # Belle-Epoque Parisian grand iron-and-glass barrel-vault machinery hall + flanking limestone copper-dome pavilions
        for sx in (-10.2, 10.2):
            bbox(w, sx, 0, 0.9 + 5.6, 5.4, dp, 11.2, p['wall'])
            mansard_roof(w, sx, 0, 0.9 + 11.2, 5.4, dp, 2.4, p['roof'], p['trim'])
            cupola_belfry(sx, 0, 0.9 + 13.4, 1.9, 2.1, p, dome=True)
        bbox(w, 0, 0, 0.9 + 4.4, 15.2, dp - 0.6, 8.8, p['wall2'])
        arch_pts = [(-(dp - 0.8) * 0.5 * math.cos(math.pi * k / 8), 0.9 + 8.6 + 3.6 * math.sin(math.pi * k / 8)) for k in range(9)]
        extrude(w, arch_pts, -7.6, 7.6, p['glass'], quad=CraftWorkshop.GLASS, swap=True)
        for rx in (-6.5, -3.25, 0, 3.25, 6.5):
            extrude(w, [(y * 1.03, z + 0.16) for y, z in arch_pts], rx - 0.18, rx + 0.18, p['iron'], quad=CraftWorkshop.METAL, swap=True)
        factory_glazing_wall(0, -dp * 0.5 + 0.3, 1.3, 14.4, 7.8, 5, p, facing='front')
        factory_glazing_wall(0, dp * 0.5 - 0.3, 1.3, 14.4, 7.8, 5, p, facing='back')


def build_forge(reg, p):
    # Heavy foundry / rolling mill / locomotive engineering hall (fits forge_bay / pattern_shop / boiler_island ~21x9.6x9.8h)
    wd, dp, hh = 20.4, 9.2, 6.2
    bbox(w, 0, 0, 0.35, wd + 0.25, dp + 0.25, 0.70, p['stone'])
    if reg == 'lan':
        # Victorian brick foundry with ridge smoke monitor & iconic Stoke-on-Trent brick bottle kiln
        bbox(w, -2.2, 0, 0.7 + hh * 0.5, 15.6, dp, hh, p['wall'])
        gable_roof(w, -2.2, 0, 0.7 + hh, 15.6, dp, 2.3, p['roof'], p['wall'], p['iron'], along_y=False, overhang=0.22, courses=4)
        bbox(w, -2.2, 0, 0.7 + hh + 2.25, 11.5, 2.4, 1.35, p['iron'], quad=CraftWorkshop.METAL)
        gable_roof(w, -2.2, 0, 0.7 + hh + 2.9, 11.8, 2.6, 0.75, p['roof_alt'], p['iron'], p['iron'], along_y=False, overhang=0.14, courses=2)
        loft(w, [(7.8, 0, 0.7, 2.55, 2.55), (7.8, 0, 3.8, 2.35, 2.35), (7.8, 0, 6.4, 1.35, 1.35),
                 (7.8, 0, 9.6, 0.85, 0.85)], p['wall3'], n=12, quad=CraftWorkshop.MASONRY)
        cyl(w, 7.8, 0, 9.5, 9.9, 0.96, 0.98, p['trim'], n=12)
        factory_glazing_wall(-2.2, -dp * 0.5, 1.0, 14.2, 5.2, 5, p)
    elif reg == 'ruh':
        # Heavy riveted steel-truss foundry with external metallic A-frame buttresses & sawtooth skylights
        bbox(w, 0, 0, 0.7 + hh * 0.5, wd, dp, hh, p['wall'])
        sawtooth_roof(w, 0, 0, 0.7 + hh, wd, dp, 2.65, 4, p['roof'], p['glass'], p['iron'])
        for rx in (-8.4, -4.2, 0, 4.2, 8.4):
            qbox(w, rx, -dp * 0.5 - 0.35, 0.7 + hh * 0.45, 0.48, 0.85, hh * 0.9, p['accent'], quad=CraftWorkshop.METAL)
            qbox(w, rx, dp * 0.5 + 0.35, 0.7 + hh * 0.45, 0.48, 0.85, hh * 0.9, p['accent'], quad=CraftWorkshop.METAL)
        factory_glazing_wall(0, -dp * 0.5, 1.1, wd - 1.4, 5.2, 6, p, arched=False)
    elif reg == 'pen':
        # Honey-stone locomotive repair & forging hall with arched portals & twin stone stacks
        bbox(w, 0, 0, 0.7 + hh * 0.5, wd, dp, hh, p['wall'])
        gable_roof(w, 0, 0, 0.7 + hh, wd, dp, 2.55, p['roof'], p['wall'], p['stone'], along_y=False, overhang=0.25, courses=4)
        arcade_row(w, 0, -dp * 0.5 + 0.35, 0.7, wd - 1.6, 0.9, 3.8, 5, p['stone'])
        chimney_stack(w, -8.8, 3.4, 0.7, 9.8, 1.35, p['stone'], p['trim'])
        chimney_stack(w, 8.8, 3.4, 0.7, 9.8, 1.35, p['stone'], p['trim'])
    elif reg == 'neg':
        # New England red-brick gambrel foundry with glazed ivory clerestory monitor
        bbox(w, 0, 0, 0.7 + hh * 0.48, wd, dp, hh * 0.96, p['wall'])
        gable_roof(w, 0, 0, 0.7 + hh * 0.96, wd, dp, 2.35, p['roof_alt'], p['wall'], p['trim'], along_y=False, overhang=0.26, courses=4)
        bbox(w, 0, 0, 0.7 + hh * 0.96 + 2.2, 13.5, 3.0, 1.45, p['wall2'])
        qbox(w, 0, -1.54, 0.7 + hh * 0.96 + 2.2, 12.6, 0.06, 0.95, p['lit'], quad=CraftWorkshop.LIT)
        gable_roof(w, 0, 0, 0.7 + hh * 0.96 + 2.9, 13.8, 3.2, 0.82, p['roof'], p['wall2'], p['trim'], along_y=False, overhang=0.14, courses=2)
        factory_glazing_wall(0, -dp * 0.5, 1.0, wd - 1.6, 5.2, 6, p)
    else:
        # Belle-Epoque vaulted iron-and-glass steelworks nave with three verdigris copper ventilator domes
        bbox(w, 0, 0, 0.7 + hh * 0.46, wd, dp, hh * 0.92, p['wall'])
        arch_pts = [(-dp * 0.5 * math.cos(math.pi * k / 8), 0.7 + hh * 0.92 + 2.75 * math.sin(math.pi * k / 8)) for k in range(9)]
        extrude(w, arch_pts, -wd * 0.5, wd * 0.5, p['roof'], quad=CraftWorkshop.ROOF, swap=True)
        for dx in (-6.0, 0, 6.0):
            cupola_belfry(dx, 0, 0.7 + hh * 0.92 + 2.45, 1.65, 1.55, p, dome=True)
        factory_glazing_wall(0, -dp * 0.5, 1.0, wd - 1.4, 5.0, 6, p)
    # 360-degree rear glazing & end-wall arched foundry windows so no side faces blank
    factory_glazing_wall(-2.2 if reg == 'lan' else 0, dp * 0.5, 1.0, 14.0 if reg == 'lan' else wd - 1.6, 5.0, 5, p, facing='back')
    for sf in ('left', 'right'):
        if reg == 'lan' and sf == 'right':
            continue
        sx = (-10.0 if reg == 'lan' else -wd * 0.5) if sf == 'left' else wd * 0.5
        facade_windows(sx, 0, [2.6, 5.0], [-2.2, 2.2], 1.45, 1.85, p, facing=sf)


def build_furnace(reg, p):
    # Towering smelting blast furnace / Cowper hot-blast stoves (fits blast_furnace ~8.3 x 16.2 x 21.0h)
    wd, dp = 7.8, 14.8
    bbox(w, 0, 0, 0.45, wd, dp, 0.90, p['stone'])
    if reg == 'lan':
        loft(w, [(0, -3.2, 0.9, 3.3, 3.3), (0, -3.2, 7.5, 2.8, 2.8), (0, -3.2, 16.5, 1.95, 1.95), (0, -3.2, 20.6, 1.45, 1.45)],
             p['wall'], n=12, quad=CraftWorkshop.MASONRY)
        for zb in (4.5, 8.5, 12.5, 16.5):
            cyl(w, 0, -3.2, zb - 0.16, zb + 0.16, 3.15 - zb * 0.06, 3.15 - zb * 0.06, p['iron'], n=12, quad=CraftWorkshop.METAL)
        qbox(w, 0, -3.2, 17.0, 5.4, 5.4, 0.35, p['iron'], quad=CraftWorkshop.METAL)
        for sy in (1.6, 4.4):
            cyl(w, -1.6, sy, 0.9, 13.2, 1.35, 1.35, p['iron'], n=10, quad=CraftWorkshop.METAL)
            loft(w, [(-1.6, sy, 13.1, 1.35, 1.35), (-1.6, sy, 14.4, 0.35, 0.35)], p['roof_copper'], n=10, quad=CraftWorkshop.METAL, smooth=True)
        chimney_stack(w, 2.0, 4.2, 0.9, 19.8, 1.85, p['brick_dk'], p['trim'], industrial=True)
        rod(w, (0, -3.2, 17.5), (2.0, 4.2, 11.0), 0.48, p['iron'], n=8, quad=CraftWorkshop.METAL)
    elif reg == 'ruh':
        bbox(w, 0, -2.8, 4.5, 6.2, 6.2, 7.2, p['wall'])
        cyl(w, 0, -2.8, 7.8, 18.8, 2.5, 1.8, p['iron'], n=12, quad=CraftWorkshop.METAL)
        cyl(w, 0, -2.8, 18.6, 20.8, 1.45, 1.45, p['accent'], n=10, quad=CraftWorkshop.METAL)
        for sx in (-2.9, 2.9):
            for sy in (-5.7, 0.1):
                rod(w, (sx, sy, 0.9), (sx * 0.85, -2.8 + (sy + 2.8) * 0.85, 18.8), 0.24, p['accent'], n=5, quad=CraftWorkshop.METAL)
        for zb in (11.0, 15.0, 18.6):
            qbox(w, 0, -2.8, zb, 5.8, 5.8, 0.35, p['iron'], quad=CraftWorkshop.METAL)
        bbox(w, 0, 5.2, 3.2, 5.4, 4.4, 4.6, p['wall2'])
        rod(w, (-1.2, 5.2, 5.0), (-1.2, -2.2, 18.8), 0.28, p['accent'], n=6, quad=CraftWorkshop.METAL)
        rod(w, (1.2, 5.2, 5.0), (1.2, -2.2, 18.8), 0.28, p['accent'], n=6, quad=CraftWorkshop.METAL)
    elif reg == 'pen':
        loft(w, [(0, -3.0, 0.9, 3.6, 3.6), (0, -3.0, 11.5, 2.5, 2.5), (0, -3.0, 14.5, 2.65, 2.65)],
             p['wall'], n=4, phase=math.pi / 4)
        cyl(w, 0, -3.0, 14.4, 20.6, 1.65, 1.25, p['stone'], n=8)
        bbox(w, 0, 3.6, 4.4, 6.8, 6.8, 7.0, p['wall2'])
        gable_roof(w, 0, 3.6, 7.9, 6.8, 6.8, 2.3, p['roof'], p['wall2'], p['stone'], along_y=True, overhang=0.2, courses=4)
        chimney_stack(w, 2.2, 5.5, 7.5, 18.5, 1.5, p['stone'], p['trim'], industrial=True)
    elif reg == 'neg':
        bbox(w, 0, 0, 1.8, wd - 0.3, dp - 0.4, 1.8, p['stone'])
        for idx, sy in enumerate((-4.2, 0.5, 4.8)):
            h_k = 20.4 if idx == 0 else (15.8 if idx == 1 else 13.6)
            r_b = 2.75 if idx == 0 else 2.25
            loft(w, [(0, sy, 2.6, r_b, r_b), (0, sy, 6.5, r_b * 0.92, r_b * 0.92),
                     (0, sy, h_k * 0.65, r_b * 0.52, r_b * 0.52), (0, sy, h_k, r_b * 0.36, r_b * 0.36)],
                 p['wall'] if idx % 2 == 0 else p['brick_dk'], n=12)
            cyl(w, 0, sy, h_k - 0.35, h_k + 0.15, r_b * 0.44, r_b * 0.46, p['trim'], n=12)
        qbox(w, 0, 0, 8.2, 2.6, 10.5, 0.35, p['iron'], quad=CraftWorkshop.METAL)
    else:
        cyl(w, 0, -2.5, 0.9, 13.5, 3.1, 2.4, p['wall'], n=8)
        cyl(w, 0, -2.5, 13.5, 20.6, 1.85, 1.35, p['iron'], n=8, quad=CraftWorkshop.METAL)
        cyl(w, 0, -2.5, 13.2, 13.8, 2.9, 2.9, p['roof_copper'], n=8, quad=CraftWorkshop.METAL)
        bbox(w, 0, 3.8, 4.6, 6.6, 6.4, 7.4, p['wall2'])
        mansard_roof(w, 0, 3.8, 8.3, 6.6, 6.4, 2.2, p['roof'], p['trim'])
        cupola_belfry(0, 3.8, 10.3, 1.8, 2.1, p, dome=True)


def build_power(reg, p):
    # Grand Turbine Hall / Cathedral Powerhouse (fits electric_hall ~25.7 x 14.4 x 13.7h)
    wd, dp, hh = 22.0, 12.2, 8.8
    bbox(w, 0, 0, 0.45, wd + 0.3, dp + 0.3, 0.90, p['stone'])
    if reg == 'lan':
        # Victorian cathedral-windowed brick turbine hall with twin copper-capped corner towers
        bbox(w, 0, 0, 0.9 + hh * 0.5, wd, dp, hh, p['wall'])
        gable_roof(w, 0, 0, 0.9 + hh, wd, dp, 3.2, p['roof'], p['wall'], p['trim'], along_y=False, overhang=0.25, courses=5)
        for sx in (-wd * 0.5 + 1.8, wd * 0.5 - 1.8):
            bbox(w, sx, -dp * 0.5 + 1.8, 0.9 + 6.4, 3.6, 3.6, 12.8, p['wall2'])
            hip_roof(w, sx, -dp * 0.5 + 1.8, 0.9 + 12.8, 3.8, 3.8, 1.85, p['roof_copper'], overhang=0.22, courses=3)
        factory_glazing_wall(0, -dp * 0.5, 1.4, wd - 8.2, 7.6, 4, p)
        factory_glazing_wall(0, dp * 0.5, 1.4, wd - 3.0, 7.6, 6, p, facing='back')
    elif reg == 'ruh':
        # Clinker powerhouse with raised skylight turbine nave & twin metallic smokestacks
        bbox(w, 0, 0, 0.9 + hh * 0.52, wd, dp, hh * 1.04, p['wall'])
        qbox(w, 0, 0, 0.9 + hh * 1.04 + 0.15, wd + 0.3, dp + 0.3, 0.32, p['trim'])
        bbox(w, -4.5, 0, 0.9 + hh * 1.04 + 1.6, 10.5, 6.5, 3.2, p['wall2'])
        hip_roof(w, -4.5, 0, 0.9 + hh * 1.04 + 3.2, 10.8, 6.8, 1.35, p['roof'], overhang=0.22, courses=3)
        factory_glazing_wall(0, -dp * 0.5, 1.3, wd - 2.0, 7.8, 7, p, arched=False)
        for sx in (5.5, 8.8):
            chimney_stack(w, sx, 2.2, 0.9 + hh * 1.04, 14.2, 1.35, p['iron'], p['accent'], industrial=True)
    elif reg == 'pen':
        # Honey-stone hydroelectric & pumping station with slate sawtooth bays & octagonal stone chimney
        bbox(w, 0, 0, 0.9 + hh * 0.45, wd, dp, hh * 0.9, p['wall'])
        sawtooth_roof(w, 0, 0, 0.9 + hh * 0.9, wd, dp, 2.8, 4, p['roof'], p['glass'], p['iron'])
        arcade_row(w, 0, -dp * 0.5 + 0.4, 0.9, wd - 2.0, 0.95, 5.4, 5, p['stone'])
        chimney_stack(w, -9.2, 4.2, 0.9, 14.0, 1.85, p['stone'], p['trim'], industrial=True)
    elif reg == 'neg':
        # Granite-base brick electric hall with glowing clerestory lantern & hipped cedar/slate roof
        bbox(w, 0, 0, 0.9 + hh * 0.45, wd, dp, hh * 0.9, p['wall'])
        hip_roof(w, 0, 0, 0.9 + hh * 0.9, wd, dp, 2.75, p['roof_alt'], overhang=0.30, courses=5)
        bbox(w, 0, 0, 0.9 + hh * 0.9 + 2.4, 14.0, 4.4, 1.85, p['wall2'])
        qbox(w, 0, -2.24, 0.9 + hh * 0.9 + 2.4, 13.0, 0.06, 1.25, p['lit'], quad=CraftWorkshop.LIT)
        hip_roof(w, 0, 0, 0.9 + hh * 0.9 + 3.3, 14.4, 4.8, 0.95, p['roof_copper'], overhang=0.18, courses=2)
        factory_glazing_wall(0, -dp * 0.5, 1.4, wd - 2.4, 7.0, 6, p)
    else:
        # Belle-Epoque rotunda turbine pavilion with monumental verdigris copper dome
        bbox(w, 0, 0, 0.9 + hh * 0.42, wd, dp * 0.86, hh * 0.84, p['wall'])
        mansard_roof(w, 0, 0, 0.9 + hh * 0.84, wd, dp * 0.86, 2.1, p['roof'], p['trim'])
        cyl(w, 0, 0, 0.9, 10.6, 5.6, 5.4, p['wall2'], n=14)
        loft(w, [(0, 0, 10.5, 5.8, 5.8), (0, 0, 12.8, 4.0, 4.0), (0, 0, 14.0, 1.0, 1.0)],
             p['roof_copper'], n=14, quad=CraftWorkshop.ROOF, smooth=True)
        factory_glazing_wall(0, -dp * 0.43, 1.4, wd - 2.0, 6.4, 6, p)


def build_silo(reg, p):
    # Grain silos / telescopic iron-frame gasometer (fits grain_silos ~17.0 x 8.8 x 18.8h)
    wd, dp = 15.6, 8.4
    bbox(w, 0, 0, 0.40, wd, dp, 0.80, p['stone'])
    if reg == 'lan':
        for sx in (-4.4, 0, 4.4):
            cyl(w, sx, 0, 0.8, 14.2, 2.35, 2.35, p['wall'], n=12)
            cyl(w, sx, 0, 14.1, 15.8, 2.55, 0.22, p['roof'], n=12, quad=CraftWorkshop.ROOF)
        bbox(w, 0, 0, 16.0, 11.4, 3.2, 2.4, p['wall2'])
        gable_roof(w, 0, 0, 17.2, 11.4, 3.2, 1.45, p['roof_copper'], p['wall2'], p['trim'], along_y=False, overhang=0.18, courses=3)
    elif reg == 'ruh':
        # Twin telescopic riveted steel-cage gasometers with metallic lattice rings
        for sx in (-3.9, 3.9):
            cyl(w, sx, 0, 0.8, 13.8, 3.45, 3.45, p['iron'], n=14, quad=CraftWorkshop.METAL)
            loft(w, [(sx, 0, 13.7, 3.55, 3.55), (sx, 0, 15.2, 0.6, 0.6)], p['roof'], n=14, quad=CraftWorkshop.METAL, smooth=True)
            for k in range(8):
                a = TAU * k / 8
                px, py = sx + 3.82 * math.cos(a), 3.82 * math.sin(a)
                rod(w, (px, py, 0.8), (px, py, 16.8), 0.16, p['accent'], n=5, quad=CraftWorkshop.METAL)
            for zr in (5.2, 10.2, 15.2):
                cyl(w, sx, 0, zr - 0.14, zr + 0.14, 3.86, 3.86, p['accent'], n=14, quad=CraftWorkshop.METAL)
    elif reg == 'pen':
        bbox(w, 0, 0, 0.8 + 7.2, wd - 1.2, dp - 0.6, 14.4, p['wall'])
        for sx in (-6.0, -2.0, 2.0, 6.0):
            qbox(w, sx, -dp * 0.5 + 0.2, 0.8 + 7.2, 0.85, 0.45, 14.4, p['stone'])
        gable_roof(w, 0, 0, 0.8 + 14.4, wd - 1.2, dp - 0.6, 3.2, p['roof'], p['wall'], p['stone'], along_y=False, overhang=0.22, courses=4)
        facade_windows(0, -dp * 0.5 + 0.3, [4.5, 9.0, 13.2], [-4.0, 0, 4.0], 1.2, 1.8, p)
    elif reg == 'neg':
        for sx in (-4.8, -1.6, 1.6, 4.8):
            for sy in (-1.8, 1.8):
                cyl(w, sx, sy, 0.8, 14.6, 1.68, 1.68, p['stone'], n=10)
        bbox(w, 0, 0, 16.0, 13.2, 5.2, 2.8, p['wall2'])
        gable_roof(w, 0, 0, 17.4, 13.4, 5.4, 1.35, p['roof'], p['wall2'], p['trim'], along_y=False, overhang=0.22, courses=3)
        facade_windows(0, -2.6, [16.0], [-4.5, -1.5, 1.5, 4.5], 1.25, 1.25, p)
    else:
        for sx in (-4.4, 4.4):
            cyl(w, sx, 0, 0.8, 13.6, 3.25, 3.15, p['wall'], n=14)
            loft(w, [(sx, 0, 13.5, 3.45, 3.45), (sx, 0, 16.4, 1.85, 1.85), (sx, 0, 17.8, 0.25, 0.25)],
                 p['roof_copper'], n=14, quad=CraftWorkshop.ROOF, smooth=True)
        bbox(w, 0, 0, 11.4, 6.2, 2.8, 2.6, p['wall2'])
        qbox(w, 0, -1.44, 11.4, 4.8, 0.06, 1.4, p['glass'], quad=CraftWorkshop.GLASS)


def build_mine(reg, p):
    # Pithead winding tower (fits mine_head ~5.8 x 15.2 x 21.1h)
    wd, dp = 5.6, 13.8
    bbox(w, 0, 0, 0.35, wd, dp, 0.70, p['stone'])
    if reg == 'lan':
        bbox(w, 0, 3.8, 4.2, wd - 0.3, 5.8, 7.0, p['wall'])
        gable_roof(w, 0, 3.8, 7.7, wd - 0.3, 5.8, 1.9, p['roof'], p['wall'], p['trim'], along_y=True, overhang=0.2, courses=3)
        for sx in (-1.9, 1.9):
            rod(w, (sx, -5.8, 0.7), (sx * 0.55, -3.0, 19.5), 0.24, p['iron'], n=5, quad=CraftWorkshop.METAL)
            rod(w, (sx, 0.6, 0.7), (sx * 0.55, -3.0, 19.5), 0.24, p['iron'], n=5, quad=CraftWorkshop.METAL)
        qbox(w, 0, -3.0, 19.6, 3.2, 2.8, 0.45, p['iron'], quad=CraftWorkshop.METAL)
        for sx in (-0.85, 0.85):
            cyl(w, sx, -3.0, 18.2, 18.7, 1.65, 1.65, p['accent'], n=12, quad=CraftWorkshop.METAL)
            rod(w, (sx, -3.0, 18.4), (sx, 3.6, 6.2), 0.09, p['iron'], n=4, quad=CraftWorkshop.METAL)
    elif reg == 'ruh':
        bbox(w, 0, -3.0, 3.8, wd - 0.2, 6.6, 6.2, p['wall'])
        bbox(w, 0, 4.2, 3.4, wd - 0.4, 5.0, 5.4, p['wall2'])
        for sx in (-2.0, 2.0):
            rod(w, (sx, -6.2, 0.7), (sx * 0.65, -3.0, 20.4), 0.28, p['accent'], n=5, quad=CraftWorkshop.METAL)
            rod(w, (sx, 1.6, 0.7), (sx * 0.65, -3.0, 20.4), 0.28, p['accent'], n=5, quad=CraftWorkshop.METAL)
        qbox(w, 0, -3.0, 20.2, 3.8, 3.4, 1.4, p['wall2'])
        qbox(w, 0, -3.0, 15.8, 3.6, 3.2, 0.45, p['iron'], quad=CraftWorkshop.METAL)
    elif reg == 'pen':
        bbox(w, 0, -2.8, 8.4, wd - 0.3, 5.8, 15.4, p['wall'])
        qbox(w, 0, -2.8, 16.4, wd + 0.2, 6.3, 0.75, p['stone'])
        hip_roof(w, 0, -2.8, 16.75, wd, 6.0, 3.4, p['roof'], overhang=0.2, courses=4)
        bbox(w, 0, 4.0, 3.8, wd - 0.5, 5.4, 6.2, p['wall2'])
        gable_roof(w, 0, 4.0, 6.9, wd - 0.5, 5.4, 1.9, p['roof_alt'], p['wall2'], p['stone'], along_y=True, overhang=0.18, courses=3)
    elif reg == 'neg':
        bbox(w, 0, -2.8, 7.6, wd - 0.2, 6.0, 13.8, p['wall'])
        gable_roof(w, 0, -2.8, 14.5, wd - 0.2, 6.0, 2.8, p['roof'], p['wall'], p['trim'], along_y=True, overhang=0.22, courses=4)
        cupola_belfry(0, -2.8, 17.0, 1.9, 2.6, p, dome=True)
        bbox(w, 0, 3.8, 3.6, wd - 0.4, 5.6, 5.8, p['wall2'])
        gable_roof(w, 0, 3.8, 6.5, wd - 0.4, 5.6, 1.8, p['roof_alt'], p['wall2'], p['trim'], along_y=True, overhang=0.18, courses=3)
    else:
        cyl(w, 0, -2.8, 0.7, 15.2, 2.75, 2.45, p['wall'], n=8)
        loft(w, [(0, -2.8, 15.1, 2.95, 2.95), (0, -2.8, 18.8, 1.4, 1.4), (0, -2.8, 20.6, 0.12, 0.12)],
             p['roof_copper'], n=8, quad=CraftWorkshop.ROOF)
        bbox(w, 0, 3.8, 3.8, wd - 0.4, 5.8, 6.2, p['wall2'])
        mansard_roof(w, 0, 3.8, 6.9, wd - 0.4, 5.8, 1.85, p['roof'], p['trim'])


# ==================== 3. SHOP, CIVIC HALL & RAILWAY TERMINUS BUILDERS (5 regions x 4 = 20 models) ====================

def build_shop_a(reg, p):
    # Charming high-street shop with canopy awning & glazed display front (fits ~7.6 x 7.5 x 8.7h)
    wd, dp, hh = 7.2, 7.0, 6.2
    bbox(w, 0, 0, 0.28, wd + 0.2, dp + 0.2, 0.56, p['stone'])
    bbox(w, 0, 0, 0.56 + hh * 0.5, wd, dp, hh, p['wall'] if reg in ('lan', 'ruh') else p['wall2'])
    # Shopfront fascia + sloped awning + glowing glazed display window
    qbox(w, 0, -dp * 0.5 - 0.14, 2.92, wd - 0.2, 0.30, 0.46, p['accent'])
    extrude(w, [(-dp * 0.5 - 1.05, 2.38), (-dp * 0.5 - 0.05, 2.78), (-dp * 0.5 - 0.05, 2.88), (-dp * 0.5 - 1.05, 2.48)],
            -wd * 0.5 + 0.25, wd * 0.5 - 0.25, pick_roof(p), quad=CraftWorkshop.ROOF, swap=True)
    doorway_unit(w, -1.6, -dp * 0.5, 0.56, 1.05, 2.15, door_col=p['wood'], frame_col=p['trim'])
    window_unit(w, 1.35, -dp * 0.5, 1.68, 2.65, 1.65, glass_col=p['lit'], frame_col=p['iron'], sill_col=p['stone'], glass_quad=CraftWorkshop.LIT)
    if reg == 'lan':
        gable_roof(w, 0, 0, 0.56 + hh, wd, dp, 2.05, p['roof'], p['wall'], p['trim'], along_y=True, overhang=0.22, courses=4)
        bay_projection(0, -dp * 0.5, 3.4, 3.2, 2.6, 0.65, p['wall2'], p, roof_col=p['roof_copper'])
    elif reg == 'ruh':
        gable_roof(w, 0, 0, 0.56 + hh, wd, dp, 2.10, p['roof'], p['wall'], p['iron'], along_y=True, overhang=0.14, courses=4)
        stepped_gable(w, 0, -dp * 0.5 - 0.12, 0.56 + hh - 0.05, wd, 2.15, p['wall2'], p['trim'], steps=5)
        facade_windows(0, -dp * 0.5, [4.65], [-1.8, 0, 1.8], 1.12, 1.45, p, shutters=True)
    elif reg == 'pen':
        hip_roof(w, 0, 0, 0.56 + hh, wd, dp, 2.05, p['roof_alt'], overhang=0.24, courses=4)
        facade_windows(0, -dp * 0.5, [4.65], [-1.9, 1.9], 1.40, 1.38, p, shutters=True)
        chimney_stack(w, 2.8, 1.8, 6.2, 8.6, 0.72, p['stone'], p['trim'])
    elif reg == 'neg':
        qbox(w, 0, -dp * 0.5 + 0.14, 0.56 + hh + 0.85, wd + 0.15, 0.42, 1.7, p['wall'])
        qbox(w, 0, -dp * 0.5 + 0.12, 0.56 + hh + 1.72, wd + 0.35, 0.58, 0.28, p['trim'])
        gable_roof(w, 0, 0.2, 0.56 + hh, wd - 0.2, dp - 0.4, 1.55, p['roof'], p['wall'], p['trim'], along_y=True, overhang=0.14, courses=3)
        facade_windows(0, -dp * 0.5, [4.65], [-1.9, 0, 1.9], 1.05, 1.42, p, shutters=True)
    else:
        mansard_roof(w, 0, 0, 0.56 + hh, wd, dp, 2.10, p['roof'], p['trim'])
        for dx in (-1.6, 1.6):
            dormer_unit(w, dx, -dp * 0.5 + 0.42, 0.56 + hh + 0.16, 1.25, 1.35, p['trim'], p['roof_copper'], p['glass'])
        facade_windows(0, -dp * 0.5, [4.65], [-1.8, 1.8], 1.15, 1.45, p, shutters=True)
    facade_windows(0, dp * 0.5, [1.85, 4.65], [-1.8, 1.8], 1.12, 1.35, p, facing='back')
    for sf in ('left', 'right'):
        sx = -wd * 0.5 if sf == 'left' else wd * 0.5
        facade_windows(sx, 0, [1.85, 4.65], [0], 1.22, 1.35, p, facing=sf)


def build_shop_b(reg, p):
    # Wide Victorian emporium / cooperative / customs hall (fits ~10.7 x 8.1 x 11.4h)
    wd, dp, hh = 9.8, 7.6, 8.2
    bbox(w, 0, 0, 0.32, wd + 0.24, dp + 0.24, 0.64, p['stone'])
    bbox(w, 0, 0, 0.64 + hh * 0.5, wd, dp, hh, p['wall'])
    arcade_row(w, 0, -dp * 0.5 + 0.35, 0.64, wd - 0.8, 0.9, 2.85, 3, p['stone'])
    if reg == 'lan':
        hip_roof(w, 0, 0, 0.64 + hh, wd, dp, 2.30, p['roof'], overhang=0.25, courses=4)
        cupola_belfry(0, -dp * 0.22, 0.64 + hh + 1.8, 1.85, 2.2, p, dome=True)
        facade_windows(0, -dp * 0.5, [4.8, 7.2], [-3.2, 0, 3.2], 1.42, 1.50, p)
    elif reg == 'ruh':
        gable_roof(w, 0, 0, 0.64 + hh, wd, dp, 2.35, p['roof'], p['wall'], p['iron'], along_y=True, overhang=0.16, courses=4)
        stepped_gable(w, 0, -dp * 0.5 - 0.12, 0.64 + hh - 0.05, wd, 2.45, p['wall2'], p['trim'], steps=6)
        facade_windows(0, -dp * 0.5, [4.8, 7.2], [-3.2, -1.05, 1.05, 3.2], 1.15, 1.52, p, shutters=True)
    elif reg == 'pen':
        gable_roof(w, 0, 0, 0.64 + hh, wd, dp, 2.35, p['roof'], p['wall'], p['stone'], along_y=False, overhang=0.24, courses=4)
        bbox(w, 0, -dp * 0.5 + 0.6, 0.64 + hh + 0.65, 3.8, 1.5, 1.5, p['stone'])
        gable_roof(w, 0, -dp * 0.5 + 0.6, 0.64 + hh + 1.4, 3.9, 1.7, 1.1, p['roof_alt'], p['stone'], p['trim'], along_y=True, overhang=0.14, courses=2)
        facade_windows(0, -dp * 0.5, [4.8, 7.2], [-3.2, 0, 3.2], 1.42, 1.45, p, shutters=True)
    elif reg == 'neg':
        qbox(w, 0, 0, 0.64 + hh, wd + 0.3, dp + 0.3, 0.32, p['trim'])
        hip_roof(w, 0, 0, 0.64 + hh + 0.16, wd, dp, 2.15, p['roof'], overhang=0.28, courses=4)
        cupola_belfry(0, -dp * 0.2, 0.64 + hh + 1.9, 1.9, 2.25, p, dome=True)
        facade_windows(0, -dp * 0.5, [4.8, 7.2], [-3.3, -1.1, 1.1, 3.3], 1.10, 1.45, p, shutters=True)
    else:
        mansard_roof(w, 0, 0, 0.64 + hh, wd, dp, 2.35, p['roof'], p['trim'])
        cyl(w, wd * 0.5 - 0.5, -dp * 0.5 + 0.5, 0.64, 0.64 + hh + 0.8, 1.65, 1.60, p['wall2'], n=10)
        cyl(w, wd * 0.5 - 0.5, -dp * 0.5 + 0.5, 0.64 + hh + 0.75, 0.64 + hh + 3.25, 1.88, 0.08, p['roof_copper'], n=10, quad=CraftWorkshop.ROOF, smooth=True)
        facade_windows(0, -dp * 0.5, [4.8, 7.2], [-3.2, -0.6, 1.8], 1.22, 1.52, p, shutters=True)
    facade_windows(0, dp * 0.5, [2.1, 4.8, 7.2], [-3.0, 0, 3.0], 1.20, 1.40, p, facing='back')
    for sf in ('left', 'right'):
        sx = -wd * 0.5 if sf == 'left' else wd * 0.5
        facade_windows(sx, 0, [2.1, 4.8, 7.2], [-1.6, 1.6], 1.12, 1.38, p, facing=sf)


def build_civic_a(reg, p):
    # Ornate Civic Hall / Exchange / Covered Market / Academy (fits ~15.5 x 10.2 x 11.2h)
    wd, dp, hh = 15.2, 9.8, 6.8
    bbox(w, 0, 0, 0.42, wd + 0.3, dp + 0.3, 0.84, p['stone'])
    if reg == 'lan':
        # Victorian brick & limestone Town Hall with classical colonnade & copper-domed clock tower
        bbox(w, 0, 0, 0.84 + hh * 0.5, wd, dp, hh, p['wall'])
        hip_roof(w, 0, 0, 0.84 + hh, wd, dp, 2.4, p['roof'], overhang=0.28, courses=5)
        cupola_belfry(0, -1.2, 0.84 + hh + 2.0, 2.4, 2.7, p, dome=True)
        for px in (-2.4, -0.8, 0.8, 2.4):
            cyl(w, px, -dp * 0.5 - 0.9, 0.84, 5.4, 0.24, 0.22, p['trim'], n=8)
        bbox(w, 0, -dp * 0.5 - 0.45, 5.8, 5.8, 1.4, 0.75, p['trim'])
        gable_roof(w, 0, -dp * 0.5 - 0.45, 6.2, 5.9, 1.6, 1.35, p['roof_alt'], p['trim'], p['trim'], along_y=True, overhang=0.14, courses=2)
        doorway_unit(w, 0, -dp * 0.5, 0.84, 1.8, 2.8, door_col=p['accent'], frame_col=p['trim'])
        facade_windows(0, -dp * 0.5, [2.4, 5.2], [-5.6, -3.6, 3.6, 5.6], 1.30, 1.70, p)
    elif reg == 'ruh':
        # Hanseatic brick guildhall with square copper-spired belfry & vaulted glass market arcade
        bbox(w, 1.2, 0, 0.84 + hh * 0.5, wd - 2.6, dp, hh, p['wall'])
        hip_roof(w, 1.2, 0, 0.84 + hh, wd - 2.6, dp, 2.15, p['roof'], overhang=0.22, courses=4)
        bbox(w, -wd * 0.5 + 2.1, -dp * 0.5 + 2.1, 0.84 + 5.6, 4.2, 4.2, 11.2, p['wall2'])
        hip_roof(w, -wd * 0.5 + 2.1, -dp * 0.5 + 2.1, 0.84 + 11.2, 4.4, 4.4, 2.6, p['roof_copper'], overhang=0.20, courses=3)
        arcade_row(w, 1.2, -dp * 0.5 + 0.4, 0.84, wd - 3.6, 0.95, 3.1, 4, p['stone'])
        facade_windows(1.2, -dp * 0.5, [5.4], [-4.5, -2.2, 0.1, 2.4, 4.7], 1.22, 1.80, p)
    elif reg == 'pen':
        # Classical honey-stone Corn Exchange with arched loggia & glazed barrel-vault atrium roof
        bbox(w, 0, 0, 0.84 + hh * 0.5, wd, dp, hh, p['wall'])
        gable_roof(w, 0, 0, 0.84 + hh, wd, dp, 2.45, p['roof'], p['wall'], p['stone'], along_y=False, overhang=0.25, courses=5)
        # Central glass market lantern riding the ridge
        bbox(w, 0, 0, 0.84 + hh + 2.1, 8.8, 3.6, 1.65, p['glass'], quad=CraftWorkshop.GLASS)
        hip_roof(w, 0, 0, 0.84 + hh + 2.9, 9.1, 3.9, 0.95, p['roof_copper'], overhang=0.18, courses=2)
        arcade_row(w, 0, -dp * 0.5 + 0.4, 0.84, wd - 1.2, 1.0, 3.2, 5, p['stone'])
        facade_windows(0, -dp * 0.5, [5.3], [-5.2, -2.6, 0, 2.6, 5.2], 1.35, 1.72, p, shutters=True)
    elif reg == 'neg':
        # Georgian brick & ivory-pillared Academy / Town Hall with steeple
        bbox(w, 0, 0, 0.84 + hh * 0.48, wd, dp, hh * 0.96, p['wall'])
        gable_roof(w, 0, 0, 0.84 + hh * 0.96, wd, dp, 2.45, p['roof'], p['wall'], p['trim'], along_y=False, overhang=0.28, courses=5)
        cupola_belfry(0, -1.6, 0.84 + hh * 0.96 + 1.8, 2.4, 3.1, p, dome=True)
        for px in (-2.6, -0.9, 0.9, 2.6):
            cyl(w, px, -dp * 0.5 - 0.85, 0.84, 5.5, 0.24, 0.20, p['trim'], n=8)
        qbox(w, 0, -dp * 0.5 - 0.42, 5.7, 6.2, 1.35, 0.45, p['trim'])
        doorway_unit(w, 0, -dp * 0.5, 0.84, 1.75, 2.75, door_col=p['wood'], frame_col=p['trim'])
        facade_windows(0, -dp * 0.5, [2.4, 5.1], [-5.6, -3.6, 3.6, 5.6], 1.20, 1.62, p, shutters=True)
    else:
        # Belle-Epoque municipal Palais with twin copper mansard pavilions & domed rotunda
        bbox(w, 0, 0, 0.84 + hh * 0.48, wd, dp, hh * 0.96, p['wall'])
        mansard_roof(w, 0, 0, 0.84 + hh * 0.96, wd, dp, 2.35, p['roof'], p['trim'])
        for sx in (-wd * 0.5 + 2.0, wd * 0.5 - 2.0):
            bbox(w, sx, -0.4, 0.84 + hh * 0.52, 4.0, dp + 0.6, hh * 1.04, p['wall2'])
            mansard_roof(w, sx, -0.4, 0.84 + hh * 1.04, 4.0, dp + 0.6, 2.6, p['roof_copper'], p['trim'])
        cupola_belfry(0, 0, 0.84 + hh * 0.96 + 2.1, 2.6, 2.4, p, dome=True)
        arcade_row(w, 0, -dp * 0.5 + 0.35, 0.84, 7.2, 0.9, 3.1, 3, p['stone'])
        facade_windows(0, -dp * 0.5, [5.1], [-2.2, 0, 2.2], 1.22, 1.70, p, shutters=True)
    facade_windows(0, dp * 0.5, [2.4, 5.2], [-5.2, -2.6, 0, 2.6, 5.2], 1.25, 1.60, p, facing='back')
    for sf in ('left', 'right'):
        sx = -wd * 0.5 if sf == 'left' else wd * 0.5
        facade_windows(sx, 0, [2.4, 5.2], [-2.2, 2.2], 1.22, 1.58, p, facing=sf)


def build_station(reg, p):
    # Grand 19th-Century Railway Terminus / Iron-and-Glass Train Shed (fits central_station ~24.5x10.3x15.2h)
    wd, dp, hh = 22.8, 9.6, 7.2
    bbox(w, 0, 0, 0.42, wd + 0.3, dp + 0.3, 0.84, p['stone'])
    if reg == 'lan':
        # St Pancras inspired Victorian red-brick railway terminus with towering copper-spired clock tower & iron-glass canopy
        bbox(w, 0, 0, 0.84 + hh * 0.5, wd, dp, hh, p['wall'])
        hip_roof(w, 0, 0, 0.84 + hh, wd, dp, 2.45, p['roof'], overhang=0.25, courses=5)
        bbox(w, 0, -1.6, 0.84 + 6.4, 4.6, 4.6, 12.8, p['wall3'])
        qbox(w, 0, -3.96, 11.4, 1.90, 0.14, 1.90, p['lit'], quad=CraftWorkshop.LIT)
        hip_roof(w, 0, -1.6, 0.84 + 12.8, 4.9, 4.9, 2.8, p['roof_copper'], overhang=0.22, courses=3)
        qbox(w, 0, -dp * 0.5 - 1.15, 4.2, 13.0, 2.3, 0.20, p['glass'], quad=CraftWorkshop.GLASS)
        for px in (-6.0, -3.0, 0, 3.0, 6.0):
            rod(w, (px, -dp * 0.5 - 2.15, 0.84), (px, -dp * 0.5 - 2.15, 4.2), 0.14, p['iron'], n=6, quad=CraftWorkshop.METAL)
        arcade_row(w, 0, -dp * 0.5 + 0.35, 0.84, wd - 1.8, 0.9, 3.2, 7, p['stone'])
        facade_windows(0, -dp * 0.5, [5.6], [-8.8, -6.2, -3.6, 3.6, 6.2, 8.8], 1.32, 1.72, p)
    elif reg == 'ruh':
        # Monumental Frankfurt / Leipzig style arched iron-and-glass train-shed terminus
        bbox(w, 0, 0, 0.84 + hh * 0.45, wd, dp, hh * 0.9, p['wall'])
        arch_pts = [(-7.4 * math.cos(math.pi * k / 10), 0.84 + 5.8 + 6.2 * math.sin(math.pi * k / 10)) for k in range(11)]
        extrude(w, arch_pts, -dp * 0.5, dp * 0.5, p['glass'], quad=CraftWorkshop.GLASS, swap=False)
        for ry in (-dp * 0.48, -dp * 0.16, dp * 0.16, dp * 0.48):
            extrude(w, [(x * 1.03, z + 0.16) for x, z in arch_pts], ry - 0.18, ry + 0.18, p['iron'], quad=CraftWorkshop.METAL, swap=False)
        for sx in (-9.6, 9.6):
            bbox(w, sx, -dp * 0.5 + 1.8, 0.84 + 5.4, 3.8, 3.8, 10.8, p['wall2'])
            hip_roof(w, sx, -dp * 0.5 + 1.8, 0.84 + 10.8, 4.0, 4.0, 1.8, p['roof_copper'], overhang=0.2, courses=3)
        arcade_row(w, 0, -dp * 0.5 + 0.35, 0.84, 13.4, 0.9, 4.2, 5, p['stone'])
    elif reg == 'pen':
        # Grand honey-stone terminus with twin gables, slate roof & vaulted glass arrival concourse
        bbox(w, 0, 0, 0.84 + hh * 0.5, wd, dp, hh, p['wall'])
        gable_roof(w, 0, 0, 0.84 + hh, wd, dp, 2.8, p['roof'], p['wall'], p['stone'], along_y=False, overhang=0.25, courses=5)
        for sx in (-7.2, 7.2):
            bbox(w, sx, -0.4, 0.84 + hh * 0.55, 5.4, dp + 0.8, hh * 1.1, p['wall2'])
            gable_roof(w, sx, -0.4, 0.84 + hh * 1.1, 5.4, dp + 0.8, 2.6, p['roof_alt'], p['wall2'], p['stone'], along_y=True, overhang=0.2, courses=4)
        qbox(w, 0, -dp * 0.5 - 1.0, 4.3, 8.8, 2.0, 0.18, p['glass'], quad=CraftWorkshop.GLASS)
        arcade_row(w, 0, -dp * 0.5 + 0.35, 0.84, 8.8, 0.9, 3.5, 3, p['stone'])
        facade_windows(0, -dp * 0.5, [5.6], [-8.2, -6.2, -2.4, 0, 2.4, 6.2, 8.2], 1.32, 1.65, p)
    elif reg == 'neg':
        # New England Union Station with sweeping eaves, brick clock tower & verdigris cupola
        bbox(w, 0, 0, 0.84 + hh * 0.46, wd, dp, hh * 0.92, p['wall'])
        hip_roof(w, 0, 0, 0.84 + hh * 0.92, wd, dp, 2.6, p['roof'], overhang=0.35, courses=5)
        bbox(w, 8.2, -2.2, 0.84 + 5.6, 4.0, 4.0, 11.2, p['wall'])
        cupola_belfry(8.2, -2.2, 0.84 + 11.2, 2.6, 3.2, p, dome=True)
        arcade_row(w, -1.8, -dp * 0.5 + 0.35, 0.84, 14.8, 0.95, 3.2, 5, p['stone'])
        facade_windows(0, -dp * 0.5, [5.4], [-8.8, -6.0, -3.2, -0.4, 2.4, 5.2], 1.22, 1.60, p, shutters=True)
    else:
        # Belle-Epoque Gare de Lyon style limestone terminus with soaring verdigris clock dome
        bbox(w, 0, 0, 0.84 + hh * 0.48, wd, dp, hh * 0.96, p['wall'])
        mansard_roof(w, 0, 0, 0.84 + hh * 0.96, wd, dp, 2.55, p['roof'], p['trim'])
        bbox(w, 0, -1.2, 0.84 + 5.8, 5.8, 5.4, 11.6, p['wall2'])
        cupola_belfry(0, -1.2, 0.84 + 11.6, 3.2, 3.4, p, dome=True)
        qbox(w, 0, -3.96, 9.8, 2.1, 0.14, 2.1, p['lit'], quad=CraftWorkshop.LIT)
        arcade_row(w, 0, -dp * 0.5 + 0.35, 0.84, wd - 1.6, 0.9, 3.4, 7, p['stone'])
        facade_windows(0, -dp * 0.5, [5.6], [-8.8, -6.2, -3.6, 3.6, 6.2, 8.8], 1.30, 1.70, p, shutters=True)
    # 360-degree rear platform facade & side gable windows so stations look grand from every street
    facade_windows(0, dp * 0.5, [2.8, 5.6], [-8.4, -5.2, -2.0, 2.0, 5.2, 8.4], 1.35, 1.75, p, facing='back')
    for sf in ('left', 'right'):
        sx = -wd * 0.5 if sf == 'left' else wd * 0.5
        facade_windows(sx, 0, [2.8, 5.6], [-2.2, 2.2], 1.35, 1.72, p, facing=sf)


# ==================== GENERATE ALL 80 INDUSTRIAL ARCHITECTURAL MODELS ====================

ROLES = [
    ('row_a', '工人排屋', '住宅', build_row_a),
    ('row_b', '工矿连栋排屋', '住宅', build_row_b),
    ('loft', '工匠采光楼', '住宅', build_loft),
    ('flats_a', '大型工人公寓', '住宅', build_flats_a),
    ('flats_b', '阶梯宿舍楼', '住宅', build_flats_b),
    ('villa', '工长花园宅', '住宅', build_villa),
    ('mill', '主体纺织机械厂', '工矿', build_mill),
    ('forge', '重型锻造车间', '工矿', build_forge),
    ('furnace', '冶炼高炉窑塔', '工矿', build_furnace),
    ('power', '动力锅炉大厅', '工矿', build_power),
    ('silo', '筒仓储气罐组', '工矿', build_silo),
    ('mine', '井架提升塔楼', '工矿', build_mine),
    ('shop_a', '沿街商铺楼', '商铺', build_shop_a),
    ('shop_b', '合作百货商厦', '商铺', build_shop_b),
    ('civic_a', '市政实业会堂', '城镇', build_civic_a),
    ('station', '枢纽车站大楼', '铁路', build_station),
]

SPECIFIC_NAMES = {
    'lan_row_a': '兰开夏凸窗红砖排屋', 'lan_row_b': '维多利亚砖烟囱连栋屋', 'lan_loft': '锯齿天窗织工公寓',
    'lan_flats_a': '红砖圆塔工人公寓', 'lan_flats_b': '双凸窗砖砌宿舍', 'lan_villa': '工艺美术派花园宅',
    'lan_mill': '曼彻斯特红砖纺纱厂', 'lan_forge': '陶窑砖拱锻造厂', 'lan_furnace': '考伯热风炉高炉组',
    'lan_power': '红砖拱窗汽轮机电厂', 'lan_silo': '三联红砖谷物筒仓', 'lan_mine': '双轮铁架煤矿井楼',
    'lan_shop_a': '维多利亚凸窗商铺', 'lan_shop_b': '铜顶合作社百货楼', 'lan_civic_a': '红砖列柱市政会堂', 'lan_station': '红砖钟塔中央车站',

    'ruh_row_a': '鲁尔釉砖阶梯排屋', 'ruh_row_b': '砖表现主义矿工连栋', 'ruh_loft': '玻璃梯塔工匠楼',
    'ruh_flats_a': '鲁尔砖拱合院宿舍', 'ruh_flats_b': '叠层阳台钢砖公寓', 'ruh_villa': '表现主义花房工长宅',
    'ruh_mill': '鲁尔钢架天窗重工厅', 'ruh_forge': '外露钢肋锯齿铸造厂', 'ruh_furnace': '钢笼斜桥提升高炉',
    'ruh_power': '釉砖双囱动力大厅', 'ruh_silo': '红铁外架双联煤气罐', 'ruh_mine': '双斜撑钢铁井架楼',
    'ruh_shop_a': '阶梯山墙釉砖商铺', 'ruh_shop_b': '砖肋高窗商业大厦', 'ruh_civic_a': '方塔砖构实业会馆', 'ruh_station': '大拱玻顶砖砌车站',

    'pen_row_a': '奔宁灰石通窗排屋', 'pen_row_b': '山墙灰石矿工排屋', 'pen_loft': '吊货石砌织布阁楼',
    'pen_flats_a': '灰石拱廊多层公寓', 'pen_flats_b': '圆石梯塔山谷宿舍', 'pen_villa': '四坡板岩灰石宅',
    'pen_mill': '奔宁粗石双脊纺纱厂', 'pen_forge': '石拱双囱锻铁车间', 'pen_furnace': '方锥石砌冶铁高炉',
    'pen_power': '灰石锯齿泵房电厂', 'pen_silo': '碉堡式粗石储粮塔', 'pen_mine': '马拉科夫石砌井塔',
    'pen_shop_a': '灰石板岩街角铺', 'pen_shop_b': '石雕山花合作商行', 'pen_civic_a': '古典灰石拱廊交易所', 'pen_station': '双山墙灰石客运站',

    'neg_row_a': '新英格兰白廊木板屋', 'neg_row_b': '洛厄尔老虎窗砖排屋', 'neg_loft': '白亭钟楼工匠楼',
    'neg_flats_a': '古典白柱厂办宿舍楼', 'neg_flats_b': '白檐转角旅舍楼', 'neg_villa': '维多利亚八角亭廊宅',
    'neg_mill': '洛厄尔白钟塔织布厂', 'neg_forge': '白脊高窗红砖铸造厂', 'neg_furnace': '三联红砖瓶式窑塔',
    'neg_power': '花岗岩基高窗电厂', 'neg_silo': '白廊多管谷物电梯仓', 'neg_mine': '白顶木构选煤井塔',
    'neg_shop_a': '飞檐百叶街面铺', 'neg_shop_b': '新英格兰钟亭商楼', 'neg_civic_a': '白柱尖顶市政学堂', 'neg_station': '白钟塔联合客运站',

    'bel_row_a': '巴黎孟莎石灰岩排屋', 'bel_row_b': '铸铁阳台孟莎连栋屋', 'bel_loft': '拱廊孟莎画室公寓',
    'bel_flats_a': '奥斯曼铜顶转角公寓', 'bel_flats_b': '铜穹孟莎高窗宿舍', 'bel_villa': '美好年代铜穹别墅',
    'bel_mill': '美好年代铁玻拱顶厂', 'bel_forge': '铜穹三亭拱顶铸钢厅', 'bel_furnace': '八角石灰岩冶炼塔',
    'bel_power': '大铜穹轮机动力厅', 'bel_silo': '双铜穹廊桥储粮塔', 'bel_mine': '八角铜顶石砌井塔',
    'bel_shop_a': '孟莎老虎窗街角铺', 'bel_shop_b': '铜尖塔拱廊百货厦', 'bel_civic_a': '铜穹双亭市政宫殿', 'bel_station': '大钟铜穹铁艺车站',
}

exported_objs = []
manifest = []
total_tris = 0

for reg, p in PALETTES.items():
    for role, base_cn, group, builder in ROLES:
        key = f'{reg}_{role}'
        rng.seed(key)
        builder(reg, p)
        obj = w.build(f'IW_{key}', ambient=True, uv_scale=2.8, resolve_overlaps=True)
        obj['industrialAsset'] = key
        obj['worksGroup'] = group
        tris = sum(max(1, len(poly.vertices) - 2) for poly in obj.data.polygons)
        total_tris += tris
        exported_objs.append(obj)
        xs = [v.co.x for v in obj.data.vertices]
        ys = [v.co.y for v in obj.data.vertices]
        zs = [v.co.z for v in obj.data.vertices]
        manifest.append(dict(
            key=key,
            region=reg,
            role=role,
            name=SPECIFIC_NAMES[key],
            group=group,
            size=[round(max(xs) - min(xs), 2), round(max(zs) - min(zs), 2), round(max(ys) - min(ys), 2)],
            tris=tris,
        ))

out_glb = HERE / 'industrial-regions.glb.gz'
out_json = HERE / 'industrial-regions.json'
export_glb(exported_objs, out_glb, compress_gz=True)
out_json.write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')

print(f'Baked {len(exported_objs)} Industrial regional models -> {out_glb.name} '
      f'({out_glb.stat().st_size / 1024:.1f} KB gz), avg {total_tris // len(exported_objs)} tris/model')
