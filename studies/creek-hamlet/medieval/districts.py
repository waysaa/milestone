"""Register the workshops around the original plaza, bridge and river crossing."""
from daily import *
from riverfront import bank

# Blender ground coordinates. Positive Y is inland, ahead of the street fronts.
SITES={
 11:(-16.4,.4),12:(12.3,15.1),13:(.50,14.5),14:(-8.3,15.3),15:(-16.4,27.8),16:(-5.6,26.8),
 17:(40.4,2.5),18:(2.6,27.3),19:(-28.7,12.1),20:(-29.6,-.4),21:(30,3.1),22:(18.8,26.3),
 23:(19.3,2.8),24:(-18.8,16.9),25:(-27.4,23.4),26:(42,28),27:(30.8,25.5),28:(-40,0),
 29:(-21,-22.1),30:(20.9,13.6),31:(49,-.1),32:(48.8,12.9),33:(31.1,15.5),34:(9.1,27),
 35:(-18.9,6.0),36:(-5.9,38.2),37:(-39.8,14.5),
 38:(-33.1,4.39),39:(3.57,10.92),40:(2.5,20.3),41:(40.2,-1.41),42:(-3.19,10.58),
 43:(-17.0,13.32),44:(-6,-14.11),45:(3.6,13.02),46:(31.35,11.62),
 47:(-19,-16.6),48:(-20.7,-17.36),49:(24,-7.65,-.36),50:(-13.4,10.24),51:(33.8,7.04),
 52:(46.0,18.51),53:(4.4,16.64),54:(36.3,-14.0,-.39),55:(43.2,-7.44,-.46),
 56:(-34.14,8.0),57:(49.9,7.84),58:(17.18,6.47),
 59:(27.7,0.17),60:(-37.8,3.4),61:(-15.5,-1.95),62:(24.58,-4.72,.60),63:(19.7,.06),
 64:(7.5,24.56),65:(42.4,25.17),66:(-14.62,25.0),67:(1.47,24.65),68:(-.32,10.15),
 69:(5.4,-21.5),70:(46.2,7.84),
 71:(-31.6,-18.4),72:(-45.9,4.5),73:(19,31.2),74:(28.85,9.4),75:(33.7,28.67),
 76:(4.1,-24.3),77:(4.4,33.8),78:(-11.6,37.4),79:(-25.6,-23.2),80:(-38.3,32.3),
 81:(29.66,-4.88,-.16),82:(34.15,-13.56,-.39),
 83:(-8.7,-18.59),84:(-39.4,6.10),85:(-2.0,8.94),86:(39.2,14.85),
 87:(24,-5.18),88:(8.30,9.44),89:(39,-4.83,-.40),90:(48.6,22.40),
 91:(-15,38),92:(12.3,-22.6),93:(47.5,-20.7),94:(-37.5,24.7),
 95:(-39.88,3.95,.07),96:(-2.27,8.35,.075),97:(-3.0,1.95,.06),
 98:(31.99,1.9,.05),99:(41.16,11.3,.065),100:(41.0,15.65,.065),
 101:(24,-5.56,0),102:(24,-5.56,0),103:(24,-5.56,0),
 104:(-5.06,-16.29,.07),105:(9.18,9.23,.08),106:(-42.15,27.03,.055),
 107:(46.97,-22.0,.065),108:(21.55,1.58,.055),109:(31.52,21.96,.055),110:(2.3,9.02,.06)
}
ANGLES={11:-.06,13:.04,15:.12,17:.12,18:-.07,19:.09,24:-.11,25:.11,26:-.12,29:.07,32:.04,
        34:-.06,35:.09,36:-.09,48:.17,50:1.3,51:-.32,52:.11,54:.13,55:.03,56:.31,58:-.38,
        64:-.58,67:.41,68:-.2,69:.36,70:.91,86:math.pi/2,99:math.pi/2,100:math.pi/2,97:.82,106:-.68,108:.62}
DISTRICTS=[
 ('core','老城与城门',[1,2,3,4,5,11,13]),('guilds','广场与行会街',[12,13,14,39,42,88]),
 ('mill','上游磨坊',[20,28,60,84,95]),('dye','下游染织街',[21,22,23,33,98]),
 ('chapel','礼拜堂与药圃',[15,16,18,36,91]),('yards','客栈与马车院',[19,24,25,37,94]),
 ('orchard','果园与压榨院',[69,76,92]),('tenters','染坊与绷晒地',[21,86,98,99,100]),('harbour','客渡与外港',[49,54,55,87,89]),
 ('shipyard','造船与修网',[31,32,57,90]),('grain','城外接粮处',[29,47,48,83])]
def channel(x):
    t=min(1,max(0,(abs(x)-14)/18));t=t*t*(3-2*t)
    upper=bank(x)+t*(1.1*math.sin(x*.19))
    return upper,upper-4.95-t*(7.1 if x>0 else 3.0)

def road(w,points,width,height,col='c6b79a',setts=False):
    # Offset a Catmull-Rom centreline along its normal, retaining a narrow verge.
    samples=[]
    for j,(a,b) in enumerate(zip(points,points[1:])):
        p=Vector(points[max(0,j-1)]);q=Vector(a);r=Vector(b);s=Vector(points[min(len(points)-1,j+2)])
        n=max(2,round((r-q).length/1.15))
        for k in range(n):
            t=k/n;samples.append(.5*(2*q+(-p+r)*t+(2*p-5*q+4*r-s)*t*t+(-p+3*q-3*r+s)*t**3))
    samples.append(Vector(points[-1]));edges=[]
    for j,p in enumerate(samples):
        d=(samples[min(j+1,len(samples)-1)]-samples[max(0,j-1)]).normalized()
        side=Vector((-d.y,d.x));edges.append([p+side*width*.5*u for u in (-1,1)])
    for j,(a,b) in enumerate(zip(edges,edges[1:])):
        w.mesh([(*q,height) for q in [a[0],b[0],b[1],a[1]]],[(0,1,2,3)],col)
        if setts:
            # Five courses follow the street bends. The paler edge stones and
            # staggered joints distinguish a cart street from gravel alleys.
            for lane in range(5):
                for k in range(3):
                    start=max(0,(k-.5*(lane%2))/2)+.017
                    end=min(1,(k+1-.5*(lane%2))/2)-.017
                    if end<=start:continue
                    us=(lane+.032)/5;vs=(lane+.968)/5
                    vertices=[]
                    for t,f in ((start,us),(end,us),(end,vs),(start,vs)):
                        p=a[0].lerp(b[0],t).lerp(a[1].lerp(b[1],t),f)
                        vertices.append((*p,height+.018))
                    tint=(['b4a48c','c1af94','b8aa95'] if lane in (0,4) else ['a79989','aa9c86','b0a18c'])[(lane+j+k)%3]
                    w.mesh(vertices,[(0,1,2,3)],tint)
            continue
        if j%2==0:
            p=samples[j];x,y=p;z=height+.0015
            w.mesh([(x-.20,y,z),(x+.16,y-.044,z),(x+.29,y+.02,z),(x-.14,y+.044,z)],[(0,1,2,3)],'bdae90')

def landscape(w):
    def outside(x):return (-30.9+1.03*math.sin(x*.11),43.5+1.00*math.cos(x*.13))
    xs=[-50+j*.5 for j in range(213)]
    for x,xx in zip(xs,xs[1:]):
        inside=-14<=x and xx<=14
        def bands(x):
            a,b=outside(x);north,south=channel(x)
            return [(a,-13.4),(9.1,b)] if inside else [(a,south),(north,b)]
        for (y0,y1),(v0,v1) in zip(bands(x),bands(xx)):
            strips=max(1,round((y1-y0)/2.4))
            for strip in range(strips):
                a=strip/strips;b=(strip+1)/strips
                w.mesh([(x,y0+(y1-y0)*a,0),(xx,v0+(v1-v0)*a,0),(xx,v0+(v1-v0)*b,0),(x,y0+(y1-y0)*b,0)],[(0,1,2,3)],'9ba477')
            for y,v in [(y0,v0),(y1,v1)]:
                w.mesh([(x,y,.0),(xx,v,.0),(xx,v,-.25),(x,y,-.25)],[(0,1,2,3)],'8f9e69')
                w.mesh([(x,y,-.25),(xx,v,-.25),(xx,v,-.85),(x,y,-.85)],[(0,1,2,3)],'b49b70')
        if not inside:
            n,s=channel(x);nn,ss=channel(xx)
            w.mesh([(x,s-.018,-.38),(xx,ss-.018,-.38),(xx,nn+.018,-.38),(x,n+.018,-.38)],[(0,1,2,3)],'589b9a')
            for j in range(6):
                y=rng.uniform(s+.10,n-.10);u=rng.uniform(x,xx);r=rng.uniform(.12,.55)
                w.mesh([(u-r,y,-.368),(u,y-.027,-.368),(u+r,y+.017,-.368),(u,y+.038,-.368)],[(0,1,2,3)],rng.choice(['73aba7','81b2aa','649e9a']))
    for x in (xs[0],xs[-1]):
        a,b=outside(x);north,south=channel(x)
        for lo,hi in [(a,south),(north,b)]:
            w.mesh([(x,lo,0),(x,hi,0),(x,hi,-.85),(x,lo,-.85)],[(0,1,2,3)],'b49b70')
    routes=[
     ([(-49,6),(-41,6),(-33,5),(-27,5.1),(-23.1,5.0),(-22.9,9.2),(-14,9.7),(-7.7,9.5),(-7.73,5)],2.7),
     ([(-34,5.3),(-34,9),(-33.8,15),(-31.8,18.9),(-26,18.7),(-19,12.2),(-9.7,10),(-3,10.7),(4,10.3),(9.2,10.9),(17,9.4),(25,8.4),(33,8.3),(39,7.7),(53,6.5)],2.7),
     ([(-19,12),(-13.8,17),(-12.9,22.7),(-8,21.4),(0,22.1),(8,22.6),(17,21.4),(23.9,20.2),(31.7,20.7),(40,22.2)],2.3),
     ([(-34.3,17.4),(-33,23.1),(-29.4,28.6),(-20,32.2),(-12,32.8),(-4.5,33.5),(3,32),(15,31.7),(27,31.1),(39,34)],1.7),
     ([(5.4,10.1),(5.1,16.9),(5.2,21),(5.7,24.2)],1.5),
     ([(25.8,-3.6),(25.5,1),(24.8,7.3),(25.5,12),(25.1,19.5),(24,29.4)],2.3),
     ([(-48,-17.7),(-35,-18.1),(-22,-17.7),(-15.5,-17.5),(-8,-18.1),(-7.73,-13.2)],2.6),
     ([(-7.8,-16.2),(-1,-17.4),(11,-17.5),(19,-19.4),(26,-17.7),(38,-18.5),(50,-16.9)],1.9),
     ([(33,8.1),(36,5),(35.2,-1.7),(29,-2.0),(24,-3.7),(19,-1.2),(14,-2.0),(9,-2.3)],1.72),
     ([(-13,23),(-14.8,29.8),(-12,33),(-10.2,37),(-6.8,36)],1.48)]
    for index,(pts,width) in enumerate(routes):
        road(w,pts,width,.028+index*.008,'938776' if index in (0,1,2,6) else 'c6b79a',setts=index in (0,1,2,6))
    # Heads of the two leats meet the north bank and feed the outboard wheels.
    for x in (-37.1,-26.7):
        w.mesh([(x-.48,-5.9,.017),(x+.48,-5.9,.017),(x+.48,2.5,.017),(x-.48,2.5,.017)],[(0,1,2,3)],'6d9e98')
        for side in (-1,1):box(w,x+side*.5,-1.67,.075,.14,8.38,.15,STONE[0])
    # Cultivated strips follow the towpath on the foreground bank.
    for x,y,dx,dy in [(-35,-23,11,5.5),(-26.9,-23.5,3.6,4),(20.4,33.8,5.8,3.5),(34.6,30.4,3,2.1)]:
        box(w,x,y,.032,dx,dy,.068,'938455')
        for j in range(round(dy/.41)):box(w,x,y-dy/2+.25+j*.40,.079,dx-.2,.11,.065,'b19c63')
    for j in range(240):
        x=rng.uniform(-49,55)
        if -14<x<14:continue
        upper,lower=channel(x);y=(lower-.14 if j%2 else upper+.14)+rng.uniform(-.12,.12)
        if abs(x-24)<4 or abs(x-39)<3:continue
        for k in range(5):
            a=k*2.4;leaf(w,x,y,-.05,a,.20,.035,rng.uniform(.21,.47),['879450','95a366'])

def integrate(w,here):
    with bpy.data.libraries.load(str(here/'catalog-source.blend'),link=False) as (source,dest):
        studio={'Portfolio camera','Studio ground','Late morning sun','Cool reflected light'}
        dest.objects=[n for n in source.objects if n not in studio]
    for ob in dest.objects:
        bpy.context.scene.collection.objects.link(ob);ob.hide_render=False
    roots={int(o['assetId']):o for o in dest.objects if 'assetId' in o}
    if set(roots)!=set(SITES):raise ValueError('Placement and asset library IDs differ')
    for i,root in roots.items():
        p=SITES[i];root.location=(*p,0) if len(p)==2 else p
        root.rotation_euler.z=ANGLES.get(i,0)
        for child in root.children_recursive:
            if child.type=='MESH':
                child.data.materials.clear();child.data.materials.append(w.material)
        if i in (101,102,103):
            for ch in root.children:
                if ch.name.startswith('Landing and gunwale') or (i!=101 and ch.name.startswith('Landing plank')):
                    ch['hideAtSite']=True;ch.hide_render=True
    landscape(w);extras=[w.build('Outer riverbanks and districts',ambient=False)]
    # Seeded orchard, coppice and crop rows use linked meshes from the local flora.
    from vales import orchard_crown
    orchard_crown(w,'apple');orchard=w.build('Orchard apple form')
    apple_mesh=orchard.data;bpy.data.objects.remove(orchard,do_unlink=True)
    def group(index,x,y,scale,angle):
        template=next(c for c in roots[index].children_recursive if c.type=='MESH')
        ob=bpy.data.objects.new('Planting '+str(index),apple_mesh if index==76 else template.data);bpy.context.scene.collection.objects.link(ob)
        ob.location=(x,y,.045 if index not in (81,82) else -.31);ob.scale=(scale,)*3;ob.rotation_euler.z=angle;extras.append(ob)
    for index,points in [
       (76,[(1.7,-28.4),(3,-29.6),(8,-28.1),(11.3,-28),(17,-26.7),(20.6,-23.8)]),
       (71,[(-43,-15.8),(-28,-15.8),(-14,-12.3),(-.3,-30.8),(20.5,-12.8),(28,-19.8),(52,-16.9)]),
       (72,[(-48,2),(-47,21),(-38,34),(-31,35),(-20,39),(8,39),(13,37),(24,37),(34,39),(47,36),(53,28)]),
       (80,[(-43,30),(-35,38),(-28,39),(-23,36),(1,38),(20,38),(41,39),(49,30),(52,19)]),
       (77,[(-2,34.9),(1,34),(6.9,33.8),(8.9,33.6),(-12,35),(-18,34.9)]),
       (81,[(x,channel(x)[0]+.04) for x in (-39,-33,-23,31,33,44,46,51)]),
       (82,[(x,channel(x)[1]+.73) for x in (30,31.7,36.3,49.8)]),
       (75,[(32.6,31),(34.1,31),(35.3,29.6)]),
       (74,[(x,y) for x in (28,29,30) for y in (8.9,9.6)]),
       (73,[(x,y) for x in (17.7,19,20.3,21.6,22.9) for y in (32.8,33.6,34.4)]),
       (79,[(x,y) for x in range(-39,-29) for y in (-24.9,-24,-23.1,-22.2,-21.3)])]:
        for x,y in points:group(index,x,y,rng.uniform(.79,1.04),rng.uniform(0,TAU))
    # The narrow barrow and its carter share the same turn centre and bridge profile.
    def walker(parent,k,name,hands,lean):
        body(w,k,hands=hands,lean=lean,part='upper')
        torso=w.build(name);torso.parent=parent;torso.rotation_euler.z=-math.pi/2
        height=LIVERY[k-59][5]/1.70
        for side in (-1,1):
            body(w,k,part=side)
            hip=(side*.112*LIVERY[k-59][4]*height,0,.79*height)
            leg=w.build('Walking leg',hip);leg.parent=torso;leg['strideSide']=side
        return torso
    pusher=walker(roots[47],60,'Barrow carter',[(-.28,-.36,.76),(.28,-.36,.76)],.16)
    pusher.location.x=1.28;pusher['siteOnly']=True
    runner=bpy.data.objects.new('Cloth courier',None);bpy.context.scene.collection.objects.link(runner)
    runner['carriesCloth']=True;runner.location=(33.9,0,.05)
    courier=walker(runner,70,'Cloth carrier',[(-.2,-.36,1.02),(.19,-.36,1.03)],.04)
    rod(w,(-.34,-.36,1.07),(.34,-.36,1.07),.14,BLUE,n=16)
    w.build('Carried bolt').parent=courier;extras.append(runner)
    # Second landing on the far bank aligns with the ferry's return stop.
    with placed(w,24,channel(24)[1]+.08):pier(w,5.20,1.62)
    extras.append(w.build('Opposite ferry steps'))
    return roots,extras
