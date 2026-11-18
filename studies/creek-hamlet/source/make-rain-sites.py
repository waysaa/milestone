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
points=rng.uniform([-43,-31],[43,31],(5100,2));levels=np.full(len(points),-99.)
for node in doc['nodes']:
    mesh=doc['meshes'][node['mesh']];name=mesh['name']
    if name in ['villager','dog'] or name[:3] in {f'{n:03d}' for n in (*range(43,53),82,83,84,85)}:continue
    v=mesh['primitives'][0];pts=array(v['attributes']['POSITION']).copy()*np.array(node.get('scale',[1,1,1]))
    q=node.get('rotation',[0,0,0,1]);co=1-2*q[1]**2;si=2*q[1]*q[3]
    pts[:,[0,2]]=pts[:,[0,2]]@np.array([[co,-si],[si,co]]);pts+=node.get('translation',[0,0,0])
    tri=pts[array(v['indices']).ravel()].reshape(-1,3,3);p=tri[:,0];a=tri[:,1]-p;b=tri[:,2]-p;det=a[:,0]*b[:,2]-a[:,2]*b[:,0]
    low,high=pts.min(axis=0),pts.max(axis=0)
    # Only a small patch of the terrain can underlie any single rain impact.
    bounds_low=tri[:,:,[0,2]].min(axis=1);bounds_high=tri[:,:,[0,2]].max(axis=1)
    for idx in np.nonzero(np.all((points>=low[[0,2]]) & (points<=high[[0,2]]),axis=1))[0]:
        px,pz=points[idx];hits=(bounds_low[:,0]<=px)&(bounds_high[:,0]>=px)&(bounds_low[:,1]<=pz)&(bounds_high[:,1]>=pz)
        if not hits.any():continue
        A,B,P,D=a[hits],b[hits],p[hits],det[hits]
        x,z=(px-P[:,0],pz-P[:,2])
        valid=abs(D)>1e-8
        u=np.divide(x*B[:,2]-z*B[:,0],D,out=np.zeros_like(D),where=valid)
        v2=np.divide(A[:,0]*z-A[:,2]*x,D,out=np.zeros_like(D),where=valid)
        mask=valid&(u>=0)&(v2>=0)&(u+v2<=1)
        if mask.any():levels[idx]=max(levels[idx],(P[mask,1]+u[mask]*A[mask,1]+v2[mask]*B[mask,1]).max())
sites=[[round(x,3),round(h,3),round(z,3)] for (x,z),h in zip(points,levels) if h>-.3]
(root/'rain-sites.json').write_text(json.dumps(sites,separators=(',',':')));print(len(sites),'impact positions')
