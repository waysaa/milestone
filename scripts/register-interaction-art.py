"""Register contacts on retained whole sprites. Never rewrites source images."""
import json
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
shelter=[[.47,.94],[.67,.94],[.61,.94],[.57,.94],[.29,.94],[.50,.94],[.44,.94],[.74,.94],[.29,.94],[.41,.94],[.24,.94],[.50,.94],[.45,.94],[.21,.94],[.62,.94],[.38,.94],[.28,.94],[.50,.94]]
fac=[[.58,.95,0],[.5,.75,.32],[.5,.80,.25],[.43,.72,.32],[.5,.9,0],[.46,.82,.32],[.3,.79,.3],[.35,.78,.3],[.65,.94,0],[.35,.76,.32],[.52,.8,.25],[.47,.68,.32],[.4,.9,0],[.7,.73,.32],[.62,.8,.3],[.3,.85,.32],[.28,.96,0],[.5,.75,.32],[.53,.78,.25],[.31,.68,.32],[.48,.87,0],[.41,.75,.32],[.7,.86,.3],[.48,.74,.32]]
obj=[[.5,.75,0],[.5,.9,0],[.55,.85,0],[.47,.94,0],[.52,.65,.32],[.5,.45,.32],[.55,.65,.3],[.48,.86,.25],[.27,.68,.32],[.4,.67,.3],[.31,.58,.3],[.5,.8,0],[.5,.8,0],[.5,.8,0],[.5,.8,0],[.5,.8,0],[.35,.6,.28],[.45,.5,.3],[.4,.74,.3],[.5,.9,.2],[.5,.8,.3],[.4,.38,.32],[.5,.72,.22],[.4,.75,.25],[.5,.55,.3]]
specs={'livingShelters':('v6/shelters',shelter),'livingFacilities':('v6/facilities',fac),'livingObjects':('v6/objects',obj),'compactMill':('v7/mill',[[.35,.66,.32]]),'facilities':('v2/facilities',[[.5,.82,.3] for _ in range(30)]),'props-life':('props-life',[[.5,.78,.25]for _ in range(24)])}
for i,p in {8:[.5,.68,.32],9:[.54,.63,.32],10:[.5,.6,.3],11:[.5,.55,.3],14:[.5,.65,.22],15:[.5,.4,.32],16:[.5,.68,.3],17:[.46,.8,.15],28:[.48,.57,.4,-.4]}.items():specs['facilities'][1][i]=p
specs['compactMachines']=('v7/machines',[[.76,.65,.3],[.5,.5,0]])
result={}
for name,(file,anchors) in specs.items():
 m=json.load(open(ROOT/'public/pixel'/f'{file}.json'));cw=m['width']/m['cols'];ch=m['height']/m['rows'];entries=[]
 for i,params in enumerate(anchors):
  if 'frames' in m:f=next(f for f in m['frames'] if f['index']==i);r=f['rect'];a=f['anchor']
  else:
   f=next(f for f in m['sprites'].values() if f['index']==i);b=f['bounds'];x=i%m['cols']*cw;y=i//m['cols']*ch;r={'x':x+b[0],'y':y+b[1],'width':b[2]-b[0],'height':b[3]-b[1]};a={'x':x+f['anchor'][0],'y':y+f['anchor'][1]}
  u,v,*extra=params;contact={'x':round((r['x']+r['width']*u-a['x'])/cw,6),'y':round((r['y']+r['height']*v-a['y'])/cw,6)};entries.append({'contact':contact,'handHeight':extra[0] if extra else 0,'standX':extra[1] if len(extra)>1 else 0})
 result[name]=entries
(ROOT/'src/interactionArt.ts').write_text('/** Measured contacts on retained complete authored images; offsets per source cell width. */\nexport const INTERACTION_ART = '+json.dumps(result,separators=(',',':'))+' as const;\n')
