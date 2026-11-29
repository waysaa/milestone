"""Walking river porter. Each moving joint has one pivot in the exported GLB."""
from pathlib import Path
import sys
HERE=Path(__file__).resolve().parent
sys.path.insert(0,str(HERE.parents[1]/'creek-hamlet/medieval'))
from studio import w, empty, family, export
from artisans import body, rod, oval, loft

def walker(baker=False):
    root=empty('Baker' if baker else 'River porter')
    body(w,61 if baker else 65,arms=False,part='torso')
    if baker:
        loft(w,[(0,0,1.64,.127,.116),(0,0,1.69,.145,.126),(0,0,1.74,.108,.098)],'e5d7b5',15)
        w.mesh([(-.115,-.148,1.29),(.115,-.148,1.29),(.17,-.17,.96),(-.17,-.17,.96),
                (-.205,-.182,.68),(.205,-.182,.68)],[(0,1,2,3),(3,2,5,4)],'d9cbb1',True)
    torso=w.build('Porter coat and cap',(0,0,.78))
    torso.parent=root
    torso['porterTorso']=True

    def part(name,sign,pivot,parent=None,origin=(0,0,0)):
        obj=w.build(name,pivot)
        obj.parent=parent if parent else root
        for i in range(3):obj.location[i]-=origin[i]
        obj['porterPart']=name
        obj['porterSide']=sign
        return obj

    for sign in [-1,1]:
        x=sign*.104
        hip=(x,0,.79);knee=(x,0,.428);ankle=(x,0,.077)
        rod(w,hip,knee,.095,'766b55',.073,12)
        oval(w,knee,(.075,.077,.074),'766b55',10)
        thigh=part('thigh',sign,hip)
        rod(w,knee,ankle,.073,'796747',.046,12)
        rod(w,(x,0,.09),(x,0,.24),.065,'654e40',.070,12)
        shin=part('shin',sign,knee,thigh,hip)
        oval(w,(x,-.044,.066),(.066,.143,.065),'634a38',12)
        part('shoe',sign,ankle,shin,knee)
        x=sign*.203
        shoulder=(x,0,1.30);elbow=(x,0,1.015);wrist=(x,0,.745)
        rod(w,shoulder,elbow,.088,'a97b58',.064,12)
        oval(w,shoulder,(.089,.088,.090),'a97b58',12)
        upper=part('upperArm',sign,shoulder,torso,(0,0,.78))
        rod(w,elbow,(x,0,.83),.066,'a97b58',.049,12)
        rod(w,(x,0,.85),wrist,.048,'c49370',.043,10)
        oval(w,wrist,(.049,.048,.062),'c49370',12)
        fore=part('forearm',sign,elbow,upper,shoulder)
        if baker and sign==1:
            rod(w,(0,0,0),(0,-.92,0),.026,'936b41',.030)
            oval(w,(0,-.99,0),(.15,.22,.027),'ae8556',12)
            oval(w,(0,-.99,.064),(.109,.15,.063),'c49256',12)
            peel=w.build('peel-and-loaf')
            peel.parent=fore;peel.location=(0,0,-.27)
    export(family(root),HERE/'models'/('walking-baker.glb' if baker else 'river-porter.glb'))

walker()
walker(True)

# The same shallow wicker carrier can hold pottery, produce, linen or a tied sack.
from furnishings import basket, pot, sack
crate=empty('Hand basket')
basket(w,0,0,-.075,.204,.17)
w.build('Willow and split reed').parent=crate
def cargo(kind):
    obj=w.build(kind);obj['cargoKind']=kind;obj.parent=crate
pot(w,-.065,0,.012,.079,.19,'ae7757')
pot(w,.074,-.025,.012,.062,.14,'9a6450')
cargo('pottery')
for x,y,h in [(-.084,0,.11),(.045,.069,.12),(.079,-.066,.10),(0,-.013,.174)]:
    oval(w,(x,y,h),(.062,.057,.060),'bd7652',10)
cargo('fruit')
for x in (-.056,.062):
    rod(w,(x,-.12,.103),(x,.12,.108),.058,'799198',n=12)
cargo('cloth')
sack(w,0,0,.009,(.125,.099,.195))
cargo('sack')
export(family(crate),HERE/'models'/'detail-handbasket.glb')
