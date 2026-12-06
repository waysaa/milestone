"""The upstream landing, seed exchange and seasonal gathering place, designs 178–200."""
import json,sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parent))
from elements import *

def hoops(x,y,z,r,h,col,n=14,stretch=1):
    loft([ring(x,y,z,r,n,stretch),ring(x,y,z+h,r,n,stretch)],col,.05)

def weave(x,y,z,r,h):
    for j in range(7):
        rr=r*(.68+.32*sin(j*pi/12))
        hoops(x,y,z+h*j/7,rr,h*.112,['b98753','bb935c','bf995e'][j%3])
    for i in range(10):
        a=i*TAU/10;beam((x+r*.67*cos(a),y+r*.67*sin(a),z),(x+r*cos(a),y+r*sin(a),z+h),.027,.033,'876843',0)

def bulb(x,y,z,rad,h,col):
    loft([ring(x,y,z+h*t,rad*k,10,.88) for t,k in [(0,.1),(.24,.83),(.58,1),(.85,.74),(1,.12)]],col,.055)

def buildings(n):
    if n==178:
        dome_shell(0,0,[(1.21,0),(1.32,.49),(1.21,1.34),(.49,2.67),(.28,2.81)],
          lambda a,z,r:sin(a)<-.80 and abs(cos(a)*r)<.39 and z<1.5,['ad8059','b3855e','bd9869','937752'],24)
        for i in range(15):
            a=i*TAU/15
            if sin(a)>-.89:timber((1.26*cos(a),1.26*sin(a),.02),(.27*cos(a),.27*sin(a),2.94),.062,.08,[.81])
        for x in (-.65,0,.68):pot(x,-1.28,.02,.20,.36,'94583b')
    elif n==179:
        for x in (-1.38,0,1.38):
            for y in (-.71,.71):timber((x,y,0),(x,y,1.94),.125,.14,[.27,.85])
        for j in range(17):box(-1.46+j*.182,0,.48,.17,1.91,.12,'a17b50')
        hide_face((-1.62,.01,2.48),(1.62,.01,2.48),(-1.62,-1.1,1.64),(1.62,-1.1,1.64),['d1b36a','bda064','c9a85e'],8,3)
        hide_face((-1.62,.01,2.48),(1.62,.01,2.48),(-1.62,1.1,1.52),(1.62,1.1,1.52),['af945c','c3a365'],8,3)
        for i in range(4):box(-.92,-1.4+i*.15,.07+i*.09,.72,.25,.12,'997956')
    elif n==180:
        for i in range(6):
            x=-1.43+i*.57
            arc=[(x,1.09*cos(j*pi/10),.10+1.88*sin(j*pi/10)) for j in range(11)]
            pathbeam(arc,.085,.09,'7c5a3b')
            if i<5:
                for j in range(2 if i==0 else 0,10):
                    a,b=arc[j:j+2];sheet([a,(a[0]+.55,*a[1:]),(b[0]+.55,*b[1:]),b],['c5a57e','b08d6e','c9ab86'][(i+j//4)%3])
        for j in range(3):box(-.65+j*.61,-.83,.19,.12,.56,.27,'806343')
    else:
        for j in range(17):
            a=-.47+j*.274;r=1.02+.023*j;x=r*cos(a);y=r*sin(a)
            timber((x,y,0),(x,y,1.16+.15*sin(a)),.082,.082,[.82])
            for k in range(6):
                b=a+.274;beam((x,y,.13+k*.15),((r+.023)*cos(b),(r+.023)*sin(b),.14+k*.15),.067,.067,['b98854','ac814e'][k%2],0)
        for x,y,r in [(0,.3,.29),(-.69,-.49,.38),(.58,-.4,.21)]:weave(x,y,.01,r,.48)

def transport(n):
    if n==182:
        for s in (-1,1):
            for i in range(6):
                y=s*.32+(i-2.5)*.068
                pathbeam([(-1.39,y,.35),(-1.07,y,.11),(.88,y,.10),(1.34,y,.31)],.10,.12,'c0a663')
            for x in (-.94,.02,.91):box(x,s*.32,.16,.09,.49,.22,'856740')
        for j in range(6):box(-.63+j*.26,0,.235,.20,.94,.07,'a48454')
    elif n==183:
        profile=[(0,.51),(.10,.78),(.34,1),(.42,1.01)]
        for (a,ra),(b,rb) in zip(profile,profile[1:]):
            lo=ring(0,0,a,ra,20,.73);hi=ring(0,0,b,rb,20,.73)
            for i in range(20):face([lo[i-1],lo[i],hi[i],hi[i-1]],['956b4b','a47b55','b28a61'][i%3])
        ellipse(0,0,.03,.59,.43,.08,'ad8561')
        for i in range(20):
            a=i*TAU/20;b=(i+1)*TAU/20;beam((cos(a),.73*sin(a),.43),(cos(b),.73*sin(b),.43),.06,.07,'775638')
        box(0,.09,.31,1.72,.17,.08,'ba986b')
    else:
        for y in (-.39,.39):timber((-1.31,y,.41),(1.31,y,.41),.085,.082,[.26,.73])
        for x in (-.56,.56):box(x,0,.36,.09,.92,.10,'876a49')
        weave(0,0,.05,.42,.52)

CREEK_PROFILES = {
    185: dict(skin='c68757',skinlight='d59868',hair='3e281d',hair_hi='5b3d2d',fabric='8e5c3e',fabric2='b48957',hem='3f5e76',belt='e5d4b1',leather='5e3c26',outfit='apron_wrap',hair_style='short_crop',sleeves='both_short',footwear='wraps',beard='short',broad=1.05),
    186: dict(skin='d9a476',skinlight='e6b388',hair='2a1f1a',hair_hi='46332a',fabric='4b7f78',fabric2='d8c8a2',hem='b6553e',belt='eddcb6',leather='704a30',outfit='long_dress',hair_style='twin_braids',sleeves='none',footwear='barefoot',necklace=True,broad=0.94),
    187: dict(skin='bc7d50',skinlight='cc8f62',hair='683d24',hair_hi='855336',fabric='c69744',fabric2='e0d1b0',hem='7c4438',belt='ebd9b2',leather='6b472d',outfit='poncho',hair_style='topknot',sleeves='both_short',footwear='sandals',broad=0.98),
    188: dict(skin='af6d42',skinlight='c17e53',hair='312119',hair_hi='4c3528',fabric='a44939',fabric2='c99848',hem='3d5d73',belt='f2e1b8',leather='5d3b26',outfit='pelt_vest',hair_style='shaggy',sleeves='none',footwear='fur_boots',necklace=True,broad=1.04),
}

def people(n):
    art.person(CREEK_PROFILES.get(n))
    section('Villager • torso')
    if n==185:
        section('Villager • right arm');beam((.23,-.06,.68),(.24,-.22,.89),.035,.032,'9c825c')
        section('Villager • torso');box(-.13,-.09,.78,.14,.10,.21,'855f44')
    if n==186:
        section('Villager • left arm');weave(-.23,-.04,.38,.16,.24)
        section('Villager • head');hoops(0,0,1.58,.18,.065,'b5a070',14,.87)
    if n==187:weave(.03,.17,.82,.20,.39)
    if n==188:
        section('Villager • right arm');beam((.22,-.04,.69),(.25,-.24,.98),.026,.027,'855e3c');bulb(.25,-.24,.97,.051,.08,'d0a06e')
        section('Villager • head');hoops(0,0,1.58,.17,.059,'a85843')

def plants(n):
    if n==191:
        bark([(0,0,0,.28),(.04,0,.82,.21),(-.08,.13,1.60,.15),(.19,.16,2.30,.06)],'775e41')
        hubs=[]
        for j in range(7):
            a=j*2.4;u=1.09*cos(a);v=.92*sin(a);h=1.35+.16*j
            timber((0,0,.87),(u,v,h),.10,.11,[],'806948');hubs.append((u,v,h+.25,.71,.62,.47))
            for k in range(3):bulb(u+(k-1)*.12,v-.48,h,.084,.13,'b3a055')
        crown(hubs,.11,['5d7547','72874a','859c57','a5af69']);return
    if n==190:
        for j in range(3):
            x=-.69+j*.64;timber((x,0,0),(x+.12,.08,1.48),.077,.075)
        pathbeam([(-.81,0,.96),(-.2,.06,1.27),(.33,.04,1.09),(.86,0,1.41)],.095,.078,'8e7958')
        for j in range(16):
            u=-.78+j*.10;leaves(u,0,1.09+.12*sin(j*.6),.16,.32,.24,'7f8a46',j*2.1)
            if j%3==0:
                for k in range(5):bulb(u+.05*cos(k),-.05+.04*sin(k),.92-.045*k,.06,.088,'725b75')
        return
    for j in range(13 if n!=192 else 7):
        a=j*2.4;r=.50*(j/13)**.5;x=r*cos(a);y=r*sin(a)
        if n==192:
            for k in range(5):leaves(x,y,.026,.042,.24,.18,'839853',a+k*TAU/5)
        else:
            h=.67+.34*sin(j*1.34)**2
            leaves(x,y,0,h*.74,.22,.069,'82944e',a)
            beam((x,y,0),(x+.08,y,h),.022,.023,'849452',0)
            if n==189:bulb(x+.08,y,h*.88,.043,.21,'885f42')
            else:
                for k in range(4):leaves(x+.08,y,h,a*.008+.09,.14,.085,['96779e','a184a9'][k%2],a+k*TAU/4)

def objects(n):
    if n==194:
        for j in range(9):
            a=TAU*j/9;h=1.48 if j==2 else .38+.35*(j%3)
            stone(1.39*cos(a),1.39*sin(a),0,.22,.25,h,'aa9981',7)
        stone(0,0,.01,.19,.16,1.72,'bfa98b',6)
        for j in range(8):box(.1+j*.16,0,.045,.11,.19,.085,'c4b496')
    elif n==195:
        for x in (-.99,.99):
            for y in (-.43,.43):timber((x,y,0),(x,0,1.47),.13,.14,[.82])
        timber((-1.13,0,1.47),(1.13,0,1.47),.14,.16)
        for x in (-.65,.65):beam((x,0,1.43),(x,0,.79),.046,.05,'bc9c61')
        beam((-.89,0,.78),(.89,0,.78),.52,.51,'aa7850',.11);box(0,-.265,.82,1.24,.015,.082,'513e31')
    elif n==196:
        stone(0,0,0,.33,.32,1.49,'a18368',7)
        for k in range(9):bulb(.13*sin(k*.8),-.21, .33+.10*k,.061,.082,'e0cfaa')
        timber((-.46,.06,.13),(.22,.06,1.87),.091,.094,[.73,.88])
    elif n==197:
        for x in (-.33,.33):
            beam((x,-.60,.36),(x,.60,.36),.47,.55,'9a7750',.092)
            for y in (-.39,.39):box(x,y,.36,.50,.081,.59,'be9d67')
            box(x,-.61,.35,.19,.03,.11,'504538')
    elif n==198:
        for x in (-.67,.67):timber((x,0,0),(x,0,1.31),.083,.08,[.9])
        timber((-.78,0,1.23),(.78,0,1.23),.078,.08)
        for j in range(7):
            x=-.51+j*.17
            for k in range(5+j%3):bulb(x,.01,1.16-k*.089,.052,.078,['dccda5','ce9376'][j%2])
    elif n==199:
        for x in (-.54,.54):box(x,0,.17,.15,.61,.33,'837255')
        box(0,0,.31,1.62,.54,.10,'ae855c')
        for y in (-.26,.26):box(0,y,.44,1.64,.09,.23,'976f4a')
        for i in range(18):bulb(-.62+(i%7)*.18,(i%3-1)*.09,.37,.054,.08,'a18354')
    else:
        for k in range(13):box(-.75+k*.122,0,.032,.115,1.02,.055,['c2a368','bca06a'][k%2])
        for x,y,r in [(-.43,-.19,.18),(.03,-.23,.16),(.42,.1,.21),(-.32,.23,.16)]:
            pot(x,y,.056,r,.25,'a56e50')
            for k in range(9):bulb(x+.095*cos(k*2.4),y+.09*sin(k*2.4),.261,.041,.064,'d3b870')

def generate():
    names=['torso','left arm','right arm','left leg','right leg','head']
    for item in json.loads((ROOT/'source/designs.json').read_text()):
        n=item['number']
        if n<178:continue
        bpy.ops.wm.read_factory_settings(use_empty=True);art.parts.clear();random.seed(9021+n)
        section(item['kind'])
        (buildings if n<182 else transport if n<185 else people if n<189 else plants if n<194 else objects)(n)
        obs=art.prep_mesh()
        for o in obs:
            if 185<=n<=188:
                a=o.data.attributes.new('_REGION','FLOAT','POINT');a.data.foreach_set('value',[names.index(o.name.split(' • ')[1])]*len(a.data))
            o.select_set(True)
        bpy.context.view_layer.objects.active=obs[0];stem=f"{n:03d}-{item['kind']}"
        bpy.context.preferences.filepaths.save_version=0
        bpy.ops.wm.save_as_mainfile(filepath=str(ROOT/'models'/(stem+'.blend')),compress=True)
        if len(obs)>1:bpy.ops.object.join()
        ob=bpy.context.view_layer.objects.active;ob.name=ob.data.name=stem
        bpy.ops.export_scene.gltf(filepath=str(ROOT/'models'/(stem+'.glb')),use_selection=True,export_attributes=True,export_texcoords=False)
if __name__=='__main__':generate()
