"""Derive full-image cutout metadata; never rewrite authored PNG pixels."""
from pathlib import Path
from PIL import Image
import json, hashlib
root=Path(__file__).resolve().parents[1]/'public/pixel/v7'
im=Image.open(root/'rabbit.png').convert('RGBA');cw,ch=im.width/6,im.height/5;frames=[]
for row,direction in enumerate(['E','SE','NE','S','N']):
 for col in range(6):
  x,y=round(col*cw),round(row*ch);right,bottom=round((col+1)*cw),round((row+1)*ch)
  bounds=im.getchannel('A').crop((x,y,right,bottom)).point(lambda a:255 if a>=100 else 0).getbbox()
  if not bounds:raise ValueError(f'Empty rabbit/{row}/{col}')
  l,t,r,b=bounds
  frames.append({'species':'rabbit','phase':col,'direction':direction,'rect':{'x':x+l,'y':y+t,'width':r-l,'height':b-t},'contentBounds':{'x':x+l,'y':y+t,'width':r-l,'height':b-t},'anchor':{'x':x+(l+r)/2,'y':y+b-1}})
(root/'rabbit.json').write_text(json.dumps({'version':7,'width':im.width,'height':im.height,'columnWidth':cw,'alphaFloor':80,'frames':frames},indent=2)+'\n')
for name,cols in [('mill',1)]:
 im=Image.open(root/(name+'.png')).convert('RGBA');frames=[]
 for i in range(cols):
  x=round(im.width*i/cols);rgt=round(im.width*(i+1)/cols);l,t,r,b=im.getchannel('A').crop((x,0,rgt,im.height)).point(lambda a:255 if a>=100 else 0).getbbox()
  f={'index':i,'rect':{'x':x+l,'y':t,'width':r-l,'height':b-t},'anchor':{'x':x+(l+r)/2,'y':b-2}}
  frames.append(f)
 (root/(name+'.json')).write_text(json.dumps({'version':7,'width':im.width,'height':im.height,'cols':cols,'rows':1,'alphaCutoff':80,'frames':frames},indent=2)+'\n')
files=[]
for name in ['rabbit','mill']:
 raw=(root/(name+'.png')).read_bytes();meta=json.loads((root/(name+'.json')).read_text());files.append({'file':name+'.png','metadata':name+'.json','width':meta['width'],'height':meta['height'],'frames':len(meta['frames']),'sha256':hashlib.sha256(raw).hexdigest()})
(root/'manifest.json').write_text(json.dumps({'version':7,'source':'OpenAI built-in image generation, 2026-11-08','files':files},indent=2)+'\n')
