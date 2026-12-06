"""Bake waterfront and inland houses and freight carts with the borough's shared UV and AO atlas."""
from pathlib import Path
import json
import math
import sys

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parents[1] / 'creek-hamlet/medieval'))
from studio import w, bpy, export, points, blender_to_three, rng, empty, family
from transport import horse_cart
from street_architecture import (
    arch, barrel, balcony, box, cap, chimney, cloth, door, hip_roof,
    leaded_lancet, lean_roof, loft, masonry, placed, pot, rod, roof,
    shed, shell, stall_canvas, stepped, table, window, wheel,
    BLUE, BRICK, COPPER, DARK, OAK, PINE, PLASTER, RED, SLATE, STONE, THATCH, WHITE, WINE,
)

OCHRE_TILE = ['c98a4a', 'be7d3f', 'd29656', 'b77539']
MOSS_SLATE = ['576d65', '647a70', '4d625b', '6d8278']
RUSSET_TILE = ['94523f', '874735', 'a35e4a', '7e4130']
CHARCOAL_SLATE = ['4a535d', '555f69', '414952', '5f6973']


def quay_loft():
    shell(w, 3.2, 4.0, 3.65, 5.48, RED, 'c49c76')
    stepped(w, -2.04, 3.38, 3.66, 5.65)
    box(w, 0, -2.17, 3.60, 1.05, .08, 1.28, OAK[0])
    for side in (-1, 1):
        box(w, side*.52, -2.28, 3.6, .26, .11, 1.32, '927052')
    rod(w, (0,-1.83,4.65),(0,-3.07,4.65),.088,OAK[0],n=4)
    rod(w, (0,-2.03,4.06),(0,-2.80,4.65),.065,OAK[1],n=4)
    with placed(w, 0,-2.93,4.48):
        wheel(w, 0,0,0,.16)
    rod(w, (.03,-2.95,.85),(.03,-2.95,4.56),.025,'a48259')
    barrel(w, .03,-2.95,.28,.28,.55)


def weaver_loft():
    shell(w, 4.25, 3.48, 2.30, 3.64, THATCH, 'dbc89c', front_gable=False)
    # A long, shuttered roof monitor admits daylight across the upper workroom.
    box(w, 0,.04,3.54,3.27,1.19,.86,OAK[1])
    for x in (-1.27,-.64,0,.64,1.27):
        window(w,x,-.57,3.58,.45,.48)
    roof(w,0,.04,3.99,1.58,3.62,.59,SLATE,False)
    for x,color in ((-1.27,'777f96'),(-.58,'b87e77')):
        cloth(w,x,-1.9,2.35,.55,1.05,color)
    chimney(w,1.65,.72,3.70,.43)


def stone_tower_house():
    box(w, -.59,.14,2.29,2.32,2.79,4.58,STONE[1])
    masonry(w,-.59,-1.268,.04,2.28,4.54,13)
    for h in (.20,2.46,4.52):
        box(w,-.59,.14,h,2.45,2.91,.17,STONE[2])
    hip_roof(w,-.59,.14,4.63,2.79,3.22,1.83,SLATE)
    for z in (1.70,3.64):
        for x in (-1.12,-.13):window(w,x,-1.31,z,.42,.79)
    with placed(w,1.22,-.20):
        shell(w,1.41,2.89,2.23,2.99,RED,'cfb89e')
    door(w,-.58,-1.31,width=.77,h=1.28)
    balcony(w,-.58,-1.59,2.68,1.38)


def lake_loggia():
    # The front half is a deep covered loggia open on three sides, with return stairs.
    box(w, 0,.57,1.61,3.50,2.31,3.22,'d9c6a5')
    arch(w,-.77,-1.69,0,.64,.79,.56,1.74,.32,.11)
    arch(w,.77,-1.69,0,.64,.79,.56,1.74,.32,.11)
    for x in (-1.53,0,1.53):box(w,x,-1.69,.83,.22,.38,1.66,STONE[2])
    box(w,0,-1.18,1.81,3.53,1.42,.16,OAK[1])
    for x in (-1.55,0,1.55):
        box(w,x,-1.71,2.53,.13,.15,1.39,OAK[0])
    for x in (-1.32,-1.04,-.76,-.48,-.2,.2,.48,.76,1.04,1.32):
        box(w,x,-1.68,2.18,.055,.07,.64,OAK[1])
    box(w,0,-1.68,2.50,3.28,.125,.11,OAK[2])
    hip_roof(w,0,0,3.27,4.03,4.20,1.44,RED)
    door(w,-.68,-.61,width=.76,h=1.66)
    window(w,.78,-.63,2.58,.85,.81)
    for i in range(8):
        h=(i+1)*.22
        box(w,1.94,-1.70+.235*i,h/2,.54,.25,h,STONE)


def oven_gallery():
    with placed(w, -.56,.12):
        shell(w,1.80,2.18,1.62,2.55,RED,'dbc69d')
    for y in [-.57,.57]:
        with placed(w,1.04,y):
            hip_roof(w,0,0,1.15,.98,1.08,.48,RED)
            box(w,0,0,.58,.9,1.0,1.16,'b27e60')
            chimney(w,.07,.18,1.8,.30)

def dyers_watch():
    shell(w,2.22,2.32,1.76,2.69,SLATE,'c9ac88')
    box(w,-.62,.16,2.57,1.03,1.10,1.48,'ddcba7')
    hip_roof(w,-.62,.16,3.32,1.36,1.42,.79,RED)
    for x in [-.76,-.05,.64]:cloth(w,x,-1.28,1.72,.49,.86,'a99688' if x<0 else '677e8c')

def pentice_house():
    shell(w,2.36,2.63,2.49,3.64,THATCH,'d9bd95')
    with placed(w,.94,.28):
        shell(w,1.28,1.73,1.48,2.18,RED,'c9b596')
    balcony(w,-.35,-1.5,1.79,1.50)

def cloister_lodge():
    with placed(w,-.52,.28):
        shell(w,1.58,2.11,2.72,3.79,SLATE,'d4c5b3')
    for x in [.60,1.37]:
        arch(w,x,-.71,0,.33,.43,.37,1.37,.25,.08)
    hip_roof(w,.97,0,1.51,1.92,1.87,.68,RED)

def hanse_step_home():
    # Tall narrow Hanseatic red-brick stepped-gable merchant house with iron hoist & slate roof
    shell(w, 2.25, 2.55, 2.68, 4.15, SLATE, BRICK[0], False, True)
    stepped(w, -1.32, 2.30, 2.68, 4.22)
    rod(w, (0, -1.25, 3.65), (0, -2.05, 3.65), .07, OAK[0], n=4)
    rod(w, (0, -1.92, 3.65), (0, -1.92, 2.55), .02, 'a48259')
    barrel(w, 0, -1.92, 2.15, .20, .38)
    window(w, 0, -1.34, 2.15, .64, .78)

def hanse_bay_home():
    # Brick-and-limestone house with projecting octagonal copper-capped oriel bay window
    shell(w, 2.45, 2.45, 2.48, 3.68, RED, BRICK[1], False, False)
    loft(w, [(.52, -1.45, 1.32, .18, .18), (.52, -1.45, 1.72, .62, .56), (.52, -1.45, 2.76, .62, .56)], STONE[1], 6, smooth=False)
    cap(w, .52, -1.45, 2.76, .74, [(1, 0), (.62, .38), (.06, 1.05)], COPPER, 6)
    window(w, .52, -2.00, 2.22, .48, .66)
    chimney(w, -.88, .42, 4.15, .36)

def hanse_warehouse():
    # Brick waterfront hoist warehouse with double loading doors, dormer crane & barrels
    shell(w, 2.50, 2.55, 2.52, 3.85, SLATE, BRICK[0], False, True)
    stepped(w, -1.32, 2.52, 2.52, 3.92)
    box(w, 0, -1.32, 1.55, .96, .08, 1.15, OAK[0])
    rod(w, (0, -1.26, 3.35), (0, -2.08, 3.35), .075, OAK[0], n=4)
    for sx in (-.65, .65): barrel(w, sx, -1.55, 0, .24, .56)

def alpine_chalet():
    # Stone ground + deep-eave timber upper alpine chalet with wrap wooden balcony
    box(w, 0, 0, .74, 2.42, 2.45, 1.48, STONE[1])
    masonry(w, 0, -1.24, .04, 2.38, 1.40, 4)
    door(w, -.52, -1.26, 0, .72, 1.36)
    with placed(w, 0, -.06, 1.48):
        shell(w, 2.66, 2.62, 1.32, 2.52, PINE, OAK[2], True, False, 0, False)
    balcony(w, 0, -1.66, 1.52, 2.35)
    chimney(w, .78, .35, 3.85, .36)

def alpine_shingle_home():
    # Battered stone cottage with shingle hip-roof, side timber wing & firewood stack
    shell(w, 2.25, 2.35, 1.98, 3.08, PINE, STONE[1], False, True)
    with placed(w, 1.02, .12):
        box(w, 0, 0, .62, .92, 1.68, 1.24, OAK[2])
        lean_roof(w, 0, 0, 1.26, 1.08, 1.82, .56, PINE)
    for j in range(4):
        rod(w, (-.92, -1.38, .15 + j * .12), (-.18, -1.38, .15 + j * .12), .055, OAK[1])

def alpine_sawmill():
    # Alpine timber-shingle sawyer shed with elevated peeled log & stacked boards
    shed(w, 0, .28, 2.65, 2.15, 2.08, .85, PINE, hip=False)
    for sx in (-.75, .75): rod(w, (sx, -.98, 0), (sx, -.98, .96), .08, OAK[0], n=6)
    rod(w, (-1.12, -.98, 1.05), (1.12, -.98, 1.05), .18, OAK[2], n=10)
    box(w, -.35, -1.42, .18, 1.15, .44, .34, OAK[1])

def southern_villa():
    # Ochre-plaster Mediterranean loggia villa with twin ground arches & terracotta hip roof
    box(w, 0, .22, 1.52, 2.52, 1.95, 3.04, 'e4cba0')
    for sx in (-.58, .58): arch(w, sx, -1.16, 0, .48, .72, .42, 1.52, .32, .09, 10)
    hip_roof(w, 0, -.05, 3.04, 2.95, 2.75, 1.18, RED)
    balcony(w, 0, -1.28, 1.58, 2.28)
    window(w, 0, -.78, 2.28, .72, .76, shutters=True)

def southern_patio_home():
    # Whitewashed stone-trimmed patio dwelling with timber vine pergola & amphora jars
    box(w, 0, .38, 1.28, 2.48, 1.65, 2.56, 'ebd9b8')
    hip_roof(w, 0, .38, 2.56, 2.86, 2.05, 1.08, RED)
    door(w, -.45, -.46, 0, .74, 1.48)
    for sx in (-.96, .96): box(w, sx, -1.22, .94, .18, .18, 1.88, STONE[1])
    for j in range(5): box(w, -.96 + j * .48, -.82, 1.90, .10, 1.05, .12, OAK[1])
    for sx in (.42, .82): pot(w, sx, -1.18, 0, .20, .38)

def southern_oilmill():
    # Sunlit ochre olive-press court with terracotta colonnade, round stone mill & oil jars
    box(w, 0, .42, 1.05, 2.52, 1.45, 2.10, 'dfb886')
    hip_roof(w, 0, .42, 2.10, 2.88, 1.82, .95, RED)
    loft(w, [(-.45, -.95, 0, .58, .58), (-.45, -.95, .64, .56, .56)], STONE[1], 12)
    rod(w, (-.45, -.95, .64), (.35, -.95, .82), .07, OAK[0], n=6)
    for sx in (.58, .98): pot(w, sx, -1.10, 0, .22, .44)

def river_jetty_home():
    # Double-jettied dark-oak half-timbered house with steep gable & scalloped shop awning
    shell(w, 2.15, 2.25, 1.72, 1.82, SLATE, PLASTER, True, True)
    with placed(w, 0, -.18, 1.70):
        shell(w, 2.58, 2.58, 1.35, 2.65, SLATE, 'e2d0ac', True, True, 0, False)
    with placed(w, .22, -1.20): stall_canvas(w, 0, 0, 1.65, 1.48, .78, WINE)

def river_turret_home():
    # Half-timbered riverside cottage with round stone stair turret & flared copper spire
    shell(w, 2.18, 2.38, 2.18, 3.35, THATCH, PLASTER, True, True)
    loft(w, [(.98, -.85, 0, .64, .64), (.98, -.85, 2.85, .60, .60)], STONE[1], 8, smooth=False)
    cap(w, .98, -.85, 2.85, .78, [(1, 0), (.68, .38), (.06, 1.38)], COPPER, 8)
    leaded_lancet(w, .98, -1.46, 1.82, .34, .66)

def river_tannery():
    # Louvered timber drying loft above stone soaking vats & hanging dyed hides
    box(w, 0, .35, .95, 2.48, 1.65, 1.90, STONE[1])
    with placed(w, 0, .35, 1.90):
        shell(w, 2.68, 1.85, 1.05, 1.95, SLATE, OAK[2], True, False, 0, False)
    for sx in (-.62, .62):
        loft(w, [(sx, -1.02, 0, .48, .48), (sx, -1.02, .56, .50, .50)], OAK[1], 10)
    for j, c in enumerate((WINE, BLUE, 'b68a58')):
        cloth(w, -.78 + j * .58, -.55, 1.82, .48, .82, c)

# ==================== 44 ADDITIONAL REGIONAL MODELS (TOTAL 60 = 5 EUROPEAN REGIONS x 12) ====================

# --- HANSEATIC RED-BRICK ADDITIONS (+6 homes, +2 workshops) ---
def hanse_tower_home():
    shell(w, 2.35, 2.45, 2.55, 3.85, SLATE, BRICK[0], False, True)
    stepped(w, -1.26, 2.40, 2.55, 3.92)
    loft(w, [(-.96, -.82, 0, .58, .58), (-.96, -.82, 3.25, .54, .54)], BRICK[1], 8, smooth=False)
    cap(w, -.96, -.82, 3.25, .68, [(1, 0), (.55, .42), (.05, 1.35)], COPPER, 8)
    window(w, .35, -1.28, 1.92, .58, .78)

def hanse_arcade_home():
    box(w, 0, .24, 1.52, 2.55, 2.15, 3.04, BRICK[0])
    for sx in (-.62, .62): arch(w, sx, -1.06, 0, .48, .72, .42, 1.52, .32, .09, 10)
    roof(w, 0, .24, 3.04, 2.75, 2.38, 1.48, RED, True)
    stepped(w, -1.16, 2.62, 3.04, 4.58)
    for sx in (-.62, .62): window(w, sx, -.86, 2.28, .54, .72)

def hanse_twin_gable():
    for sx, h_top, tile in ((-.64, 3.72, SLATE), (.64, 3.38, RED)):
        with placed(w, sx, 0):
            shell(w, 1.24, 2.45, 2.45 if sx < 0 else 2.20, h_top, tile, BRICK[0 if sx < 0 else 1], False, True)
            stepped(w, -1.26, 1.28, 2.45 if sx < 0 else 2.20, h_top + .06)

def hanse_corner_loft():
    shell(w, 2.48, 2.38, 2.58, 3.82, RED, BRICK[1], False, False)
    stepped(w, -1.22, 2.54, 2.58, 3.88)
    for z in (1.45, 2.35):
        for sx in (-.68, .68): window(w, sx, -1.22, z, .52, .66, shutters=True)
    chimney(w, .86, .52, 4.18, .38)

def hanse_gabled_manor():
    box(w, 0, 0, .62, 2.55, 2.48, 1.24, STONE[1])
    with placed(w, 0, 0, 1.22):
        shell(w, 2.52, 2.44, 1.65, 3.05, SLATE, BRICK[0], False, True)
        stepped(w, -1.26, 2.56, 1.65, 3.12)
    door(w, -.55, -1.28, 0, .74, 1.22)
    window(w, .62, -1.28, .72, .56, .66)

def hanse_canal_house():
    shell(w, 2.08, 2.58, 2.82, 4.25, COPPER, BRICK[0], False, True)
    stepped(w, -1.32, 2.14, 2.82, 4.32)
    window(w, 0, -1.32, 1.72, .72, .84)
    window(w, 0, -1.32, 2.68, .58, .66)

def hanse_bakery():
    shell(w, 2.38, 2.35, 2.25, 3.55, RED, BRICK[0], False, True)
    stepped(w, -1.20, 2.42, 2.25, 3.62)
    chimney(w, .92, .45, 4.12, .46)
    with placed(w, -.25, -1.22): stall_canvas(w, 0, 0, 1.45, 1.48, .72, WINE)

def hanse_weigh_hall():
    box(w, 0, .18, 1.28, 2.58, 2.15, 2.56, BRICK[1])
    for sx in (-.64, .64): arch(w, sx, -1.02, 0, .48, .68, .40, 1.38, .30, .09, 10)
    hip_roof(w, 0, .18, 2.56, 2.95, 2.52, 1.35, SLATE)
    cap(w, 0, .18, 3.75, .56, [(1, 0), (.65, .38), (.05, 1.15)], COPPER, 8)

# --- ALPINE TIMBER & STONE ADDITIONS (+6 homes, +3 workshops) ---
def alpine_gable_balcony():
    box(w, 0, 0, .62, 2.52, 2.42, 1.24, STONE[1])
    with placed(w, 0, 0, 1.22):
        shell(w, 2.68, 2.56, 1.42, 2.48, PINE, OAK[1], True, True, 0, False)
    balcony(w, 0, -1.56, 1.32, 2.42)
    door(w, 0, -1.24, 0, .74, 1.18)

def alpine_double_eave():
    box(w, 0, 0, .72, 2.58, 2.35, 1.44, STONE[2])
    masonry(w, 0, -1.20, .04, 2.52, 1.36, 4)
    with placed(w, 0, 0, 1.44):
        shell(w, 2.82, 2.58, 1.38, 2.32, THATCH, OAK[2], True, False, 0, False)
    balcony(w, 0, -1.52, 1.48, 2.48)
    chimney(w, -.88, .42, 3.78, .38)

def alpine_stone_tower():
    box(w, -.42, .08, 1.85, 1.82, 2.15, 3.70, STONE[1])
    masonry(w, -.42, -1.02, .04, 1.76, 3.62, 9)
    hip_roof(w, -.42, .08, 3.70, 2.28, 2.58, 1.22, MOSS_SLATE)
    with placed(w, .92, .12):
        shell(w, 1.18, 2.02, 1.82, 2.58, PINE, OAK[2], True, True)
    balcony(w, -.42, -1.32, 2.12, 1.35)

def alpine_barn_home():
    box(w, 0, 0, .66, 2.58, 2.48, 1.32, STONE[0])
    with placed(w, 0, 0, 1.32):
        box(w, 0, 0, .68, 2.56, 2.44, 1.36, OAK[1])
        hip_roof(w, 0, 0, 1.36, 3.12, 2.98, 1.32, CHARCOAL_SLATE)
    door(w, -.62, -1.28, 0, .76, 1.22)
    window(w, .65, -1.28, 1.98, .64, .68, shutters=True)

def alpine_clock_chalet():
    shell(w, 2.48, 2.45, 2.25, 3.35, RUSSET_TILE, OAK[2], True, True)
    balcony(w, 0, -1.52, 1.45, 2.22)
    cap(w, 0, -.35, 3.25, .48, [(1, 0), (.62, .36), (.05, 1.12)], COPPER, 6)

def alpine_lodge_wing():
    shell(w, 2.18, 2.48, 2.15, 3.22, SLATE, STONE[1], False, True)
    with placed(w, 1.05, .25):
        box(w, 0, 0, .75, .95, 1.72, 1.50, OAK[2])
        lean_roof(w, 0, 0, 1.50, 1.15, 1.88, .58, PINE)
    balcony(w, -.12, -1.52, 1.52, 1.82)

def alpine_dairy_barn():
    box(w, 0, .18, .68, 2.52, 2.05, 1.36, STONE[1])
    with placed(w, 0, .18, 1.36):
        box(w, 0, 0, .55, 2.66, 2.18, 1.10, OAK[1])
        roof(w, 0, 0, 1.10, 3.05, 2.48, 1.08, PINE, False)
    for sx in (-.68, .68): barrel(w, sx, -1.22, 0, .24, .52)

def alpine_smithy():
    box(w, 0, .16, .95, 2.48, 2.05, 1.90, STONE[1])
    roof(w, 0, .16, 1.90, 2.86, 2.38, 1.15, SLATE, False)
    chimney(w, .92, .45, 3.55, .48)
    door(w, -.52, -.88, 0, .82, 1.42)

def alpine_carpenter():
    shed(w, 0, .24, 2.68, 2.15, 1.95, .95, PINE, hip=True)
    box(w, 0, -.68, .66, 1.45, .62, .10, OAK[1])
    for sx in (-.62, .62): box(w, sx, -.68, .32, .10, .52, .62, OAK[0])
    box(w, .82, -1.18, .22, .85, .46, .42, OAK[2])

# --- SOUTHERN TUSCAN MEDITERRANEAN ADDITIONS (+5 homes, +3 workshops) ---
def southern_torre():
    # Iconic Tuscan San Gimignano square stone noble house-tower + warm ochre wing!
    box(w, -.48, .12, 2.28, 1.68, 1.88, 4.56, 'dfcaa4')
    masonry(w, -.48, -.84, .04, 1.62, 4.48, 12)
    hip_roof(w, -.48, .12, 4.56, 2.04, 2.22, .78, OCHRE_TILE)
    box(w, .92, .22, 1.08, 1.24, 1.72, 2.16, 'e8d4ae')
    hip_roof(w, .92, .22, 2.16, 1.56, 2.02, .72, RUSSET_TILE)
    door(w, -.48, -.86, 0, .72, 1.38)
    window(w, -.48, -.86, 3.12, .52, .74, shutters=True)

def southern_arched_palazzo():
    box(w, 0, .12, 1.62, 2.58, 2.28, 3.24, 'e4c596')
    for sx in (-.66, .66): arch(w, sx, -1.04, 0, .50, .74, .44, 1.58, .30, .09, 10)
    hip_roof(w, 0, .12, 3.24, 3.04, 2.74, 1.12, MOSS_SLATE)
    for sx in (-.68, .68): window(w, sx, -1.04, 2.42, .58, .78, shutters=True)

def southern_ochre_terrace():
    box(w, 0, .28, 1.32, 2.52, 1.88, 2.64, 'deb682')
    hip_roof(w, 0, .28, 2.64, 2.94, 2.28, 1.02, OCHRE_TILE)
    box(w, .65, -1.08, .58, 1.18, .92, 1.16, 'ebd7b5')
    door(w, -.58, -.68, 0, .74, 1.46)
    for sx in (.42, .88): pot(w, sx, -1.08, 1.16, .18, .36)

def southern_cypress_villa():
    box(w, 0, .16, 1.48, 2.48, 2.12, 2.96, 'ecdcbe')
    hip_roof(w, 0, .16, 2.96, 2.92, 2.54, 1.18, SLATE)
    balcony(w, 0, -1.16, 1.62, 2.12)
    door(w, 0, -.92, 0, .78, 1.48)
    window(w, -.68, -.92, 2.32, .54, .72, shutters=True)
    window(w, .68, -.92, 2.32, .54, .72, shutters=True)

def southern_loggia_corner():
    box(w, -.25, .24, 1.45, 2.18, 2.02, 2.90, 'e3c396')
    for sx in (.98,): arch(w, sx, -.72, 0, .44, .68, .40, 1.48, .28, .09, 10)
    hip_roof(w, 0, .14, 2.90, 2.98, 2.58, 1.12, RED)
    door(w, -.45, -.79, 0, .74, 1.44)
    pot(w, .98, -1.02, 0, .22, .42)

def southern_winepress():
    box(w, 0, .25, 1.18, 2.55, 1.88, 2.36, 'dcb484')
    hip_roof(w, 0, .25, 2.36, 2.96, 2.28, 1.02, OCHRE_TILE)
    for sx in (-.72, 0, .72): barrel(w, sx, -1.02, 0, .24, .54)

def southern_silk_loggia():
    box(w, 0, .32, 1.38, 2.52, 1.68, 2.76, 'ebd8b4')
    for sx in (-.64, .64): arch(w, sx, -.88, 0, .46, .68, .40, 1.45, .28, .09, 10)
    hip_roof(w, 0, .18, 2.76, 2.95, 2.32, 1.08, MOSS_SLATE)
    for sx, c in ((-.64, WINE), (.64, BLUE)): cloth(w, sx, -1.06, 2.25, .48, .82, c)

def southern_pottery_court():
    box(w, -.48, .22, 1.08, 1.65, 1.92, 2.16, 'e2c092')
    hip_roof(w, -.48, .22, 2.16, 1.98, 2.25, .85, RUSSET_TILE)
    loft(w, [(.88, -.05, 0, .62, .62), (.88, -.05, 1.12, .56, .56), (.88, -.05, 1.98, .26, .26)], 'b86b4a', 12)
    for sx in (.52, 1.08): pot(w, sx, -1.02, 0, .20, .38)

# --- RIVER NORMAN/ALSACE HALF-TIMBER ADDITIONS (+5 homes, +2 workshops) ---
def river_alsace_pastel():
    shell(w, 2.22, 2.32, 1.62, 1.72, SLATE, 'd8b896', True, True)
    with placed(w, 0, -.14, 1.60):
        shell(w, 2.58, 2.54, 1.42, 2.85, SLATE, 'dfc2a4', True, True, 0, False)
    balcony(w, 0, -1.52, 1.65, 2.18)

def river_oriel_house():
    shell(w, 2.32, 2.38, 2.48, 3.85, SLATE, PLASTER, True, True)
    loft(w, [(0, -1.38, 1.45, .18, .18), (0, -1.38, 1.85, .64, .58), (0, -1.38, 2.85, .64, .58)], 'e6d5b2', 6, smooth=False)
    cap(w, 0, -1.38, 2.85, .74, [(1, 0), (.62, .38), (.05, 1.05)], SLATE, 6)
    window(w, 0, -1.96, 2.35, .48, .66)

def river_steep_slate():
    shell(w, 2.18, 2.48, 2.35, 4.18, SLATE, 'e4d6b8', True, True)
    with placed(w, -.2, -1.28): stall_canvas(w, 0, 0, 1.42, 1.45, .72, BLUE)
    chimney(w, .82, .45, 4.35, .36)

def river_cross_gable():
    shell(w, 2.45, 2.35, 2.25, 3.45, RED, PLASTER, True, False)
    with placed(w, .38, -.35):
        shell(w, 1.45, 1.95, 2.25, 3.58, SLATE, 'e6d4b0', True, True)

def river_corner_timber():
    box(w, 0, 0, .72, 2.25, 2.25, 1.44, STONE[1])
    with placed(w, 0, -.12, 1.42):
        shell(w, 2.62, 2.52, 1.48, 2.85, THATCH, PLASTER, True, True, 0, False)
    door(w, -.52, -1.16, 0, .72, 1.28)

def river_coopery():
    shell(w, 2.45, 2.28, 2.15, 3.35, SLATE, 'd8c29a', True, False)
    for sx in (-.72, 0, .72): barrel(w, sx, -1.38, 0, .24, .54)

def river_weaver_shop():
    shell(w, 2.48, 2.22, 2.12, 3.25, RED, PLASTER, True, False)
    for sx, c in ((-.72, BLUE), (0, WINE), (.72, '809468')): cloth(w, sx, -1.24, 1.78, .48, .86, c)

# --- BOHEMIAN / DANUBE PAINTED BAROQUE-GABLE TRADITION (BRAND NEW 5TH REGION: 8 homes + 4 workshops) ---
BOH_ROSE = 'dfa695'
BOH_GOLD = 'e8cb84'
BOH_SKY = 'a9c1c4'
BOH_SAGE = 'b9c4a6'
BOH_CREAM = 'efe2c6'

def boh_arc_gable(y, wd, z0, h, col):
    # Clean non-overlapping stepped Bohemian gable parapet offset slightly proud of the facade
    sh = h / 4.0
    for i in range(4):
        frac = i / 4.0
        sw = wd * (1.0 - frac * 0.68)
        zz = z0 + (i + 0.5) * sh
        depth = .22 - i * .01
        box(w, 0, y - .04, zz, sw, depth, sh - .015, col)
        box(w, 0, y - .04, z0 + (i + 1) * sh + .035, sw + .10, depth + .06, .07, WHITE)
    cap(w, 0, y - .04, z0 + h + .12, .24, [(1, 0), (.6, .4), (.05, .85)], COPPER, 8)

def rear_side_win(cx, cy, wd, dp, zs):
    # Add rear (+Y) and side (+X/-X) shuttered windows so all 4 facades stay lively at any camera angle
    for z in zs:
        with placed(w, cx, cy + dp * 0.5 + 0.02, 0, angle=math.pi):
            for sx in (-wd * 0.24, wd * 0.24):
                window(w, sx, 0, z, .48, .66, shutters=True)
        for sign in (-1, 1):
            with placed(w, cx + sign * (wd * 0.5 + 0.02), cy, 0, angle=math.pi * 0.5 * sign):
                window(w, 0, 0, z, .48, .66, shutters=True)

def boh_rose_home():
    box(w, 0, .12, 1.42, 2.42, 2.28, 2.84, BOH_ROSE)
    for sx in (-.58, .58): arch(w, sx, -1.04, 0, .46, .68, .38, 1.42, .28, .09, 10)
    roof(w, 0, .12, 2.84, 2.65, 2.48, 1.48, CHARCOAL_SLATE, True)
    boh_arc_gable(-1.04, 2.42, 2.84, 1.52, BOH_ROSE)
    for sx in (-.58, .58): window(w, sx, -1.04, 2.12, .52, .68, shutters=True)
    rear_side_win(0, .12, 2.42, 2.28, (.98, 2.12))

def boh_gold_home():
    box(w, 0, .10, 1.52, 2.48, 2.32, 3.04, BOH_GOLD)
    roof(w, 0, .10, 3.04, 2.72, 2.52, 1.55, MOSS_SLATE, True)
    boh_arc_gable(-1.08, 2.48, 3.04, 1.58, BOH_GOLD)
    door(w, -.55, -1.08, 0, .74, 1.44)
    window(w, .58, -1.08, .92, .56, .68, shutters=True)
    for sx in (-.62, .62): window(w, sx, -1.08, 2.25, .54, .72, shutters=True)
    rear_side_win(0, .10, 2.48, 2.32, (.96, 2.24))

def boh_sky_turret():
    box(w, 0, .12, 1.45, 2.38, 2.28, 2.90, BOH_SKY)
    hip_roof(w, 0, .12, 2.90, 2.82, 2.68, 1.32, SLATE)
    loft(w, [(.98, -.88, 0, .58, .58), (.98, -.88, 2.95, .56, .56)], BOH_CREAM, 8, smooth=False)
    cap(w, .98, -.88, 2.95, .74, [(1, 0), (1.15, .36), (.52, .72), (.05, 1.35)], COPPER, 10)
    door(w, -.45, -1.04, 0, .72, 1.42)
    window(w, -.45, -1.04, 2.18, .58, .72, shutters=True)
    rear_side_win(0, .12, 2.38, 2.28, (.98, 2.18))

def boh_sage_arcade():
    box(w, 0, .18, 1.48, 2.55, 2.18, 2.96, BOH_SAGE)
    for sx in (-.64, .64): arch(w, sx, -.96, 0, .48, .72, .40, 1.48, .28, .09, 10)
    roof(w, 0, .18, 2.96, 2.85, 2.42, 1.38, OCHRE_TILE, False)
    boh_arc_gable(-.96, 1.55, 2.96, 1.28, BOH_CREAM)
    for sx in (-.64, .64): window(w, sx, -.96, 2.22, .54, .70, shutters=True)
    rear_side_win(0, .18, 2.55, 2.18, (.98, 2.22))

def boh_twin_pastel():
    for sx, col, rcol in ((-.64, BOH_ROSE, SLATE), (.64, BOH_GOLD, RUSSET_TILE)):
        with placed(w, sx, 0):
            box(w, 0, .12, 1.42, 1.22, 2.28, 2.84, col)
            roof(w, 0, .12, 2.84, 1.34, 2.42, 1.35, rcol, True)
            boh_arc_gable(-1.04, 1.22, 2.84, 1.38, col)
            door(w, 0, -1.04, 0, .62, 1.32)
            window(w, 0, -1.04, 2.12, .52, .66)
            with placed(w, 0, 1.28, 0, angle=math.pi):
                window(w, 0, 0, 1.02, .50, .64)
                window(w, 0, 0, 2.12, .50, .64)

def boh_cream_manor():
    box(w, 0, .10, 1.58, 2.52, 2.35, 3.16, BOH_CREAM)
    hip_roof(w, 0, .10, 3.16, 2.96, 2.75, 1.42, COPPER)
    cap(w, 0, -.25, 4.35, .52, [(1, 0), (1.1, .32), (.05, 1.15)], COPPER, 8)
    door(w, 0, -1.10, 0, .78, 1.48)
    for sx in (-.72, .72): window(w, sx, -1.10, 2.32, .54, .72, shutters=True)
    rear_side_win(0, .10, 2.52, 2.35, (1.02, 2.32))

def boh_oriel_pastel():
    box(w, 0, .12, 1.46, 2.42, 2.28, 2.92, BOH_GOLD)
    roof(w, 0, .12, 2.92, 2.75, 2.52, 1.42, RED, False)
    loft(w, [(0, -1.26, 1.28, .18, .18), (0, -1.26, 1.65, .62, .54), (0, -1.26, 2.68, .62, .54)], BOH_ROSE, 6, smooth=False)
    cap(w, 0, -1.26, 2.68, .72, [(1, 0), (1.08, .35), (.05, 1.08)], COPPER, 8)
    door(w, -.68, -1.04, 0, .68, 1.36)
    rear_side_win(0, .12, 2.42, 2.28, (.98, 2.16))

def boh_courtyard_inn():
    box(w, 0, .35, 1.38, 2.55, 1.78, 2.76, BOH_SKY)
    roof(w, 0, .35, 2.76, 2.86, 2.08, 1.28, CHARCOAL_SLATE, False)
    boh_arc_gable(-.55, 2.55, 2.76, 1.28, BOH_CREAM)
    for sx in (-.96, .96): arch(w, sx, -1.08, 0, .38, .62, .34, 1.32, .26, .08, 8)
    door(w, 0, -.56, 0, .78, 1.46)
    rear_side_win(0, .35, 2.55, 1.78, (.96, 2.04))

def boh_brewery():
    box(w, 0, .15, 1.35, 2.52, 2.18, 2.70, BOH_GOLD)
    roof(w, 0, .15, 2.70, 2.82, 2.48, 1.35, RUSSET_TILE, False)
    chimney(w, .88, .48, 4.35, .44)
    for sx in (-.68, 0, .68): barrel(w, sx, -1.22, 0, .24, .54)
    rear_side_win(0, .15, 2.52, 2.18, (1.02, 2.02))

def boh_glasshouse():
    box(w, 0, .15, 1.28, 2.48, 2.12, 2.56, BOH_ROSE)
    hip_roof(w, 0, .15, 2.56, 2.88, 2.48, 1.22, MOSS_SLATE)
    chimney(w, -.86, .42, 4.18, .46)
    with placed(w, .22, -1.16): stall_canvas(w, 0, 0, 1.35, 1.42, .68, BLUE)
    rear_side_win(0, .15, 2.48, 2.12, (.96, 1.92))

def boh_apothecary():
    box(w, 0, .15, 1.42, 2.42, 2.18, 2.84, BOH_SAGE)
    roof(w, 0, .15, 2.84, 2.68, 2.42, 1.38, OCHRE_TILE, True)
    boh_arc_gable(-.98, 2.42, 2.84, 1.38, BOH_CREAM)
    for sx in (-.52, .52): pot(w, sx, -1.24, 0, .20, .42)
    rear_side_win(0, .15, 2.42, 2.18, (.98, 2.08))

def boh_guild_barn():
    box(w, 0, .18, 1.25, 2.56, 2.08, 2.50, BOH_CREAM)
    roof(w, 0, .18, 2.50, 2.88, 2.38, 1.32, PINE, False)
    cap(w, 0, .18, 3.68, .50, [(1, 0), (1.08, .32), (.05, 1.05)], COPPER, 8)
    door(w, 0, -.88, 0, .92, 1.52)
    rear_side_win(0, .18, 2.56, 2.08, (.96, 1.88))

COURTYARDS=[
    # Original 16 preserved IDs + 44 brand-new models = 60 total (5 European regions x 12 each)
    # 1. HANSEATIC (8 homes + 4 workshops)
    ('hanse-step-home','红砖阶墙商宅',hanse_step_home,'home',None,'hanseatic'),
    ('hanse-bay-home','八角悬窗砖楼',hanse_bay_home,'home',None,'hanseatic'),
    ('hanse-tower-home','铜尖塔红砖楼',hanse_tower_home,'home',None,'hanseatic'),
    ('hanse-arcade-home','砖拱阶山墙商宅',hanse_arcade_home,'home',None,'hanseatic'),
    ('hanse-twin-gable','双阶山墙联栋',hanse_twin_gable,'home',None,'hanseatic'),
    ('hanse-corner-loft','百叶红砖阁楼',hanse_corner_loft,'home',None,'hanseatic'),
    ('hanse-gabled-manor','石基红砖庄宅',hanse_gabled_manor,'home',None,'hanseatic'),
    ('hanse-canal-house','窄面铜顶运河楼',hanse_canal_house,'home',None,'hanseatic'),
    ('dyers-watch','塔阁染布工坊',dyers_watch,'industry','cloth','hanseatic'),
    ('hanse-warehouse','高吊砖拱货栈',hanse_warehouse,'industry','grain','hanseatic'),
    ('hanse-bakery','红砖阶墙烤房',hanse_bakery,'industry','bread','hanseatic'),
    ('hanse-weigh-hall','铜顶过磅货厅',hanse_weigh_hall,'industry','grain','hanseatic'),

    # 2. ALPINE (8 homes + 4 workshops)
    ('alpine-chalet','深檐木廊山居',alpine_chalet,'home',None,'alpine'),
    ('alpine-shingle-home','石基木瓦双坡宅',alpine_shingle_home,'home',None,'alpine'),
    ('alpine-gable-balcony','雕花木廊山墙宅',alpine_gable_balcony,'home',None,'alpine'),
    ('alpine-double-eave','宽檐草顶木石宅',alpine_double_eave,'home',None,'alpine'),
    ('alpine-stone-tower','石塔木翼山居',alpine_stone_tower,'home',None,'alpine'),
    ('alpine-barn-home','四坡木瓦大木宅',alpine_barn_home,'home',None,'alpine'),
    ('alpine-clock-chalet','钟亭挑廊木楼',alpine_clock_chalet,'home',None,'alpine'),
    ('alpine-lodge-wing','偏厦石基木屋',alpine_lodge_wing,'home',None,'alpine'),
    ('alpine-sawmill','水槽锯木工棚',alpine_sawmill,'industry','timber','alpine'),
    ('alpine-dairy-barn','石基乳酪木仓',alpine_dairy_barn,'industry','milk','alpine'),
    ('alpine-smithy','山谷石墙铁匠铺',alpine_smithy,'industry','tools','alpine'),
    ('alpine-carpenter','深檐木作坊',alpine_carpenter,'industry','timber','alpine'),

    # 3. SOUTHERN TUSCAN (8 homes + 4 workshops)
    ('cloister-lodge','双券廊门屋',cloister_lodge,'home',None,'southern'),
    ('southern-villa','暖灰红瓦凉廊宅',southern_villa,'home',None,'southern'),
    ('southern-patio-home','花架拱院民居',southern_patio_home,'home',None,'southern'),
    ('southern-torre','托斯卡纳石塔宅',southern_torre,'home',None,'southern'),
    ('southern-arched-palazzo','双拱暖赭府宅',southern_arched_palazzo,'home',None,'southern'),
    ('southern-ochre-terrace','陶缸露台赭石屋',southern_ochre_terrace,'home',None,'southern'),
    ('southern-cypress-villa','百叶凉廊石墅',southern_cypress_villa,'home',None,'southern'),
    ('southern-loggia-corner','转角券廊红瓦屋',southern_loggia_corner,'home',None,'southern'),
    ('southern-oilmill','石磨橄榄榨坊',southern_oilmill,'industry','fruit','southern'),
    ('southern-winepress','红瓦酒桶榨坊',southern_winepress,'industry','drink','southern'),
    ('southern-silk-loggia','拱廊晾丝染坊',southern_silk_loggia,'industry','cloth','southern'),
    ('southern-pottery-court','暖灰陶窑作坊',southern_pottery_court,'industry','pottery','southern'),

    # 4. RIVER NORMAN/ALSACE HALF-TIMBER (8 homes + 4 workshops)
    ('pentice-house','侧厦挑廊民居',pentice_house,'home',None,'river'),
    ('river-jetty-home','双挑半木构宅',river_jetty_home,'home',None,'river'),
    ('river-turret-home','圆塔石阶民居',river_turret_home,'home',None,'river'),
    ('river-alsace-pastel','阿尔萨斯悬挑木宅',river_alsace_pastel,'home',None,'river'),
    ('river-oriel-house','六角凸窗半木楼',river_oriel_house,'home',None,'river'),
    ('river-steep-slate','陡顶青瓦彩篷宅',river_steep_slate,'home',None,'river'),
    ('river-cross-gable','十字山墙桁架宅',river_cross_gable,'home',None,'river'),
    ('river-corner-timber','石基草顶半木宅',river_corner_timber,'home',None,'river'),
    ('oven-gallery','双炉街坊面包房',oven_gallery,'industry','bread','river'),
    ('river-tannery','木栏晾皮工坊',river_tannery,'industry','cloth','river'),
    ('river-coopery','半木箍桶坊',river_coopery,'industry','barrel','river'),
    ('river-weaver-shop','桁架织布工坊',river_weaver_shop,'industry','cloth','river'),

    # 5. BOHEMIAN / DANUBE PAINTED BAROQUE-GABLE (8 homes + 4 workshops)
    ('boh-rose-home','粉灰波浪山墙拱宅',boh_rose_home,'home',None,'bohemian'),
    ('boh-gold-home','鹅黄彩绘山墙商宅',boh_gold_home,'home',None,'bohemian'),
    ('boh-sky-turret','青灰葱顶角塔楼',boh_sky_turret,'home',None,'bohemian'),
    ('boh-sage-arcade','豆绿券廊双层宅',boh_sage_arcade,'home',None,'bohemian'),
    ('boh-twin-pastel','双色彩绘联栋山墙屋',boh_twin_pastel,'home',None,'bohemian'),
    ('boh-cream-manor','奶白葱顶市政宅',boh_cream_manor,'home',None,'bohemian'),
    ('boh-oriel-pastel','鹅黄粉窗悬楼',boh_oriel_pastel,'home',None,'bohemian'),
    ('boh-courtyard-inn','多瑙彩绘拱门客栈',boh_courtyard_inn,'home',None,'bohemian'),
    ('boh-brewery','彩墙铜釜酿酒坊',boh_brewery,'industry','drink','bohemian'),
    ('boh-glasshouse','波希米亚彩玻炉坊',boh_glasshouse,'industry','pottery','bohemian'),
    ('boh-apothecary','草绿山墙药草坊',boh_apothecary,'industry','herbs','bohemian'),
    ('boh-guild-barn','葱顶行会粮仓',boh_guild_barn,'industry','grain','bohemian'),
]
HOUSES = [
    ('hoist-loft','吊梁阶山墙宅',quay_loft),
    ('weaver-loft','长天窗织户',weaver_loft),
    ('stone-tower-house','石塔双翼宅',stone_tower_house),
    ('lake-loggia','湖街双券廊宅',lake_loggia),
]
rows = []
def save(key,name,group,root,**traits):
    coords = [blender_to_three(p) for p in points([root])]
    bounds = [f(p[i] for p in coords) for f in (min,max) for i in range(3)]
    export(family(root), HERE/'models'/(key+'.glb'))
    rows.append(dict(id=key, name=name, group=group, model=key+'.glb', bounds=bounds, **traits))
    for part in reversed(family(root)):
        data=part.data
        bpy.data.objects.remove(part,do_unlink=True)
        if data is not None:bpy.data.meshes.remove(data)

if '--courtyards' in sys.argv:
    for key,name,build,group,product,region in COURTYARDS:
        rng.seed(key)
        build()
        ob = w.build(key, resolve_overlaps=True)
        # Scale courtyard models up to authentic Medieval parcel & doorway proportions (~1.38x -> 1.7-2.0m doors)
        for v in ob.data.vertices:
            v.co *= 1.38
        ob.data.update()
        extra = {'region': region}
        if product: extra['product'] = product
        save(key,name,group,ob,**extra)
    (HERE.parent/'catalogs/medieval-courtyards.json').write_text(json.dumps(rows,ensure_ascii=False,indent=2)+'\n')
else:
    for reach,(key,name,build) in enumerate(HOUSES):
        rng.seed(key)
        build()
        save(key,name,'home',w.build(key, resolve_overlaps=True),family=8+reach)
    for good,name in [('flour','青篷面粉马车'),('fiber','束麻高栏马车')]:
        key=good+'-cart'
        rng.seed(key)
        cart=empty(key)
        horse_cart(w,cart,good)
        save(key,name,'transport',cart,freight=good)
    (HERE.parent/'catalogs/medieval-regional.json').write_text(json.dumps(rows,ensure_ascii=False,indent=2)+'\n')
