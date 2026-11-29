"""Bake the borough's boatyard and dock trades with its UV atlas and contact AO."""
from pathlib import Path
import json
import math
import sys

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parents[1] / 'creek-hamlet/medieval'))
from studio import w, bpy, export, points, blender_to_three, rng, empty, family
from meshcraft import box, rod, bend, extrude, OAK, RED, SLATE, PINE, STONE, IRON, DARK
from architecture import roof, arch, window, masonry
from transport import ring_y, barrel
from quay_market import crate

HEMP = 'c4a274'
FRESH = 'bc9362'
PITCH = '604735'
TAU = math.tau


def beam(a, b, radius=.12, tone=OAK):
    rod(w, a, b, radius, tone, n=4)


def post(x, y, height, thickness=.17, footing=True):
    if footing:
        box(w, x, y, .115, thickness*1.9, thickness*1.9, .23, STONE[1])
    box(w, x, y, height/2+.02, thickness, thickness, height, OAK[0])


def spar(a, b, radius):
    rod(w, a, b, radius, OAK[2], r2=radius*.68, n=12)
    end = tuple(v+(v-u)*.005 for u,v in zip(a,b))
    rod(w, b, end, radius*.67, FRESH, n=12)


def part(root, name, pivot=(0,0,0)):
    obj=w.build(name, pivot)
    obj.parent=root
    return obj


def boat_section(x, side, height):
    length=abs(x/2.63)
    width=.035+1.00*(1-length**1.8)**.75
    keel=.60+.64*length**2.7
    return (x,-.50+side*width*height**.64,keel+(.93+.24*length)*height)


def repair_shed(root):
    # A side launch cradle leaves the open, partly planked hull visible from the quay.
    for x in (-1.90,-.68,.65,1.88):
        waist=.55+.12*abs(x)
        box(w,x,-.50,.17,.28,2.08,.34,PITCH)
        box(w,x,-.50,.42,.30,.42,.23,OAK[1])
        for side in (-1,1):
            beam((x,-.50+side*.93,.27),(x,-.50+side*waist,.88),.105)
    for i in range(15):
        x=-2.59+i*5.18/14
        path=[boat_section(x,-1,t) for t in (1,.67,.32,0)]
        path.extend(boat_section(x,1,t) for t in (.32,.67,1))
        bend(w,path,.066,FRESH,6)
    stations=[-2.63+i*5.26/18 for i in range(19)]
    for side in (-1,1):
        for row in range(6):
            # Several forward planks remain off so that individual frames read at street level.
            xs=stations if side>0 or row<2 else stations[:8-row]
            for i,(a,b) in enumerate(zip(xs,xs[1:])):
                lo=row/6
                hi=(row+.95)/6
                face=[boat_section(a,side,lo),boat_section(b,side,lo),
                      boat_section(b,side,hi),boat_section(a,side,hi)]
                if side>0: face.reverse()
                shade=['9a664b','a87550','95654c','a67b57','875946','ad8057'][row]
                w.mesh(face,[(0,1,2,3)],shade)
        bend(w,[boat_section(x,side,1) for x in stations],.062,OAK[0],6)
    for x in (-2.63,2.63):
        bend(w,[boat_section(x,0,0),(x,-.50,1.80),(x*1.03,-.5,2.42)],.094,OAK[1],6)
    # Narrow shelter covers the back workbench and shares one long eave with the hull berth.
    for x in (-2.66,0,2.66):
        for y in (.23,1.87):
            post(x,y,2.90,.16)
            beam((x,y,2.29),(x+(.39 if x<2 else -.39),y,2.86),.079)
        beam((x,.21,2.87),(x,1.90,2.87))
    roof(w,0,1.05,2.92,2.20,5.73,.83,RED,False)
    for y in (.24,1.88):
        box(w,0,y,2.88,5.43,.15,.15,OAK[1])
    box(w,0,1.48,.81,3.78,.56,.11,OAK[2])
    for x in (-1.73,1.73):
        for y in (1.25,1.68): post(x,y,.81,.105,False)
    for i in range(3):
        box(w,.8,-1.73+i*.13,.12+i*.040,2.42,.115,.105,OAK[2])
    part(root,'Repair berth')


def treadwheel(root):
    wheel=(-.71,.21,1.62)
    top=(.76,-1.62,3.79)
    hook=(.76,-1.62,1.32)
    for x in (-1.63,.87):
        for y in (-.76,1.27):
            box(w,x,y,.17,.55,.54,.34,STONE)
    for y in (-.76,1.27):
        box(w,-.38,y,.36,3.10,.25,.22,PITCH)
    for x in (-1.62,.87):
        box(w,x,.27,.43,.23,2.36,.20,OAK[2])
    for y in (-.40,.83):
        for x in (-1.60,.17):
            beam((x,y,.46),(wheel[0],y,1.64),.137)
        rod(w,(wheel[0],y-.10,1.62),(wheel[0],y+.10,1.62),.18,IRON,n=12)
    for x in (.54,.98):
        post(x,.17,3.96,.20)
        beam((x,1.26,.52),(x,.17,2.92),.145)
        beam((x,-.67,.52),(x,.17,2.13),.12)
        beam((x,.38,3.26),(x,-1.69,3.88),.125)
        beam((x,.06,1.86),(x,-1.58,3.78),.10)
    rod(w,(.50,-1.62,3.79),(1.01,-1.62,3.79),.145,IRON,n=12)
    for y in (.11,1.12): box(w,.76,y,2.90,.70,.16,.17,OAK[1])
    bend(w,[(-.70,.20,1.74),(.25,.44,2.67),(.76,.18,3.53),top],.035,HEMP)
    part(root,'Sheerlegs and axle')
    for y in (-.11,.53):
        ring_y(w,wheel[0],y,1.62,1.27,1.13,.12,OAK[2],36)
        for i in range(10):
            a=TAU*i/10
            beam((wheel[0],y,1.62),(wheel[0]+1.17*math.cos(a),y,1.62+1.17*math.sin(a)),.062)
    for i in range(27):
        a=TAU*i/27
        x=wheel[0]+1.16*math.cos(a)
        z=1.62+1.16*math.sin(a)
        rod(w,(x,-.16,z),(x,.58,z),.083,FRESH,n=5)
    rod(w,(wheel[0],-.49,1.62),(wheel[0],1.0,1.62),.12,PITCH,n=12)
    part(root,'Treadwheel',wheel)
    rod(w,hook,top,.034,HEMP,n=8)
    part(root,'HoistCable',top)
    x,y,z=hook
    bend(w,[(x,y,z),(x,y,z-.11),(x+.065,y,z-.16),(x+.13,y,z-.11)],.029,IRON)
    barrel(w,x,y,z-.86,.34,.59)
    for i in range(6):
        angle=TAU*i/6
        dx=.35*math.cos(angle)
        dy=.35*math.sin(angle)
        bend(w,[(x,y,z-.12),(x+dx,y+dy,z-.38),(x+dx*.86,y+dy*.86,z-.79),(x,y,z-.88)],.022,HEMP,6)
    part(root,'HoistLoad',hook)


def spar_shed(root):
    for x in (-2.47,0,2.47):
        for y in (.02,1.48): post(x,y,2.15,.16)
        beam((x,-.12,1.78),(x,1.60,2.22),.12)
    roof(w,0,.76,2.19,1.94,5.42,.59,SLATE,False)
    for x in (-1.86,1.86):
        for z in (.40,1.18):
            box(w,x,.76,z,.22,1.58,.17,OAK[1])
    for layer in range(2):
        for i in range(4-layer):
            y=.21+i*.32
            spar((-2.51,y,.62+.78*layer),(2.58-i*.13,y+.05,.62+.78*layer),.145)
    for x in (-1.62,.0,1.57):
        box(w,x,-.82,.105,.50,1.60,.21,PITCH)
        for off in (-.085,.085):
            bend(w,[(x+off,-1.56,1.03),(x+off,-1.40,.61),(x+off,-1.12,.36),
                    (x+off,-.78,.29),(x+off,-.46,.42),(x+off,-.20,.70),(x+off,-.10,1.13)],.073,FRESH,5)
    part(root,'Spar racks and futtock moulds')


def chain_winch(root):
    for y in (-.76,.72):
        box(w,-.18,y,.23,1.85,.39,.46,STONE)
        extrude(w,[(-.95,.42),(.60,.42),(.03,1.20),(-.45,1.20)],y-.10,y+.10,OAK[0])
        ring_y(w,-.21,y,1.10,.20,.10,.27,IRON,16)
    part(root,'Stone bearings and winch cheeks')
    rod(w,(-.21,-1.10,1.10),(-.21,.98,1.10),.12,IRON,n=12)
    rod(w,(-.21,-.59,1.10),(-.21,.56,1.10),.33,OAK[1],n=16)
    for y in (-.57,.53):
        ring_y(w,-.21,y,1.10,.39,.24,.12,IRON,16)
    for i in range(5):
        ring_y(w,-.21,-.37+i*.16,1.10,.357,.31,.07,'615a52',16)
    ring_y(w,-.21,-.98,1.10,.68,.60,.09,OAK[2],22)
    for i in range(6):
        a=i*TAU/6
        beam((-.21,-.98,1.10),(-.21+.78*math.cos(a),-.98,1.10+.78*math.sin(a)),.066,FRESH)
    part(root,'Chain winding drum',(-.21,0,1.10))['wardMotion']='winch'
    # Alternating heavy links lead down off the top of the drum to a quay mooring ring.
    for i in range(12):
        t=i/11
        x=-.11+1.38*t
        z=.14+1.18*(1-t)**2
        y=.12-.32*t
        radius=.105
        loop=[(x+radius*math.cos(a),y+(.055 if i%2 else .010)*math.sin(a),
               z+(.016 if i%2 else .067)*math.sin(a)) for a in [TAU*j/12 for j in range(13)]]
        bend(w,loop,.024,IRON,5)
    box(w,1.27,-.19,.09,.41,.41,.18,STONE)
    part(root,'Chain and quay anchor')


def slipway(root):
    def height(y): return .19+(y+2.64)*.135
    for index in range(13):
        y=-2.59+index*.426
        box(w,0,y,height(y)*.50,2.43,.19,height(y),OAK[1])
    for x in (-.84,.84):
        beam((x,-2.74,height(-2.74)+.05),(x,2.68,height(2.68)+.05),.127,OAK[2])
        rod(w,(x,-2.69,height(-2.69)+.118),(x,2.64,height(2.64)+.118),.028,IRON,n=5)
    for y in (-.75,.57):
        z=height(y)+.16
        box(w,0,y,z,2.66,.29,.19,PITCH)
        for side in (-1,1):
            beam((side*.81,y,z+.03),(side*1.27,y,z+.73),.126,FRESH)
    for x in (-1.45,1.45):
        post(x,2.11,1.30,.16)
        rod(w,(x,2.11,.96),(x,2.11,1.32),.125,HEMP,n=12)
        bend(w,[(x,2.1,1.13),(x*.94,1.24,.91),(x*.85,.57,1.12)],.028,HEMP)
    part(root,'Greased ways and sliding cradle')


def bonded_store(root):
    # A deep open weighing bay sits under an upper plaster invoice loft.
    for x in (-1.75,1.75): box(w,x,0,1.06,.27,2.87,2.12,STONE[1])
    box(w,0,1.33,1.10,3.67,.20,2.2,STONE[2])
    for x in (-1.45,1.45):
        box(w,x,-1.35,.99,.66,.28,1.98,STONE[0])
        masonry(w,x,-1.49,0,.66,1.98,6)
    arch(w,0,-1.34,0,1.06,1.13,.63,1.98,.31,.17)
    for x in (-1.28,1.28):
        box(w,x,-1.57,.86,.46,.10,1.30,'8f5948')
        for z in (.39,1.21): box(w,x,-1.63,z,.46,.06,.062,IRON)
    box(w,0,0,2.30,3.76,2.89,.77,'d6bf97')
    for x in (-1.73,-.77,.72,1.73):
        box(w,x,-1.465,2.30,.105,.105,.78,OAK[0])
    for z in (1.95,2.64): box(w,0,0,z,3.88,2.99,.12,OAK[1])
    for x in (-.81,.81): window(w,x,-1.49,2.32,.51,.40)
    roof(w,0,0,2.68,3.41,4.13,1.05,RED,False)
    for x,y in ((-.92,-.62),(-1.02,.30),(.94,.62)):
        crate(w,x,y,.025,.68,.56,.55)
    barrel(w,.86,-1.56,.02,.26,.66)
    # Brass beam scale and two suspended trays under the arch.
    beam((.14,-.95,.02),(.14,-.95,1.30),.065)
    rod(w,(-.32,-.95,1.20),(.57,-.95,1.24),.029,'b69a5c')
    for x in (-.32,.57):
        for side in (-1,1): rod(w,(x,-.95,1.20),(x+side*.15,-.95,.79),.014,HEMP)
        rod(w,(x,-.95,.77),(x,-.95,.80),.19,'b59a64',n=12)
    part(root,'Bonded weighing hall')


def ropewalk(root):
    for x in (-2.40,2.40):
        box(w,x,0,.14,.57,1.93,.28,OAK[1])
        for y in (-.67,.67):
            post(x,y,1.59,.15,False)
            beam((x+(.35 if x<0 else -.35),y,.19),(x,y,.94),.084)
        box(w,x,0,1.35,.20,1.55,.37,OAK[2])
    for i in range(3):
        y=-.40+i*.4
        rod(w,(-2.58,y,1.34),(-2.17,y,1.34),.069,IRON,n=10)
        rod(w,(2.19,y,1.34),(2.57,y,1.34),.066,IRON,n=10)
        for strand in range(2):
            points=[]
            for j in range(41):
                t=j/40
                angle=TAU*(5*t+strand/2)
                points.append((-2.26+4.52*t,y+.035*math.cos(angle),1.33-.072*math.sin(math.pi*t)+.036*math.sin(angle)))
            bend(w,points,.026,'d9bb86' if strand else 'a78055',5)
    for x in (-.43,.43):
        for y in (-.56,.58): beam((x,y,.04),(0,y,1.18),.065)
    box(w,0,0,1.19,.16,1.37,.16,FRESH)
    part(root,'Rope jacks and lay lines')
    rigx=-2.40
    for i in range(6):
        a=i*TAU/6
        rod(w,(rigx,-.69,1.49),(rigx,-.69+.50*math.cos(a),1.49+.50*math.sin(a)),.057,OAK[0])
    part(root,'Rope jack fly', (rigx,-.69,1.49))['wardMotion']='ropeJack'
    # A supply spool with coiled flax rests beside the working lines.
    x,y,z=1.15,.88,.36
    rod(w,(x,y-.20,z),(x,y+.2,z),.27,HEMP,n=20)
    for off in (-.22,.22): ring_y(w,x,y+off,z,.34,.09,.079,OAK[1],20)
    part(root,'Flax supply spool')


def repair_cart(root):
    for y in (-.37,.37):
        box(w,.08,y,.51,1.54,.11,.135,OAK[0])
        beam((-.28,y,.51),(-1.27,y*.77,.78),.058,OAK[2])
    for i in range(7):box(w,-.49+i*.19,0,.64,.17,.86,.10,OAK[2])
    rod(w,(.12,-.71,.46),(.12,.71,.46),.064,IRON,n=10)
    for y in (-.55,.55):
        ring_y(w,.12,y,.46,.46,.392,.077,OAK[1],26)
        ring_y(w,.12,y,.473,.475,.453,.080,IRON,26)
        for i in range(8):
            a=i*TAU/8
            rod(w,(.12,y,.46),(.12+.408*math.cos(a),y,.46+.408*math.sin(a)),.026,FRESH,n=6)
    for y in (-.28,.16): spar((-.72,y,.82),(1.20,y+.03,1.01),.11)
    for x in (-.36, .50):
        bend(w,[(x,-.46,1.21),(x,-.39,.97),(x,-.17,.83),(x,.19,.89),(x,.41,1.18)],.064,FRESH,5)
        bend(w,[(x,-.42,.61),(x,-.39,.97),(x,-.22,1.08),(x,.32,1.13),(x,.42,.92),(x,.40,.61)],.023,HEMP,6)
    beam((-.60,0,.58),(-.67,0,.035),.072)
    part(root,'Loaded shipwright handcart')
    # The same hand-sized bundle can move from the cart into a porter's arms.
    pivot=(.13,.05,1.16)
    for k,(dy,dz) in enumerate(((-.08,-.06),(.08,-.06),(0,.06))):
        box(w,pivot[0]+k*.025,pivot[1]+dy,pivot[2]+dz,1.23-.07*k,.14,.108,FRESH if k==1 else OAK[2])
    for x in (-.27,.51):
        loop=[(x,dy,dz) for dy,dz in ((-.12,1.03),(.22,1.03),(.22,1.17),(.13,1.29),(-.04,1.29),(-.12,1.17),(-.12,1.03))]
        bend(w,loop,.016,HEMP,6)
    part(root,'PorterTimber',pivot)


ASSETS=[
    ('repair-shed','上架船体修船棚','industry',repair_shed,dict(product='repairedHull',workInputs={'timber':1},workMotion='clay')),
    ('treadwheel','港岸踏轮大吊','industry',treadwheel,{}),
    ('spar-shed','桅木肋材工棚','industry',spar_shed,dict(product='spars',workInputs={'timber':1},workMotion='clay')),
    ('chain-winch','重链绞盘','industry',chain_winch,{}),
    ('slipway','水岸下水滑道','access',slipway,{}),
    ('bonded-store','港口验货栈','trade',bonded_store,dict(good='timber')),
    ('ropewalk','张索制绳工架','industry',ropewalk,dict(product='rigging',workInputs={'fiber':1},workMotion='weave')),
    ('repair-cart','修船手车','transport',repair_cart,{}),
]


def bake():
    rows=[]
    for key,name,group,model,traits in ASSETS:
        key='burgh-port-'+key
        rng.seed(key)
        root=empty(key)
        model(root)
        coordinates=[blender_to_three(v) for v in points([root])]
        bounds=[fn(p[axis] for p in coordinates) for fn in (min,max) for axis in range(3)]
        export(family(root),HERE/'models'/(key+'.glb'))
        rows.append(dict(id=key,name=name,group=group,model=key+'.glb',bounds=bounds,
                         ward='河港',harborOnly=True,**traits))
        for obj in reversed(family(root)):
            data=obj.data
            bpy.data.objects.remove(obj,do_unlink=True)
            if data is not None: bpy.data.meshes.remove(data)
    (HERE.parent/'catalogs/medieval-port.json').write_text(json.dumps(rows,ensure_ascii=False,indent=2)+'\n')


if __name__=='__main__':
    bake()
