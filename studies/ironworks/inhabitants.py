"""Articulated town residents, their work clothes, tools and street routes."""
from collection import add,RECORDS
from wards import HIGH,SOUTH,RAIL,WEST,EAST,WORKS,MOTOR,CANAL


def citizen(m,trade,cloth,hat,tool):
    skirt=trade in ('millhand','nurse','marketwife','rail_traveller')
    m.lathe(0,0,[(.78,.157),(.90,.212),(1.20,.22),(1.39,.18),(1.43,.115)],cloth,12)
    if skirt:m.lathe(0,0,[(.33,.29),(.48,.28),(.88,.17)],'slate' if trade!='nurse' else 'linen',12)
    elif trade in ('smith','mechanic','moulder','baker'):
        m.box(.176,0,.68,.057,.32,.61,'canvas' if trade!='smith' else 'wood')
    m.lathe(.012,0,[(1.41,.079),(1.48,.118),(1.57,.153),(1.68,.144),(1.72,.10)],'skin',12)
    m.box(.151,0,1.55,.05,.068,.067,'skin')
    if hat=='cap':
        m.lathe(0,0,[(1.65,.15),(1.71,.173),(1.77,.105)],'slate',13)
        m.box(.12,0,1.69,.19,.235,.035,'black')
    elif hat=='bowler':
        m.lathe(0,0,[(1.66,.192),(1.70,.193),(1.71,.142),(1.83,.13),(1.87,.07)],'black',14)
    elif hat=='bonnet':
        m.lathe(-.018,0,[(1.64,.142),(1.72,.167),(1.8,.11)],'linen',12)
    else:m.lathe(0,0,[(1.665,.149),(1.78,.14),(1.87,.167),(1.93,.085)],'linen',12)
    for side in (-1,1):
        side_name='left' if side<0 else 'right'
        hip=(0,side*.102,.80)
        m.joint(side_name+'Leg',hip,lambda q:q.beam((0,0,0),(.012,0,-.39),.146,'slate'))
        m.joint(side_name+'Shin',hip,lambda q:q.beam((.012,0,-.38),(-.018,0,-.72),.114,'black' if skirt else 'slate'))
        m.joint(side_name+'Boot',hip,lambda q:q.box(.052,0,-.747,.27,.143,.11,'black'))
        shoulder=(0,side*.205,1.34)
        m.joint(side_name+'Arm',shoulder,lambda q:q.beam((0,0,0),(.01,side*.045,-.26),.133,cloth))
        def forearm(q,s=side):
            q.beam((.01,s*.045,-.26),(.126,s*.033,-.43),.103,cloth)
            q.lathe(.125,s*.034,[(-.50,.055),(-.40,.064)],'skin',8)
            if s>0:return
            if tool in ('case','bag','medical'):
                q.box(.13,-.03,-.78,.34,.19,.25,'wine' if tool=='medical' else 'wood')
                q.beam((.02,-.03,-.54),(.24,-.03,-.54),.035,'brass')
            elif tool in ('hammer','wrench','spade','tongs','flag','brush'):
                l=.69 if tool=='spade' else .37
                q.beam((.03,-.04,-.42),(.13+l,-.04,-.52),.045,'wood' if tool!='wrench' else 'steel')
                if tool=='hammer':q.box(.13+l,-.04,-.59,.13,.14,.23,'iron')
                if tool=='spade':q.box(.13+l,-.04,-.59,.27,.19,.055,'iron')
                if tool=='flag':q.box(.30,-.06,-.77,.27,.034,.27,'red')
                if tool=='brush':q.box(.13+l,-.04,-.62,.14,.11,.2,'canvas')
            elif tool=='lamp':
                q.lathe(.14,-.03,[(-.81,.10),(-.75,.11),(-.62,.092)],'brass',10)
                q.lathe(.14,-.03,[(-.62,.088),(-.51,.074)],'lit',10)
            elif tool in ('news','letter','bolt'):q.box(.13,-.05,-.62,.28,.06,.24,'linen')
        m.joint(side_name+'Forearm',shoulder,forearm)
    if trade=='postman':
        m.beam((.16,.15,1.36),(.18,-.20,.92),.056,'wood')
        m.box(0,-.23,.76,.31,.15,.24,'wood')
    if trade=='pupil':m.box(-.21,0,.87,.17,.28,.33,'wood')


def residents():
    for key,title,ward,cloth,hat,tool,route in [
      ('miner','提灯矿工',WEST,'coal','cap','lamp',[[-108,2],[-113,2]]),
      ('winder_man','绞车看守',WEST,'bottle','cap','wrench',[[-109,16],[-105,16]]),
      ('millhand','棉纺女工',WEST,'cobalt','bonnet','bolt',[[-121,25.4],[-109,25.4]]),
      ('smith','锻工',WORKS,'wine','cap','hammer',[[20.5,38.4],[20.5,39.3]]),
      ('moulder','浇注工',WORKS,'wood','cap','tongs',[[21.5,43.6],[22.4,44.4]]),
      ('mechanic','车间钳工',WORKS,'teal','cap','wrench',[[-7.7,3.4],[-5.2,3.4]]),
      ('electrician','配电技工',EAST,'cobalt','cap','case',[[131,11.5],[137,11.5]]),
      ('stoker','锅炉司炉',EAST,'coal','cap','spade',[[122,27.3],[128,27.3]]),
      ('dockman','系缆工',CANAL,'bottle','cap','tongs',[[36,3],[36,15]]),
      ('stationmaster','客站站长',RAIL,'cobalt','cap','flag',[[-26,-25.8,1.03],[-15,-25.8,1.03]]),
      ('postman','邮递员',HIGH,'cobalt','cap','letter',[[-48,-41.5,.21],[-40,-41.5,.21]]),
      ('baker','面包师',HIGH,'linen','toque','bolt',[[-58.4,-54.8,.20],[-54.8,-54.8,.20]]),
      ('reporter','报贩',HIGH,'ochre','cap','news',[[-53,-54.1,.2],[-46,-54.1,.2]]),
      ('nurse','诊所护士',SOUTH,'linen','bonnet','medical',[[-53,-75.7,.18],[-45,-75.7,.18]]),
      ('pupil','实业学校学生',SOUTH,'teal','cap','bag',[[-29,-76.35,.22],[-18,-76.35,.22]]),
      ('marketwife','搭巴士的摊主',HIGH,'wine','bonnet','bag',[[-20,-42, .20]]),
      ('commuter','乘电车的办事员',HIGH,'slate','bowler','case',[[-72,-46.47,.25]]),
      ('rail_traveller','通勤列车旅客',RAIL,'teal','bonnet','case',[[-20,-25.3,1.02]])]:
        add(key,title,'人物',ward,'在工作场地活动或沿街办事，衣着、随身用品与职业对应。' if len(route)>1 else '按班次候车、上车并在另一站下车。',
            [route[0]],lambda m,k=key,c=cloth,h=hat,t=tool:citizen(m,k,c,h,t),'walk' if len(route)>1 else 'ride')
        RECORDS[-1]['route']=route
        if key=='postman':
            RECORDS[-1].update(service='postclerk',places=[[-45.41,-42.45,.19,0],[86.59,-42.45,.19,0]],
                               detail='两处邮务员分别在中央邮局和东埠站候车，开门时到车尾交接邮袋。')

