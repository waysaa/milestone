"""Open market counters with silhouettes and preparation tools specific to their wares."""
from pathlib import Path
import sys
sys.path.insert(0,str(Path(__file__).resolve().parent))
from extension import *

def counter(x,y,w,d,h):
    for u in (-1,1):
        for v in (-1,1):pole((x+u*w*.42,y+v*d*.38,.02),(x+u*w*.42,y+v*d*.38,h),.069,'916945')
    for j in range(4):box(x,y+(j-1.5)*d/4,h,w,d*.24,.078,choice(['ad865c','b79466','a78057']),.015)

def stallVegetables():
    section('123 • Two wicker tiers and root bunches')
    counter(-.23,.14,1.56,.62,.61);counter(.59,-.35,.87,.49,.32)
    for x,y,z,r,col in [(-.64,.15,.65,.27,'a7b96d'),(-.02,.09,.65,.265,'a3aa67'),(.60,-.34,.36,.26,'c6965e')]:
        basket(x,y,z,r,.16)
        for j in range(6):
            a=j*2.4;u=x+.12*cos(a);v=y+.09*sin(a)
            if x<.3:rosette(u,v,z+.115,.13,.13,[col,'849758','b4ba78'],5)
            else:raised(u,v,z+.09,.057,.153,'be7950');leaves(u,v,z+.22,.09,.11,.05,'869657',a)
    for i in range(4):leaves(.94,-.16,.015,.26,.21,.08,'8b995d',i*1.45)

def stallFreshFish():
    section('126 • Fish laid across a beached split-log counter')
    half_log(0,0,.42,2.25,.49,'856147')
    for x in (-.73,.73):stone(x,0,0,.24,.30,.29,'9e9583')
    for j in range(7):box(-.84+j*.28,0,.705,.19,.72,.051,'ac9069',.009)
    for x,y,angle in [(-.62,.015,.09),(-.19,.02,-.08),(.26,-.02,.08)]:
        h=.74
        rings=[[(x+cos(a)*r,y+u,h+sin(a)*r*.70) for a in [i*TAU/8 for i in range(8)]] for u,r in [(-.31,.014),(-.21,.081),(-.04,.106),(.13,.061),(.21,.028)]]
        loft(rings,lambda j,i:'688780' if i<4 else 'bcc6aa',.04)
        panel([(x,y+.18,h+.016),(x-.102,y+.33,h+.029),(x+.10,y+.31,h+.023)],'87a399',.021)
        raised(x+.043,y-.20,h+.038,.018,.018,'403f35')
    basket(.86,.15,.73,.18,.13);coil(-.94,-.49,0,.21)

def stallMilk():
    section('130 • Cool-stone milk bench and a hanging covered pail')
    for x,y,r in [(-.6,0,.42),(-.04,.12,.38),(.52,.08,.43)]:stone(x,y,0,r,r*.77,.36,'989789')
    box(0,.04,.398,1.90,.72,.12,'aba795',.095)
    for x,r,h in [(-.60,.20,.45),(-.12,.22,.52),(.36,.15,.30)]:
        pot(x,.045,.46,r,h,'c3a47a');ellipse(x,.045,.46+h-.024,r*.46,r*.46,.013,'e3d8b2')
    pole((.89,.24,0),(.89,.24,1.60),.083);pole((.90,.23,1.52),(.42,.23,1.50),.054)
    pathbeam([(.49,.22,1.48),(.53,.19,1.26),(.45,.17,1.06)],.025,.026,'bd9a65')
    basket(.45,.19,.87,.16,.21);ellipse(.45,.19,1.08,.169,.16,.024,'dbc298')

def stallHoney():
    section('132 • Straw skeps, cut combs and honey jars')
    for x,y,r,h in [(-.65,.13,.37,.84),(-.14,.34,.30,.61)]:
        profile=[(0,1),(.23,1),(.49,.92),(.71,.76),(.86,.53),(1,.16)]
        lathe(x,y,0,r,h,profile,'bc9247')
        for j in range(1,7):
            t=j/8;rad=r*(1 if t<.28 else 1-(t-.28)**1.6*1.38)
            lathe(x,y,h*t,rad,.032,[(0,1),(1,.99)],'d3ae65')
        box(x,y-r*.99,.12,.13,.022,.075,'6c5536',.016)
    counter(.53,-.02,.99,.67,.54)
    for x,y,r,h in [(.32,.05,.14,.26),(.66,.16,.16,.29),(.67,-.15,.11,.19)]:
        pot(x,y,.586,r,h,'a7683d');ellipse(x,y,.566+h,r*.51,r*.51,.012,'d8a24d')
    for j in range(5):
        x=.14+j*.083;lathe(x,-.21,.585,.061,.057+.032*(j%2),[(0,1),(1,1)],'e1b351',6)
    pole((-.94,.33,0),(-.95,.35,1.32),.061);box(-.92,.30,1.16,.41,.06,.18,'b7935e',.028)

MARKET={123:stallVegetables,126:stallFreshFish,130:stallMilk,132:stallHoney}
if __name__=='__main__':
    ELEMENTS.update(MARKET)
    export_elements(MARKET)
