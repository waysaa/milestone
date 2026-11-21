"""Build and photograph the independent river town; run with Blender in background."""
import sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parent))
from studio import *
from townsfolk import portrait_material,person,pack_tailoring
from transport import horse_cart,barge
from street_architecture import wharf_house
args=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
refs=next((Path(a) for a in args if not a.startswith('--')),None)
specs=[
 ('01-town-hall','广场市政厅','建筑与街道',town_hall,(-6,-11,5.7),(.79,4.90,0),0),
 ('02-gatehouse','双塔城门','建筑与街道',gatehouse,(-6,-13,6.1),(-7.73,-2.83,0),0),
 ('03-bakery','街角面包坊','建筑与街道',bakery,(6,-11,4.8),(-5.02,2.79,0),-.13),
 ('04-warehouse','河港吊货仓','建筑与街道',warehouse,(7,-12,5.7),(8.90,.03,0),0),
 ('05-bridge','三孔石拱桥','建筑与街道',bridge,(4,-10,4.5),(-7.73,-7.53,-.36),math.pi/2),
 ('06-baker','面包师','居民',None,(1.1,-10,1.1),(-4.80,.76,.06),.24),
 ('07-porter','河港搬运工','居民',None,(1.0,-10,1.2),(6.62,-3.24,.06),.38),
 ('08-cloth-merchant','布商','居民',None,(-.9,-10,1.2),(.95,1.42,.06),.1),
 ('09-cart','单马货车','交通工具',None,(-5.5,-10,3.9),(-1.3,-1.01,.06),0),
 ('10-barge','浅底河驳','交通工具',None,(-6,-9,5.8),(-37.6,-8.8,-.39),.08)]
assets=[];roots=[];views={}
for i,(key,name,group,maker,direction,place,angle) in enumerate(specs):
    root=empty(key);root['assetId']=i+1;roots.append(root)
    if refs:
        ref=refs/(key+'.png')
        if not ref.is_file():raise FileNotFoundError(ref)
        (HERE/'references').mkdir(exist_ok=True)
        image=bpy.data.images.load(str(ref),check_existing=False);image.filepath_raw=str(HERE/'references'/(key+'.jpg'));image.file_format='JPEG';image.save();bpy.data.images.remove(image)
    if maker:
        maker(w);w.build('fabric-'+key).parent=root
    elif i<8:
        fm=portrait_material(key,refs/(key+'.png') if refs else None,TEXTURES);person(w,i-5,root,fm)
        if refs:pack_tailoring(root,fm,TEXTURES/(key+'-fabric.jpg'))
    elif i==8:horse_cart(w,root)
    else:barge(w,root)
    export(family(root),MODELS/(key+'.glb'))
    bounds=list(points([root]))
    floor.location.z=min(p.z for p in bounds)-.008
    frame=photo(key,bounds,direction,900,760,1.11)
    assets.append(dict(id=i+1,code=key,file=key,name=name,group=group,dir=frame['dir'],frame=frame,reference=(HERE/'references'/(key+'.jpg')).exists(),original=('medieval/references/'+key+'.jpg') if (HERE/'references'/(key+'.jpg')).exists() else None))
    visible(root,False)
from civic import BUILDINGS
from wards import city_fabric
ward_roots=[]
for index,name,maker,site,angle,place,use in BUILDINGS:
    key=f'item-{index}'
    root=empty(key);root['assetId']=index
    maker(w,root)
    export(family(root),MODELS/(key+'.glb'))
    pts=list(points([root]));floor.location.z=min(p.z for p in pts)-.008
    frame=photo(key,pts,(4,-14,6),900,760,1.12)
    assets.append(dict(id=index,code=key,file=key,name=name,group='城市建筑',dir=frame['dir'],frame=frame,
                       scale=f'高 {max(p.z for p in pts)-min(p.z for p in pts):.1f} 米',place=place,use=use,reference=False))
    visible(root,False);ward_roots.append(root)
from borough import make as make_borough,streets,rounds,planting
from borough_sites import RECORDS
from districts import channel
borough_roots=[]
for index,name,category,place,site,yaw in RECORDS:
    key=f'item-{index}'
    root=empty(key);root['assetId']=index;make_borough(w,index,root)
    export(family(root),MODELS/(key+'.glb'))
    pts=list(points([root]));floor.location.z=min(p.z for p in pts)-.008
    frame=photo(key,pts,(4,-14,6),720,608,1.13)
    assets.append(dict(id=index,code=key,file=key,name=name,group=category,dir=frame['dir'],frame=frame,
                       scale=f'高 {max(p.z for p in pts)-min(p.z for p in pts):.1f} 米',place=place,reference=False))
    visible(root,False);borough_roots.append(root)
for root,(index,name,category,place,site,yaw) in zip(borough_roots,RECORDS):
    visible(root,True);x,y=site
    if index in (145,190,191):y=channel(x)[0]+{145:-1.72,190:.08,191:-1.2}[index]
    root.location=(x,y,-.38 if index in (145,191) else .052);root.rotation_euler.z=yaw
    if 148<=index<=161:root['dailyRound']=json.dumps(rounds(index,site,yaw))
for root,record in zip(ward_roots,BUILDINGS):
    visible(root,True);root.location=(*record[3],0);root.rotation_euler.z=record[4]
for root,spec in zip(roots,specs):
    visible(root,True);root.location=spec[5];root.rotation_euler.z=spec[6]
land(w);terrain=w.build('Terraces, water and quay',ambient=False)
extras=[terrain]
for j,(x,y,angle,kind) in enumerate([(-11.55,1.65,.88,0),(-10.85,6.48,.63,1),(6.48,6.38,-.08,2),(10.20,6.65,-.12,1),(12.18,2.72,-1.25,0)]):
    wharf_house(w,j);house=w.build('Street house '+str(j+1));house.location=(x,y,0);house.rotation_euler.z=angle;extras.append(house)
from districts import integrate,DISTRICTS,channel
from quay_market import furniture,people,harbour_life
from vales import countryside,verge
new_roots,extensions=integrate(w,HERE)
from furnishings import placed
from artisans import body
for hull,k,pos in [(roots[9],60,(2.05,0,.67)),(new_roots[54],70,(.98,0,.39))]:
    with placed(w,*pos,angle=math.pi/2,scale=.89):
        body(w,k,lean=.14,hands=[(-.18,-.34,.88),(.18,-.34,.91)])
    steersman=w.build('Ferryman on deck');steersman.parent=hull;steersman['siteOnly']=True
extensions.extend([furniture(w),verge(w,channel),*people(w),*harbour_life(w)])
backdrop=countryside(w,new_roots,channel)
assets.extend(json.loads((HERE/'catalog-frames.json').read_text()))
assets.sort(key=lambda a:a["id"])
world=roots+extras+list(new_roots.values())+extensions+ward_roots+borough_roots+city_fabric(w)+[streets(w)]+planting(borough_roots)
by_id={int(o['assetId']):o for o in roots}|new_roots
def bounds(objects):
    bpy.context.view_layer.update()
    return [mesh.matrix_world@Vector(corner) for ob in objects for mesh in family(ob)
            if mesh.type=='MESH' and not mesh.hide_render for corner in mesh.bound_box]
floor.location.z=-.86
overview=photo('village',bounds(world),(22,-80,67),1700,1100,1.055)
views['village']=dict(name='河港全镇',**overview)
def street_photo(key,name,focus,direction,span):
    # Compose around the street and the sky line, independent of catalog bounds.
    direction=Vector(direction).normalized();right=(-direction).to_track_quat('-Z','Y')@Vector((1,0,0))
    focus=Vector(focus)
    views[key]=dict(name=name,**photo(key,[focus-right*span/2,focus+right*span/2],direction,1536,936,1))
street_photo('city-river','石桥与修院天际线',(0,5.5,10.2),(12,-73,30),100)
street_photo('abbey-church','圣桥修院教堂',(-14.5,56.5,8.7),(16,-29,15),41)
street_photo('linden-garden','菩提园花廊与泉池',(16.6,-33.0,1.50),(-10,-19,12),25)
street_photo('guild-street','从石桥到钟楼',(-10.2,-20.9,4.9),(5,-25,16),31)
street_photo('paper-row','纸匠街与晒纸楼',(-10.5,-34.6,2.65),(5,-26,16),33)
street_photo('abbey-close','修院回廊与药圃',(-1,43.6,2.5),(5,-30,18),40)
street_photo('sailmakers','海事巷与引航灯塔',(66.1,3.5,3.3),(-7,-31,19),34)
street_photo('pear-croft','梨园与蜂场',(-39.5,-35.5,2.3),(7,-25,15),30)
street_photo('clock-square','钟楼广场',(-9.9,-24.9,5.82),(9,-29,18),32.7)
street_photo('outer-quay','踏轮港与商船',(47.6,-6.7,2.86),(-15,-32,17),37)
street_photo('kiln-yard','陶工巷与窑院',(52.2,23.4,2.23),(-18,-12,14),16.2)
street_photo('home-lane','南岸居民街',(34.3,-26.3,2.47),(8,-27,12),23)
street_photo('wheat-fields','西田与风磨',(-38.6,-25.83,3.17),(11,-27,16),31)
street_photo('fish-market','桥头早市',(.70,-6.5,3.49),(9,-36,21),43.5)
street_photo('fish-street','鱼摊与露天食桌',(4.56,-13.27,1.10),(6,-17,9),20)
street_photo('malt-lane','酿坊与织坊',(23.6,22.8,2.4),(12,-23,13),27)
for key,name,ids in DISTRICTS+[
 ('square','市政广场',[1,3,6,8,9]),('gate','城门与石桥',[2,5]),
 ('quay','吊货仓与码头',[4,7])]:
    target=[by_id[i] for i in ids]
    views[key]=dict(name=name,**photo(key,bounds(target),(4,-17,10.4),1150,760,1.09))
world.extend(backdrop)
select([o for ob in world for o in family(ob)])
export(list(bpy.context.selected_objects),HERE/'river-town.glb')
# The editable scene opens at the overview camera.
f=views['city-river'];target=Vector((f['target'][0],-f['target'][2],f['target'][1]))
direction=Vector((f['dir'][0],-f['dir'][2],f['dir'][1])).normalized()
cam.location=target+direction*72;cam.rotation_euler=(-direction).to_track_quat('-Z','Y').to_euler();cam.data.ortho_scale=f['span']
s.render.resolution_x=1700;s.render.resolution_y=1100
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(HERE/'river-town.blend'))
# Bake the weather impact points once, using the terrain and the roofs of this era.
for root in roots[5:]:root.hide_viewport=True
bpy.context.view_layer.update();deps=bpy.context.evaluated_depsgraph_get();rain=[]
for j in range(45):
    for i in range(64):
        x=-53+(i+.35*math.sin(j*17+i))*2.11;y=50-(j+.38*math.cos(i*13+j))*2.09
        hit,loc,*_=s.ray_cast(deps,Vector((x,y,15)),Vector((0,0,-1)))
        if hit and loc.z>-.82:rain.append([round(x,3),round(loc.z+.018,3),round(-y,3)])
decoder=(HERE.parents[2]/'node_modules/three/examples/jsm/libs/draco/gltf/draco_decoder.js').read_text()
(HERE/'scene-data.js').write_text('window.riverTown='+json.dumps(dict(catalog=assets,views=views,sites=rain),ensure_ascii=False)+';window.riverDecoder='+json.dumps(decoder)+';window.riverBinary="'+base64.b64encode((HERE/'river-town.glb').read_bytes()).decode()+'";')
print('River town ready:',len(assets),'assets and',len(views),'views',flush=True)
