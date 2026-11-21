"""Shared plant streets, station approaches, tram reservation and road crossing."""
from collection import add
from wards import HIGH,MOTOR,RAIL,WEST,EAST,WORKS,CANAL,SOUTH
from works import railing
from architecture import sign
from meshkit import Mesh
import math


def bridge(m):
    l=25
    for x in (-10.6,0,10.6):
        for y in (-4.8,0,4.8):
            m.lathe(x,y,[(-4.0,.72),(-2.9,.81),(-.42,.53),(-.30,.73)],'stone',12)
    for y in (-5.9,0,5.9):m.beam((-l/2,y,-.42),(l/2,y,-.42),.56,'iron',.72)
    m.box(0,0,-.30,l,11,.44,'asphalt')
    for s in (-1,1):
        y=s*6.14;m.box(0,y,-.26,l,1.32,.46,'pave')
        for i in range(11):
            x=-12.5+i*2.5
            m.box(x,y+s*.52,.2,.22,.23,1.05,'bottle')
            if i<10:
                xx=x+2.5
                for z in (.34,1.12):m.beam((x,y+s*.52,z),(xx,y+s*.52,z),.096,'bottle')
                for j in range(4):
                    a=x+j*.625
                    m.beam((a,y+s*.52,.36),(a+.625,y+s*.52,1.11),.052,'iron')
                    m.beam((a,y+s*.52,1.11),(a+.625,y+s*.52,.36),.052,'iron')
        for x in (-12.2,12.2):
            m.box(x,y,.17,1.05,.95,1.42,'buff');m.box(x,y,1.56,1.25,1.14,.20,'stone')


def lamp(m,double=False):
    m.lathe(0,0,[(0,.33),(.21,.35),(.35,.26),(1.00,.21),(1.15,.14),(4.22,.103),(4.39,.15)],'bottle',14)
    for s in ((-1,1) if double else (1,)):
        x=s*.64
        m.beam((0,0,3.77),(x,0,4.39),.09,'bottle')
        m.beam((0,0,4.12),(x,0,4.39),.064,'brass')
        m.lathe(x,0,[(4.38,.10),(4.49,.24),(4.94,.31),(5.0,.30)],'lit',6)
        m.lathe(x,0,[(4.98,.37),(5.16,.19),(5.32,.055)],'bottle',6)


def platform(m):
    m.box(0,0,0,32,4,.86,'brick');m.box(0,0,.86,32.25,4.34,.16,'stone')
    for i in range(32):m.box(-15.52+i,1.98,1.025,.96,.21,.032,'cream')


def footbridge(m):
    m.box(0,0,6.57,2.59,13.8,.33,'iron')
    for yy in (-6.4,6.4):
        for xx in (-1.05,1.05):m.beam((xx,yy,0),(xx,yy,6.6),.25,'iron')
    for xx in (-1.22,1.22):
        railing(m,(xx,-6.9,6.87),(xx,6.9,6.87),1.02,1.25)
        for j in range(13):
            yy=-6.65+j*1.03;m.beam((xx,yy,6.88),(xx,yy+.98,7.82),.064,'iron')
    for s in (-1,1):
        yy=s*6.68
        for i in range(24):m.box(1.48+i*.29,yy,6.52-i*.254,.34,1.91,.15,'wood')
        railing(m,(1.45,yy+.91,6.67),(8.24,yy+.91,.7),.85,1.05)


def roadways():
    m=Mesh('Borough carriageways and tram reservation')
    def road(x,y,l,w,z=.01):
        m.box(x,y,z,l,w,.12,'asphalt')
    def walk(x,y,l,w,z=.04):
        m.box(x,y,z,l,w,.16,'pave')
    for a,b in ((-133,35.5),(60.5,138)):
        road((a+b)/2,-48,b-a,10.98)
        for yy in (-54.16,-41.85):walk((a+b)/2,yy,b-a,1.34)
    for x in (-130,135):
        m.lathe(x,-48,[(.005,6.29),(.14,6.29)],'asphalt',36)
    # Residential, municipal and freight access. Side streets meet the boulevard
    # through gaps in its sidewalks; the curb cuts receive the same cobbles.
    for x in (-98,30,100):
        road(x,-64,5.60,25,.025)
        for xx in (x-3.36,x+3.36):walk(xx,-64,1.10,20)
        m.box(x,-54.12,.195,5.55,1.62,.025,'asphalt')
    road(-33.8,-72.8,134.5,5.6)
    for yy in (-76.13,-69.49):walk(-33.9,yy,133.8,1.14)
    road(96.3,-72.4,24,5.6)
    road(-75,-38.7,41,5.8);road(93,-39.3,27,4.1)
    for x in (-22,-6):
        m.box(x,-41.85,.195,6.5,1.34,.031,'pave')
    # Longitudinal setts, wheel grooves and the central overhead wire.
    for side in (-1,1):
        m.beam((-120, -48+side*.72,.185),(121,-48+side*.72,.185),.089,'steel',.063)
    for x in range(-120,121,20):
        m.beam((x,-48,5.76),(x+10,-48,5.65),.035,'black')
        if x<120:m.beam((x+10,-48,5.65),(x+20,-48,5.76),.035,'black')
    for x in range(-116,118,12):
        if 34<x<61:continue
        for y in (-53.2,-42.8):m.box(x,y,.146,.38,.4,.028,'iron')
    # Three industrial courts join the existing goods roads.
    for x,y,l,w in ((-113,21,56,6),(-117,-7,47,4.2),(118,2,45,4.7),(128,19,5,35),(24,49,13,30)):
        m.box(x,y,.002,l,w,.097,'ballast')
    # A north facing island and a ground-level connection beside the depot.
    m.box(1,-29.0,0,13.65,3.46,.62,'brick')
    for j in range(5):m.box(7.83+j*.38,-29, .5-j*.10,.40,3.43,.13,'stone')
    m.finish()
    add('road_bridge','电车与汽车共用公路桥','交通设施',CANAL,'公路桥与铁路桥分设，中央接触网和车道连续越过两岸。',[(48,-48)],bridge)
    add('station_platform','客站高站台','铁路',RAIL,'站台边沿铺设浅色缘石，车厢停靠于北侧。',[(-21,-26.9)],platform)
    def halt(q):
        q.box(0,0,0,23,3.1,.82,'brick');q.box(0,0,.82,23.3,3.27,.19,'stone')
        for x in (-6,0,6):
            for y in (-1.17,1.17):q.beam((x,y,1.01),(x,y,4.15),.13,'bottle')
        q.beam((-8,0,4.12),(8,0,4.12),3.6,'roof',.20)
        sign(q,'EAST DOCK HALT',0,-1.30,3.22,5.16,.63)
    add('east_halt','东埠通勤月台','铁路',MOTOR,'通勤客车抵达东埠后折返，候车棚贴近汽车总站。',[(102,-26.87)],halt)
    def island(q):
        q.box(0,0,.14,6.8,.54,.10,'pave')
        for x in (-3.25,3.25):q.box(x,0,.24,.17,.22,.68,'cream')
    add('tram_island','电车候客安全岛','交通设施',HIGH,'窄岛沿电车线布置，与汽车车道错开。',[(x+2.6,-46.47) for x in (-72,-20,12,89)],island)
    add('rail_footbridge','格构旅客天桥','铁路',RAIL,'高架人行廊跨过正线，钢木梯段下到东西两端站区。',[(-48,-20.6)],footbridge)
    add('boulevard_lamp','双臂铸铁路灯','街具',HIGH,'铸铁灯柱和六角灯罩沿商业街成列布置。',
        [(x,-54.66,.2) for x in (-112,-86,-65,-42,-19,4,26,68,88,115)],lambda q:lamp(q,True))
    add('quay_lamp','码头单臂灯','水运',CANAL,'单灯支臂照向驳船系缆处。',[(36,y,.14) for y in (-13,0,18,31)],lamp)
    def pole(q):
        q.lathe(0,0,[(0,.27),(.26,.3),(1.05,.19),(1.18,.13),(6.04,.101)],'bottle',12)
        q.beam((0,0,5.94),(0,5.75,5.77),.09,'iron');q.beam((0,0,4.71),(0,3.9,5.8),.075,'iron')
        q.lathe(0,5.65,[(5.69,.11),(5.83,.13)],'cream',8)
    add('tram_pole','电车悬臂线杆','交通设施',HIGH,'瓷绝缘子将单根接触线吊在轨道中心上方。',
        [(x,-53.72,.16) for x in range(-120,121,20)],pole)

