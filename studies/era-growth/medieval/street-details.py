"""Reusable fittings and distant tree silhouettes from the original river town."""
from pathlib import Path
import sys

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parents[1] / 'creek-hamlet/medieval'))
from studio import bpy, w, export, rng
from quay_market import crate, barrel, line, lantern, rod, OAK, pot, leaf, flower
import vales

def write(key, make, target_faces=None):
    rng.seed(key)
    make()
    ob = w.build(key)
    ob.data.validate(clean_customdata=False)
    if target_faces:
        decimate = ob.modifiers.new('Distant crown', 'DECIMATE')
        decimate.ratio = min(1, target_faces / len(ob.data.polygons))
        bpy.context.view_layer.objects.active = ob
        bpy.ops.object.modifier_apply(modifier=decimate.name)
    export([ob], HERE / 'models' / ('detail-'+key+'.glb'))
    mesh = ob.data
    bpy.data.objects.remove(ob, do_unlink=True)
    bpy.data.meshes.remove(mesh)

def market_line():
    a, b = (-3.3,0,3.64), (3.3,0,3.82)
    for x,y,z in [a,b]:
        rod(w,(x,y,0),(x,y,z+.12),.076,OAK[1],.049,8)
    line(w,a,b)
    lantern(w,-3.30,-.07,2.53)

def cargo():
    barrel(w,-.50,.15,0,.33,.82)
    barrel(w,-.07,.64,0,.28,.65)
    crate(w,.37,-.12,.03,.67,.52,.46)
    crate(w,.44,-.06,.50,.49,.43,.30)

def doorstep():
    for x,y,h,col in [(-.18,0,.31,'c58b68'),(.17,.13,.45,'ac7258')]:
        pot(w,x,y,0,.20,h)
        for k in range(8):
            a=k*2.4
            leaf(w,x,y,h,a,.23,.077,.25,'75845a')
            if k%3==0:flower(w,x+.07*k/8,y,h+.24,.085,col)

write('market-line', market_line)
write('quay-cargo', cargo)
write('doorstep', doorstep)
# Preserve the closed crown lobes at distance. Detached individual leaf cards
# on the full-size orchard trees are smaller than a pixel at this range.
vales.leaf = lambda *args: None
for shape in ['poplar','apple','hazel']:
    write(shape, lambda:vales.orchard_crown(w,shape), 790)
