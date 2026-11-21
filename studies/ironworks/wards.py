"""Surveyed landmarks, businesses and heavy workshops of the industrial borough."""
from functools import partial
from collection import add
from architecture import station,trainshed,winding,conveyor,mill,power,elevator,retort,pump_station,clocktower,shop,civic
from works import hall,chimney,gas_holder,furnace

WEST='西岭矿务与纺织区'
WORKS='中央钢铁厂'
EAST='东岸动力与仓储区'
RAIL='中央客货站'
HIGH='交易所大街'
SOUTH='南街生活区'
CANAL='运河船闸'
MOTOR='东埠汽车总站'


def structures():
    def landmark(key,name,group,ward,note,pose,design):
        add(key,name,group,ward,note,[pose],design)
    data=[
      ('central_station','中央火车站','铁路',RAIL,'铜顶钟亭下是售票厅，旅客可从街面穿过站房上站台。',(-21,-35.5),station),
      ('platform_shed','弧顶客运站棚','铁路',RAIL,'铸铁柱撑起弧形采光顶，中央玻璃带为候车区采光。',(-22,-28.7),trainshed),
      ('mine_head','双轮煤矿井架','工矿',WEST,'提升钢索越过井口双天轮，通往后方绞车房。',(-113,4.6),winding),
      ('coal_conveyor','斜升选煤栈桥','工矿',WEST,'密布斜撑的高架输送带把筛过的煤送至储煤楼。',(-125,5),conveyor),
      ('cotton_mill','北岸三层纺纱厂','工矿',WEST,'三排连续拱窗为纺纱层供光，端部楼塔与屋顶气窗排走棉尘。',(-121,43.4),mill),
      ('electric_hall','市立汽轮发电厂','工矿',EAST,'宽跨汽轮机大厅面向变电场，立面砖柱承担高窗和吊装屋架。',(112,18),power),
      ('grain_silos','运河谷物筒仓','工矿',EAST,'六座筒仓共用顶部廊道和斗式提升楼，谷物在河岸与货栈间转运。',(70,-2),elevator),
      ('gas_retort','成排煤气干馏炉','工矿',WEST,'耐火砖炉组经过集气管把煤气送至净化区。',(-83,45.6),retort),
      ('canal_pump','东岸泵房','工矿',EAST,'三根弯管把运河来水引向厂内冷却系统。',(72,43),pump_station),
      ('market_clock','交易所报时塔','城镇',HIGH,'铜帽砖塔在商业街转角报时，表盘面向电车线。',(7,-38),clocktower),
      ('chemical_chimney','动力厂独立烟塔','工矿',EAST,'收分砖筒、检修箍与顶冠标明动力厂的位置。',(126,25),lambda m:chimney(m,0,0,31,1.52)),
      ('north_boiler','纺织厂锅炉楼','工矿',WEST,'锅炉和纺纱楼分开布置，外侧场坪用于煤车进出。',(-136,32),lambda m:hall(m,0,0,11,8.7,5.6)),
      ('mill_stack','纺织厂八角基烟囱','工矿',WEST,'锅炉楼后方的烟囱与纺纱水塔共同形成西岭天际线。',(-139,41),lambda m:chimney(m,0,0,24.5,1.23)),
    ]
    for row in data:landmark(*row)
    for key,title,ward,kind,label,pose,l,w,h,detail in [
      ('post','中央邮电局',HIGH,'office','POST & TELEGRAPH',(-44,-35.6),12.5,8.2,8.3,'电报柜台、邮袋分拣和邮车交接集中在车站西侧。'),
      ('exchange','商会交易所',SOUTH,'bank','MERCHANTS EXCHANGE',(1,-80,0,180),16,8.8,8.8,'石柱门廊面向南街，商人来这里办理运费和货款。'),
      ('infirmary','工人诊疗所',SOUTH,'office','BOROUGH INFIRMARY',(-49,-81,0,180),13.2,8.4,6.5,'住院楼的屋顶气窗通风，救护汽车在门前接送病人。'),
      ('fire_house','市消防车库',MOTOR,'fire','FIRE BRIGADE',(87,-61,0,180),13.5,9,6.6,'红色双扇车库门后是泵车车位，后塔用于晾晒水带。'),
      ('bus_garage','汽车修理总库',MOTOR,'garage','MOTOR ENGINEERING',(109,-36),13,8,6.4,'设检修坑和双车道入口，为客车和货车换胎检修。'),
      ('corn_market','玻璃顶市场',HIGH,'market','COVERED MARKET',(-73,-36.1),16.2,8.2,6.8,'集市在带气窗的屋盖下开市，临街摊档出售面包与鲜货。'),
      ('union','工人互助会堂',SOUTH,'hall','MECHANICS INSTITUTE',(-71,-80,0,180),15.4,8.4,7.2,'工人从南街进入会堂与夜校，换班后仍然开放。'),
      ('school','公立实业学校',SOUTH,'hall','TECHNICAL SCHOOL',(-23,-82,0,180),16,10.5,7.6,'教学楼面向工人住宅，后院留出机械实习场地。'),
      ('reading','街区阅览室',SOUTH,'library','FREE LIBRARY',(22,-81,0,180),12.5,8,7.5,'阅览厅利用高窗采光，沿街门廊通往公共书架。'),
      ('customs','河运理货所',EAST,'office','CANAL OFFICE',(68,-35.7),10,7.7,6.8,'货主在桥东登记驳船舱单和出库单。'),
      ('motor_office','公共汽车售票所',MOTOR,'office','OMNIBUS OFFICE',(90,-36.4),12,7.7,5.4,'总站售票所面对主路站牌，驾驶员与售票员在此交班。'),
      ('weigh_office','矿区地磅房',WEST,'garage','WEIGH OFFICE',(-103,-6),8.5,5,4,'矿车出场前在小楼边的地磅称重。'),
    ]:landmark(key,title,'城镇' if ward not in (WEST,EAST) else '工矿',ward,detail,pose,lambda m,k=kind,t=label,l=l,w=w,h=h:civic(m,k,t,l,w,h))
    # Varied plot widths, rooflines and shopfronts preserve the working high street.
    for key,title,label,width,floors,form,paint,x in [
      ('ironmonger','五金工具商','IRONMONGER',8,3,'step','brick',-89),
      ('bootmaker','皮靴铺','BOOTS & SHOES',6.3,2,'bay','kiln',-81.6),
      ('chemist','药房','DISPENSARY',8,3,'mansard','buff',-73.95),
      ('outfitter','工装裁缝铺','WORK CLOTHING',8.4,2,'arcade','brick',-65.3),
      ('bakehouse','街角面包坊','BREAD & FLOUR',7.0,2,'dormer','kiln',-57.2),
      ('printing','报社印刷楼','EVENING GAZETTE',10,3,'step','brick',-47.9),
      ('cooperative','工人合作社','CO-OPERATIVE',11,3,'bay','buff',-36.75),
      ('saddler','皮革修理铺','LEATHER GOODS',6.8,2,'arcade','brick',-27.3),
      ('watchmaker','钟表工坊','WATCH REPAIRS',6,3,'mansard','kiln',-20.35),
      ('tearoom','站前茶室','STATION TEA',7.3,2,'dormer','buff',-13.1),
      ('grocer','南街杂货商','GROCERY',8,2,'arcade','brick',-4.95),
      ('photographer','玻璃顶照相馆','PHOTOGRAPHIC',7.6,3,'mansard','kiln',3.34),
      ('bookshop','书报店','BOOKSELLER',7.15,2,'bay','buff',11.12),
      ('savings','互助储蓄社','SAVINGS OFFICE',8.2,3,'step','brick',19.3),
    ]:
        landmark(key,title,'商铺',HIGH,'临电车大街的商业门面，楼上为住户或作坊。', (x,-59,0,180),
                 lambda m,t=label,l=width,f=floors,s=form,p=paint:shop(m,t,l,f,s,p))

