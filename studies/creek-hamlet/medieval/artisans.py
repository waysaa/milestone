"""Clothed figures with fitted sleeves and a fixed hand-to-tool registration."""
from carriers import *
from herbarium import leaf

# Dress, sleeves, headwear, physique and measured standing height.
LIVERY=[
 (BLUE,'ac9278','cfbe98','kerchief',.96,1.66),('bfb398','927f64','8e7660','hood',1.16,1.72),
 ('784a4c','806857','993f39','cap',.94,1.73),('a08243','96773c','c7a365','kerchief',1,1.72),
 ('798261','8d7259','765c46','cap',1.08,1.68),('89674c','a88b67','9a7e59','hood',1,1.61),
 ('a75940','aa7652','826343','cap',1.10,1.68),('4f6472','67798b','e1d6bf','veil',.99,1.58),
 ('8c7664','8d755a','8c6d52','cap',.90,1.74),('a9904d','556a50','b29248','hood',1,1.76),
 ('b7a58a','c2b292','aa8a55','skep',1.08,1.69),('785747','866652','8a7562','cap',.99,1.70)]
SKIN=['d8a581','bd896d','c79371','c18d69','c99373','bb8968']
GRIPS=[((-.22,-.33,.91),(.21,-.33,1.11)),((-.15,-.33,.77),(.13,-.35,.78)),
 ((-.14,-.28,1.03),(.12,-.29,1.10)),((-.10,-.40,1.43),(.21,-.31,.95)),
 ((-.23,-.34,.92),(.24,-.24,1.29)),((-.24,-.32,.96),(.14,-.34,1)),
 ((-.09,-.27,1.43),(.21,-.40,1.37)),((-.2,-.33,1.00),(.18,-.35,1.04)),
 ((-.2,-.31,1.05),(.19,-.29,1.12)),((-.25,-.21,1.55),(.18,-.32,1.02)),
 ((-.22,-.32,.92),(.23,-.32,.93)),((-.17,-.36,.97),(.22,-.40,1.05))]

def cloth_tube(w,a,b,r,end,col):
    rod(w,a,b,r,col,end,12)

def fitted_arms(w,hands,build,slack,lean,sleeve,skin):
    for j,(x,y,z) in enumerate(hands):
        side=(-1,1)[j];shoulder=(side*.209*build,-lean*.72,1.32-slack)
        elbow=(side*(.255+abs(x)*.23),(y+shoulder[1])*.35,min(1.29,(z+1.19)/2)-.074)
        cloth_tube(w,shoulder,elbow,.087,.069,sleeve);oval(w,elbow,(.071,.070,.071),sleeve,10)
        cloth_tube(w,elbow,(x,y,z),.066,.047,sleeve)
        oval(w,(x,y,z),(.052,.057,.060),skin,12)

def body(w,k,hands=None,lean=0,stride=0,arms=True,part='whole'):
    index=(k-59)%12;coat,sleeve,hat,style,build,height=LIVERY[index]
    skin=SKIN[index%6]
    hair=['7a573e','59493e','79614f','71503e','64503f','9d8771'][index%6]
    skirt=style in ('kerchief','veil') and index!=3
    slack=.08 if index in (1,4,5,11) else 0
    with placed(w,scale=height/1.70):
        for side in (-1,1):
            if part not in ('whole',side):continue
            x=side*.112*build;foot=(x+side*.041,side*stride,.075)
            knee=(x+side*.027,-.033+side*stride*.53,.44-slack)
            cloth_tube(w,(x,0,.87-slack),knee,.096,.077,'655f4d')
            cloth_tube(w,knee,(foot[0],foot[1],.10),.071,.052,'766952')
            oval(w,(foot[0],foot[1]-.049,.072),(.076,.135,.067),'69503d',12)
            loft(w,[(foot[0],foot[1],.062,.067,.088),(foot[0],foot[1],.16,.059,.072),(foot[0],foot[1],.22,.069,.074)],OAK[0],11)
        if part in (-1,1):return
        def waist(z,rx,ry):return (0,-lean*(z-.58),z-slack,rx*build,ry)
        rings=[waist(.20 if skirt else .67,.267 if skirt else .215,.187),waist(.81,.219,.155),waist(.98,.164,.13),waist(1.19,.224,.157),waist(1.34,.224,.13),waist(1.41,.113,.094)]
        loft(w,rings,coat,24,.069,True)
        loft(w,[waist(.943,.177,.146),waist(.986,.179,.143)],'674c39',20)
        box(w,0,-.149-lean*.36,.97-slack,.068,.023,.046,GOLD)
        ny=-lean*.83
        rod(w,(0,ny,1.36-slack),(0,ny-.011,1.51-slack),.066,skin,.072,12)
        oval(w,(0,ny-.026,1.544-slack),(.113,.103,.148),skin,16)
        oval(w,(0,ny-.127,1.537-slack),(.030,.029,.039),skin,12)
        for side in (-1,1):
            oval(w,(side*.105,ny-.018,1.53-slack),(.023,.035,.038),skin,10)
            oval(w,(side*.043,ny-.119,1.568-slack),(.014,.008,.009),'50453c',10)
            rod(w,(side*.026,ny-.123,1.59-slack),(side*.071,ny-.111,1.586-slack),.009,hair,n=5)
        rod(w,(-.029,ny-.115,1.49-slack),(.029,ny-.116,1.486-slack),.007,'9e6956',n=5)
        oval(w,(0,ny+.011,1.611-slack),(.121,.110,.088),hair,15)
        if style in ('kerchief','veil','hood'):
            loft(w,[(0,ny+.04,1.43-slack,.125,.083),(0,ny+.013,1.60-slack,.127,.104),(0,ny,1.67-slack,.104,.089),(0,ny,1.70-slack,.059,.052)],hat,16)
            # The cowl falls behind the ears. Its two turned edges frame one face.
            for side in (-1,1):
                bend(w,[(side*.082,ny-.092,1.642-slack),(side*.110,ny-.071,1.58-slack),
                        (side*.108,ny-.041,1.47-slack),(side*.15,ny+.024,1.39-slack)],.018,hat,7)
            if style=='veil':cloth(w,-.13,ny+.08,1.61-slack,.26,.34,hat)
        elif style=='skep':
            loft(w,[(0,ny,1.43-slack,.132,.124),(0,ny,1.62-slack,.134,.125),(0,ny,1.70-slack,.065,.064)],hat,16)
            for j in range(6):box(w,-.075+j*.030,ny-.119,1.53-slack,.012,.012,.12,OAK[0])
        else:
            loft(w,[(0,ny,1.61-slack,.128,.119),(-.02,ny,1.68-slack,.143,.128),(-.042,ny,1.70-slack,.099,.083)],hat,16)
        if index in (1,4,6,8,11):
            for j in range(7):
                a=(j-3)*.31
                oval(w,(.088*math.sin(a),ny-.102*math.cos(a),1.468-slack+.015*abs(j-3)),(.026,.016,.037),hair,8)
        # Neck opening, leather pouch and the stitched edge of the front panel.
        for side in (-1,1):
            rod(w,(side*.079,ny-.066,1.392-slack),(0,ny-.144,1.325-slack),.017,sleeve,n=6)
        oval(w,(.167*build,-.082,.884-slack),(.073,.060,.090),OAK[2],10)
        for level in (1.18,1.24,1.30):
            oval(w,(0,-.158-lean*(level-.6),level-slack),(.013,.012,.014),GOLD,8)
        if index in (0,1,4,6,8):
            w.mesh([(-.15,-.153,.94-slack),(.15,-.153,.94-slack),(.18,-.19,.49-slack),(-.18,-.19,.49-slack)],[(0,1,2,3),(3,2,1,0)],'c7b992' if index<2 else '897052')
        if arms:
            fitted_arms(w,hands or GRIPS[index],build,slack,lean,sleeve,skin)

def profession(w,k):
    index=k-59;h=LIVERY[index][5]/1.70
    body(w,k,lean=.07 if k in (60,63,70) else 0,stride=.10 if k in (62,68,70) else .025)
    with placed(w,scale=h):
        if k==59:
            bowl(w,0,-.80,0,.48,.80,OAK[1])
            for a,b in [(GRIPS[index][0],(-.23,-.74,.63)),(GRIPS[index][1],(.21,-.74,.69))]:rod(w,a,b,.021,OAK[2])
            cloth(w,-.24,-.62,.86,.48,.31,BLUE)
        elif k==60:sack(w,0,-.34,0,(.28,.21,.82))
        elif k==61:
            box(w,-.08,-.30,1.04,.27,.20,.043,OAK[1]);rod(w,(.12,-.29,1.10),(.014,-.35,1.072),.012,FLAX)
        elif k==62:rod(w,(-.29,-.46,1.77),(.65,-.18,.018),.029,OAK[2])
        elif k==63:
            barrel(w,-.14,-.65,0,.34,.86)
            rod(w,(.24,-.24,1.29),(.16,-.51,1.49),.032,OAK);box(w,.16,-.51,1.49,.21,.105,.107,OAK[1])
        elif k==64:
            for j in range(26):
                a=j*2.4;offset=.087*math.sqrt(j/26)
                rod(w,(-.53,-.31+offset*math.sin(a),.96+offset*math.cos(a)),(.42,-.35+offset*math.sin(a),1.03+offset*math.cos(a)),.014,'bdab72',n=4)
        elif k==65:
            rod(w,(0,-.14,1.48),(.95,-.64,1.18),.023,IRON);oval(w,(1,-.66,1.16),(.154,.128,.12),'ca966c')
        elif k==66:
            oval(w,(0,-.30,1.04),(.25,.121,.108),'e5d9be');basket(w,.24,-.05,.57,.122,.17)
        elif k==67:
            for sign in (-1,1):box(w,sign*.105,-.30,1.068,.205,.24,.052,FLAX)
            bend(w,[(0,-.45,1.06),(.07,-.48,.94),(.19,-.29,1.12)],.008,FLAX)
        elif k==68:
            loft(w,[(-.25,-.21,1.34,.085,.085),(-.25,-.21,1.43,.067,.067),(-.25,-.21,1.48,.033,.033)],GOLD,15)
            rod(w,(-.25,-.21,1.47),(-.25,-.21,1.57),.018,OAK);rod(w,(.08,-.32,1.02),(.30,-.32,1.02),.043,FLAX)
        elif k==69:
            loft(w,[(0,-.31,.84,.20,.18),(0,-.31,1.02,.19,.17),(0,-.31,1.22,.06,.06)],'b99a62',16)
            for j in range(6):
                r=.20-.016*j;loft(w,[(0,-.31,.85+j*.052,r,r*.9),(0,-.31,.873+j*.052,r,r*.9)],'c6a969',16)
        elif k==70:
            for j in range(3):bend(w,[(-.63,-.41,1.06+j*.038),(-.17,-.36,.97),(.22,-.40,1.05),(.80,-.42,1.11)],.011,'bba271',6)
