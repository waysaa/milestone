"""Make the town's original weather beds and short object sounds with numpy."""
from pathlib import Path
import wave
import numpy as np

OUT=Path(__file__).resolve().parents[1]/'studies/creek-hamlet/source/sounds'
RATE=24000
TAU=2*np.pi
rng=np.random.default_rng(510)

def band(size, center, width):
    """Periodic band-limited noise with energy concentrated around center Hz."""
    f=np.fft.rfftfreq(size,1/RATE)
    shape=np.exp(-.5*((f-center)/width)**2) * np.minimum(1,f/65)
    random=rng.normal(size=f.size)+1j*rng.normal(size=f.size)
    noise=np.fft.irfft(random*shape,n=size)
    return noise/(np.std(noise)+1e-9)

def write(name, signal):
    pcm=(np.clip(signal,-1,1)*32767).astype('<i2')
    with wave.open(str(OUT/(name+'.wav')),'wb') as out:
        out.setparams((1,2,RATE,0,'NONE',''))
        out.writeframes(pcm.tobytes())

def weather():
    seconds=8
    size=RATE*seconds
    t=np.arange(size)/RATE
    for name,center,width,level,drops in [
        ('clear',550,360,.045,0),('cloud',380,270,.065,0),('mist',230,130,.035,0),
        ('drizzle',2250,1350,.075,120),('rain',1650,1550,.14,680),
        ('flurry',690,380,.062,0),('snow',440,290,.12,0)]:
        wind=.68+.18*np.sin(TAU*t/seconds)+.14*np.cos(2*TAU*t/seconds+.6)
        data=band(size,center,width)*wind*level
        if name in ('flurry','snow'):
            data+=band(size,1160,155)*wind**3*level*.55
        for _ in range(drops):
            hz=rng.uniform(700,2800)
            at=rng.integers(size)
            u=np.arange(int(.055*RATE))/RATE
            drip=np.sin(TAU*hz*(u+2*u**2))*np.exp(-u*125)*np.minimum(1,u*1000)
            data[(at+np.arange(u.size))%size]+=rng.uniform(.03,.14)*drip
        write(name,data)

class Clip:
    def __init__(self):
        self.data=np.zeros(RATE*3)
    def add(self,at,sound):
        i=round(at*RATE)
        self.data[i:i+len(sound)]+=sound
    def tone(self,at,duration,start,end,level,harmonics=(1,),flutter=0,attack=.016):
        t=np.arange(round(duration*RATE))/RATE
        rate=start+(end-start)*t/duration
        rate*=1+.023*np.sin(TAU*flutter*t) if flutter else 1
        phase=TAU*np.cumsum(rate)/RATE
        wavelet=sum(g*np.sin((i+1)*phase) for i,g in enumerate(harmonics))
        env=np.minimum(1,t/attack)*np.minimum(1,(duration-t)/max(.025,duration*.27))
        self.add(at,wavelet*level*env)
    def noise(self,at,duration,hz,width,gain):
        size=round(duration*RATE)
        self.add(at,band(size,hz,width)*np.sin(np.pi*np.arange(size)/size)**1.4*gain)
    def hit(self,at,hz,level,metal=False):
        length=.42 if metal else .15
        t=np.arange(round(RATE*length))/RATE
        ratios=[1,2.73,4.12] if metal else [1,1.48,3.77]
        ring=sum(np.sin(TAU*hz*r*t)*g for r,g in zip(ratios,[1,.5,.24]))
        self.add(at,ring*np.exp(-t*(15 if metal else 37))*np.minimum(1,t*1200)*level)
    def save(self,name):
        end=np.flatnonzero(np.abs(self.data)>1e-6)[-1]+1
        signal=self.data[:end]
        peak=np.max(np.abs(signal))
        write(name,signal*min(1,.85/max(.01,peak)))

def effects():
    c=Clip();c.tone(0,1.05,100,57,.14,(1,.6,.42,.3,.2));c.noise(.06,.98,680,560,.11)
    for hz in (368,463): c.tone(.34,.22,hz,hz*.985,.13,(1,.52,.24))
    c.save('car')
    for name,intervals in [('cart',[0,.1,.31,.48]),('horse',[0,.085,.29,.41]),('steps',[0,.28,.56]),('wheel',[0,.22,.44])]:
        c=Clip()
        for i,at in enumerate(intervals):
            c.hit(at,130+(i%2)*49,.24);c.noise(at,.10,550,330,.075)
        if name in ('cart','wheel'):
            c.noise(.06,.77,290,180,.10);c.tone(.23,.34,445,367,.048,(1,.4,.3),17)
        if name=='horse':c.tone(.38,.42,490,285,.16,(1,.5,.25,.21),9)
        c.save(name)
    for name,steam in [('steam',True),('rail',False)]:
        c=Clip()
        for i in range(6):
            c.hit(i*.14,119+(i%2)*15,.13);c.noise(i*.14,.12,1050,710,.085)
        for hz in ([710,891,1030] if steam else [393,494]):
            c.tone(.17,.50,hz*.965,hz,.12,(1,.17),4)
        if steam:c.noise(.2,.68,2300,1100,.06)
        c.save(name)
    for name in ('sail','paddle','motorboat','plane'):
        c=Clip();c.noise(.02,.82,820,590,.135)
        if name=='sail':
            for at in (.11,.32,.45):c.noise(at,.13,1700,900,.10)
            c.tone(.29,.43,340,215,.10,(1,.48,.22),18)
        if name=='paddle':
            c.noise(.13,.20,1900,760,.15);c.hit(.48,235,.18)
        if name in ('motorboat','plane'):
            c.tone(0,1.22,126 if name=='plane' else 78,70 if name=='plane' else 52,.14,(1,.64,.46,.28),9)
            c.noise(.09,1.08,1450 if name=='plane' else 460,500,.11)
        c.save(name)
    # Pitched animal calls, with separate attacks and formants for each family.
    for name,hz,end,length,repeats,vib in [
        ('dog',330,145,.16,2,24),('wolf',380,510,.95,1,4),('fox',850,525,.14,2,17),
        ('cow',143,93,.84,1,4),('sheep',390,272,.60,1,13),('goat',450,320,.38,2,15),
        ('donkey',420,185,.43,2,6),('hen',610,310,.12,3,18),('goose',410,340,.26,2,20),
        ('duck',520,360,.17,2,28),('deer',210,158,.25,1,9),('dove',530,455,.29,2,4),
        ('bird',1780,2650,.15,3,9),('pig',140,92,.18,2,29),('cat',660,373,.47,1,6)]:
        c=Clip()
        for i in range(repeats):
            at=i*(length+.09)
            c.tone(at,length,hz*(1+i*.025),end,.21,(1,.74,.50,.24,.16),vib)
            c.noise(at,length,hz*2.1,hz,.060)
        c.save(name)
    for name,hits,metal in [('work',[(0,226),(.27,219),(.52,270)],False),
                           ('forge',[(0,790),(.34,970)],True),('home',[(0,380),(.12,260)],False),
                           ('cargo',[(0,180),(.21,122)],False),('bell',[(0,850)],True),
                           ('stone',[(0,520),(.14,413)],False),('wood',[(0,310),(.09,205)],False)]:
        c=Clip()
        for at,hz in hits:c.hit(at,hz,.25,metal)
        c.save(name)
    c=Clip();c.noise(0,.53,2090,940,.14);c.noise(.23,.4,1220,700,.075);c.save('leaves')
    c=Clip();c.hit(0,1660,.23,True);c.hit(.13,1940,.15,True);c.save('cycle')

if __name__=='__main__':
    OUT.mkdir(exist_ok=True)
    weather()
    effects()
