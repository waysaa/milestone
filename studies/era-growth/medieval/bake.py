"""Build the extra river-town kit with the original UV, pigment, AO and Draco pipeline."""
from pathlib import Path
import sys, json, math
HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parents[1] / 'creek-hamlet/medieval'))
from studio import w, export, bpy, points, empty, family
from street_architecture import *
from quay_market import crate, fish, loaf, umbrella, pitch
from borough import book, bell, scroll, press, vat, canopy
from carriers import handcart, skiff
from herbarium import leaf, crown, flower
from artisans import body

rows = []
directory = HERE / 'models'
directory.mkdir(exist_ok=True)
existing_path = HERE.parent / 'catalogs/medieval-additions.json'
existing_bounds = {r['id']: r['bounds'] for r in json.loads(existing_path.read_text())} if existing_path.exists() else {}
only_filter = None
for arg in sys.argv:
    if arg.startswith('--only='):
        only_filter = arg.split('=', 1)[1].split(',')
existing_rows = {r['id']: r for r in json.loads(existing_path.read_text())} if existing_path.exists() else {}

def fit_object_to_envelope(ob, envelope):
    # Scale uniformly inside surveyed Three.js [minX, minY, minZ, maxX, maxY, maxZ] footprint
    ex0, ey0, ez0, ex1, ey1, ez1 = envelope
    pts = list(points([ob]))
    if not pts:
        return
    xs = [p.x for p in pts]
    ys = [p.y for p in pts]
    zs = [p.z for p in pts]
    sx = min(ex1 / max(max(xs), 1e-4), -ex0 / max(-min(xs), 1e-4))
    # Blender -Y maps to Three.js +Z (ez1); Blender +Y maps to Three.js -Z (-ez0)
    sy = min(ez1 / max(-min(ys), 1e-4), -ez0 / max(max(ys), 1e-4))
    s = min(1.0, sx, sy)
    min_z = min(zs)
    dz = -min_z * s if min_z < -.05 else 0.0
    if s < 1.0 or dz != 0.0:
        for o in family(ob):
            if o.type == 'MESH':
                for v in o.data.vertices:
                    v.co.x *= s; v.co.y *= s; v.co.z = v.co.z * s + dz
                o.data.update()

def save(group, key, name, make, **extra):
    if only_filter is not None and group not in only_filter:
        if key in existing_rows:
            rows.append(existing_rows[key])
        return
    rng.seed(key)
    pieces = make()
    ob = w.build(key, resolve_overlaps=group in ('home', 'industry', 'civic', 'landmark', 'trade'))
    if pieces:
        root = empty(key)
        for piece in [ob, *pieces]: piece.parent = root
        ob = root
    envelope = existing_bounds.get(key)
    if envelope is not None:
        fit_object_to_envelope(ob, envelope)
    bounds = list(points([ob]))
    coords = [(p.x, p.z, -p.y) for p in bounds]
    size = envelope if envelope is not None else [round(f(p[i] for p in coords), 4) for f in (min, max) for i in range(3)]
    export(family(ob), directory / (key + '.glb'))
    rows.append(dict(id=key, name=name, group=group, model=key + '.glb', bounds=size, **extra))
    for piece in reversed(family(ob)):
        mesh = piece.data
        bpy.data.objects.remove(piece, do_unlink=True)
        if mesh is not None: bpy.data.meshes.remove(mesh)

def dormer(x, y, z, dw, dh, tiles, wall):
    box(w, x, y, z + dh * .5, dw, dw * .95, dh, wall)
    roof(w, x, y, z + dh, dw + .22, dw * 1.15, dh * .65, tiles)
    window(w, x, y - dw * .48 - .04, z + dh * .52, dw * .56, dh * .62)

def oriel_bay(x, y, z, bw, bh, wall, cap_cols):
    # Projecting polygonal corbelled oriel window bay
    loft(w, [(x, y, z - .42, .16, .16), (x, y, z, bw * .56, bw * .50), (x, y, z + bh, bw * .56, bw * .50)], wall, 6, smooth=False)
    for h in (z, z + bh):
        loft(w, [(x, y, h, bw * .60, bw * .54), (x, y, h + .09, bw * .60, bw * .54)], OAK[0], 6, smooth=False)
    window(w, x, y - bw * .51, z + bh * .52, bw * .52, bh * .62)
    cap(w, x, y, z + bh + .08, bw * .68, [(1, 0), (.62, .38), (.06, 1.15)], cap_cols, 6)

def hoist_beam(x, y, z, reach=1.05):
    rod(w, (x, y + .2, z), (x, y - reach, z), .075, OAK[0], n=4)
    rod(w, (x, y, z - .55), (x, y - reach * .72, z), .055, OAK[1], n=4)
    rod(w, (x, y - reach * .88, z), (x, y - reach * .88, z - 1.35), .022, 'a48259')
    barrel(w, x, y - reach * .88, z - 1.72, .22, .42)

def flower_boxes(xs, y, z):
    for xx in xs:
        box(w, xx, y, z, .72, .24, .16, OAK[1])
        for j in range(4):
            oval(w, (xx - .22 + j * .14, y - .04, z + .14), (.09, .08, .08), '73894c', 7)
            if j % 2 == 0:
                oval(w, (xx - .22 + j * .14, y - .06, z + .21), (.045, .04, .045), WINE, 6)

# 32 genuinely distinct houses: 8 architectural plans x 4 distinct regional material & silhouette traditions
# annex 0 = Hanseatic Red Brick (stepped gables, hoists, copper spires, stone stoops)
# annex 1 = Alpine Stone & Deep-Eave Timber (battered stone ground, carved timber balconies, shingle/hip roofs, dormers)
# annex 2 = Southern Ochre & Terracotta (warm ochre/cream plaster, stone arches, hip roofs, cypress/pergolas, loggias)
# annex 3 = River Half-Timber & Mansard/Oriel (dark oak framing, double jetties, corner oriels, steep slate/thatch)
def house(plan, annex, width, depth, eave, tiles):
    f = -depth / 2
    style_wall = [BRICK[0], STONE[1], ['e5cca2', 'ddb886', 'd4a276', 'e2d2b0'][plan % 4], PLASTER][annex]
    style_tiles = [
        [RED, SLATE, RED, COPPER][plan % 4],
        [PINE, THATCH, SLATE, PINE][plan % 4],
        [RED, RED, ['c7744c', 'b56542', 'ce7e54', 'a85b3c'], RED][plan % 4],
        [SLATE, THATCH, SLATE, RED][plan % 4],
    ][annex]
    use_timber = (annex == 3)

    if plan == 0:  # Single-lot townhouse: 4 totally different silhouettes!
        if annex == 0:  # Tall Hanseatic stepped brick gable with cargo hoist
            shell(w, width, depth, eave + .55, eave + 2.35, style_tiles, BRICK[1], False, True)
            stepped(w, f - .06, width + .06, eave + .55, eave + 2.42)
            hoist_beam(0, f - .05, eave + 1.85, .95)
            for j in range(3): box(w, -width * .24, f - .16 - j * .22, .12 * (3 - j), 1.15, .24, .24 * (3 - j), STONE)
        elif annex == 1:  # Alpine chalet: stone base + deep-eave timber upper + wrap balcony
            box(w, 0, 0, .95, width, depth, 1.90, STONE[1])
            masonry(w, 0, f - .02, .05, width, 1.82, 5)
            door(w, -width * .22, f - .06, 0)
            with placed(w, 0, -.08, 1.88):
                shell(w, width + .28, depth + .22, eave - 1.35, eave + .05, PINE, OAK[2], True, False, 0, False)
            balcony(w, 0, f - .58, 1.92, width * .92)
            flower_boxes([-width * .24, width * .24], f - 1.02, 2.72)
            chimney(w, width * .32, .35, eave + 1.85, .44)
        elif annex == 2:  # Southern ochre villa with hipped terracotta roof & arched side loggia
            box(w, -.35, 0, eave * .52, width * .76, depth, eave * 1.04, style_wall)
            hip_roof(w, -.35, 0, eave * 1.04, width * .86, depth + .42, 1.45, RED)
            door(w, -.55, f - .06, 0)
            window(w, .15, f - .06, eave * .62, .68, .88, shutters=True)
            # Arched stone veranda wing on right
            arch(w, width * .36, f + .55, 0, .55, .95, .42, 1.85, depth * .68, .12, 12)
            lean_roof(w, width * .36, .05, 1.86, 1.35, depth * .78, .65, RED)
            pot(w, width * .38, f - .22, 0, .24, .46)
        else:  # River half-timber house with projecting oriel bay & steep gable
            shell(w, width, depth, eave + .15, eave + 1.95, SLATE, PLASTER, True, True)
            oriel_bay(width * .22, f - .36, 1.95, 1.18, 1.28, 'decba4', COPPER)
            dormer(-width * .22, f * .45, eave + .35, .92, .85, SLATE, PLASTER)

    elif plan == 1:  # Jettied upper storey: 4 distinct overhanging silhouettes
        if annex == 0:  # Red brick base + overhanging timber guild hall + twin dormers
            box(w, 0, 0, 1.12, width * .94, depth * .92, 2.24, BRICK[0])
            door(w, -width * .24, f * .92 - .06, 0)
            with placed(w, 0, -.18, 2.22):
                shell(w, width + .52, depth + .45, 1.85, 3.25, SLATE, BRICK[1], False, False, 0, False)
            stepped(w, f - .38, width * .48, 3.65, 4.95)
            for sx in (-width * .28, width * .28):
                dormer(sx, f + .42, 4.15, .86, .82, RED, BRICK[0])
            chimney(w, -width * .34, .45, 5.45, .46)
        elif annex == 1:  # Stone undercroft + wide timber chalet jetty + side wooden stairs
            box(w, 0, 0, 1.05, width * .92, depth * .94, 2.10, STONE[0])
            masonry(w, 0, f * .94 - .02, .05, width * .90, 2.0, 6)
            with placed(w, 0, -.16, 2.08):
                shell(w, width + .55, depth + .42, 1.65, 3.05, THATCH, 'c9a67a', True, True, 0, False)
            balcony(w, 0, f - .64, 2.12, width * .86)
            for j in range(6):
                box(w, width * .56, f + .25 + j * .26, .16 * (j + 1), .68, .28, .32 * (j + 1), OAK[1])
        elif annex == 2:  # Southern two-tier arcade balcony house with terracotta hip roof
            arcade(w, width, depth * .88, 2.15, 2)
            box(w, 0, .18, 2.15 + 1.15, width + .15, depth * .92, 2.30, style_wall)
            for x in (-width * .28, width * .28):
                leaded_lancet(w, x, f - .08, 2.65, .56, 1.18)
            hip_roof(w, 0, .18, 4.45, width + .55, depth + .38, 1.55, RED)
            balcony(w, 0, f - .42, 2.22, width * .88)
            flower_boxes([-width * .28, width * .28], f - .84, 3.02)
        else:  # Dramatic double-jettied dark-oak house with diagonal braces & striped awning
            shell(w, width * .92, depth * .90, 2.05, 2.15, SLATE, PLASTER, True, True)
            with placed(w, 0, -.20, 2.02):
                shell(w, width + .36, depth + .35, 1.55, 1.65, SLATE, 'e3d2b0', True, True, 0, False)
            with placed(w, 0, -.38, 3.55):
                shell(w, width + .68, depth + .55, 1.15, 2.55, SLATE, 'dec89e', True, True, 0, False)
            with placed(w, width * .16, f - .16):
                stall_canvas(w, 0, 0, 1.98, 1.85, 1.05, WINE)

    elif plan == 2:  # Stair-turret house: 4 radically different towers & bodies!
        tx = width * .44
        if annex == 0:  # Octagonal red-brick turret + copper spire + stepped gable body
            shell(w, width, depth, eave + .2, eave + 1.85, RED, BRICK[0], False, True)
            stepped(w, f - .06, width, eave + .2, eave + 1.92)
            loft(w, [(tx, f, 0, .86, .86), (tx, f, eave + 1.1, .80, .80)], BRICK[1], 8, smooth=False)
            cap(w, tx, f, eave + 1.1, 1.02, [(1, 0), (.68, .55), (.06, 2.05)], COPPER, 8)
            leaded_lancet(w, tx, f - .81, eave * .65, .40, .85)
        elif annex == 1:  # Square battered stone watch-turret with timber hoardings + steep slate cottage
            shell(w, width * .92, depth, eave, eave + 1.55, PINE, STONE[1], False, False)
            box(w, tx, f + .12, (eave + 1.2) * .5, 1.55, 1.55, eave + 1.2, STONE[0])
            masonry(w, tx, f - .66, .05, 1.50, eave + 1.1, 10)
            box(w, tx, f + .12, eave + 1.55, 1.82, 1.82, .95, OAK[2])  # Timber hoarding gallery!
            hip_roof(w, tx, f + .12, eave + 2.02, 2.05, 2.05, 1.25, SLATE)
        elif annex == 2:  # Cylindrical ochre bell-turret palazzo with low terracotta hip roof
            box(w, -.18, .08, eave * .52, width * .92, depth * .92, eave * 1.04, style_wall)
            hip_roof(w, -.18, .08, eave * 1.04, width + .25, depth + .25, 1.32, RED)
            door(w, -.55, f + .06, 0)
            for sx in (-.55, .32): window(w, sx, f + .06, eave * .68, .62, .85, shutters=True)
            loft(w, [(tx, f + .18, 0, .82, .82), (tx, f + .18, eave + 1.25, .78, .78)], style_wall, 12, smooth=False)
            cap(w, tx, f + .18, eave + 1.25, .96, [(1, 0), (.78, .35), (.08, 1.25)], RED, 12)
            balcony(w, -.25, f - .36, eave * .55, width * .56)
        else:  # Corbelled timber-framed corner oriel turret + half-timber gable
            shell(w, width, depth, eave + .1, eave + 1.78, THATCH, PLASTER, True, True)
            oriel_bay(tx, f - .10, 1.85, 1.48, eave - .55, 'd9c49d', SLATE)
            with placed(w, -width * .18, f - .22):
                stall_canvas(w, 0, 0, 2.12, 1.95, 1.08, BLUE)

    elif plan == 3:  # Through-passage / vaulted arcade: 4 distinct commercial ground floors
        if annex == 0:  # Vaulted brick merchant arcade + steep stepped brick upper & hoist
            arcade(w, width, depth, 2.25, 2)
            shell(w, width + .15, depth + .12, eave - 1.3, eave + .55, RED, BRICK[1], False, True, 2.25, False)
            stepped(w, f - .10, width + .15, eave + .95, eave + 2.85)
            hoist_beam(0, f - .08, eave + 2.15, .92)
        elif annex == 1:  # Heavy stone bridge-arch gatehouse + projecting timber loggia above
            arcade(w, width, depth, 2.35, 1)
            box(w, 0, 0, 2.35 + .95, width + .36, depth + .26, 1.90, OAK[2])
            for x in (-width * .32, 0, width * .32):
                window(w, x, f - .18, 3.25, .64, .82, shutters=True)
            hip_roof(w, 0, 0, 4.25, width + .75, depth + .65, 1.55, PINE)
            chimney(w, width * .34, .35, 5.85, .45)
        elif annex == 2:  # Triple Mediterranean limestone arcade + sunlit ochre upper + red hip
            arcade(w, width, depth * .92, 2.10, 3)
            box(w, 0, .06, 2.10 + 1.05, width + .12, depth * .92, 2.10, style_wall)
            for x in (-width * .30, 0, width * .30):
                leaded_lancet(w, x, f - .02, 2.55, .48, 1.05)
            hip_roof(w, 0, .06, 4.20, width + .52, depth + .34, 1.38, RED)
            flower_boxes([-width * .30, width * .30], f - .22, 2.42)
        else:  # Open timber-post shop arcade + overhanging half-timber loft + striped awnings
            open_shop(w, width, depth, 2.15, f + .28, PLASTER)
            with placed(w, 0, -.12, 2.15):
                shell(w, width + .35, depth + .28, 1.75, 3.25, SLATE, PLASTER, True, False, 0, False)
            with placed(w, 0, f - .04):
                stall_canvas(w, 0, 0, 2.08, width * .78, .96, '6e8b82')
            for sx in (-width * .28, width * .28):
                barrel(w, sx, f - .26, 0, .28, .66)

    elif plan == 4:  # Twin gables / paired houses: 4 distinct paired compositions
        if annex == 0:  # Asymmetric twin stepped brick gables + tall central chimney
            for side, dh in ((-1, .0), (1, .55)):
                with placed(w, side * width * .25, .15 * side):
                    shell(w, width * .49, depth - .25 * abs(side), eave + dh, eave + dh + 1.55, RED if side < 0 else SLATE, BRICK[0 if side < 0 else 1], False, True)
                    stepped(w, -(depth - .25 * abs(side)) / 2 - .05, width * .49, eave + dh, eave + dh + 1.62)
            chimney(w, 0, .25, eave + 2.55, .52)
        elif annex == 1:  # Staggered alpine double-chalet with stone plinths & front balconies
            for side, dh in ((-1, .28), (1, -.18)):
                with placed(w, side * width * .26, -.22 * side):
                    shell(w, width * .50, depth * .88, eave + dh, eave + dh + 1.38, PINE if side < 0 else THATCH, STONE[1] if side < 0 else OAK[2], side > 0, True)
                    balcony(w, 0, -depth * .44 - .34, 1.92, width * .38)
        elif annex == 2:  # Paired Mediterranean ochre villas with contrasting hip & lean-to roofs
            with placed(w, -width * .24, .10):
                box(w, 0, 0, (eave + .45) * .5, width * .50, depth * .92, eave + .45, style_wall)
                hip_roof(w, 0, 0, eave + .45, width * .60, depth + .18, 1.35, RED)
                door(w, -.25, -depth * .46 - .06, 0)
                window(w, .25, -depth * .46 - .06, eave * .68, .58, .78, shutters=True)
            with placed(w, width * .26, -.12):
                box(w, 0, 0, (eave - .25) * .5, width * .48, depth * .84, eave - .25, 'e5d3b2')
                lean_roof(w, 0, 0, eave - .25, width * .56, depth * .94, .95, RED)
                door(w, .15, -depth * .42 - .06, 0)
                pot(w, -.35, -depth * .42 - .24, 0, .22, .44)
        else:  # Paired narrow half-timber rowhouses: one gable, one hipped with awning & hanging sign
            with placed(w, -width * .25, .18):
                shell(w, width * .49, depth * .92, eave + .35, eave + 1.95, SLATE, PLASTER, True, True)
                sign(w, -.55, -depth * .46 - .05, 2.35, 'coin')
            with placed(w, width * .25, -.16):
                box(w, 0, 0, eave * .5, width * .49, depth * .88, eave, 'd9be94')
                hip_roof(w, 0, 0, eave, width * .58, depth * .98, 1.45, THATCH)
                door(w, -.15, -depth * .44 - .06, 0)
                with placed(w, .12, -depth * .44 - .16):
                    stall_canvas(w, 0, 0, 1.98, 1.45, .92, WINE)

    elif plan == 5:  # L-shaped returning wing: 4 distinct corner compounds
        if annex == 0:  # Red-brick counting house + perpendicular stepped brick wing + yard wall
            shell(w, width * .72, depth, eave + .25, eave + 1.75, RED, BRICK[0], False, True)
            with placed(w, width * .50, depth * .12, angle=math.pi / 2):
                shell(w, depth * .68, width * .62, eave * .74, eave * .74 + 1.25, SLATE, BRICK[1], False, True)
            stepped(w, f - .05, width * .72, eave + .25, eave + 1.82)
            chimney(w, -width * .20, .35, eave + 1.95, .44)
        elif annex == 1:  # Alpine L-farmhouse with stone wing, timber main barn-house & front stairs
            shell(w, width * .74, depth * .92, eave, eave + 1.45, PINE, STONE[1], False, False)
            with placed(w, width * .48, depth * .14, angle=math.pi / 2):
                shell(w, depth * .70, width * .60, eave * .78, eave * .78 + 1.15, THATCH, OAK[2], True, True)
            balcony(w, 0, f - .36, 2.15, width * .58)
            for j in range(3): box(w, -width * .20, f - .16 - j * .22, .12 * (3 - j), 1.25, .26, .24 * (3 - j), STONE)
        elif annex == 2:  # Southern L-loggia villa with hipped terracotta roofs & walled herb corner
            box(w, -.25, .15, eave * .50, width * .76, depth * .86, eave, style_wall)
            hip_roof(w, -.25, .15, eave, width * .86, depth * .96, 1.28, RED)
            door(w, -.45, f + .28, 0)
            box(w, width * .46, .22, eave * .38, width * .54, depth * .64, eave * .76, 'e3cfa6')
            hip_roof(w, width * .46, .22, eave * .76, width * .64, depth * .74, 1.02, RED)
            box(w, width * .42, f + .18, .48, 1.45, .24, .96, STONE[1])
            pot(w, width * .32, f - .10, 0, .24, .46)
        else:  # River half-timber corner inn with overhanging wing, balcony & deer sign
            shell(w, width * .78, depth * .94, eave + .15, eave + 1.65, SLATE, PLASTER, True, True)
            with placed(w, width * .48, depth * .16, angle=math.pi / 2):
                shell(w, depth * .66, width * .62, eave * .76, eave * .76 + 1.22, RED, 'd9c096', True, True)
            balcony(w, -.12, f - .34, 2.18, width * .56)
            sign(w, -width * .36, f - .06, 2.55, 'deer')

    elif plan == 6:  # Enclosed courtyard: 4 distinct U/courtyard compounds
        if annex == 0:  # U-shaped brick merchant yard with arched stone carriage gate!
            shell(w, width * .88, depth * .72, eave, eave + 1.55, RED, BRICK[0], False, False)
            with placed(w, width * .48, .10, angle=math.pi / 2):
                shell(w, depth * .68, width * .48, eave * .72, eave * .72 + 1.05, SLATE, BRICK[1], False, True)
            arch(w, -.22, f - .68, 0, .72, 1.15, .48, 2.15, .42, .14, 12)
            box(w, -.22, f - .68, 2.25, 2.15, .52, .22, RED)
            barrel(w, width * .24, f - .85, 0, .28, .66)
        elif annex == 1:  # Stone courtyard manor with round timber-capped dovecote turret!
            shell(w, width * .85, depth * .80, eave, eave + 1.48, SLATE, STONE[1], False, False)
            loft(w, [(width * .48, -.35, 0, .84, .84), (width * .48, -.35, eave + .65, .80, .80)], STONE[0], 10, smooth=False)
            cap(w, width * .48, -.35, eave + .65, 1.02, [(1, 0), (.70, .48), (.08, 1.42)], PINE, 10)
            rail(w, -width * .42, f - .75, width * 1.15, 0, .82)
            chimney(w, -width * .28, .35, eave + 1.65, .45)
        elif annex == 2:  # Mediterranean cloistered patio house with arched screen & courtyard pergola
            box(w, 0, .35, eave * .48, width * .92, depth * .66, eave * .96, style_wall)
            hip_roof(w, 0, .35, eave * .96, width + .24, depth * .78, 1.32, RED)
            door(w, -.35, .35 - depth * .33 - .06, 0)
            # Front courtyard pergola & terracotta well
            for sx in (-width * .38, width * .38):
                box(w, sx, f - .48, 1.12, .20, .20, 2.24, STONE[1])
            for j in range(5):
                box(w, -width * .38 + j * width * .19, f + .05, 2.24, .12, 1.25, .14, OAK[1])
            loft(w, [(0, f - .25, 0, .44, .44), (0, f - .25, .62, .46, .46)], STONE[1], 10)
            pot(w, -width * .32, f - .65, 0, .22, .42)
        else:  # Timber-framed coachyard inn with overhanging wooden gallery & side lean-to
            shell(w, width * .86, depth * .80, eave, eave + 1.55, THATCH, PLASTER, True, True)
            shed(w, -width * .44, .22, 1.42, depth * .84, eave * .62, .78, RED)
            balcony(w, .12, f - .32, 2.15, width * .64)
            rail(w, -width * .45, f - .82, width * 1.15, 0, .78)

    else:  # plan == 7: Covered front gallery / pentice: 4 distinct street-gallery designs
        if annex == 0:  # Red-brick shop gallery with cat-slide pentice & upper dormer
            shell(w, width, depth * .86, eave + .2, eave + 1.65, RED, BRICK[0], False, False)
            lean_roof(w, 0, f - .46, 2.08, width + .24, 1.28, .68, SLATE)
            for sx in (-width * .42, 0, width * .42):
                box(w, sx, f - .98, 1.04, .18, .18, 2.08, OAK[0])
            dormer(0, f + .32, eave + .25, 1.05, .92, RED, BRICK[1])
        elif annex == 1:  # Alpine stone-and-shingle weaver's house with broad porch & wood stack
            shell(w, width, depth * .84, eave, eave + 1.48, PINE, STONE[1], False, False)
            shed(w, 0, f - .42, width + .34, 1.38, eave * .58, .72, PINE)
            for j in range(4):
                rod(w, (-width * .36, f - .62, .16 + j * .14), (-width * .05, f - .62, .16 + j * .14), .068, OAK[2])
            chimney(w, width * .30, .28, eave + 1.72, .42)
        elif annex == 2:  # Southern arched colonnade gallery with upper terracotta loggia
            box(w, 0, .28, eave * .52, width, depth * .74, eave * 1.04, style_wall)
            hip_roof(w, 0, .28, eave * 1.04, width + .38, depth * .88, 1.35, RED)
            for sx in (-width * .28, width * .28):
                arch(w, sx, f - .36, 0, width * .21, 1.05, .42, 2.02, .36, .11, 10)
            lean_roof(w, 0, f - .12, 2.05, width + .22, 1.15, .58, RED)
            flower_boxes([-width * .28, width * .28], f - .25, 2.68)
        else:  # Dark-oak colonnade with steep half-timber mansard/gable & striped shop canopy
            shell(w, width, depth * .88, eave + .15, eave + 1.88, SLATE, PLASTER, True, False)
            shed(w, 0, f - .44, width + .36, 1.42, 2.12, .74, THATCH)
            with placed(w, width * .16, f - .96):
                stall_canvas(w, 0, 0, 2.02, 1.95, .92, '8a5248')
            balcony(w, -width * .18, f - .26, 2.68, width * .46)

names = [
 '石阶单山墙宅 菜贩檐下宅 梯级砖山墙屋 阁楼侧室宅', '外挑烟囱楼 布商出檐屋 阶墙悬楼 木廊挑层宅',
 '塔梯石阶宅 铜顶塔梯商宅 塔梯花窗宅 转角楼梯院', '拱廊税商宅 穿街柜坊宅 石券山墙楼 通廊客房',
 '双脊石阶排屋 雨棚双户宅 双山墙兄弟宅 联排阁楼', '曲尺烟道宅 临街折翼宅 转角砖匠宅 侧楼曲尺院',
 '修士小院 染匠围院 石阶内庭宅 商队后院', '长廊石工宅 檐廊织户 廊下阶墙宅 长廊楼上居']
for p, line in enumerate(names):
    for a, name in enumerate(line.split()):
        save('home', f'burgh-home-{p+1}-{a+1}', name,
             lambda p=p, a=a: house(p, a, 3.3 + p % 4 * .51 + a * .21, 3.8 + ((p + a) % 4) * .42, 2.63 + (p + a) % 3 * .47, [RED, SLATE, THATCH, PINE][(p + a) % 4]), family=p)

def garden(n):
    dx,dy=2.6+(n%3)*.47,2+n%2*.6
    box(w,0,0,.055,dx,dy,.11,'917754')
    for row in range(3):
        for k in range(6):
            x=(k-2.5)*dx/6;y=(row-1)*dy/3
            if n in (0,1,4):
                for j in range(5):
                    a=j*TAU/5;leaf(w,x,y,.12,a,.25,.09,.18+n*.03,'789357')
                oval(w,(x,y,.21),(.13,.13,.10),['95a467','bf9980','966a60','787f51','899953'][n],8)
            else:
                h=.39+.18*(n%4);rod(w,(x,y,.09),(x,y,h),.017,'819059',n=4)
                for j in range(4):leaf(w,x,y,.16+j*.055,j*2.4,.22,.048,.12,'729054')
                if n==3:flower(w,x,y,h,.11,'b79cc0')
                elif n==5:oval(w,(x,y,h),(.046,.050,.16),'c4a267',8)
                else:leaf(w,x,y,h,1.3,.16,.067,.08,'8caa62')
for n,name in enumerate('甘蓝畦 芜菁苗床 香芹园 紫花豆架 甜菜垄 大麦条田 葱蒜长畦'.split()):
    save('garden',f'burgh-bed-{n}',name,lambda:garden(n))

def goods(g,x,y,z):
    if g=='fish':fish(w,x,y,z+.07,.64,'879c99')
    elif g=='grain':sack(w,x,y,z,(.19,.16,.38))
    elif g=='fruit':oval(w,(x,y,z+.11),(.14,.13,.14),'b68654',10)
    elif g=='cloth':rod(w,(x,y-.19,z+.10),(x,y+.19,z+.10),.105,BLUE,n=10)
    elif g=='herbs':pot(w,x,y,z,.12,.20);flower(w,x,y,z+.32,.16,'ab8fba')
    elif g=='paper':book(w,x,y,z,width=.44)
    elif g=='bread':loaf(w,x,y,z+.08,.21)
    elif g=='pottery':pot(w,x,y,z,.17,.29)
    elif g=='timber':box(w,x,y,z+.14,.68,.25,.24,OAK[2])
    else:barrel(w,x,y,z,.16,.39)

wares=[('fish','鲜鲈 银鳊 河鳟 鳗鱼'),('grain','大麦 黑麦 麦种 燕麦'),('fruit','鲜梨 红苹果 榅桲 葡萄'),
       ('cloth','亚麻布 呢绒 染布 织带'),('herbs','香草 药苗 香袋 干花'),('paper','手抄本 纸张 账册 经卷'),('pottery','陶壶 釉碗 灰陶 水罐')]
def stall(g,n):
    if n==0:umbrella(w,.30,.28,'748e86',1.22)
    elif n==1:shed(w,0,.18,2.52,1.69,2.0,.65,THATCH)
    elif n==2:
        for x in (-1.1,1.1):box(w,x,.59,1.14,.10,.11,2.28,OAK[1])
        stall_canvas(w,0,.63,2.32,2.43,1.57,'9b6255')
    else:
        rail(w,-1.04,.59,2.08,0,1.35)
        crate(w,-1.13,.14,0,.59,.65,.48)
    table(w,0,-.19,2.0,.81,.69)
    for j in range(5):goods(g,(j-2)*.34,-.19+(.07 if j%2 else -.08),.735)
for g,words in wares:
    for n,name in enumerate(words.split()):
        save('trade',f'burgh-market-{g}-{n}',name+['伞摊','棚市','布篷摊','露天货案'][n],lambda:stall(g,n),good=g)

industry=[('timber','河木锯棚'),('pottery','铅釉小窑'),('paper','捣浆水槽坊'),('cloth','捻线作坊'),('bread','行会公共炉'),('fruit','果干晾房'),('fish','河鱼分拣棚'),('grain','麦种筛选坊'),('herbs','药草束晒院')]
def workshop(g,n):
    if g=='timber':
        # Open timber sawyer's gantry with elevated log & stacked planks
        shed(w,0,.55,4.1,2.8,2.75,1.05,PINE,hip=False)
        for sx in (-1.2,1.2):
            rod(w,(sx,-1.55,0),(sx,-1.55,1.25),.11,OAK[0],n=6)
        rod(w,(-1.55,-1.55,1.35),(1.55,-1.55,1.35),.24,OAK[2],n=10)
        for j in range(3):box(w,-1.05+j*.95,-2.08,.18+j*.04,.82,.42,.24,OAK[1])
    elif g=='pottery':
        # Brick pottery court with tall bottle-kiln chimney & amphora display bench
        shell(w,3.3,2.7,2.35,3.75,RED,BRICK[1],False,True)
        loft(w,[(1.35,-1.25,0,.92,.85),(1.35,-1.25,1.05,.86,.80),(1.35,-1.25,2.25,.38,.36),(1.35,-1.25,3.35,.28,.28)],BRICK[0],14)
        box(w,1.35,-2.05,.48,.58,.12,.62,DARK)
        table(w,-.45,-1.65,1.65,.68,.72)
        for j in range(4):pot(w,-1.05+j*.42,-1.65,.76,.16,.32)
    elif g=='paper':
        # Stone-walled water-trough paper mill with tiered louvre drying roof & wooden vats
        shell(w,3.4,2.8,2.45,3.85,SLATE,STONE[1],False,False)
        dormer(0,-.65,2.75,1.65,.92,SLATE,OAK[2])
        for sx in (-.85,.85):vat(w,sx,-1.65,.62)
        frame(w,0,-2.15,1.75,1.65);cloth(w,-.75,-2.15,1.58,1.45,.92,WHITE)
    elif g=='cloth':
        # Half-timber cloth-tenter workshop with upper balcony & colorful hanging cloth racks
        shell(w,3.4,2.8,2.55,4.15,RED,PLASTER,True,True)
        balcony(w,0,-1.72,2.15,2.65)
        frame(w,0,-1.65,2.15,2.10)
        for j,c in enumerate((BLUE,WINE,'b89a56')):cloth(w,-.88+j*.62,-1.65,1.98,.54,1.18,c)
    elif g=='bread':
        # Twin-oven guild bakehouse with vaulted stone portico & chimney
        arcade(w,3.6,2.7,2.25,2)
        hip_roof(w,0,0,2.25,3.95,3.05,1.25,RED)
        for sx in (-.95,.95):
            loft(w,[(sx,-1.52,0,.74,.68),(sx,-1.52,.82,.72,.66),(sx,-1.52,1.52,.22,.20)],BRICK[0],12)
            box(w,sx,-2.12,.42,.48,.10,.48,DARK)
        chimney(w,0,.45,3.85,.48)
    elif g=='fruit':
        # Slatted timber fruit-drying oast tower + sunny hipped sorting porch
        shell(w,3.1,2.6,2.25,3.55,THATCH,'d9bf94',True,False)
        loft(w,[(1.35,.2,0,.95,.95),(1.35,.2,3.45,.88,.88)],OAK[2],8,smooth=False)
        cap(w,1.35,.2,3.45,1.12,[(1,0),(.72,.42),(.08,1.25)],RED,8)
        table(w,-.25,-1.65,1.85,.78,.72)
        for j in range(5):goods('fruit',-.95+j*.38,-1.65,.76)
    elif g=='fish':
        # Open-sided smoking & fish-sorting quay shed with slatted smoke hood & barrels
        shed(w,0,.52,3.95,2.75,2.45,.95,SLATE,hip=True)
        box(w,1.25,.55,3.45,1.15,1.15,.95,OAK[0])
        hip_roof(w,1.25,.55,3.92,1.38,1.38,.62,SLATE)
        table(w,-.25,-1.55,2.15,.82,.72)
        for j in range(4):goods('fish',-.95+j*.52,-1.55,.76)
        for sx in (-1.45,1.45):barrel(w,sx,-1.85,0,.30,.68)
    elif g=='grain':
        # Tall timber-hoist grain-sifting granary on stone piers with loading crane & sacks
        box(w,0,.35,.48,3.45,2.75,.96,STONE[1])
        with placed(w,0,.35,.96):
            shell(w,3.62,2.92,2.15,3.65,PINE,OAK[2],True,True,0,False)
        hoist_beam(0,-1.15,3.75,.95)
        for j in range(4):sack(w,-.85+j*.56,-1.78,0,(.24,.20,.46))
    else:
        # Sunlit apothecary herb-drying conservatory with open-timber pergola & clay planters
        with placed(w,0,.85):lean_roof(w,0,0,2.25,3.95,2.15,.85,THATCH)
        for x in (-1.80,0,1.80):box(w,x,1.1,1.15,.16,.18,2.30,OAK[1])
        frame(w,0,-1.25,2.35,2.05)
        for j in range(4):
            xx=-.92+j*.62;pot(w,xx,-1.85,0,.24,.42);flower(w,xx,-1.85,.62,.24,['ab8fba','d2a85c','7c9862','c47c74'][j])
for n,(g,name) in enumerate(industry):save('industry',f'burgh-shop-{g}',name,lambda g=g,n=n:workshop(g,n),product=g)

def public_site(kind,n):
    width=2.5+n*.59
    if kind==0:
        loft(w,[(0,0,.08,width*.40,width*.34),(0,0,.43,width*.43,width*.37)],STONE[1],8)
        loft(w,[(0,0,.44,width*.36,width*.30),(0,0,.45,width*.36,width*.30)],'82aca7',8)
        if n%2:rod(w,(0,0,.42),(0,0,1.6),.19,STONE[3])
    elif kind==1:
        shed(w,0,0,width,2.06,2.47,.92,[RED,THATCH,SLATE, PINE][n],hip=n%2==0)
        table(w,.1,.17,width*.66,.64,.78)
    elif kind==2:
        for j in range(n+1):box(w,0,j*.46,.29+j*.12,width,.35,.29,OAK[2])
        frame(w,0,1.64,width,2.48);cloth(w,-width*.32,1.64,2.35,width*.64,1.07,'986652')
    elif kind==3:
        arcade(w,width,1.51,2.31,2+n%2)
        hip_roof(w,0,0,2.31,width+.28,1.83,.82,SLATE)
    elif kind==4:
        for k in range(4):pot(w,(k%2-.5)*width,(k//2-.5)*1.8,0,.32,.55);flower(w,(k%2-.5)*width,(k//2-.5)*1.8,.74,.30,'b28798')
        rail(w,-width*.5,.91,width,0,.87);table(w,0,.52,1.74,.44,.49)
    else:
        box(w,0,0,.17,width,2.41,.34,STONE)
        pillar_h=1.8+n*.34
        for x in (-width*.38,width*.38):rod(w,(x,.61,.34),(x,.61,pillar_h),.15,OAK[1],n=6)
        if n%2:bell(w,0,.60,pillar_h-.56,.33)
        box(w,0,.61,pillar_h,width*.89,.22,.24,OAK[2])
for k,line in enumerate(['泉井前庭 洗手池 洗布水庭 教堂施水台','布告雨亭 施粥长棚 河商会棚 公秤亭','露天讲坛 节庆看台 行会议席 说书戏台',
                         '济贫拱廊 审契石廊 市场连廊 巡夜岗廊','香草小庭 菩提坐凳院 药师静园 旅人歇脚园','法庭界台 招募演台 乡约见证台 市集开钟台']):
    for n,name in enumerate(line.split()):save('civic',f'burgh-public-{k}-{n}',name,lambda:public_site(k,n))

def access(k,n):
    width=3.6+n*.75
    if k==0:
        box(w,0,0,1.50,width,1.07,3.0,STONE[1]);masonry(w,0,-.54,.02,width,2.88,8)
        for j in range(5):box(w,(j-2)*width/5,0,3.37,width*.12,1.01,.76,STONE)
    elif k==1:
        plank_floor(w,0,0,.28,width,1.81)
        for x in [-width*.43,0,width*.43]:
            for y in (-.68,.68):rod(w,(x,y,-.91),(x,y,.56),.13,OAK[1])
        if n%2:rail(w,-width*.43,-.74,width*.86,0,1.16)
    elif k==2:
        for j in range(5):box(w,0,(j-2)*.38,.10+j*.085,width*.63,.43,.2+j*.17,STONE)
    elif k==3:
        for x in (-width*.41,width*.41):
            box(w,x,0,1.19,.47,.54,2.38,OAK[1])
            cap(w,x,0,2.39,.41,[(1,0),(.08,.48)],SLATE,4)
        if n!=0:box(w,0,0,2.32,width,.21,.22,OAK[1])
    elif k==4:
        plank_floor(w,0,0,.13,width,2.19)
        for j in range(2+n):barrel(w,(j-(1+n)/2)*.63,.73,.18,.27,.69)
    else:
        for sign in (-1,1):
            for j in range(3+n):box(w,sign*.87,(j-1)*.51,.34,.31,.35,.68,STONE)
            rod(w,(sign*.87,-.53,.52),(sign*.87,(1+n)*.51,.52),.057,OAK[2])
for k,line in enumerate(['雉堞城墙 河防矮垣 守望墙段','系舟栈台 桩脚渔埠 木料浮埠','磨坊驳岸阶 河货石阶 渡船候船阶','街门界柱 牧道木门 果园拱门','商队卸货坪 谷仓转车台 河运堆桶坪','巷口护栏 牲口引道 石柱夹道']):
    for n,name in enumerate(line.split()):save('access',f'burgh-access-{k}-{n}',name,lambda:access(k,n),site=['wall','dock','shore','land','land','land'][k])

for n,name in enumerate(['束薪手车','浅水运苇舟','面粉双轮车']):
    def vehicle():
        if n==1:
            skiff(w,3.45,1.26,.57)
            for j in range(5):rod(w,(-.97,(j-2)*.13,.45),(.81,(j-2)*.13,.47),.065,'b5a36f')
        else:
            handcart(w,load=n==2,two=n==2)
            if n==0:
                for j in range(5):rod(w,(-.52,j*.083-.17,.73),(.47,j*.083-.17,.75),.069,OAK[1])
    save('transport',f'burgh-haul-{n}',name,vehicle,site='water' if n==1 else 'land')

def animal(kind,coat,h,length):
    bird=kind in ('goose','hen','drake','pigeon')
    x=-length*.40;z=h*.62
    pieces=[]
    for side in (-1,1):
        for end in ([0] if bird else [-1,1]):
            a=end*length*.28; y=side*h*.14
            rod(w,(a,y,z),(a+.035,y,.055),h*(.028 if bird else .047),coat,n=7)
            oval(w,(a-.025,y,.043),(.064,.044,.043),DARK,8)
            leg=w.build('Leg',(a,y,z));leg['gaitLeg']=side*(end or 1);pieces.append(leg)
    oval(w,(0,0,z),(length*.43,h*.23,h*.25),coat,14)
    rod(w,(x*.73,0,z),(x,0,h*.85),h*(.07 if bird else .13),coat,n=10)
    oval(w,(x,0,h*.88),(h*.17,h*.12,h*.14),coat,12)
    oval(w,(x-h*.15,0,h*.84),(h*.14,h*.08,h*(.045 if bird else .08)),'bd9958' if bird else coat,8)
    for s in (-1,1):
        oval(w,(x-h*.06,s*h*.10,h*.91),(h*.024,h*.021,h*.023),DARK,8)
        if kind in ('goat','ox','ram'):
            bend(w,[(x,s*h*.09,h*.96),(x+.09,s*h*.22,h*1.09),(x+.18,s*h*.26,h*1.14)],h*.033,'cbb78c',6)
        elif not bird:oval(w,(x+.042,s*h*.095,h*1.02),(h*.055,h*.039,h*.102),coat,8)
        else:oval(w,(.04,s*h*.16,z),(length*.29,h*.12,h*.18),coat,10)
    bend(w,[(length*.35,0,z),(length*.48,0,z+h*.06),(length*.53,0,z+(.24 if kind in ('dog','cat') else -.15)*h)],h*.035,coat,7)
    return pieces
animals=[('dog','守门牧犬','926a46',.73,1.08),('cat','谷仓花猫','91765f',.39,.61),('goat','短角乳山羊','c7bb9c',.91,1.15),
         ('ox','役牛','9e7654',1.44,2.12),('ram','灰角公羊','ac9d89',.92,1.18),('ewe','卷毛母绵羊','d6c9ae',.80,1.09),
         ('pig','林地黑猪','706054',.79,1.36),('goose','河埠白鹅','d8d0b8',.79,.85),('hen','红羽母鸡','a16b42',.48,.49),
         ('drake','青头水鸭','758674',.43,.58),('pigeon','驿站灰鸽','93989c',.27,.33),('hound','长耳猎犬','b2a282',.71,1.20),
         ('calf','乳牛犊','ad8462',.86,1.13),('lamb','牧场春羔','ded2b3',.52,.70),('foal','栗色马驹','a8754c',1.09,1.31)]
for key,name,col,h,length in animals:save('animal','burgh-'+key,name,lambda:animal(key,col,h,length))

def fittings(n):
    group,style=divmod(n,3)
    if group==0:
        for j in range(style+1):lantern(w,(j-style/2)*.48,0,1.61)
        frame(w,0,0,1.4+style*.25,1.93)
    elif group==1:
        table(w,0,0,1.47+.24*style,.75,.75)
        for j in range(3):goods(['paper','pottery','cloth'][style],(j-1)*.40,0,.80)
    elif group==2:
        for j in range(2+style):sack(w,(j%2-.5)*.49,(j//2-.5)*.39,0,(.25,.19,.47))
        crate(w,0,0,0,1.32,1.00,.35)
    elif group==3:
        frame(w,0,0,1.92,1.57)
        for j in range(style+1):cloth(w,-.79+j*.5,0,1.52,.43,.81+style*.13,[BLUE,WINE,WHITE][j])
    else:
        rail(w,-.89,.42,1.78,0,.98)
        for j in range(style+1):bowl(w,-.53+j*.48,-.07,0,.26,.28,STONE[2])
for n,name in enumerate('值夜提灯架 双灯街架 港湾三灯架 契据书案 陶匠陈器案 呢布量尺案 麦种木箱 集粮栈板 待运谷包 晾帆架 双幅晒染架 织巷挂毯架 狗饮盆 马厩双盆 牲场石饲槽'.split()):
    save('furniture',f'burgh-fixture-{n}',name,lambda:fittings(n))

def monument(f,n):
    dx=3.3+n*.72
    if f==0:
        loft(w,[(0,0,0,dx*.51,dx*.48),(0,0,.37,dx*.52,dx*.49),(0,0,.45,dx*.44,dx*.41),(0,0,4.8+n*.64,dx*.37,dx*.34)],STONE[1],8,smooth=False)
        cap(w,0,0,4.8+n*.64,dx*.46,[(1,0),(.89,.33),(.08,2.06)],SLATE,8)
        window(w,0,-dx*.33,3.02,.72,1.06)
    elif f==1:
        arcade(w,dx*1.28,2.38,2.48,2+n);hip_roof(w,0,0,2.5,dx*1.35,2.78,1.46,RED)
        bell(w,0,-1.19,2.07,.36)
    elif f==2:
        for j in range(3):box(w,0,0,.17+j*.3,dx-j*.51,dx-j*.51,.34,STONE)
        rod(w,(0,0,.94),(0,0,4.52+n*.49),.31,STONE[2],n=8)
        if n==0:bell(w,0,0,5.09,.43)
        elif n==1:box(w,0,0,4.83,1.87,.29,.34,STONE)
        else:cap(w,0,0,5.04,.85,[(1,0),(.46,.71),(.08,1.05)],COPPER,8)
    else:
        shell(w,dx,3.06,3.13,5.01,[SLATE,RED,PINE][n],PLASTER)
        with placed(w,dx*.45,-.72):cap(w,0,0,4.25,1.17,[(1,0),(.73,.75),(.06,2.41)],COPPER,8)
        loft(w,[(dx*.45,-.72,0,1.02,1.02),(dx*.45,-.72,4.25,1,1)],STONE[1],8)
for f,line in enumerate(['河口瞭望楼 西山烽楼 商旅守时塔','宣誓钟廊 三拱市徽廊 石匠行会长廊','铸钟纪念柱 朝圣路十字柱 铜冠界碑','河商档案馆 桥工议事厅 商会封印楼']):
    for n,name in enumerate(line.split()):save('landmark',f'burgh-mark-{f}-{n}',name,lambda:monument(f,n))

for n,name in enumerate(['城门执灯人','谷物抽样员','河运记账人']):
    def worker():
        body(w,59+n,hands=[(-.17,-.31,1.05),(.19,-.30,.98)])
        if n==0:lantern(w,.18,-.33,.71)
        elif n==1:basket(w,.13,-.39,.66,.16,.23)
        else:book(w,.06,-.33,.96,.31)
    save('resident',f'burgh-worker-{n}',name,worker)

def vegetation(n):
    kind,variant=divmod(n,4)
    col=['87945f','8e9d6a','889366','809060'][variant]
    if kind<=1:
        h=(3.55 if kind==0 else 2.3)+variant*.48
        rod(w,(0,0,0),(.11,.03,h*.77),.17 if kind==0 else .12,OAK[2],.078,9)
        for j in range(4+variant%2):
            ang=j*2.4;radius=(.88 if kind==0 else .57)*(1-j*.07)
            x,y=radius*math.cos(ang),radius*math.sin(ang)
            rod(w,(.06,0,h*(.29+j*.08)),(x,y,h*(.57+j*.08)),.071,OAK[2],.033,8)
            crown(w,x,y,h*(.47+j*.08),radius*(1.21 if kind==0 else .95),h*.45,[col,'97a878','71825a'])
    else:
        for j in range(9+n%4):
            x,y=math.cos(j*2.4)*(.17+.05*j),math.sin(j*2.4)*(.17+.035*j)
            h=.25+.13*variant+.08*(j%3)
            for k in range(4):leaf(w,x,y,.03,k*1.57,.24+.10*kind,.06 if kind==3 else .09,h,col)
            if kind==2:flower(w,x,y,h*.8,.095,['cbac6e','a89eae','e1d5ab','b694ae'][variant])
            elif kind==4:oval(w,(x+.11,y,h*.42),(.17,.15,.12),['989786','969487','afa18c','958c7b'][variant],8)
for n,name in enumerate('河岸白杨 斜生榆树 金叶小槭 田界栎树 矮梣丛 叉枝山梨 红果接骨木 小叶冬青 岸边毛茛 草甸风铃花 篱脚白花 石坡野百里香 汊口灯心草 滨河苔草 细叶芦莎 水缘扁草 古墙苔石 野坡岩簇 河漫砾滩 蕨叶石缝'.split()):
    save('scenery',f'burgh-wild-{n}',name,lambda:vegetation(n),habitat='wet' if 8<=n<16 else 'tree' if n<8 else 'meadow')
(HERE.parent/'catalogs/medieval-additions.json').write_text('[\n'+',\n'.join(json.dumps(r,ensure_ascii=False,separators=(',',':')) for r in rows)+'\n]\n')
print('Baked',len(rows),'river-town assets')
