"""Technical packing only: preserve generated whole cutouts and smooth alpha.
No repainting, palette conversion, procedural architecture or nearest-neighbour.
Run with system python3 (Pillow installed) from the repository.
"""
from pathlib import Path
from PIL import Image
import hashlib,json,re,shutil
ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/'public/illustrated/medieval';OUT.mkdir(parents=True,exist_ok=True)
GEN=Path('/Users/visa/generated_images');SOURCE=Path('/Users/visa/code/time-review/flat-sources');SOURCE.mkdir(parents=True,exist_ok=True)
sets=[
 ('homes-a','exec-871e930f-b7a9-48dd-bcbe-b6beec3c4df4.png',3,2),
 ('trades','exec-52ed3b69-7bfa-487f-8c8a-de1453daa970.png',3,2),
 ('civic','exec-af878dbc-b342-4a98-8a6a-080b03ea4127.png',3,2),
 ('services','exec-185913b6-7898-4970-ab04-e4e5ca63eaf1.png',3,2),
 ('homes-b','exec-a8024fc2-7be4-431c-98e9-7600082d2063.png',3,2),
 ('homes-c','exec-1411981f-a50e-43ad-b092-766d75cf6e1c.png',3,2),
 ('props','exec-38e933bd-aa07-45ca-98d2-28100954577d.png',4,3),
]
workshop=('workshops','exec-412427a6-c751-479a-9e07-3002bbf21543.png',4,3)
nature=('nature','exec-83820bad-6310-4496-bbf0-7f6d1f93f1c2.png',3,2)
art=(ROOT/'src/medievalArt.ts').read_text();ids=re.findall(r"\{id:'([^']+)'",art)
manifest=[]
def pack(name,sources,styleids):
 cell=384; cols=6; count=sum(c*r for _,_,c,r in sources);rows=(count+cols-1)//cols
 dst=Image.new('RGBA',(cols*cell,rows*cell));frames=[];srcbytes=0
 for label,filename,c,r in sources:
  src=GEN/filename;shutil.copy2(src,SOURCE/(label+'.png'));im=Image.open(src).convert('RGBA');srcbytes+=src.stat().st_size
  if im.getchannel('A').getextrema()[0]>10:raise ValueError('Not transparent: '+filename)
  for n in range(c*r):
   rect=(round(n%c*im.width/c),round(n//c*im.height/r),round((n%c+1)*im.width/c),round((n//c+1)*im.height/r))
   tile=im.crop(rect)
   # Threshold only the crop bounds; soft edge pixels inside remain unchanged.
   bounds=tile.getchannel('A').point(lambda a:255 if a>12 else 0).getbbox()
   if not bounds:raise ValueError('Empty cutout')
   tile=tile.crop(bounds);tile.thumbnail((350,350),Image.Resampling.LANCZOS)
   i=len(frames);left=(cell-tile.width)//2;bottom=cell-14;top=bottom-tile.height
   x=i%cols*cell;y=i//cols*cell;dst.alpha_composite(tile,(x+left,y+top))
   # Front-ground anchor, independent of authored extent. Interactions are
   # conservative centered foreground until visual per-building registration.
   entrance=.50
   if name=='structures':entrance=[.55,.57,.35,.7,.48,.39,.57,.82,.58,.35,.32,.53,.55,.5,.55,.5,.5,.65,.3,.6,.5,.36,.5,.5][i] if i<24 else .5
   frames.append({'index':i,'styleId':styleids[i] if i<len(styleids) else f'{name}-{i}','bounds':[left,top,left+tile.width,bottom],'anchor':[cell/2,bottom-4],'entranceAnchor':{'x':x+left+tile.width*entrance,'y':y+bottom-6},'interaction':{'contact':{'x':round((left+tile.width*entrance-cell/2)/cell,5),'y':-.05},'handHeight':.18,'standX':0},'rgbaSha256':hashlib.sha256(tile.tobytes()).hexdigest()})
 png=OUT/(name+'.png');dst.save(png)
 webp=OUT/(name+'.webp');dst.save(webp,'WEBP',quality=94,method=6)
 meta={'version':2,'smooth':True,'cols':cols,'rows':rows,'alphaCutoff':0,'frames':frames}
 (OUT/(name+'.json')).write_text(json.dumps(meta,ensure_ascii=False,indent=2)+'\n')
 url='/illustrated/medieval/'+webp.name
 manifest.append({'source':url,'image':url,'width':dst.width,'height':dst.height,'encodedWidth':dst.width,'encodedHeight':dst.height,'sha256':hashlib.sha256(webp.read_bytes()).hexdigest(),'beforeBytes':srcbytes,'afterBytes':webp.stat().st_size,'quality':94,'lossless':False,'alphaLosslessAfterResize':True,'sourcePacking':'smooth-whole-generated-cutouts'})
 print(name,count,webp.stat().st_size)
 # PNG is redundant runtime payload, retained as external review only.
 shutil.move(png,SOURCE/(name+'-packed.png'))
pack('structures',sets,ids[:48])
pack('workshops',[workshop],ids[48:60])
pack('nature',[nature],['oak','lime','orchard','cypress','garden-shrub','willow'])
(OUT/'manifest-records.json').write_text(json.dumps(manifest,indent=2)+'\n')
