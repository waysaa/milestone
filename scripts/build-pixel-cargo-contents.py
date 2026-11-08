#!/usr/bin/env python3
"""Pack complete authored cargo contents; never draw or assemble visible goods."""
from pathlib import Path
import json,hashlib
from PIL import Image,ImageDraw

ROOT=Path(__file__).resolve().parents[1]
SOURCE=ROOT/'designs/people-life-2026-11-07/sources/cargo-contents.png'
TARGET=ROOT/'public/pixel/v4'
KEYS=['grain','vegetables','fish','meal','flour','fiber','cloth','tools']

def build():
 raw=Image.open(SOURCE).convert('RGBA');alpha=raw.getchannel('A')
 canvas=Image.new('RGBA',(192,96));frames=[]
 for i,key in enumerate(KEYS):
  # Each logical source cell is an entire authored cluster, not separate parts.
  sx0=round((i%4)*raw.width/4);sx1=round((i%4+1)*raw.width/4)
  sy0=round((i//4)*raw.height/2);sy1=round((i//4+1)*raw.height/2)
  bbox=alpha.crop((sx0,sy0,sx1,sy1)).point(lambda a:255 if a>=96 else 0).getbbox()
  assert bbox is not None
  b=[bbox[0]+sx0,bbox[1]+sy0,bbox[2]+sx0,bbox[3]+sy0]
  assert b[0]>sx0 and b[1]>sy0 and b[2]<sx1 and b[3]<sy1
  whole=raw.crop(b);whole.putalpha(whole.getchannel('A').point(lambda a:255 if a>=96 else 0))
  scale=8/whole.width;w=8;h=max(1,round(whole.height*scale));whole=whole.resize((w,h),Image.Resampling.NEAREST)
  ax=i%4*48+24;ay=i//4*48+28;x=ax-w//2;y=ay-h
  canvas.alpha_composite(whole,(x,y))
  frames.append({'index':i,'key':key,'rect':{'x':x,'y':y,'width':w,'height':h},'anchor':{'x':ax,'y':ay},'loadingAnchor':{'x':ax,'y':ay},'anchorLocal':{'x':4,'y':h},'baseW':48,'baseH':48,'nativeContentWidth':8,'sourceBounds':b,'sourceScale':scale})
 TARGET.mkdir(exist_ok=True,parents=True);canvas.save(TARGET/'cargo-contents.png')
 meta={'version':1,'image':'/pixel/v4/cargo-contents.png','width':192,'height':96,'cols':4,'rows':2,'cellWidth':48,'cellHeight':48,'baseW':48,'baseH':48,'alphaCutoff':96,'anchorNote':'Global PNG coordinates. Bottom-center loading edge; local to each cell (24,28). Content only, no basket/plate. Draw using the same native48 plate scale as human, not old full-prop .21 width. Adjust world hand-to-basket-mouth offset in renderer if needed.','frames':frames,'source':{'file':str(SOURCE.relative_to(ROOT)),'sha256':hashlib.sha256(SOURCE.read_bytes()).hexdigest(),'method':'Whole authored content cluster alpha96 crop, uniform nearest scaling per goods cluster to8native width, packing only; no visible goods drawing.'}}
 (TARGET/'cargo-contents.json').write_text(json.dumps(meta,ensure_ascii=False,indent=2)+'\n')
 preview=Image.new('RGB',(640,240),'#b9b89b');dr=ImageDraw.Draw(preview)
 for f in frames:
  i=f['index'];r=f['rect'];cut=canvas.crop((r['x'],r['y'],r['x']+r['width'],r['y']+r['height']));x=i%4*160;y=i//4*120
  dr.text((x+10,y+10),f['key'],fill='#303f31');dr.line((x+12,y+98,x+148,y+98),fill='#7b8e71')
  large=cut.resize((cut.width*8,cut.height*8),Image.Resampling.NEAREST);preview.paste(large,(x+48,y+98-large.height),large);preview.paste(cut,(x+132,y+98-cut.height),cut)
 preview.save(ROOT/'designs/people-life-2026-11-07/qa/cargo-contents-native-review.png')
 print('Compiled8 content sprites:',canvas.size,'base48, native widths',[f['rect']['width']for f in frames],'heights',[f['rect']['height']for f in frames])

if __name__=='__main__':build()
