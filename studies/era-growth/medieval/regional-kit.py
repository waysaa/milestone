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
    arch, barrel, balcony, box, chimney, cloth, door, hip_roof,
    masonry, placed, rod, roof, shell, stepped, window, wheel,
    OAK, PLASTER, RED, SLATE, STONE, THATCH,
)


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

for reach,(key,name,build) in enumerate(HOUSES):
    rng.seed(key)
    build()
    save(key,name,'home',w.build(key),family=8+reach)
for good,name in [('flour','青篷面粉马车'),('fiber','束麻高栏马车')]:
    key=good+'-cart'
    rng.seed(key)
    cart=empty(key)
    horse_cart(w,cart,good)
    save(key,name,'transport',cart,freight=good)
(HERE.parent/'catalogs/medieval-regional.json').write_text(json.dumps(rows,ensure_ascii=False,indent=2)+'\n')
