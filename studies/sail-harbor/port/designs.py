"""Design register. Ship lengths are scene dimensions in metres, not reconstructions."""
WARDS = [
    ('船坞西岬', '龙骨坡道', -65,-26,67),
    ('商栈埠', '天秤街', -48,2,36),
    ('领航台地', '罗盘阶街', -17,13,5),
    ('旅人港', '朝圣者街', 17,13,-5),
    ('行会湾', '染帆巷', 48,2,-36),
    ('守望岬', '信旗大道',65,-26,-67),
]
# Ship name, duty, hull length, beam, rig, mast count, deck fit, hull profile.
FLEET = [
('金狮大帆舰','战船',25,6.2,'混合帆',3,'高艉廊','galleon'),
('红隼巡洋舰','战船',18,4.4,'混合帆',3,'低艉廊','race'),
('港卫桨帆舰','战船',19,3,'三角帆',2,'长桨列','galley'),
('仪仗旗舰','战船',22,5.6,'横帆',3,'雕金艉楼','carrack'),
('灯号通报艇','战船',8,1.9,'纵帆',1,'信旗架','cutter'),
('海峡护航舰','战船',17,4.8,'横帆',2,'双层舷窗','galleon'),
('侦巡快桨船','战船',11,1.8,'三角帆',1,'轻桨列','galley'),
('港尉座艇','战船',9,2.3,'无帆',0,'仪仗座棚','barge'),
('海岬值守舰','战船',14,3.3,'三角帆',2,'短艉楼','xebec'),
('蓝带商用弗吕特船','货船',20,5.9,'混合帆',3,'货舱盖','fluyt'),
('香料远洋大帆船','货船',24,6.5,'混合帆',3,'陶罐货架','carrack'),
('北海运木船','货船',16,4.5,'横帆',2,'原木束','fluyt'),
('酒桶沿岸船','货船',13,3.8,'斜撑帆',1,'酒桶架','hoy'),
('羊毛货驳','货船',10,3.7,'无帆',0,'软包货垛','barge'),
('谷物平底船','货船',12,3.5,'斜撑帆',1,'舱口围板','barge'),
('运盐浅吃水船','货船',9,3.1,'三角帆',1,'盐筐','hoy'),
('青瓷商船','货船',17,4.9,'硬帆',2,'瓷箱','junk'),
('红海单桅商舟','货船',14,3.5,'三角帆',1,'绳缚货包','dhow'),
('橄榄油沿岸船','货船',11,3.3,'三角帆',2,'双耳油罐','dhow'),
('布匹快运船','货船',12,2.9,'纵帆',2,'彩布卷','cutter'),
('岛际果品驳','货船',8,2.7,'斜撑帆',1,'果筐','hoy'),
('朝圣客帆船','客船',17,4.8,'混合帆',2,'朝圣客舱','carrack'),
('双岸横渡船','客船',8,2.6,'无帆',0,'横向长凳','barge'),
('使节画舫','客船',12,2.8,'无帆',0,'绸幔华盖','barge'),
('邮路客艇','客船',9,2.2,'纵帆',1,'邮袋座舱','cutter'),
('沿海客运帆船','客船',14,3.7,'斜撑帆',2,'有窗客舱','hoy'),
('潟湖贡多拉','客船',7,1.3,'无帆',0,'偏置桨位','gondola'),
('群岛摆渡舟','客船',6,1.7,'三角帆',1,'遮阳凉棚','dhow'),
('乐师游舫','客船',10,3.2,'无帆',0,'演奏亭','barge'),
('信使轻艇','客船',6.8,1.5,'无帆',0,'信箱','cutter'),
('引水帆艇','作业船',8,2.3,'纵帆',1,'测深索','cutter'),
('沙洲探测船','作业船',10,2.5,'三角帆',2,'探杆架','caravel'),
('远海探航卡拉维尔','作业船',15,3.6,'三角帆',3,'海图桌','caravel'),
('鲱鱼网船','作业船',12,3.6,'横帆',2,'晒网架','hoy'),
('延绳钓舟','作业船',7,1.9,'三角帆',1,'延绳篮','dhow'),
('采贝平舟','作业船',5,1.8,'无帆',0,'贝筐','barge'),
('补给淡水船','作业船',8.5,3,'斜撑帆',1,'水桶','hoy'),
('桅木浮吊驳','作业船',11,3.8,'无帆',0,'人字吊架','barge'),
('领航员接送艇','作业船',5.8,1.6,'无帆',0,'双桨','cutter'),
('帆匠修缮船','作业船',8,2.8,'斜撑帆',1,'补帆台','barge'),
]
# Ten different buildings per ward. Each plan and its exterior trade fitting are modelled.
BLOCKS = [
'''龙骨放样棚 shed frame|制桨工房 timber oars|船钉锻坊 chimney forge|木料量尺所 stepped timber|沥青煮房 kiln pots|滑轮匠铺 gable blocks|缆索长廊 arcade coil|修船师宅 loggia frame|木匠学徒院 court bench|桅木干燥库 warehouse timber''',
'''海关秤房 stepped scales|香料交易廊 arcade spice|羊毛拍卖所 hall bales|葡萄酒栈 cellar barrels|谷物高仓 warehouse sacks|外商会馆 court porcelain|银秤兑换所 gable coins|瓷器货行 loggia porcelain|油瓮储库 flat jars|账簿印刷铺 timber press''',
'''航海学馆 dome globe|制图师楼 stepped chart|引航员公所 loggia flags|测候观台 tower vane|星盘工坊 gable dial|港务议事厅 hall bell|报时钟楼 tower clock|公共藏图院 court scroll|信札驿站 timber letters|旅券登记厅 arcade book''',
'''旅人宿院 court beds|客船票亭 loggia tickets|面包烤坊 kiln bread|三帆客栈 timber sign|海边小礼拜堂 chapel bell|行李寄存栈 warehouse trunks|公共浴堂 dome jars|济贫施粥所 arcade bowls|果酒小馆 cellar cups|泉水洗衣房 flat linen''',
'''绯红染坊 chimney dye|制帆大屋 shed canvas|花边织房 timber loom|陶器窑坊 kiln pottery|黄铜灯匠铺 gable lamps|玻璃吹制作坊 chimney glass|羊皮纸铺 loggia sheets|毛织行会馆 hall cloth|皮匠庭院 court hides|靛蓝布仓 stepped indigo''',
'''瞭望灯塔 beacon light|信旗台 tower flags|海关检查门 gate crest|领港卫所 hall pennant|巡夜更房 timber lantern|海员救济院 court beds|守望人礼拜室 chapel cross|海堤石匠棚 shed stones|值更钟亭 loggia bell|引航补给仓 warehouse casks''',
]
PEOPLE = [
'船匠:围裙:木槌 船台学徒:便帽:角尺 捻缝工:头巾:麻束 锯木工:坎肩:木板',
'香料商:长袍:秤盘 行栈账房:短上衣:账册 搬桶工:头巾:小桶 瓷行掌柜:长袍:瓷瓶',
'领航员:披肩:星盘 制图师:便帽:卷图 市政书记:皱领:羽笔 钟楼值守人:坎肩:钥匙',
'客船管事:短上衣:船票 朝圣旅人:披肩:手杖 客栈女主人:长裙:陶杯 邮差:便帽:信囊',
'染布匠:围裙:布匹 女织工:长裙:梭子 制帆师:头巾:帆卷 铜匠:围裙:铜壶',
'港卫军官:皱领:旗帜 守塔人:坎肩:风灯 港口医护:长裙:药篮 领港使节:披肩:文书',
]
# Six street furnishings and four market or garden elements per district.
STREET = [
'龙骨支墩:cradle 木工虎钳台:vice 帆杆靠架:oars 拧索转盘:reel 卷材棚架:timber 临坞踏梯:ladder',
'公平秤架:scales 关税告示板:board 骡车货架:cart 绳捆托盘:pallet 石砌量斗:measure 运桶滚道:ramp',
'铜面日晷:dial 航路方位柱:sign 风向标柱:vane 港历公告架:board 露天星仪:globe 读图石桌:chart',
'送客长凳:bench 候船雨棚:awning 饮水泉池:fountain 行李推车:cart 旅社招牌:sign 洗衣石台:wash',
'染布横架:linen 织布机:loom 张帆框:canvas 晾皮架:hides 工坊水井:well 熔料炉:forge',
'巡更铜钟:bell 港口旗杆:flags 报潮刻柱:gauge 灯油储柜:cabinet 海堤界碑:marker 守夜火盆:brazier',
]
GOODS = [
'松木板材:planks 亚麻绳盘:coil 橡木桅坯:timber 嵌缝麻束:fibre',
'肉桂捆:cinnamon 胡椒麻袋:spice 橄榄油罐:jars 羊毛包:bales',
'折叠海图:chart 羊皮卷册:scroll 墨水瓶匣:ink 黄铜圆规:divider',
'柑橘果树:orange 葡萄棚架:vine 迷迭香盆:herb 无花果树:fig',
'茜草染料筐:roots 靛蓝布卷:indigo 亚麻种植畦:flax 手绘釉盘:porcelain',
'石松:pine 海风柏:cypress 月桂树:laurel 滨海芦丛:reeds',
]
WORKS = [
('潮门双塔','gate',5),('拱形海堤','arches',5),('外港灯船系标','buoy',5),
('重货踏轮吊','crane',1),('商栈卸货石埠','pier',1),('两段式驳运坡','slip',1),
('龙骨船台','stocks',0),('吊桅架','sheer',0),('半成品船肋','ribs',0),
('海员登岸石阶','steps',3),('红篷旅客长埠','float',3),('行李绞盘','winch',3),
('领航旗楼深水码头','signals',2),('铜面潮时钟','tideclock',2),
('染坊导水渠','flume',4),('晒帆廊桥','clothbridge',4),
]
def entries():
    rows=[]
    def add(group,name,ward,**fields):
        rows.append(dict(id=len(rows)+1,group=group,name=name,ward=ward,**fields))
    for i,(name,group,length,beam,rig,masts,fit,hull) in enumerate(FLEET):
        ward={'战船':5,'货船':1,'客船':3,'作业船':[0,2,4][i%3]}[group]
        add(group,name,ward,length=length,beam=beam,rig=rig,masts=masts,fit=fit,hull=hull)
    for w,line in enumerate(BLOCKS):
        for slot,part in enumerate(line.split('|')):
            name,plan,fit=part.split()
            add('建筑',name,w,slot=slot,plan=plan,fit=fit)
    for w,line in enumerate(PEOPLE):
        for slot,part in enumerate(line.split()):
            name,clothes,tool=part.split(':')
            add('人物',name,w,slot=slot,clothes=clothes,tool=tool)
    for group,lines in [('街具',STREET),('物产与植被',GOODS)]:
        for w,line in enumerate(lines):
            for slot,part in enumerate(line.split()):
                name,fit=part.split(':')
                add(group,name,w,slot=slot,fit=fit)
    for name,fit,w in WORKS:add('港工',name,w,fit=fit)
    assert len(rows)==len({r['name'] for r in rows})==200
    return rows
