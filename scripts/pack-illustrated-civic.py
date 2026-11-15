"""Technical atlas packing of four generated transparent hero cutouts, no repainting."""
from pathlib import Path
from PIL import Image
import hashlib,json,shutil
root=Path(__file__).resolve().parents[1];out=root/'public/illustrated/medieval'
src=Path('/Users/visa/generated_images/exec-a318c6db-ea9f-4790-a417-4569c1632b09.png')
review=Path('/Users/visa/code/time-review/flat-sources');review.mkdir(exist_ok=True)
shutil.copy2(src,review/'civic-heroes-source.png')
im=Image.open(src).convert('RGBA');dst=Image.new('RGBA',(1536,1536));frames=[]
rects=[(0,0,627,700),(627,0,1254,700),(0,700,627,1254),(627,700,1254,1254)]
ids=['town-hall-clocktower','gothic-church','twin-tower-city-gate','pier-sailboat']
for i,rect in enumerate(rects):
 tile=im.crop(rect);bounds=tile.getchannel('A').point(lambda a:255 if a>12 else 0).getbbox();tile=tile.crop(bounds);tile.thumbnail((696,696),Image.Resampling.LANCZOS)
 l=(768-tile.width)//2;b=740;t=b-tile.height;x=i%2*768;y=i//2*768
 dst.alpha_composite(tile,(x+l,y+t))
 frames.append({'index':i,'styleId':ids[i],'bounds':[l,t,l+tile.width,b],'anchor':[384,736],'entranceAnchor':{'x':x+384,'y':y+730},'interaction':{'contact':{'x':0,'y':-.025},'handHeight':0,'standX':0},'rgbaSha256':hashlib.sha256(tile.tobytes()).hexdigest()})
webp=out/'civic.webp';dst.save(webp,'WEBP',quality=94,method=6)
meta={'version':2,'smooth':True,'cols':2,'rows':2,'cellSize':768,'alphaCutoff':0,'frames':frames}
(out/'civic.json').write_text(json.dumps(meta,indent=2)+'\n')
url='/illustrated/medieval/civic.webp';record={'source':url,'image':url,'width':1536,'height':1536,'encodedWidth':1536,'encodedHeight':1536,'sha256':hashlib.sha256(webp.read_bytes()).hexdigest(),'beforeBytes':src.stat().st_size,'afterBytes':webp.stat().st_size,'quality':94,'lossless':False,'alphaLosslessAfterResize':True,'sourcePacking':'smooth-whole-generated-cutouts'}
(out/'manifest-records-civic.json').write_text(json.dumps([record],indent=2)+'\n')
qa=Image.new('RGBA',dst.size,'#a9b47a');qa.alpha_composite(dst);qa.convert('RGB').resize((1000,1000)).save(review/'civic-validation.jpg')
print(json.dumps(meta));print(record)
