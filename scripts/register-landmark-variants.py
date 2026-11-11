"""Pack complete sprites with unchanged dimensions, layout and alpha.
Usage: python register-landmark-variants.py /path/to/source-list.json
Runtime RGB uses quality-100 WebP for the requested further size reduction.
Original and runtime decoded hashes stay distinct. No review images or
redundant source archives are retained in the repository.
"""
from pathlib import Path
from PIL import Image
import hashlib,json,sys

root=Path(__file__).resolve().parents[1]
sources=json.loads(Path(sys.argv[1]).read_text())
assert len(sources)==15 and len({s['id'] for s in sources})==15
images=[Image.open(s['path']).convert('RGBA') for s in sources]
cw=max(im.width for im in images);ch=max(im.height for im in images)
atlas=Image.new('RGBA',(cw*5,ch*3));frames=[]
for i,(s,im) in enumerate(zip(sources,images)):
    x=i%5*cw;y=i//5*ch
    assert im.getchannel('A').getextrema()[0]==0,'Expected actual transparency'
    bounds=im.getchannel('A').point(lambda a:255 if a>=128 else 0).getbbox()
    assert bounds and bounds[0]>0 and bounds[1]>0 and bounds[2]<im.width and bounds[3]<im.height,'Clipped source'
    atlas.paste(im,(x,y))
    frames.append({'index':i,'id':s['id'],'rect':{'x':x,'y':y,'width':im.width,'height':im.height},'contentBounds':{'x':x+bounds[0],'y':y+bounds[1],'width':bounds[2]-bounds[0],'height':bounds[3]-bounds[1]},'anchor':{'x':x+(bounds[0]+bounds[2])/2,'y':y+bounds[3]-1},'sourceSize':[im.width,im.height],'decodedHash':hashlib.sha256(im.tobytes()).hexdigest(),'prompt':s['prompt']})
out=root/'public/pixel/v12';out.mkdir(exist_ok=True)
path=out/'landmarks.webp';atlas.save(path,format='WEBP',quality=100,alpha_quality=100,method=6,exact=True)
decoded=Image.open(path).convert('RGBA')
assert decoded.size==atlas.size,'Encoding changed dimensions'
assert decoded.getchannel('A').tobytes()==atlas.getchannel('A').tobytes(),'Encoding changed alpha'
for i,im in enumerate(images):
    x=i%5*cw;y=i//5*ch
    assert atlas.crop((x,y,x+im.width,y+im.height)).tobytes()==im.tobytes(),sources[i]['id']+' packing changed pixels'
    frames[i]['sourceDecodedHash']=frames[i]['decodedHash']
    frames[i]['decodedHash']=hashlib.sha256(decoded.crop((x,y,x+im.width,y+im.height)).tobytes()).hexdigest()
meta={'version':12,'cols':5,'rows':3,'width':atlas.width,'height':atlas.height,'alphaCutoff':20,'encoding':{'format':'webp','rgb':'lossy','alpha':'lossless','quality':100},'sourceHash':hashlib.sha256(path.read_bytes()).hexdigest(),'frames':frames}
(out/'landmarks.json').write_text(json.dumps(meta,ensure_ascii=False,separators=(',',':'))+'\n')
print(json.dumps({'sprites':len(frames),'size':atlas.size,'bytes':path.stat().st_size,'alphaEquality':True,'rgbLossless':False}))
