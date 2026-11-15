"""Pack generated complete poses with shared scale/anchors, no body-part compositing.
Usage: python3 scripts/build-illustrated-actors.py MALE FEMALE ELDER COIF CART WORK_MALE WORK_FEMALE WORK_ELDER WORK_COIF
Source originals remain outside the runtime. Alpha and smooth artwork preserved.
"""
from pathlib import Path
from PIL import Image
import json,sys,hashlib
ROOT=Path(__file__).resolve().parents[1];OUT=ROOT/'public/illustrated/medieval';OUT.mkdir(parents=True,exist_ok=True)
DIRS=['E','SE','S','NE','N'];CW,CH=128,192
records=[]
def tiles(path,cols,rows):
 im=Image.open(path).convert('RGBA');result=[]
 # Generated rows can drift a few pixels. Locate actual transparent gutters,
 # rather than slicing through a whole pose at an assumed equal-grid line.
 alpha=im.getchannel('A');pixels=alpha.load()
 horizontal=[sum(pixels[x,y]>=128 for x in range(im.width)) for y in range(im.height)]
 vertical=[sum(pixels[x,y]>=128 for y in range(im.height)) for x in range(im.width)]
 def gutters(length,count,projection):
  out=[0]
  for n in range(1,count):
   expected=n*length/count;radius=length/count*.23
   lo=max(out[-1]+1,int(expected-radius));hi=min(length-1,int(expected+radius))
   out.append(min(range(lo,hi+1),key=lambda v:(projection[v],abs(v-expected))))
  return out+[length]
 xs=gutters(im.width,cols,vertical);ys=gutters(im.height,rows,horizontal)
 for row in range(rows):
  cells=[]
  for col in range(cols):
   tile=im.crop((xs[col],ys[row],xs[col+1],ys[row+1]))
   # Discard invisible alpha dust when determining bounds, preserve artwork alpha.
   bounds=tile.getchannel('A').point(lambda a:255 if a>=24 else 0).getbbox()
   if not bounds:raise ValueError('Empty authored pose')
   cells.append(tile.crop(bounds))
  result.append(cells)
 return result

def record(path,sources):
 im=Image.open(path);data=path.read_bytes();url='/illustrated/medieval/'+path.name
 records.append(dict(source=url,image=url,width=im.width,height=im.height,encodedWidth=im.width,encodedHeight=im.height,sha256=hashlib.sha256(data).hexdigest(),beforeBytes=sum(Path(p).stat().st_size for p in sources),afterBytes=len(data),alphaLosslessAfterResize=True,quality=95,lossless=False,sourcePacking='authored-transparent-whole-pose-sheets'))
 return url

# Source poses are deliberately shared for a short, restrained animation cycle.
# Distinct still poses are not described as independently authored in-betweens.
columns={'idle':[0],'walk':[1,0,2,0],'carry':[4,3,5,3],'hold':[3], 'work':[8,9], 'bend':[0,6], 'rest':[7], 'sit':[7], 'paddle':[10,11]}
actions=[dict(name=k,frames=len(v),duration=1.1 if k in ('walk','carry') else 1.8) for k,v in columns.items()]
for appearance,path in enumerate(sys.argv[1:5]):
 data=tiles(path,8,5);work=tiles(sys.argv[6+appearance],4,5);stride=192;sheet=Image.new('RGBA',(12*stride,5*CH));meta=[]
 # One scale per complete identity; bent/seated poses remain genuinely shorter.
 standing=max(tile.height for row in data for tile in row[:6]);ratio=136/standing
 poses={}
 workRatio=136/max(tile.height for row in work for tile in row[:2])
 for row,cells in enumerate(data):
  for col,tile in enumerate(cells+work[row]):
   ratioHere=ratio if col<8 else workRatio
   tile=tile.resize((max(1,round(tile.width*ratioHere)),max(1,round(tile.height*ratioHere))),Image.Resampling.LANCZOS)
   x=col*stride+(stride-tile.width)//2;y=row*CH+180-tile.height;sheet.alpha_composite(tile,(x,y));poses[row,col]=(x,y,tile.width,tile.height)
 for action,cols in columns.items():
  for row,direction in enumerate(DIRS):
   for phase,col in enumerate(cols):
    x,y,w,h=poses[row,col];foot=dict(x=col*stride+stride/2,y=row*CH+180)
    offset=12 if direction in ('E','SE','NE') else 0
    grip=dict(x=foot['x']+offset,y=foot['y']-h*.49)
    seat=dict(x=foot['x'],y=foot['y']-h*.33)
    meta.append(dict(index=len(meta),action=action,direction=direction,frame=phase,duration=actions[[a['name'] for a in actions].index(action)]['duration']/len(cols),rect=dict(x=x,y=y,width=w,height=h),anchor=foot,feetGround=foot,grip=grip,seat=seat,cargoIncluded=False))
 file=OUT/f'resident-{appearance}.webp';sheet.save(file,'WEBP',quality=95,method=6);record(file,[path,sys.argv[6+appearance]])
 metadata=dict(version=3,style='illustrated',width=sheet.width,height=sheet.height,cellWidth=CW,cellHeight=CH,archetype=appearance,frames=meta,actions=actions,actionMap={'boatFish':'sit'})
 (OUT/f'resident-{appearance}.json').write_text(json.dumps(metadata,separators=(',',':'))+'\n')
# Preserve all ten stable archetype identities without pretending four costumes are ten.
assign=[0,1,2,3,0,1,2,3,0,1]
manifest={'version':3,'style':'illustrated','complete':True,'distinctAppearances':4,'atlases':[]}
for archetype,appearance in enumerate(assign):
 metadata=json.loads((OUT/f'resident-{appearance}.json').read_text());metadata['archetype']=archetype
 (OUT/f'actor-{archetype}.json').write_text(json.dumps(metadata,separators=(',',':'))+'\n')
 manifest['atlases'].append(dict(archetype=archetype,image=f'resident-{appearance}.webp',metadata=f'actor-{archetype}.json'))
(OUT/'actors.json').write_text(json.dumps(manifest,separators=(',',':'))+'\n')
cart=tiles(sys.argv[5],4,4);cell=256;sheet=Image.new('RGBA',(4*cell,4*cell));frames=[]
# Uniform world scale across directions and phases; keep authored horse/cart intact.
ratio=228/max(tile.width for row in cart for tile in row)
for row,cells in enumerate(cart):
 for col,tile in enumerate(cells):
  tile=tile.resize((round(tile.width*ratio),round(tile.height*ratio)),Image.Resampling.LANCZOS);left=(cell-tile.width)//2;bottom=cell-16;top=bottom-tile.height
  sheet.alpha_composite(tile,(col*cell+left,row*cell+top));frames.append(dict(index=row*4+col,bounds=[left,top,left+tile.width,bottom],anchor=[cell/2,bottom-2]))
file=OUT/'transport.webp';sheet.save(file,'WEBP',quality=95,method=6);record(file,[sys.argv[5]])
(OUT/'transport.json').write_text(json.dumps(dict(version=1,style='illustrated',smooth=True,cols=4,rows=4,alphaCutoff=2,frames=frames),separators=(',',':'))+'\n')
(OUT/'actor-asset-records.json').write_text(json.dumps(records,indent=2)+'\n')
print(json.dumps({'actors':4,'poses':240,'cartFrames':16,'records':records},indent=2))
