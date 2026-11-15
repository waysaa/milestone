"""Pack the authored clean windmill and detached rotor. Image edits use imagegen;
this compiler only extracts connected cutouts, rescales and registers layers.
Input: generated two-panel layer sheet. Does not replace the static atlas.
"""
from pathlib import Path
from PIL import Image
from collections import deque
import json,hashlib,sys,math
ROOT=Path(__file__).resolve().parents[1]
source=Path(sys.argv[1]);im=Image.open(source).convert('RGBA');cell=192

def cut(tile):
 w,h=tile.size;mask=bytearray(tile.getchannel('A').point(lambda a:255 if a>=128 else 0).tobytes());parts=[]
 for p in range(w*h):
  if not mask[p]:continue
  mask[p]=0;queue=deque([p]);part=[]
  while queue:
   v=queue.popleft();part.append(v);x,y=v%w,v//w
   for u in (v-1 if x else -1,v+1 if x<w-1 else -1,v-w if y else -1,v+w if y<h-1 else -1):
    if u>=0 and mask[u]:mask[u]=0;queue.append(u)
  parts.append(part)
 clean=bytearray(w*h)
 for p in max(parts,key=len):clean[p]=255
 tile.putalpha(Image.frombytes('L',(w,h),bytes(clean)));box=tile.getbbox();return tile.crop(box),box
base,baseBox=cut(im.crop((0,0,im.width//2,im.height)))
rotor,rotorBox=cut(im.crop((im.width//2,0,im.width,im.height)))
ratio=166/base.height;bw=round(base.width*ratio);left=(cell-bw)//2;top=14
# Axle measured on the inspected authored clean base, before packing.
axleSource=(420,433);axle=(left+(axleSource[0]-baseBox[0])*ratio,top+(axleSource[1]-baseBox[1])*ratio)
base=base.resize((bw,166),Image.Resampling.NEAREST)
# Rotor hub measured on its original panel. Normalize it onto a fixed 192px
# plate without baking rotation so every animation frame shares one image.
hubSource=(1327-im.width//2,450);hub=(hubSource[0]-rotorBox[0],hubSource[1]-rotorBox[1]);scale=.19
rotor=rotor.resize((round(rotor.width*scale),round(rotor.height*scale)),Image.Resampling.NEAREST)
rx=round(96-hub[0]*scale);ry=round(96-hub[1]*scale)
out=Image.new('RGBA',(384,192));out.alpha_composite(base,(left,top));out.alpha_composite(rotor,(192+rx,ry))
path=ROOT/'public/pixel/medieval/motion.webp';out.save(path,format='WEBP',lossless=True,method=6)
metadata=dict(version=1,cols=2,rows=1,alphaCutoff=128,axle=[round(v,4) for v in axle],rotationPeriod=40,frames=[dict(index=0,bounds=[0,0,192,192],anchor=[96,177],pivot=dict(x=axle[0],y=axle[1])),dict(index=1,bounds=[0,0,192,192],anchor=[96,96])])
path.with_suffix('.json').write_text(json.dumps(metadata,indent=2)+'\n')
manifest=ROOT/'public/image-assets.json';data=json.loads(manifest.read_text());url='/pixel/medieval/motion.webp';data['images']=[i for i in data['images'] if i['source']!=url];data['images'].append(dict(source=url,image=url,width=384,height=192,encodedWidth=384,encodedHeight=192,beforeBytes=source.stat().st_size,afterBytes=path.stat().st_size,alphaLosslessAfterResize=True,lossless=True,sha256=hashlib.sha256(path.read_bytes()).hexdigest()))
data['bytesBefore']=sum(r.get('beforeBytes',0) for r in data['images']);data['bytesAfter']=sum(r.get('afterBytes',0) for r in data['images']);data['savedPercent']=round((1-data['bytesAfter']/data['bytesBefore'])*100,2);manifest.write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n')
print(json.dumps(dict(baseBox=baseBox,rotorBox=rotorBox,axle=axle,rotorOrigin=[rx,ry],bytes=path.stat().st_size)))
