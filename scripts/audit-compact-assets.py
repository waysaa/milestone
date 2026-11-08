"""Read actual runtime animal cutouts and static atlases for alpha/crop/foot defects."""
from pathlib import Path
from PIL import Image
import json
root=Path(__file__).resolve().parents[1];report=[]
sources=['public/pixel/animals-walk']+[f'public/pixel/v2/animals-{d}' for d in ['SE','NE','S','N','feed','idle']]+[f'public/pixel/v6/{k}' for k in ['duck','goose']]+[f'public/pixel/v6/{k}' for k in ['shelters','facilities','objects','crops','woodland','crossings','cargo','goods']]+['public/pixel/v7/rabbit','public/pixel/v8/crane','public/pixel/v7/mill']
for source in sources:
 path=root/(source+'.png');image=Image.open(path).convert('RGBA');meta=json.loads((root/'public/pixel/v7/crossings.json' if source.endswith('/crossings') else path.with_suffix('.json')).read_text());floor=meta.get('alphaFloor',meta.get('alphaCutoff',28));frames=meta['frames'];issues=[]
 # A false white matte covers the whole source, including its outside corners.
 corners=[image.getpixel((x,y))[3] for x,y in [(0,0),(image.width-1,0),(0,image.height-1),(image.width-1,image.height-1)]]
 assert max(corners)<floor,(source,corners)
 for f in frames:
  rect=f['rect'];x,y,w,h=map(int,[rect['x'],rect['y'],rect['width'],rect['height']]);assert 0<=x<x+w<=image.width and 0<=y<y+h<=image.height
  pixels=image.crop((x,y,x+w,y+h));assert pixels.getchannel('A').getextrema()[1]>=floor
  if 'species'in f:
   b=f['contentBounds'];a=f['anchor'];assert b['x']<=a['x']<=b['x']+b['width'];assert abs(a['y']-(b['y']+b['height']-1))<=4,(source,f)
 report.append({'source':source,'frames':len(frames),'cornerAlpha':corners,'alphaRange':image.getchannel('A').getextrema(),'dimensions':image.size,'issues':issues})
output=root/'docs/qa/compact-village-2026-11-08/asset-audit.json';output.parent.mkdir(parents=True,exist_ok=True);output.write_text(json.dumps(report,indent=2)+'\n');print(f'{len(sources)} runtime sources, {sum(r["frames"] for r in report)} complete cutouts checked')
