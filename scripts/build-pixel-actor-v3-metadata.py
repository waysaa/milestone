#!/usr/bin/env python3
"""Compile complete authored human images into v3 atlases; never draw body parts.

Original PNGs are read-only. Every action reuses one whole-image scale per person
and source group. Standing/walk/carry calibrate to 28px; bent/seated poses use
matched head units. Exact source crops and hashes remain in output provenance.
"""
from __future__ import annotations
import argparse, hashlib, json, math, statistics
from collections import deque
from pathlib import Path
from PIL import Image, ImageDraw
ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/'designs/actor-base/v3'
HISTORY=ROOT/'designs/character-redesign-2026-11-07/rejected'
DIRECTIONS=['E','SE','S','NE','N']
PHASES={'idle':1,'walk':4,'carry':4,'hold':1,'work':2,'bend':2,'rest':1,'sit':1,'paddle':2}
DURATIONS={'idle':2.4,'walk':.78,'carry':.9,'hold':2.4,'work':1.2,'bend':1.4,'rest':3,'sit':2.4,'paddle':1.8}
ALPHA=96
IMAGES={}
PADDLE_SOURCE='people-paddle.png'
PADDLE_CALIBRATION=None
PADDLE_FRONT_SOURCE=None
PADDLE_FRONT_CALIBRATION=None

def read_json(path):return json.loads(Path(path).read_text())
def save_json(path,data):Path(path).write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n')
def sha(path):return hashlib.sha256(Path(path).read_bytes()).hexdigest()
def rel(path):return str(Path(path).resolve().relative_to(ROOT))
def image(path):
 key=str(Path(path).resolve())
 if key not in IMAGES:IMAGES[key]=Image.open(key).convert('RGBA')
 return IMAGES[key]
def mask(im):return im.getchannel('A').point(lambda a:255 if a>=ALPHA else 0)

def components(path):
 im=image(path);w,h=im.size;data=bytearray(mask(im).tobytes());result=[]
 for start,value in enumerate(data):
  if not value:continue
  data[start]=0;q=deque([start]);xs=[];ys=[]
  while q:
   at=q.popleft();x=at%w;y=at//w;xs.append(x);ys.append(y)
   for nxt in (at-1 if x else -1,at+1 if x<w-1 else -1,at-w if y else -1,at+w if y<h-1 else -1):
    if nxt>=0 and data[nxt]:data[nxt]=0;q.append(nxt)
  if len(xs)>=100:result.append({'bounds':[min(xs),min(ys),max(xs)+1,max(ys)+1],'area':len(xs),'center':[statistics.mean(xs),statistics.mean(ys)]})
 return result

def grid_frames(path,cols,rows,phases=None,directions=None):
 sidecar=Path(str(path)+'.components.json')
 comps=read_json(sidecar) if sidecar.exists() else components(path)
 comps=sorted([{'bounds':c.get('bounds',c.get('box')),'center':c['center'],'area':c['area']} for c in comps if c['area']>=100],key=lambda c:c['center'][1])
 if len(comps)!=cols*rows:raise ValueError(f'{path}: expected {cols*rows} real bodies, found {len(comps)}')
 result=[]
 for row in range(rows):
  line=sorted(comps[row*cols:(row+1)*cols],key=lambda c:c['center'][0])
  for col,c in enumerate(line):
   x0,y0,x1,y1=c['bounds'];w,h=image(path).size
   if min(x0,y0)<=0 or x1>=w or y1>=h:raise ValueError(f'Clipped body {path}/{row}/{col}')
   result.append({**c,'personRow':row,'direction':(directions or DIRECTIONS)[col//len(phases)] if phases else DIRECTIONS[col], 'phase':phases[col%len(phases)] if phases else 0})
 return result

def load_frames(path,cols,rows,phases=None):
 p=Path(path);side=p.with_suffix('.frames.json')
 if side.exists():return read_json(side)['frames']
 frames=grid_frames(p,cols,rows,phases)
 save_json(side,{'size':image(p).size,'cols':cols,'rows':rows,'alphaCutoff':ALPHA,'sha256':sha(p),'sourceUnchanged':True,'frames':frames})
 return frames

def head_width(path,bounds):
 x0,y0,x1,y1=bounds;im=mask(image(path).crop(bounds));end=max(1,round(im.height*.34));pixels=im.load();widths=[]
 for y in range(end):
  xs=[x for x in range(im.width) if pixels[x,y]]
  if xs:widths.append(xs[-1]-xs[0]+1)
 return statistics.median(sorted(widths)[-max(1,len(widths)//3):])

def clean_crop(path,bounds):
 im=image(path).crop(bounds);a=mask(im)
 if Path(path).name.startswith('people-paddle'):
  # Long source oars can enter another cell's rectangular bounds while remaining
  # a separate alpha component. Extract the one complete human-and-oar domain;
  # never redraw, splice, transform or separately animate any body part.
  w,h=im.size;data=bytearray(a.tobytes());largest=[]
  for start,value in enumerate(data):
   if not value:continue
   data[start]=0;todo=deque([start]);owned=[]
   while todo:
    at=todo.popleft();owned.append(at);x=at%w;y=at//w
    for dx,dy in [(-1,0),(1,0),(0,-1),(0,1),(-1,-1),(1,-1),(-1,1),(1,1)]:
     xx=x+dx;yy=y+dy;nxt=yy*w+xx
     if 0<=xx<w and 0<=yy<h and data[nxt]:data[nxt]=0;todo.append(nxt)
   if len(owned)>len(largest):largest=owned
  pixels=bytearray(w*h)
  for at in largest:pixels[at]=255
  a=Image.frombytes('L',(w,h),bytes(pixels))
 im.putalpha(a);return im

def prepare_walk():
 a=HISTORY/'people-walk-a-source-v1.png';b=HISTORY/'people-walk-b-source-v1.png'
 af=grid_frames(a,9,10,[0,2],['E','SE','S','NE','N'])
 bf=grid_frames(b,9,9,[1,3],['E','SE','S','NE','N'])
 # The model omitted the second S column: map actual nine columns explicitly.
 order=[('E',0),('E',2),('SE',0),('SE',2),('S',0),('NE',0),('NE',2),('N',0),('N',2)]
 raw=[]
 for path,frames,phase_add in [(a,af,0),(b,bf,1)]:
  for j,f in enumerate(frames):
   direction,phase=order[j%9];raw.append({**f,'direction':direction,'phase':phase+phase_add,'file':rel(path),'group':path.name})
 s=HISTORY/'people-walk-s-four-phase-source-v1.png'
 sf=read_json(s.with_name(s.stem+'.selected-frames.json'))
 sf=sf['frames'] if isinstance(sf,dict) else sf
 # Replace all three usable S phases from the dedicated front-view authored sheet.
 raw=[f for f in raw if f['direction']!='S']
 for f in sf:raw.append({**f,'direction':'S','file':rel(s),'group':s.name})
 for filename in ['people-walk-s-phase3.png','people-walk-elder-passing.png']:
  path=OUT/filename;frames=read_json(path.with_suffix('.frames.json'))['frames']
  for f in frames:raw.append({**f,'file':rel(path),'group':filename})
 keys={(f['personRow'],f['direction'],f['phase']) for f in raw}
 expected={(p,d,f) for p in range(10) for d in DIRECTIONS for f in range(4)}
 if keys!=expected or len(raw)!=200:raise ValueError(f'Walk source coverage: {len(raw)} frames, missing {expected-keys}, extra {keys-expected}')
 # Public inspection sheets are derived only from complete authored bodies.
 # Preserve originals byte-for-byte in history; every output cell retains its source rect.
 for name,phases in [('a',[0,2]),('b',[1,3])]:
  canvas=Image.new('RGBA',(480,640));frames=[];groups={}
  for p in range(10):
   for d_index,d in enumerate(DIRECTIONS):
    for k,phase in enumerate(phases):
     f=next(f for f in raw if(f['personRow'],f['direction'],f['phase'])==(p,d,phase));key=(p,f['group']);group=[x for x in raw if x['personRow']==p and x['group']==f['group']]
     scale=groups.setdefault(key,28/statistics.median(x['bounds'][3]-x['bounds'][1] for x in group))
     im=clean_crop(ROOT/f['file'],f['bounds']);im=im.resize((max(1,round(im.width*scale)),max(1,round(im.height*scale))),Image.Resampling.NEAREST)
     col=d_index*2+k;px=col*48+24-im.width//2;py=p*64+56-im.height;canvas.alpha_composite(im,(px,py));bounds=[px,py,px+im.width,py+im.height]
     frames.append({'personRow':p,'direction':d,'phase':phase,'bounds':bounds,'source':{'file':f['file'],'sha256':sha(ROOT/f['file']),'bounds':f['bounds'],'scale':scale,'group':f['group']}})
  file=OUT/f'people-walk-{name}.png';canvas.save(file)
  save_json(file.with_suffix('.frames.json'),{'cols':10,'rows':10,'size':canvas.size,'alphaCutoff':ALPHA,'sha256':sha(file),'sourceUnchanged':False,'method':'Whole authored frames composed; no body-part assembly. Originals retained unchanged. Group-wide person/source standing calibration.','frames':frames})
 return raw

def prepare_catalog():
 catalog=[]
 files=[('idle','people-idle.png',5,10,None),('work','people-work.png',10,10,[0,1]),('bend','people-bend.png',10,10,[0,1]),('rest','people-rest.png',5,10,None),('paddle',PADDLE_SOURCE,10,10,[0,1])]
 for action,filename,cols,rows,phases in files:
  path=OUT/filename
  for f in load_frames(path,cols,rows,phases):
   if action=='paddle' and PADDLE_FRONT_SOURCE and f['direction']=='S':continue
   catalog.append({**f,'file':rel(path),'action':action,'group':filename})
 if PADDLE_FRONT_SOURCE:
  path=OUT/PADDLE_FRONT_SOURCE
  for f in read_json(path.with_suffix('.frames.json'))['frames']:
   if f['direction']!='S':raise ValueError('Front paddle override must contain only real S views')
   catalog.append({**f,'file':rel(path),'action':'paddle','group':PADDLE_FRONT_SOURCE})
 # Compile the original frames directly: inspection sheets are not a second resampling stage.
 for f in prepare_walk():catalog.append({**f,'action':'walk'})
 audits=read_json(ROOT/'designs/character-redesign-2026-11-07/people-carry-source-audit.json')
 for audit in audits:
  path=ROOT/audit['file'];phases=audit['globalPhases']
  for f in load_frames(path,10,10,phases):
   # Sidecars created elsewhere may use local rather than global phase numbers.
   local=f['phase'];phase=local if local in phases else phases[local]
   catalog.append({**f,'phase':phase,'file':rel(path),'action':'carry','group':path.name})
 return catalog

def body_center_x(im):
 a=im.getchannel('A');pixels=a.load();rows=[]
 for y in range(max(1,round(im.height*.4))):
  xs=[x for x in range(im.width) if pixels[x,y]>=ALPHA]
  if xs:rows.append((xs[-1]-xs[0]+1,(xs[0]+xs[-1])/2))
 if not rows:return im.width/2
 widest=sorted(rows,reverse=True)[:max(2,len(rows)//3)]
 return round(statistics.median(mid for width,mid in widest))

def contact_anchor(im):
 # Ground Y follows the planted sole; X follows the stable complete body, not
 # whichever foot happens to be lowest this phase. Thus changing legs cannot
 # drag the whole head and torso sideways by the stance width.
 return {'x':body_center_x(im),'y':im.getchannel('A').getbbox()[3]}

def compile_atlases(catalog):
 sources={f['file']:sha(ROOT/f['file']) for f in catalog};calibration=[];atlases=[]
 reviewed_path=ROOT/'designs/character-redesign-2026-11-07/people-source-calibration.json'
 reviewed=read_json(reviewed_path)['people'] if reviewed_path.exists() else None
 paddle_reviews={}
 if PADDLE_CALIBRATION:paddle_reviews[PADDLE_SOURCE]=read_json(PADDLE_CALIBRATION)['people']
 if PADDLE_FRONT_CALIBRATION:paddle_reviews[PADDLE_FRONT_SOURCE]=read_json(PADDLE_FRONT_CALIBRATION)['people']
 for person in range(10):
  own=[f for f in catalog if f['personRow']==person];idle=[f for f in own if f['action']=='idle'];idle_h=statistics.median(f['bounds'][3]-f['bounds'][1] for f in idle);idle_scale=28/idle_h
  idle_front=next(f for f in idle if f['direction']=='S');idle_head=head_width(ROOT/idle_front['file'],idle_front['bounds']);scales={}
  for f in own:
   group=f['group']
   if group in scales:continue
   same=[x for x in own if x['group']==group];action=f['action'];paddle_review=paddle_reviews.get(group)
   if action=='paddle' and paddle_review is not None:
    unit=paddle_review[person]['nativePerSourcePixel']/idle_scale;method='checked paddle head units; source bbox excluded'
   elif action in ['idle','walk','carry']:
    source_h=statistics.median(x['bounds'][3]-x['bounds'][1] for x in same);unit=idle_h/source_h;method='standing group median height'
   else:
    front=next(x for x in same if x['direction']=='S' and x['phase']==0);unit=idle_head/head_width(ROOT/front['file'],front['bounds']);method='same-person front head width; bent/seated height preserved'
   reviewed_name=group.removeprefix('people-').removesuffix('.png')
   if reviewed is not None and reviewed_name in reviewed[person]['sources']:
    checked=reviewed[person]['sources'][reviewed_name];unit=checked['nativePerSourcePixel']/idle_scale;method=checked['policy']+'; checked source calibration'
   if action=='paddle' and paddle_review is not None:
    checked=paddle_review[person];unit=checked['nativePerSourcePixel']/idle_scale;method='checked replacement paddle head units; source bbox excluded'
   scales[group]=idle_scale*unit;calibration.append({'person':person,'group':group,'idleScale':idle_scale,'sourcePixelUnit':unit,'scale':scales[group],'method':method})
  prepared=[]
  for f in own:
   im=clean_crop(ROOT/f['file'],f['bounds']);scale=scales[f['group']];im=im.resize((max(1,round(im.width*scale)),max(1,round(im.height*scale))),Image.Resampling.NEAREST)
   # Nearest filtering only, opaque silhouettes; no added procedural contour/anatomy.
   resized_size=im.size
   bbox=im.getchannel('A').getbbox()
   if not bbox:raise ValueError('Empty normalized whole body')
   im=im.crop(bbox);anchor=contact_anchor(im);w,h=im.size;d=f['direction'];action=f['action'];paddle_review=paddle_reviews.get(f['group'])
   # Explicit source-group anchor templates are inspectable whole-image landmarks.
   # Paddle alpha bounds include the oar, so pelvis and hand use body-relative landmarks,
   # never the entire image's lowest oar pixel.
   gx=.76 if d in ['E','SE'] else .68 if d=='NE' else .52;gy=.65
   if action=='carry':gx=.76 if d=='E' else .59 if d=='SE' else .5 if d=='S' else .78 if d=='NE' else .73;gy=.65
   seat={'x':body_center_x(im),'y':round(h*.77)}
   if action=='paddle':
    if paddle_review is not None:head_native=paddle_review[person]['frontHeadWidthSourcePixels']*scale
    else:
     front=next(z for z in own if z['group']==f['group'] and z['direction']=='S' and z['phase']==0)
     head_native=head_width(ROOT/front['file'],front['bounds'])*scale
     if reviewed is not None:head_native=reviewed[person]['sources']['paddle']['frontHeadWidthSourcePixels']*scale
    seat={'x':body_center_x(im)-round(head_native*.15) if d in ['E','SE','NE'] else body_center_x(im),'y':round(head_native*(1.4 if d in ['S','N'] else 1.5))}
    anchor={'x':seat['x'],'y':round(h*.96)};gx=.73;gy=.53
    if paddle_review is not None:
     mark=next((z for z in paddle_review[person].get('frames',[]) if z['direction']==d and z['phase']==f['phase']),None)
     if mark:
      def map_point(point):
       raw_w=f['bounds'][2]-f['bounds'][0];raw_h=f['bounds'][3]-f['bounds'][1]
       return {'x':round((point['x']-f['bounds'][0])*resized_size[0]/raw_w)-bbox[0],'y':round((point['y']-f['bounds'][1])*resized_size[1]/raw_h)-bbox[1]}
      if 'seat' in mark:seat=map_point(mark['seat'])
      if 'feetGround' in mark:anchor=map_point(mark['feetGround'])
      else:anchor['x']=seat['x']
      if 'grip' in mark:gx=map_point(mark['grip'])['x']/w;gy=map_point(mark['grip'])['y']/h
   grip={'x':round(w*gx),'y':round(h*gy)}
   prepared.append({'sourceFrame':f,'image':im,'anchor':anchor,'grip':grip,'seat':seat,'scale':scale})
  # One static carry contact pose is the authored hold pose; no marching legs while waiting.
  for action,from_action in [('hold','carry'),('sit','paddle')]:
   for p in list(prepared):
    f=p['sourceFrame']
    if f['action']==from_action and f['phase']==0:prepared.append({**p,'sourceFrame':{**f,'action':action,'phase':0,'poseAliasOf':from_action+'/0'}})
  width=512;x=y=2;row_h=0
  for p in prepared:
   im=p['image'];w,h=im.size
   if x+w+2>width:x=2;y+=row_h+4;row_h=0
   p['pack']=(x,y);x+=w+4;row_h=max(row_h,h)
  atlas=Image.new('RGBA',(width,y+row_h+2));frames=[]
  for index,p in enumerate(prepared):
   f=p['sourceFrame'];im=p['image'];x,y=p['pack'];atlas.alpha_composite(im,(x,y));global_point=lambda q:{'x':x+q['x'],'y':y+q['y']};anchor=global_point(p['anchor'])
   frames.append({'index':index,'action':f['action'],'direction':f['direction'],'frame':f['phase'],'duration':DURATIONS[f['action']],'rect':{'x':x,'y':y,'width':im.width,'height':im.height},'anchor':anchor,'feetGround':anchor,'grip':global_point(p['grip']),'seat':global_point(p['seat']),'cargoIncluded':f['action'] in ['carry','hold'],'source':{'file':f['file'],'sha256':sources[f['file']],'rect':{'x':f['bounds'][0],'y':f['bounds'][1],'width':f['bounds'][2]-f['bounds'][0],'height':f['bounds'][3]-f['bounds'][1]},'scale':p['scale'],'group':f['group'],'poseAliasOf':f.get('poseAliasOf'),'ownerComponentOnly':f['action'] in ['paddle','sit']},'anchorMethod':'stable upper-body root X; planted-foot bottom Y; tool-free whole-body source' if f['action'] not in ['paddle','sit'] else 'body pelvis/sole landmarks, excluding oar extent'})
  present={f['action'] for f in frames};actions=[{'name':name,'frames':count,'duration':DURATIONS[name]} for name,count in PHASES.items() if name in present]
  metadata={'version':3,'archetype':person,'width':atlas.width,'height':atlas.height,'cellWidth':48,'cellHeight':64,'standingBodyHeightNative':28,'sourceDirections':DIRECTIONS,'frames':frames,'actions':actions,'actionMap':{'plant':'bend','harvest':'bend','sow':'bend','wash':'bend','fish':'work','pottery':'work','weave':'work','cook':'work','water':'work'},'calibration':[c for c in calibration if c['person']==person]}
  file=OUT/f'actors-{person}.png';atlas.save(file);save_json(file.with_suffix('.json'),metadata);atlases.append({'archetype':person,'image':file.name,'metadata':file.with_suffix('.json').name})
 complete=all(all(any(f['action']==action and f['direction']==d and f['frame']==phase for f in read_json(OUT/a['metadata'])['frames']) for action,n in PHASES.items() for d in DIRECTIONS for phase in range(n)) for a in atlases)
 save_json(OUT/'manifest.json',{'version':3,'complete':complete,'atlases':atlases,'calibration':'calibration.json','method':'Complete authored 2D images, exact global source crops, five real views and whole-image mirrors only.'})
 save_json(OUT/'calibration.json',{'targetStandingHeightNative':28,'baseCell':[48,64],'alphaCutoff':ALPHA,'originalSources':[{'file':p,'sha256':h} for p,h in sources.items()],'calibration':calibration})
 save_json(OUT/'source-frames.json',{'frames':catalog,'note':'Exact original global source bounds; original PNG bytes preserved. No segmented body assembly.'})
 return {'complete':complete,'atlases':len(atlases),'sourceFrames':len(catalog),'compiledFrames':sum(len(read_json(OUT/a['metadata'])['frames']) for a in atlases)}

def frozen_pose_hashes(front_only=False):
 result={}
 for person in range(10):
  file=OUT/f'actors-{person}.png';meta=OUT/f'actors-{person}.json'
  if not file.exists() or not meta.exists():continue
  im=Image.open(file).convert('RGBA')
  for f in read_json(meta)['frames']:
   if f['action'] in ['paddle','sit'] and (not front_only or f['direction']=='S'):continue
   r=f['rect'];pixels=im.crop((r['x'],r['y'],r['x']+r['width'],r['y']+r['height']))
   result[(person,f['action'],f['direction'],f['frame'])]=(pixels.size,hashlib.sha256(pixels.tobytes()).hexdigest(),f['anchor']['x']-r['x'],f['anchor']['y']-r['y'],f['seat']['x']-r['x'],f['seat']['y']-r['y'],f['grip']['x']-r['x'],f['grip']['y']-r['y'])
 return result

if __name__=='__main__':
 parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('--walk-only',action='store_true');parser.add_argument('--paddle-source');parser.add_argument('--paddle-calibration');parser.add_argument('--paddle-front-source');parser.add_argument('--paddle-front-calibration');args=parser.parse_args();OUT.mkdir(parents=True,exist_ok=True)
 config_path=OUT/'build-config.json';config=read_json(config_path) if config_path.exists() else {}
 PADDLE_SOURCE=Path(args.paddle_source or config.get('paddleSource') or PADDLE_SOURCE).name
 calibration=args.paddle_calibration or config.get('paddleCalibration');PADDLE_CALIBRATION=ROOT/calibration if calibration else None
 if PADDLE_SOURCE!='people-paddle.png' and not PADDLE_CALIBRATION:raise ValueError('Replacement paddle source requires checked head/seat calibration')
 PADDLE_FRONT_SOURCE=Path(args.paddle_front_source or config.get('paddleFrontSource')).name if args.paddle_front_source or config.get('paddleFrontSource') else None
 front_calibration=args.paddle_front_calibration or config.get('paddleFrontCalibration');PADDLE_FRONT_CALIBRATION=ROOT/front_calibration if front_calibration else None
 if PADDLE_FRONT_SOURCE and not PADDLE_FRONT_CALIBRATION:raise ValueError('Front paddle override requires checked head/seat calibration')
 front_only=bool(args.paddle_front_source);before=frozen_pose_hashes(front_only) if args.paddle_source or front_only else None
 if args.walk_only:print(json.dumps({'walkFrames':len(prepare_walk())}))
 else:
  result=compile_atlases(prepare_catalog())
  if before is not None:
   after=frozen_pose_hashes(front_only);changed=[str(k) for k,v in before.items() if after.get(k)!=v]
   if changed:raise ValueError('Frozen non-paddle images/anchors changed: '+','.join(changed))
   result['frozenNonPaddlePosesVerified']=len(before)
  save_json(config_path,{'paddleSource':PADDLE_SOURCE,'paddleCalibration':rel(PADDLE_CALIBRATION) if PADDLE_CALIBRATION else None,'paddleFrontSource':PADDLE_FRONT_SOURCE,'paddleFrontCalibration':rel(PADDLE_FRONT_CALIBRATION) if PADDLE_FRONT_CALIBRATION else None})
  print(json.dumps(result))
