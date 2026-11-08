"""Index complete authored cutouts with one common pixel scale and binary alpha."""
from pathlib import Path
from PIL import Image
import json
ROOT=Path(__file__).resolve().parents[1]
SOURCE=ROOT/'designs/village-polish-2026-11-08'
OUT=ROOT/'public/pixel/v10'
OUT.mkdir(exist_ok=True)
def compile(name,names,cols,rows,cell,target,foot,doors=None):
    source=Image.open(SOURCE/(name+'-source.png')).convert('RGBA')
    source.putalpha(source.getchannel('A').point(lambda a:255 if a>=128 else 0))
    sheet=Image.new('RGBA',(cols*cell,rows*cell));frames=[];contacts=[]
    for i,label in enumerate(names):
        x=i%cols;y=i//cols
        image=source.crop((round(x*source.width/cols),round(y*source.height/rows),round((x+1)*source.width/cols),round((y+1)*source.height/rows)))
        bounds=image.getbbox()
        if not bounds:raise ValueError(label+' has no opaque art')
        image=image.crop(bounds);image.thumbnail(target,Image.Resampling.NEAREST)
        left=(cell-image.width)//2;top=foot-image.height
        sheet.alpha_composite(image,(x*cell+left,y*cell+top))
        f=dict(index=i,name=label,bounds=[left,top,left+image.width,foot],anchor=[cell/2,foot])
        if doors:
            dx=left+image.width*doors[i];dy=foot-image.height*.045
            f['entranceAnchor']=dict(x=x*cell+dx,y=y*cell+dy)
            contacts.append(dict(contact=dict(x=(dx-cell/2)/cell,y=(dy-foot)/cell),handHeight=0,standX=0))
        frames.append(f)
    sheet.save(OUT/(name+'.png'))
    (OUT/(name+'.json')).write_text(json.dumps(dict(cols=cols,rows=rows,alphaCutoff=128,frames=frames),ensure_ascii=False,indent=2)+'\n')
    if doors:(ROOT/'src/communalArt.ts').write_text('export const COMMUNAL_INTERACTION_ART='+json.dumps(contacts)+' as const;\n')
compile('homes',['hideRidge','stoneTurf','reedVault','barkLeanTo','clayPods','willowLonghouse','stitchedHide','earthLodge','barkRoundhouse'],3,3,320,(280,246),294,[.67,.62,.65,.38,.63,.64,.29,.74,.5])
compile('herbs',['lavender','chamomile','mint','yarrow','sage','umbels'],3,2,128,(70,68),112)
