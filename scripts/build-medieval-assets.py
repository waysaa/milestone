"""Pack whole authored medieval sprites; no composited geometry or recolored duplicates.
Pass generated homes,workshops,civic,services,transport atlases as argv in that order.
Optional extra six-home sheets follow. Originals stay outside runtime/Git.
"""
from pathlib import Path
from PIL import Image
import json,sys,hashlib
from collections import deque
ROOT=Path(__file__).resolve().parents[1];OUT=ROOT/'public/pixel/medieval';OUT.mkdir(parents=True,exist_ok=True)

def pack(sources,cols,rows,cell,target,out,entrances=None):
    count=len(sources)*cols*rows;destcols=6 if out=='structures' else 4
    sheet=Image.new('RGBA',(destcols*cell,((count+destcols-1)//destcols)*cell));frames=[]
    for sn,source in enumerate(sources):
        im=Image.open(source).convert('RGBA')
        for n in range(cols*rows):
            tile=im.crop((round(n%cols*im.width/cols),round(n//cols*im.height/rows),round((n%cols+1)*im.width/cols),round((n//cols+1)*im.height/rows)))
            tile.putalpha(tile.getchannel('A').point(lambda a:255 if a>=128 else 0))
            # Remove detached neighboring-cell export crumbs, not source architecture.
            a=tile.getchannel('A');w,h=tile.size;mask=bytearray(a.tobytes());components=[]
            for pixel in range(w*h):
                if not mask[pixel]:continue
                mask[pixel]=0;q=deque([pixel]);component=[]
                while q:
                    v=q.popleft();component.append(v);x,y=v%w,v//w
                    for u in (v-1 if x else -1,v+1 if x<w-1 else -1,v-w if y else -1,v+w if y<h-1 else -1):
                        if u>=0 and mask[u]:mask[u]=0;q.append(u)
                components.append(component)
            main=max(components,key=len);clean=bytearray(w*h)
            for pixel in main:clean[pixel]=255
            tile.putalpha(Image.frombytes('L',(w,h),bytes(clean)))
            bounds=tile.getbbox()
            if not bounds:raise ValueError('empty sprite')
            tile=tile.crop(bounds);tile.thumbnail((target,target),Image.Resampling.NEAREST)
            i=sn*cols*rows+n;left=(cell-tile.width)//2;bottom=cell-12;top=bottom-tile.height
            x=i%destcols*cell;y=i//destcols*cell;sheet.alpha_composite(tile,(x+left,y+top))
            door=(entrances[i] if entrances and i<len(entrances) else .5)
            frames.append(dict(index=i,rgbaSha256=hashlib.sha256(tile.tobytes()).hexdigest(),bounds=[left,top,left+tile.width,bottom],anchor=[cell/2,bottom-3],entranceAnchor=dict(x=x+left+tile.width*door,y=y+bottom-5)))
    if out=='structures':
        registrations=[]
        for f in frames:
            i=f['index'];a=f['anchor'];door=f['entranceAnchor']
            registrations.append(dict(contact=dict(x=round((door['x']-(i%destcols*cell)-a[0])/cell,5),y=-.10 if i in (6,7,9,10,11,16) else -.05),handHeight=.25 if i in (6,7,9,10,11,16) else .15,standX=0))
        (ROOT/'src/medievalRegistration.ts').write_text('// Frontage registrations in normalized authored-cell coordinates.\nexport const MEDIEVAL_REGISTRATION='+json.dumps(registrations,separators=(',',':'))+' as const;\n')
    file=OUT/(out+'.webp');sheet.save(file,format='WEBP',quality=92,method=6)
    (OUT/(out+'.json')).write_text(json.dumps(dict(version=1,cols=destcols,rows=sheet.height//cell,alphaCutoff=128,frames=frames),ensure_ascii=False,indent=2)+'\n')
    manifest=ROOT/'public/image-assets.json';data=json.loads(manifest.read_text());url='/pixel/medieval/'+file.name
    data['images']=[x for x in data['images'] if x['source']!=url]
    data['images'].append(dict(beforeBytes=sum(Path(p).stat().st_size for p in sources),afterBytes=file.stat().st_size,alphaLosslessAfterResize=True,quality=92,lossless=False,sourcePacking='authored-transparent-sprite-sheets',source=url,image=url,width=sheet.width,height=sheet.height,encodedWidth=sheet.width,encodedHeight=sheet.height,sha256=hashlib.sha256(file.read_bytes()).hexdigest()))
    data['bytesBefore']=sum(r.get('beforeBytes',0) for r in data['images']);data['bytesAfter']=sum(r.get('afterBytes',0) for r in data['images']);data['savedPercent']=round((1-data['bytesAfter']/data['bytesBefore'])*100,2)
    manifest.write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n')
    print(out,count,file.stat().st_size)

if __name__=='__main__':
    if '--workshops' in sys.argv:
        pack([sys.argv[sys.argv.index('--workshops')+1]],4,3,192,166,'workshops')
    else:
        empty=None
        if '--empty' in sys.argv:
            i=sys.argv.index('--empty');empty=sys.argv[i+1];del sys.argv[i:i+2]
        pack(sys.argv[1:5]+sys.argv[6:],3,2,192,166,'structures',[.4,.47,.36,.4,.4,.46,.3,.37,.45,.35,.45,.5,.45,.5,.45,.47,.5,.43,.4,.45,.45,.38,.5,.5])
        pack([sys.argv[5]]+([empty] if empty else []),4,2,96,80,'transport')
