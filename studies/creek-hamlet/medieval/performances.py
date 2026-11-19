"""Sixteen small animated work studies. Transforms are relative to the registered tool or limb pivot."""
import json
from daily import *

def mesh(w,parent,name,pivot=(0,0,0)):
    ob=w.build(name,pivot);ob.parent=parent
    return ob

def beat(t,x=0,y=0,z=0,rx=0,ry=0,rz=0,size=1):
    return [t,x,y,z,rx,ry,rz,size]

def animate(ob,keys,seconds=8):
    # Store the same curve in the editable scene and in extras for the town's shared clock.
    ob['studyBeats']=json.dumps(keys,separators=(',',':'));ob['studySeconds']=seconds
    origin=ob.location.copy();angles=ob.rotation_euler.copy();scale=ob.scale.copy()
    for t,x,y,z,rx,ry,rz,size in keys:
        frame=1+round(t*seconds*24)
        ob.location=origin+Vector((x,y,z))
        ob.rotation_euler=(angles.x+rx,angles.y+ry,angles.z+rz)
        ob.scale=scale*size
        for channel in ('location','rotation_euler','scale'):ob.keyframe_insert(data_path=channel,frame=frame)
    ob.location=origin;ob.rotation_euler=angles;ob.scale=scale

def torso(w,parent,k,x=0,y=0,z=0,hands=None,angle=0,scale=1):
    actor=bpy.data.objects.new('worker-'+str(k),None);bpy.context.scene.collection.objects.link(actor)
    actor.parent=parent;actor.location=(x,y,z);actor.rotation_euler.z=angle;actor.scale=(scale,)*3
    body(w,k,lean=.09,stride=.063,arms=False);mesh(w,actor,'apron and boots')
    skin='c89976';sleeve=LIVERY[(k-59)%12][1]
    for j,(hx,hy,hz) in enumerate(hands or GRIPS[(k-59)%12]):
        side=(-1,1)[j];sh=(side*.211,-.075,1.27);el=(side*.28,hy*.43,(hz+1.04)*.50)
        cloth_tube(w,sh,el,.080,.069,sleeve);oval(w,el,(.070,.064,.065),sleeve,10)
        cloth_tube(w,el,(hx,hy,hz),.063,.044,sleeve);oval(w,(hx,hy,hz),(.052,.058,.059),skin,10)
    return actor

def working_arms(w,actor,keys,seconds=8):
    arms=mesh(w,actor,'Hands and implement',(0,-.075,1.27));animate(arms,keys,seconds)
    return arms

def furnace(w):
    arch(w,0,0,.40,.59,.26,.48,1.46,1.09,.16)
    box(w,0,0,.22,1.65,1.25,.44,STONE)
    loft(w,[(0,0,1.44,.86,.77),(0,0,1.74,.65,.61),(0,0,1.88,.31,.30)],BRICK[1],20)
    box(w,0,.40,.83,1.14,.09,.61,'854b32')

def compose(w,i,root):
    if i==95:
        table(w,0,-.29,1.43,.90,.46)
        loft(w,[(0,-.29,.53,.49,.46),(0,-.29,.75,.49,.46)],STONE[0],22)
        loft(w,[(0,-.29,.74,.15,.15),(0,-.29,1.06,.41,.41)],OAK[2],4,phase=math.pi/4)
        mesh(w,root,'Millstone and hopper')
        actor=torso(w,root,60,0,.38,hands=[(-.17,-.36,1.14),(.19,-.33,1.28)])
        sack(w,0,-.36,1.06,(.23,.185,.42))
        working_arms(w,actor,[beat(0),beat(.25,rx=-.22),beat(.62,rx=1.18),beat(.8,rx=.92),beat(1)])
        for j in range(16):
            a=j*2.4;oval(w,(.07*math.cos(a),-.22+.065*math.sin(a),1.03+.022*j),(.027,.024,.034),'c5a257',7)
        grain=mesh(w,root,'Falling grain',(0,-.22,1.06));animate(grain,[beat(0,size=.001),beat(.3,size=.001),beat(.40),beat(.67,z=-.13),beat(.73,size=.001),beat(1,size=.001)])
        sack(w,.75,-.18,0,(.25,.22,.56));bag=mesh(w,root,'Flour sack',(.75,-.18,0));animate(bag,[beat(0,size=.02),beat(.52,size=.02),beat(.89),beat(1)])
    elif i==96:
        table(w,1.29,-.44,1.3,.68,.68);mesh(w,root,'Receiving bench')
        actor=torso(w,root,60,-.94,0,hands=[(-.20,-.35,.86),(.20,-.35,.86)],angle=math.pi/2)
        mesh(w,actor,'Grip')
        with placed(w,0,-.92,angle=-math.pi/2):handcart(w,False,True)
        mesh(w,actor,'Two wheel flour cart')
        animate(actor,[beat(0),beat(.34,x=.87),beat(.69,x=.87),beat(1)])
        sack(w,0,-.87,.56,(.28,.24,.45));bag=mesh(w,actor,'Flour delivery',(0,-.87,.56))
        animate(bag,[beat(0),beat(.36),beat(.61,y=-.56,z=.19),beat(.70,y=-.56,z=.19),beat(1,y=-1.43,z=.19)])
    elif i==97:
        with placed(w,0,-1.21,angle=math.pi):furnace(w)
        table(w,1.08,-.2,.70,.7,.80);mesh(w,root,'Oven and cooling stand')
        actor=torso(w,root,60,0,.55,hands=[(-.20,-.23,.94),(.09,-.47,.97)])
        rod(w,(-.29,-.12,.92),(.14,-1.55,.98),.035,OAK[1]);oval(w,(.14,-1.58,.99),(.25,.28,.033),OAK[2],12)
        working_arms(w,actor,[beat(0),beat(.38,y=-.51,rx=.09),beat(.50,y=-.51,rx=.09),beat(.74),beat(1)])
        oval(w,(.14,-1.02,1.06),(.18,.17,.107),'dbbb85',12)
        loaf=mesh(w,root,'Dough on peel',(.14,-1.02,1.06));animate(loaf,[beat(0),beat(.38,y=-.51),beat(.50,y=-.51),beat(.51,y=-.51,size=.001),beat(1,size=.001)])
        oval(w,(1.09,-.22,.92),(.20,.18,.11),'bd8750',12);loaf=mesh(w,root,'Baked loaf',(1.09,-.22,.92));animate(loaf,[beat(0,size=.001),beat(.72,size=.001),beat(.86),beat(1)])
    elif i==98:
        bowl(w,0,-.61,0,.55,.80,OAK[2]);loft(w,[(0,-.61,.70,.46,.46),(0,-.61,.71,.46,.46)],'495a56',20)
        mesh(w,root,'Woad vat')
        actor=torso(w,root,59,0,.16,hands=[(-.22,-.34,.92),(.22,-.34,.92)])
        for x in (-.22,.22):rod(w,(x,-.34,.92),(x,-.64,.74),.026,OAK[1])
        arms=working_arms(w,actor,[beat(0),beat(.14),beat(.52,rx=-.98),beat(.78,rx=-.98),beat(1)])
        for tone,offset,keys in [
            ('62705c',0,[beat(0),beat(.42),beat(.48,size=.001),beat(1,size=.001)]),
            (BLUE,-.004,[beat(0,size=.001),beat(.42,size=.001),beat(.48),beat(1)])]:
            top=(-.22,-.63+offset,.74);cloth(w,*top,.44,.39,tone)
            sheet=mesh(w,arms,'Lifted cloth',top);sheet.location-=Vector((0,-.075,1.27))
            animate(sheet,keys)
    elif i in (99,100):
        frame(w,0,-.58,2.55,1.62);table(w,0,-1.14,1.80,.55,.78) if i==100 else None
        mesh(w,root,'Tenter frame')
        if i==99:
            for x,turn in [(-1.17,.95),(1.17,-.95)]:
                actor=torso(w,root,59,x,-.10,angle=turn,hands=[(-.18,-.35,1.19),(.19,-.36,1.35)])
                working_arms(w,actor,[beat(0,rx=.22),beat(.45,rx=-.30),beat(.68,rx=-.30),beat(1,rx=.22)])
        else:
            actor=torso(w,root,67,.28,-1.75,angle=math.pi,hands=[(-.2,-.36,.89),(.21,-.36,.90)])
            working_arms(w,actor,[beat(0),beat(.39,rx=.22),beat(.62,rx=-.30),beat(.79,rx=.17),beat(1)])
        for j in range(8):
            x=-1.15+j*.287;cloth(w,x,-.61,1.48,.289,.99,'5d7e92' if i==100 else BLUE)
            strip=mesh(w,root,'Cloth panel '+str(j),(x,-.61,1.48))
            t=.10+.062*j
            active,blank=(.001,1) if i==99 else (1,.001)
            animate(strip,[beat(0,size=active),beat(t,size=active),beat(t+.09,size=blank),beat(1,size=blank)])
        if i==100:
            rod(w,(-.52,-1.15,.89),(.62,-1.15,.89),.12,BLUE,n=16)
            roll=mesh(w,root,'Finished roll',(0,-1.15,.89));animate(roll,[beat(0,size=.01),beat(.22,size=.14),beat(.83),beat(1)])
    elif i in (101,102,103):
        pier(w,2.3,1.2)
        for x in (-.83,.83):rod(w,(x,.46,.59),(x,.46,1.02),.078,OAK[0])
        box(w,0,-1.82,.43,2.35,.48,.20,OAK[1]);mesh(w,root,'Landing and gunwale')
        plank_floor(w,0,-1.11,.56,1.15,1.13)
        board=mesh(w,root,'Landing plank',(0,-.57,.56))
        animate(board,[beat(0,rx=-1.23 if i==101 else 0),beat(.62,rx=-1.23 if i==101 else 0),beat(.83),beat(1,rx=-1.18 if i==103 else 0)])
        if i==101:
            actor=torso(w,root,62,.69,-.10,.58,hands=[(-.21,-.3,.86),(.17,-.32,.83)])
            bend(w,[(-.21,-.30,.86),(-.09,-.41,.62),(.22,-.37,.65),(.17,-.32,.83)],.025,FLAX)
            working_arms(w,actor,[beat(0),beat(.26,z=-.10),beat(.55,rx=.29),beat(.8),beat(1)])
        else:
            people=[(-.26,0,.93),(.27,.28,.71)] if i==102 else [(0,0,1)]
            for index,(x,delay,sc) in enumerate(people):
                y=-1.75 if i==102 else .37
                actor=torso(w,root,66 if index==0 else 64,x,y,.59,angle=math.pi if i==102 else 0,scale=sc)
                if i==103:basket(w,.22,-.28,.57,.16,.28)
                mesh(w,actor,'Travelling clothes')
                delta=2.17 if i==102 else -2.15
                animate(actor,[beat(0),beat(.06+delay),beat(.39+delay,y=delta*.59,z=.027),beat(.60+delay,y=delta),beat(1,y=delta)])
    else:
        other_task(w,i,root)

def other_task(w,i,root):
    if i==104:
        table(w,0,-.47,1.24,.65,.78);box(w,.27,-.51,.855,.28,.25,.037,FLAX)
        box(w,-.04,-.49,.862,.18,.032,.036,OAK[2]);mesh(w,root,'Toll desk and matching tally')
        actor=torso(w,root,61,hands=[(-.14,-.34,.91),(.16,-.33,1.02)])
        rod(w,(-.14,-.34,.91),(-.04,-.42,.91),.018,OAK[1])
        rod(w,(.16,-.33,1.02),(.07,-.39,.92),.012,FLAX)
        working_arms(w,actor,[beat(0),beat(.29,y=-.06,z=-.048),beat(.51,y=-.06,z=-.048),beat(.68,rz=.25),beat(1)])
    elif i==105:
        table(w,0,-.65,1.55,.70,.72);basket(w,.53,-.68,.78,.19,.24);mesh(w,root,'Produce counter')
        actor=torso(w,root,68,hands=[(-.18,-.39,1.38),(.23,-.37,1.02)])
        rod(w,(-.18,-.39,1.38),(-.18,-.39,1.26),.014,IRON)
        working_arms(w,actor,[beat(0),beat(.3,rx=-.05),beat(.53,rx=.042),beat(.70),beat(1)])
        with placed(w,-.18,-.40,1.26,scale=.70):balance(w,0,0,0,.86);oval(w,(-.4,0,-.36),(.11,.096,.105),'ab9172',10)
        beam=mesh(w,root,'Loaded balance',(-.18,-.40,1.26));animate(beam,[beat(0,ry=-.18),beat(.31,ry=.22),beat(.53,ry=-.11),beat(.72),beat(1)])
    elif i==106:
        with placed(w,.44,0,scale=.86):cob(w)
        mesh(w,root,'Pack horse')
        with placed(w,-2.13,-.08,scale=.74):fixture(w,38)
        mesh(w,root,'Trough')
        actor=torso(w,root,64,-1.77,.41,angle=.41,hands=[(-.16,-.32,.89),(.15,-.34,1.01)])
        bowl(w,.02,-.34,.68,.18,.27,OAK[2]);working_arms(w,actor,[beat(0),beat(.28,z=.19),beat(.51,rx=.55,z=.19),beat(.78,z=.19),beat(1)])
    elif i==107:
        frame(w,0,-.55,1.80,1.40);net(w,-.82,-.58,.36,1.62,.98);basket(w,.96,-.16,0,.21,.27)
        mesh(w,root,'Hung fishing net')
        actor=torso(w,root,70,hands=[(-.19,-.46,.98),(.12,-.43,1.02)])
        rod(w,(.12,-.43,1.02),(-.024,-.54,1.01),.022,FLAX)
        bend(w,[(-.02,-.53,1.02),(.04,-.42,.83),(-.19,-.46,.98)],.008,FLAX,5)
        working_arms(w,actor,[beat(0),beat(.27,y=-.11,rz=.13),beat(.48,y=.05,rz=-.18),beat(.69,y=-.08,rz=.17),beat(1)])
    elif i==108:
        barrel(w,0,-.55,0,.35,.80);mesh(w,root,'Barrel staves')
        actor=torso(w,root,63,hands=[(-.20,-.34,.88),(.21,-.35,1.11)])
        rod(w,(.21,-.35,1.11),(.10,-.54,1.19),.028,OAK);box(w,.10,-.54,1.19,.20,.10,.12,OAK[2])
        working_arms(w,actor,[beat(0),beat(.19,rx=-.44),beat(.27,rx=.44),beat(.46,rx=-.37),beat(.54,rx=.44),beat(.74,rx=-.30),beat(.82,rx=.44),beat(1)])
    elif i==109:
        table(w,0,-.53,1.42,.70,.74);pot(w,.05,-.45,.80,.18,.34,'957353');barrel(w,-.97,-.42,0,.37,.86)
        mesh(w,root,'Jug and cider cask')
        actor=torso(w,root,63,hands=[(-.15,-.33,1.10),(.18,-.35,1.24)])
        rod(w,(.18,-.35,1.24),(.07,-.43,1.32),.027,OAK);box(w,.07,-.43,1.32,.17,.13,.12,OAK[2])
        working_arms(w,actor,[beat(0),beat(.29,rx=-.21),beat(.40,rx=.30),beat(.63,rx=.14),beat(1)])
        loft(w,[(.05,-.45,1.19,.052,.052),(.05,-.45,1.27,.060,.060)],'b99867',12)
        cork=mesh(w,root,'Cork',(.05,-.45,1.19));animate(cork,[beat(0,z=.07),beat(.32,z=.07),beat(.43,z=-.05),beat(1,z=-.05)])
    elif i==110:
        box(w,.40,-.69,1.08,.13,.14,2.16,OAK[0]);rod(w,(.4,-.69,2.05),(.03,-.69,2.05),.045,IRON)
        lantern(w,.03,-.69,1.78);mesh(w,root,'Horn lantern')
        actor=torso(w,root,68,hands=[(-.14,-.31,1.01),(.13,-.40,1.51)])
        rod(w,(.13,-.40,1.51),(.05,-.61,1.68),.019,OAK)
        working_arms(w,actor,[beat(0,rx=.42),beat(.46,rx=-.15),beat(.64,rx=-.15),beat(1,rx=.42)])
        oval(w,(.03,-.805,1.79),(.071,.016,.113),'ffd479',12)
        flame=mesh(w,root,'Lamp glow',(.03,-.805,1.79));animate(flame,[beat(0,size=.001),beat(.45,size=.001),beat(.54,size=.72),beat(.62,size=1.07),beat(.70),beat(1)])
