#!/usr/bin/env python3
"""Compile supplemental complete authored cels, preserving the v3 fallback cast.

Only whole-image alpha extraction, nearest scaling and packing are performed.
No body parts, head replacement or procedural human drawing is used.
"""
from pathlib import Path
import argparse,copy,hashlib,json,statistics
from PIL import Image

ROOT=Path(__file__).resolve().parents[1]
DIRS=['E','SE','S','NE','N']
HISTORY=ROOT/'designs/people-life-2026-11-07'
def load(p):return json.loads(Path(p).read_text())
def save(p,d):Path(p).write_text(json.dumps(d,ensure_ascii=False,indent=2)+'\n')
def sha(p):return hashlib.sha256(Path(p).read_bytes()).hexdigest()
def clean(im):
 im=im.convert('RGBA');im.putalpha(im.getchannel('A').point(lambda a:255 if a>=96 else 0));return im
def root_x(im):
 a=im.getchannel('A');xs=[]
 for y in range(max(1,round(im.height*.34))):
  row=[x for x in range(im.width)if a.getpixel((x,y))>=96]
  if row:xs.append((min(row)+max(row))/2)
 return statistics.median(xs)if xs else (im.width-1)/2
def head_width(im):
 a=im.getchannel('A');ws=[]
 for y in range(max(1,round(im.height*.34))):
  xs=[x for x in range(im.width)if a.getpixel((x,y))>=96]
  if xs:ws.append(max(xs)-min(xs)+1)
 return statistics.median(sorted(ws)[-max(1,len(ws)//3):])

def compile_move(person,full=False):
 source=HISTORY/f'sources/people-{person}-move.png'
 raw=Image.open(source).convert('RGBA');sf=load(source.with_suffix('.frames.json'))['frames']
 assert len(sf)==40
 assert {(f['action'],f['direction'],f['phase'])for f in sf}=={(a,d,k)for a in ['walk','carry']for d in DIRS for k in range(4)}
 scale=28/statistics.median(f['bounds'][3]-f['bounds'][1]for f in sf)
 base=load(ROOT/f'designs/actor-base/v3/actors-{person}.json')
 old=Image.open(ROOT/f'designs/actor-base/v3/actors-{person}.png').convert('RGBA')
 prepared=[]
 for f in base['frames']:
  if f['action']in ['walk','carry','hold']:continue
  r=f['rect'];crop=old.crop((r['x'],r['y'],r['x']+r['width'],r['y']+r['height']))
  points={k:{'x':f[k]['x']-r['x'],'y':f[k]['y']-r['y']}for k in ['anchor','feetGround','grip','seat']}
  prepared.append((copy.deepcopy(f),crop,points))
 for f in sf:
  box=f['bounds'];crop=clean(raw.crop(box));rx=root_x(crop)
  whole=crop.resize((max(1,round(crop.width*scale)),max(1,round(crop.height*scale))),Image.Resampling.NEAREST)
  ax=round(rx*scale);ay=whole.height;w,h=whole.size
  gx={'E':.79,'SE':.59,'S':.5,'NE':.79,'N':.5}[f['direction']]
  points={'anchor':{'x':ax,'y':ay},'feetGround':{'x':ax,'y':ay},
   'grip':{'x':round(w*gx),'y':round(h*.59)},'seat':{'x':ax,'y':round(h*.7)}}
  meta={'action':f['action'],'direction':f['direction'],'frame':f['phase'],
   'duration':.78 if f['action']=='walk'else .9,'cargoIncluded':False,
   'source':{'file':str(source.relative_to(ROOT)),'sha256':sha(source),'rect':{'x':box[0],'y':box[1],'width':box[2]-box[0],'height':box[3]-box[1]},'scale':scale,'group':source.name},
   'anchorMethod':'whole-figure upper-root X and planted sole Y; one scale for complete source group'}
  prepared.append((meta,whole,points))
 for d in DIRS:
  f,c,p=next(t for t in prepared if t[0]['action']=='carry'and t[0]['direction']==d and t[0]['frame']==0)
  meta=copy.deepcopy(f);meta.update(action='hold',frame=0,duration=2.4)
  meta['source']['poseAliasOf']='carry/'+d+'/0';prepared.append((meta,c.copy(),copy.deepcopy(p)))
 if full:
  specifications={0:[('harvest',1.8,{'harvest':'harvest'})],
   1:[('water',2.4,{'water':'water'})],4:[('grind',1.6,{'grind':'grind'})],
   3:[('social',2.4,{'greet':'social','chat':'social'})],
   5:[('social',2.4,{'greet':'social','chat':'social'})]}
  idle=next(f for f in base['frames']if f['action']=='idle'and f['direction']=='S')
  ir=idle['rect'];idle_head=head_width(old.crop((ir['x'],ir['y'],ir['x']+ir['width'],ir['y']+ir['height'])))
  for action,duration,mapping in specifications.get(person,[]):
   path=HISTORY/f'sources/people-{person}-{action}.png';side=load(path.with_suffix('.frames.json'))
   fs=side['frames'];source_image=Image.open(path).convert('RGBA')
   assert len(fs)==20 and {(f['direction'],f['phase'])for f in fs}=={(d,k)for d in DIRS for k in range(4)}
   reference=next(f for f in fs if f['direction']=='S'and f['phase']==0)
   life_scale=side.get('nativePerSourcePixel')or idle_head/head_width(clean(source_image.crop(reference['bounds'])))
   base['actions'].append({'name':action,'frames':4,'duration':duration})
   base['actionMap'].update(mapping)
   for f in fs:
    b=f['bounds'];crop=clean(source_image.crop(b));whole=crop.resize((max(1,round(crop.width*life_scale)),max(1,round(crop.height*life_scale))),Image.Resampling.NEAREST)
    def local(p):return {'x':round((p['x']-b[0])*life_scale),'y':round((p['y']-b[1])*life_scale)}
    if action!='social':assert 'bodyGroundAnchor'in f,(path,f['direction'],f['phase'],'body contact must exclude props/droplets')
    ground=f.get('bodyGroundAnchor')or {'x':b[0]+root_x(crop),'y':b[3]}
    anchor=local(ground);w,h=whole.size
    grip=local(f['gripAnchor'])if'gripAnchor'in f else {'x':round(w*(.78 if f['direction']in['E','NE']else.5)),'y':round(h*.57)}
    seat=local(f['seatAnchor'])if'seatAnchor'in f else {'x':anchor['x'],'y':round(h*.7)}
    points={'anchor':anchor,'feetGround':copy.deepcopy(anchor),'grip':grip,'seat':seat}
    meta={'action':action,'direction':f['direction'],'frame':f['phase'],'duration':duration,'cargoIncluded':False,
     'source':{'file':str(path.relative_to(ROOT)),'sha256':sha(path),'rect':{'x':b[0],'y':b[1],'width':b[2]-b[0],'height':b[3]-b[1]},'scale':life_scale,'group':path.name},
     'anchorMethod':'explicit body sole/knee contact excluding tools/water; one same-person head/recovery source scale'}
    prepared.append((meta,whole,points))
   base['calibration'].append({'person':person,'group':path.name,'scale':life_scale,'method':'same-person idle front head units, fixed all20 whole cels; no crouch rescaling'})
 prepared.sort(key=lambda t:(next(i for i,a in enumerate(base['actions'])if a['name']==t[0]['action']),DIRS.index(t[0]['direction']),t[0]['frame']))
 canvas=Image.new('RGBA',(480,((len(prepared)+9)//10)*64));frames=[]
 for i,(f,im,points)in enumerate(prepared):
  assert im.width<=44 and im.height<=60,(f['action'],im.size)
  px=i%10*48+(48-im.width)//2;py=i//10*64+58-im.height
  canvas.alpha_composite(im,(px,py));f['index']=i;f['rect']={'x':px,'y':py,'width':im.width,'height':im.height}
  for k,p in points.items():f[k]={'x':p['x']+px,'y':p['y']+py}
  frames.append(f)
 base.update(width=canvas.width,height=canvas.height,frames=frames,revision=('v4-human-life-' if full else 'v4-prototype-move-')+str(person))
 base['calibration'].append({'person':person,'group':source.name,'scale':scale,'method':'one whole-image source scale; median standing28; no per-cel body scaling'})
 target=ROOT/'designs/actor-base/v4'if full else HISTORY/f'qa/prototype-{person}';target.mkdir(parents=True,exist_ok=True)
 canvas.save(target/f'actors-{person}.png');save(target/f'actors-{person}.json',base)
 manifest=load(ROOT/'designs/actor-base/v3/manifest.json')
 for e in manifest['atlases']:
  if not full and e['archetype']!=person:
   e['image']='/pixel/v3/'+e['image'];e['metadata']='/pixel/v3/'+e['metadata']
 manifest.update(revision='v4-human-life-2026-11-07'if full else 'v4-prototype-move-'+str(person),calibration='../v3/calibration.json'if full else '/pixel/v3/calibration.json',
  method='Complete whole-authored movement cast and explicit supplemental life actions; retained v3 static/paddle frames.'if full else 'Only one selected whole-authored movement source replaced; other nine identities and all unselected poses use retained v3.')
 save(target/'manifest.json',manifest)
 save(HISTORY/f'{"final"if full else"prototype"}-{person}-export.json',{'source':str(source.relative_to(ROOT)),'sha256':sha(source),'scale':scale,'newMovementFrames':40,'totalAtlasFrames':len(frames),'output':str(target.relative_to(ROOT)),'visualAcceptance':False})
 print('Compiled',person,'source40/packed',len(frames),'scale',scale,'manifest',target/'manifest.json')

if __name__=='__main__':
 p=argparse.ArgumentParser();p.add_argument('--prototype',type=int,default=0);p.add_argument('--all',action='store_true');a=p.parse_args()
 if a.all:
  for n in range(10):compile_move(n,full=True)
 else:compile_move(a.prototype)
