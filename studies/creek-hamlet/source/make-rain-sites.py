"""Sample real static surfaces for rain impacts, in glTF world coordinates."""
import json,struct
from pathlib import Path
import numpy as np
root=Path(__file__).resolve().parent
data=(root.parent/'hamlet.glb').read_bytes()
length=struct.unpack_from('<I',data,12)[0];doc=json.loads(data[20:20+length]);binary=data[28+length:]
def array(index):
    acc=doc['accessors'][index];v=doc['bufferViews'][acc['bufferView']]
    dt={5126:'<f4',5123:'<u2',5125:'<u4'}[acc['componentType']];width=3 if acc['type']=='VEC3' else 1
    return np.frombuffer(binary,dtype=dt,count=acc['count']*width,offset=v.get('byteOffset',0)+acc.get('byteOffset',0)).reshape(-1,width)
rng=np.random.default_rng(712)
points=rng.uniform([-20,-15],[21,15],(2400,2));levels=np.full(len(points),-99.)
for node in doc['nodes']:
    mesh=doc['meshes'][node['mesh']];name=mesh['name']
    if name in ['villager','dog'] or name[:3] in ['043','045','082']:continue
    v=mesh['primitives'][0];pts=array(v['attributes']['POSITION']).copy()*np.array(node.get('scale',[1,1,1]))
    q=node.get('rotation',[0,0,0,1]);co=1-2*q[1]**2;si=2*q[1]*q[3]
    pts[:,[0,2]]=pts[:,[0,2]]@np.array([[co,-si],[si,co]]);pts+=node.get('translation',[0,0,0])
    tri=pts[array(v['indices']).ravel()].reshape(-1,3,3);p=tri[:,0];a=tri[:,1]-p;b=tri[:,2]-p;det=a[:,0]*b[:,2]-a[:,2]*b[:,0]
    low,high=pts.min(axis=0),pts.max(axis=0)
    for idx in np.nonzero(np.all((points>=low[[0,2]]) & (points<=high[[0,2]]),axis=1))[0]:
        x,z=(points[idx,0]-p[:,0],points[idx,1]-p[:,2])
        valid=abs(det)>1e-8
        u=np.divide(x*b[:,2]-z*b[:,0],det,out=np.zeros_like(det),where=valid)
        v2=np.divide(a[:,0]*z-a[:,2]*x,det,out=np.zeros_like(det),where=valid)
        mask=valid&(u>=0)&(v2>=0)&(u+v2<=1)
        if mask.any():levels[idx]=max(levels[idx],(p[mask,1]+u[mask]*a[mask,1]+v2[mask]*b[mask,1]).max())
sites=[[round(x,3),round(h,3),round(z,3)] for (x,z),h in zip(points,levels) if h>-.3]
(root/'rain-sites.json').write_text(json.dumps(sites,separators=(',',':')));print(len(sites),'impact positions')
