"""Compile complete authored sprites; no body-part assembly or frame stretching."""
from pathlib import Path
from PIL import Image, ImageDraw
import json, re, statistics, argparse

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / 'designs/village-expansion-2026-11-08/sources'
OUT = ROOT / 'public/pixel/v9'
OUT.mkdir(parents=True, exist_ok=True)

def solid(image):
    image = image.convert('RGBA')
    image.putalpha(image.getchannel('A').point(lambda a: 255 if a >= 128 else 0))
    return image

def write_json(path, data):
    path.write_text(json.dumps(data, ensure_ascii=False, indent=2) + '\n')

def atlas(names, prefix, output, columns=5, cell=192, target=152):
    rows = (len(names) + columns - 1) // columns
    sheet = Image.new('RGBA', (columns * cell, rows * cell))
    frames = []
    for i, name in enumerate(names):
        image = solid(Image.open(SOURCE / (prefix + name + '.png')))
        bounds = image.getbbox()
        if not bounds:
            raise ValueError('Empty authored sprite: ' + name)
        image = image.crop(bounds)
        image.thumbnail((target, 158), Image.Resampling.NEAREST)
        left, top = (cell - image.width) // 2, 174 - image.height
        sheet.alpha_composite(image, (i % columns * cell + left, i // columns * cell + top))
        frames.append(dict(index=i, name=name, bounds=[left, top, left+image.width, top+image.height], anchor=[96,174]))
    sheet.save(OUT / (output + '.png'))
    write_json(OUT / (output + '.json'), dict(cols=columns, rows=rows, alphaCutoff=128, frames=frames))
    return frames

def structures():
    kinds = re.findall(r'^(\w+):facility\(', (ROOT/'src/expansionCatalog.ts').read_text(), re.M)
    atlas(kinds, '', 'structures')
    # Contact offsets were registered on the inspected work surfaces, not the
    # decorative building bounds. Keep worker feet separate from hand height.
    contacts=[(.12,-.15,.3),(0,-.35,.45),(0,-.36,.45),(-.05,-.15,.25),(0,-.16,.25),(-.13,-.2,.35),(0,-.16,.3),(0,-.18,.3),(0,-.18,.22),(.07,-.18,.3),(.1,-.18,.3),(0,-.19,.3),(-.08,-.18,.3),(0,-.19,.3),(0,-.18,.3),(.05,-.16,.3),(0,-.11,.22),(-.08,-.07,0),(0,-.17,.3),(0,-.12,0)]
    art=[dict(contact=dict(x=x,y=y),handHeight=h,standX=0) for x,y,h in contacts]
    text='// Authored image order and inspected work-surface registration.\n'
    text+='export const EXPANSION_ART_KINDS='+json.dumps(kinds)+' as const;\n'
    text+='export const EXPANSION_INTERACTION_ART='+json.dumps(art)+' as const;\n'
    (ROOT/'src/expansionArt.ts').write_text(text)

def stalls():
    text=(ROOT/'src/marketCatalog.ts').read_text()
    kinds=re.findall(r'^"([^"]+)":',text,re.M)
    atlas(kinds,'stall-','stalls',target=148)

def goods():
    names=[v[0] for v in json.loads((SOURCE/'goods.json').read_text())['goods']]
    source=solid(Image.open(SOURCE/'goods.png'));sheet=Image.new('RGBA',(6*32,4*32));frames=[]
    for i,name in enumerate(names):
        left=round(i%6*source.width/6);top=round(i//6*source.height/4)
        image=source.crop((left,top,round((i%6+1)*source.width/6),round((i//6+1)*source.height/4)))
        image=image.crop(image.getbbox());image.thumbnail((16,16),Image.Resampling.NEAREST)
        x=i%6*32+(32-image.width)//2;y=i//6*32+(32-image.height)//2;sheet.alpha_composite(image,(x,y))
        frames.append(dict(index=i,name=name,anchor=[16,16],bounds=[0,0,32,32]))
    sheet.save(OUT/'goods.png');write_json(OUT/'goods.json',dict(cols=6,rows=4,alphaCutoff=128,frames=frames))

def divider(profile, expected, radius):
    lo=max(1,round(expected-radius));hi=min(len(profile)-1,round(expected+radius))
    return min(range(lo,hi+1),key=lambda p:sum(profile[max(0,p-1):p+2]))

def cuts(image, count, vertical=False):
    a=image.getchannel('A');w,h=image.size
    if vertical:
        profile=[sum(a.getpixel((x,y))>0 for y in range(h)) for x in range(w)];n=w
    else:
        profile=[sum(a.getpixel((x,y))>0 for x in range(w)) for y in range(h)];n=h
        occupied=[y for y,value in enumerate(profile) if value>=max(8,w*.02)]
        runs=[]
        for y in occupied:
            if not runs or y-runs[-1][-1]>6:runs.append([y])
            else:runs[-1].append(y)
        if len(runs)>=count:
            runs=sorted(sorted(runs,key=lambda r:sum(profile[y] for y in r),reverse=True)[:count],key=lambda r:r[0])
            return [0]+[round((runs[i-1][-1]+runs[i][0])/2) for i in range(1,count)]+[h]
    return [0]+[divider(profile,i*n/count,n/count*.18) for i in range(1,count)]+[n]

def body_registration(image):
    # Ignore thin fishing cord and handle tips when registering real feet/head.
    a=image.getchannel('A');w,h=image.size;left=0;right=w
    counts=[sum(a.getpixel((x,y))>0 for x in range(left,right)) for y in range(h)]
    dense=[y for y,n in enumerate(counts) if n>=max(3,w*.065)]
    if not dense:
        raise ValueError('No complete person in authored cell')
    top=min(dense);foot=max(dense)+1
    feet=[x for y in range(max(top,foot-3),foot) for x in range(left,right) if a.getpixel((x,y))]
    return (statistics.median(feet),foot,max(1,foot-top))

ACTION_MAP={'fish':'angle','angle':'angle','net':'knot','prepareFish':'hang','sortShells':'washSort','crack':'strike','press':'press','knead':'knead','brew':'stir','milk':'milk','strain':'press','mixSalve':'stir','braid':'fold','carve':'carve','haft':'knot','split':'carve','fold':'fold','mold':'knead','mixDaub':'tread','assemble':'knot','waitBoat':'rest'}

def whole_people(row):
    """Extract authored connected figures, tolerating extra held-pose columns."""
    a=row.getchannel('A');w,h=row.size;pixels=bytearray(a.tobytes());regions=[]
    for origin in range(w*h):
        if not pixels[origin]:continue
        pixels[origin]=0;stack=[origin];points=[]
        while stack:
            p=stack.pop();points.append(p);x=p%w;y=p//w
            for ny in range(max(0,y-1),min(h,y+2)):
                for nx in range(max(0,x-1),min(w,x+2)):
                    q=ny*w+nx
                    if pixels[q]:pixels[q]=0;stack.append(q)
        xs=[p%w for p in points];ys=[p//w for p in points]
        bounds=(min(xs),min(ys),max(xs)+1,max(ys)+1)
        regions.append((bounds,points))
    bodies=[r for r in regions if len(r[1])>=150 and r[0][3]-r[0][1]>=20 and len(r[1])/((r[0][2]-r[0][0])*(r[0][3]-r[0][1]))>.09]
    bodies.sort(key=lambda r:(r[0][0]+r[0][2])/2)
    result=[]
    for bounds,points in bodies:
        mask=Image.new('L',(w,h));data=bytearray(w*h)
        for point in points:data[point]=255
        for small,sp in regions:
            if len(sp)>=150:continue
            gap=max(bounds[0]-small[2],small[0]-bounds[2],bounds[1]-small[3],small[1]-bounds[3],0)
            if gap<=3:
                for point in sp:data[point]=255
        mask.frombytes(bytes(data));image=row.copy();image.putalpha(mask);image=image.crop(image.getbbox())
        result.append((image,body_registration(image)))
    return result

def actors():
    action_names=['angle','boatFish','knot','hang','washSort','strike','press','knead','stir','milk','carve','fold','tread']
    sources={}
    for action in action_names:
        image=solid(Image.open(SOURCE/('action-'+action+'.png')))
        rows=cuts(image,10);by_identity=[]
        for identity in range(10):
            row=solid(Image.open(SOURCE/f"action-boatFish-{identity}{'-clean' if identity in [5,6] else ''}.png")) if action=='boatFish' else image.crop((0,rows[identity],image.width,rows[identity+1]));
            if action=='boatFish' and identity==9:
                retained=solid(Image.open(SOURCE/'action-boatFish-seated.png'));r=cuts(retained,9);row=retained.crop((0,r[8],retained.width,r[9]))
            cells=whole_people(row)
            if len(cells)==21:
                # The inspected fishing source repeats the front-view wait.
                cells.pop(10)
            if action in ['washSort','knead']:
                # These inspected atlases contain three authored front poses;
                # retain three real phases in every view, never invent a fourth.
                sizes=[4,4,3,4,3] if action=='washSort' else [4,4,3,4,4]
                if len(cells)!=sum(sizes):raise ValueError(f'{action} identity={identity}: incomplete authored sequence ({len(cells)})')
                selected=[];start=0
                for size in sizes:
                    selected.extend(cells[start+i] for i in [0,1,size-1]);start+=size
                cells=selected
            elif len(cells)!=20:raise ValueError(f'{action} identity={identity}: expected 20 complete authored people, found {len(cells)}')
            by_identity.append(cells)
        heights=[registration[2] for row in by_identity for _,registration in row]
        scales=[(22 if action in ['milk','boatFish'] else 28)/statistics.median([registration[2] for _,registration in row]) for row in by_identity]
        sources[action]=(by_identity,scales,3 if action in ['washSort','knead'] else 4)
    atlas_specs=[];validation=[]
    for identity in range(10):
        old=json.loads((ROOT/f'designs/actor-base/v4/actors-{identity}.json').read_text())
        original=Image.open(ROOT/f'designs/actor-base/v4/actors-{identity}.png').convert('RGBA')
        count=len(old['frames'])+sum(info[2]*5 for info in sources.values());cols=20;rows=(count+cols-1)//cols
        output=Image.new('RGBA',(cols*48,rows*64));frames=[]
        def insert(image,foot,grip,seat,action,direction,phase,duration,cargo=False):
            index=len(frames);x=index%cols*48;y=index//cols*64
            output.alpha_composite(image,(x,y));frames.append(dict(index=index,action=action,direction=direction,frame=phase,duration=duration,rect=dict(x=x,y=y,width=48,height=64),anchor=dict(x=x+foot[0],y=y+foot[1]),feetGround=dict(x=x+foot[0],y=y+foot[1]),grip=dict(x=x+grip[0],y=y+grip[1]),seat=dict(x=x+seat[0],y=y+seat[1]),cargoIncluded=cargo))
        for f in old['frames']:
            r=f['rect'];image=original.crop((r['x'],r['y'],r['x']+r['width'],r['y']+r['height']))
            cell=Image.new('RGBA',(48,64));foot=(24,60);dx=foot[0]-(f['feetGround']['x']-r['x']);dy=foot[1]-(f['feetGround']['y']-r['y']);cell.alpha_composite(image,(round(dx),round(dy)))
            relative=lambda key:(f[key]['x']-f['feetGround']['x']+24,f[key]['y']-f['feetGround']['y']+60)
            insert(cell,foot,relative('grip'),relative('seat'),f['action'],f['direction'],f['frame'],f['duration'],f.get('cargoIncluded',False))
        actions=list(old['actions'])
        for action in action_names:
            cells,scales,phases=sources[action];scale=scales[identity];duration=5.8 if action in ['angle','boatFish'] else 2.8
            actions.append(dict(name=action,frames=phases,duration=duration,frameDurations=[.55,.45,3.9,.9] if action in ['angle','boatFish'] else [duration/phases]*phases))
            for col,(image,(fx,fy,height)) in enumerate(cells[identity]):
                size=(max(1,round(image.width*scale)),max(1,round(image.height*scale)));image=image.resize(size,Image.Resampling.NEAREST);cell=Image.new('RGBA',(48,64));foot=(24,60);left=round(24-fx*scale);top=round(60-fy*scale);cell.alpha_composite(image,(left,top))
                direction=['E','SE','S','NE','N'][col//phases];seat=(24,52 if action in ['milk','boatFish'] else 49);grip=(31 if direction in ['E','SE','NE'] else 24,47)
                insert(cell,foot,grip,seat,action,direction,col%phases,duration/phases)
            validation.append(dict(identity=identity,action=action,sourceScale=round(scale,4),frames=phases*5))
        output.save(OUT/f'actors-{identity}.png')
        write_json(OUT/f'actors-{identity}.json',dict(version=3,width=output.width,height=output.height,cellWidth=48,cellHeight=64,archetype=identity,frames=frames,actions=actions,actionMap={**old.get('actionMap',{}),**ACTION_MAP}))
        atlas_specs.append(dict(archetype=identity,image=f'actors-{identity}.png',metadata=f'actors-{identity}.json'))
    write_json(OUT/'manifest.json',dict(version=3,complete=True,atlases=atlas_specs))
    write_json(ROOT/'designs/village-expansion-2026-11-08/action-registration.json',validation)

if __name__=='__main__':
    parser=argparse.ArgumentParser();parser.add_argument('--part',choices=['structures','stalls','actors','goods','all'],default='all');args=parser.parse_args()
    for name,fn in [('structures',structures),('stalls',stalls),('goods',goods),('actors',actors)]:
        if args.part in [name,'all']:
            fn();print('compiled',name,flush=True)
