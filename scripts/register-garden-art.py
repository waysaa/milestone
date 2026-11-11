"""Register complete generated images without editing their painted pixels.
Usage: python register-garden-art.py /path/to/source-map.json
The map names runtime PNGs. Compression is verified against decoded RGBA.
"""
from pathlib import Path
from PIL import Image
from statistics import median
import hashlib,json,sys
ROOT=Path(__file__).resolve().parents[1];OUT=ROOT/'public/pixel/v11';OUT.mkdir(exist_ok=True)
SOURCES=json.loads(Path(sys.argv[1]).read_text());DIRECTIONS=['E','SE','S','NE','N']
HEIGHTS={'sheep':23,'pig':22,'chicken':16,'cow':34,'horse':35,'donkey':27,'dog':23,'deer':31,'fox':23,'wolf':25,'duck':14,'rabbit':16,'goose':22,'crane':31}
manifest={'version':11,'complete':True,'animals':[]}
for kind,path in SOURCES.items():
 im=Image.open(path).convert('RGBA');dest=OUT/(kind+'.png');im.save(dest,optimize=True,compress_level=9)
 assert Image.open(dest).convert('RGBA').tobytes()==im.tobytes(),'Lossless encoding changed pixels'
 alpha=im.getchannel('A');w,h=im.size;animal=kind in HEIGHTS;cols,rows=(12,5) if animal else (3,1) if kind=='landmarks' else (4,3);frames=[]
 row_edges=[round(i*h/rows) for i in range(rows+1)]
 if animal:
  counts=[sum(alpha.getpixel((x,y))>=128 for x in range(w)) for y in range(h)]
  bands=[];start=None
  for y,count in enumerate(counts+[0]):
   if count>=8 and start is None:start=y
   if count<8 and start is not None:
    if y-start>=6:bands.append((start,y-1))
    start=None
  if len(bands)!=5:raise ValueError(f'{kind}: expected five complete alpha bands, got {bands}')
  row_edges=[0]+[round((bands[i-1][1]+bands[i][0])/2) for i in range(1,5)]+[h]
 for row in range(rows):
  entries=[];column_edges=[round(i*w/cols) for i in range(cols+1)];centers=[(column_edges[i]+column_edges[i+1])/2 for i in range(cols)]
  if animal:
   band=alpha.crop((0,row_edges[row],w,row_edges[row+1]));bh=band.height;data=bytearray(1 if v>=128 else 0 for v in band.tobytes());components=[]
   for pos in range(len(data)):
    if not data[pos]:continue
    stack=[pos];data[pos]=0;count=0;lx=w;rx=0;ty=bh;by=0
    while stack:
     j=stack.pop();xx=j%w;yy=j//w;count+=1;lx=min(lx,xx);rx=max(rx,xx);ty=min(ty,yy);by=max(by,yy)
     for nx,ny in [(xx-1,yy),(xx+1,yy),(xx,yy-1),(xx,yy+1)]:
      if 0<=nx<w and 0<=ny<bh and data[ny*w+nx]:data[ny*w+nx]=0;stack.append(ny*w+nx)
    if count>=100:components.append((count,lx,rx,ty,by))
   components=sorted(sorted(components,reverse=True)[:12],key=lambda q:q[1]);columns=[(q[1],q[2]) for q in components]
   if len(columns)!=12:raise ValueError(f'{kind}/{row}: expected twelve complete silhouettes, got {columns}')
   column_edges=[0]+[round((columns[i-1][1]+columns[i][0])/2) for i in range(1,12)]+[w]
   observed=[(l+r)/2 for l,r in columns[:9]];mid=4;mean=sum(observed)/9;step=sum((i-mid)*(x-mean) for i,x in enumerate(observed))/60
   centers=[mean+(i-mid)*step for i in range(12)]
  for col in range(cols):
   left,top,right,bottom=column_edges[col],row_edges[row],column_edges[col+1],row_edges[row+1]
   if animal:
    cc=components[col];left=max(0,cc[1]-2);right=min(w,cc[2]+3);top=max(row_edges[row],row_edges[row]+cc[3]-2);bottom=min(row_edges[row+1],row_edges[row]+cc[4]+3)
   mask=alpha.crop((left,top,right,bottom)).point(lambda a:255 if a>=128 else 0);bounds=mask.getbbox()
   if bounds is None:raise ValueError(f'Empty {kind}/{row}/{col}')
   x,y,r,b=bounds;x+=left;y+=top;r+=left;b+=top
   entries.append({'index':row*cols+col,'rect':{'x':left,'y':top,'width':right-left,'height':bottom-top},'contentBounds':{'x':x,'y':y,'width':r-x,'height':b-y},'anchor':{'x':centers[col],'y':b-1}})
  if animal:
   ground=median(e['contentBounds']['y']+e['contentBounds']['height']-1 for e in entries[:9]);neutral=entries[8];nativeScale=HEIGHTS[kind]/neutral['contentBounds']['height']
   for col,e in enumerate(entries):
    e.update(species=kind,direction=DIRECTIONS[row],phase=col,nativeScale=nativeScale,bodyOrigin={'x':e['anchor']['x'],'y':ground},supportFoot={'x':e['rect']['x']+e['rect']['width']*.5,'y':e['contentBounds']['y']+e['contentBounds']['height']-1},contactRadius=.2 if kind in ['duck','rabbit','chicken'] else .35)
    e['anchor']=e['bodyOrigin'].copy()
  else:
   for e in entries:e['anchor']['x']=e['contentBounds']['x']+e['contentBounds']['width']/2
  frames.extend(entries)
 meta={'version':11,'image':dest.name,'width':w,'height':h,'cols':cols,'rows':rows,'columnWidth':w/cols,'alphaFloor':28,'sourceHash':hashlib.sha256(dest.read_bytes()).hexdigest(),'frames':frames}
 if animal:meta.update(species=[kind],directions=DIRECTIONS,walkFrames=8,quietFrames={'idle':8,'lower':9,'feed':10,'raise':11},nativeHeight=HEIGHTS[kind]);manifest['animals'].append({'kind':kind,'image':dest.name,'metadata':kind+'.json'})
 (OUT/(kind+'.json')).write_text(json.dumps(meta,ensure_ascii=False,separators=(',',':'))+'\n')
 print(kind,w,h,len(frames),dest.stat().st_size)
(OUT/'animals.json').write_text(json.dumps(manifest,indent=2)+'\n')
