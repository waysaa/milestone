"""Bake the planted courts, garden furniture and gateways of the growing borough."""
from pathlib import Path
import json
import math
import sys

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parents[1] / 'creek-hamlet/medieval'))
from studio import w, export, bpy, points, blender_to_three, rng
from furnishings import pot, box, rod, table, rail, oval, OAK, STONE
from herbarium import flower, leaf, crown
from street_architecture import shell, balcony, shed, stall_canvas, frame, cloth, basket, placed, chimney, RED, SLATE, THATCH

rows = []
def bed(x, y, width, depth, flowers, hue, raised=False):
    height = .26 if raised else .10
    box(w, x, y, height/2, width, depth, height, '806548')
    for sign in (-1, 1):
        box(w, x, y+sign*depth/2, height*.62, width+.10, .10, height+.05, STONE[2] if raised else OAK[1])
        box(w, x+sign*width/2, y, height*.62, .10, depth, height+.05, STONE[2] if raised else OAK[1])
    for i in range(flowers):
        a=x+rng.uniform(-.40,.40)*width
        b=y+rng.uniform(-.36,.36)*depth
        h=rng.uniform(.26,.49)
        for k in range(3):
            leaf(w,a,b,height,k*2.1+i,.27,.09,h*.8,'7c945c')
        rod(w,(a,b,height),(a,b,height+h),.017,'788956',n=4)
        flower(w,a,b,height+h,.105,hue)

def arbor(x=0,y=0):
    for a in (-1,1):
        for b in (-.49,.49):
            rod(w,(x+a,y+b,0),(x+a,y+b,2.05),.075,OAK[1])
    for b in (-.49,.49):
        box(w,x,y+b,2.04,2.4,.14,.17,OAK[2])
    for k in range(6):
        a=x-1+k*.4
        box(w,a,y,2.15,.085,1.33,.09,OAK[1])
        for j in range(4):
            z=2.22-.17*(j%2)
            leaf(w,a,y-.48+j*.29,z,k+j,.38,.14,.06,'719260')
            if (k+j)%3==0:flower(w,a,y-.52+j*.29,z+.08,.14,'c68d91')

def bench(x=0,y=0):
    for s in (-.64,.64):
        box(w,x+s,y,.22,.22,.44,.44,STONE[1])
        rod(w,(x+s,y+.19,.32),(x+s,y+.24,.94),.05,OAK[1])
    box(w,x,y,.49,1.82,.49,.13,OAK[2])
    box(w,x,y+.23,.80,1.76,.10,.23,OAK[1])

def tree(x,y):
    rod(w,(x,y,0),(x,y,1.95),.16,OAK[1],.09)
    for i in range(4):
        a=i*1.57
        p=(x+.46*math.cos(a),y+.46*math.sin(a),1.82+i%2*.21)
        rod(w,(x,y,1.1),p,.084,OAK[2],.041)
        crown(w,*p,.71,.61,['77965c','8a9e65','718951'])

def make(kind):
    if kind=='gallery':
        # The stair and open gallery serve the upper flat above the private garden.
        shell(w,2.85,3.02,3.28,4.63,RED,'d7bf9d')
        balcony(w,.38,-1.69,1.72,1.69)
        for j in range(8):
            box(w,1.74,-1.57+j*.32,(j+1)*.102,.72,.36,(j+1)*.204,STONE[1])
        rod(w,(2.11,-1.77,.83),(2.11,.76,2.45),.053,OAK[1])
        bed(-.87,-1.68,.67,.52,5,'bb8794')
    elif kind=='fruitshop':
        with placed(w,-.43,.27):
            shell(w,2.34,2.52,2.46,3.66,THATCH,'c9aa87')
        stall_canvas(w,.48,-.91,2.06,2.34,1.04,'829773')
        table(w,.46,-1.56,2.08,.52,.77)
        for i in range(3):
            x=-.23+i*.68
            basket(w,x,-1.56,.81,.22,.18)
            for j in range(4):
                oval(w,(x-.12+j*.074,-1.57,.99+.04*(j%2)),(.077,.081,.081),['a05946','b88e52','859462'][i],8)
    elif kind=='dyeyard':
        shed(w,0,.22,3.53,2.80,2.45,.86,SLATE)
        chimney(w,-1.33,.96,3.78,.39)
        for i in range(2):
            x=-.81+i*.98
            pot(w,x,.31,0,.46,.88,'866c52')
            oval(w,(x,.31,.86),(.32,.32,.035),['687f87','955a53'][i])
        frame(w,.16,-1.14,2.78,1.92)
        for i,color in enumerate(['a65f58','779088','bd9b66']):
            cloth(w,-1.10+i*.86,-1.17,1.81,.70,1.20-i*.13,color)
    elif kind=='roses':
        arbor();bed(-1.18,0,.57,1.58,9,'c08088');bed(1.18,0,.57,1.58,9,'dbb69b')
    elif kind=='cloister':
        for x in (-.82,.82):
            for y in (-.67,.67):bed(x,y,1.08,.83,7,'a48cbc',True)
    elif kind=='riverside':
        tree(-.77,.48);bench(.46,-.70);bed(1.11,.45,.69,1.44,9,'d3b478')
    elif kind=='door':
        pot(w,-.56,.08,0,.27,.43);pot(w,-.05,.24,0,.20,.31)
        for x,z in [(-.56,.45),(-.05,.33)]:
            for k in range(6):leaf(w,x,.11,z,k,.26,.09,.26,'81965c')
            flower(w,x,.11,z+.28,.16,'c39ab7')
        bed(.64,0,.67,.83,7,'d4a36c')
    elif kind=='laundry':
        rail(w,-1.0,.55,2,0,.88);bed(0,-.18,2.12,.86,13,'d4c49b')
    elif kind=='orchard':
        tree(0,0);bed(0,-.67,1.85,.65,7,'c69cac')
    elif kind=='fountain':
        for x in (-1,1):bench(x*1.12,.35)
        pot(w,0,-.43,0,.55,.49,STONE[1]);oval(w,(0,-.43,.45),(.47,.47,.045),'83a9a0')
        rod(w,(0,-.43,.48),(0,-.43,.95),.09,STONE[2])
    elif kind=='herbbench':
        table(w,0,0,1.52,.67,.79)
        for x in (-.46,0,.46):
            pot(w,x,0,.83,.13,.22)
            for k in range(4):leaf(w,x,0,1.05,k*1.57,.18,.05,.17,'849361')
    elif kind=='planter':
        bed(0,0,1.53,.69,10,'be889d',True)
    elif kind=='seat':bench()
    elif kind=='gate':
        arbor();rail(w,-1.85,0,.83,0,.76)
    elif kind=='basket':
        pot(w,-.26,0,0,.26,.40);pot(w,.28,.09,0,.21,.32)
        for j in range(5):oval(w,(-.39+j*.07,0,.41),(.07,.08,.065),'bc8663',8)

entries=[
 ('roses','蔷薇藤廊','garden','居民街'),('cloister','十字药草园','garden','修院'),
 ('riverside','河畔树荫花园','garden','河岸'),('door','门廊陶盆小园','garden','居民街'),
 ('laundry','篱边金盏花圃','garden','作坊'),('orchard','小院果树花池','garden','居民街'),
 ('seat','石脚靠背长椅','furniture','河岸'),('herbbench','园丁分苗桌','furniture','修院'),
 ('planter','石砌街角花槽','furniture','居民街'),('basket','编篮果筐','furniture','市集'),
 ('fountain','双凳饮泉庭','civic','市集'),('gate','葡萄园花门','access','居民街'),
 ('gallery','外梯花廊宅','home','居民街'),('fruitshop','果农檐市','trade','市集'),('dyeyard','晾布染院','industry','作坊')]
for kind,name,group,ward in entries:
    key='garden-'+kind
    rng.seed(key)
    make(kind)
    obj=w.build(key)
    coords=[blender_to_three(p) for p in points([obj])]
    bounds=[fn(p[i] for p in coords) for fn in (min,max) for i in range(3)]
    export([obj],HERE/'models'/(key+'.glb'))
    use={'gallery':{},'fruitshop':{'good':'fruit'},'dyeyard':{'product':'cloth'}}.get(kind)
    traits={'ornamental':True} if use is None else {'extensionOnly':True,**use}
    rows.append(dict(id=key,name=name,group=group,ward=ward,model=key+'.glb',bounds=bounds,**traits))
    mesh=obj.data
    bpy.data.objects.remove(obj,do_unlink=True)
    bpy.data.meshes.remove(mesh)
(HERE.parent/'catalogs/medieval-gardens.json').write_text(json.dumps(rows,ensure_ascii=False,indent=2)+'\n')
