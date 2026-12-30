"""Two original Angkot Balap scores. Run .venv-art/bin/python tools/music/crossings.py.
All sources are oscillators and seeded noise. Positions and lengths use sixteenths.
"""
from functools import lru_cache
from pathlib import Path
from tempfile import TemporaryDirectory
import subprocess
import json
import re
import numpy as np
from scipy import signal
from scipy.io.wavfile import write

SR=44100
OUT=Path(__file__).resolve().parents[2]/'public'/'radio'


def clock(seconds):
    return np.arange(round(seconds*SR))/SR


def sine(x):
    return np.sin(2*np.pi*x)


def decay(t,k):
    return np.exp(-k*t)


def filt(x,cut,kind='bandpass'):
    return signal.sosfilt(signal.butter(2,cut,kind,fs=SR,output='sos'),x,axis=0).astype('f')


def noise(t,a,b):
    return filt(random.normal(size=t.shape),[a,b])


@lru_cache(None)
def voice(kind,n=60,steps=1,side=0):
    length=steps*step
    t=clock(length+dict(key=.69,brass=.18,bar=.85,gong=3,air=.4).get(kind,.16))
    f=440*2**((n-69)/12)
    p=t*f
    def gate(attack,release):
        return (1-decay(t,attack))*decay(np.maximum(0,t-length),release)
    if kind=='kick':
        head=47 if fast else 50
        x=np.tanh(1.55*(sine(head*t+2.34*(1-decay(t,50))+.24*(1-decay(t,760)))*decay(t,12 if fast else 9)
                      +.34*noise(t,1650,7700)*decay(t,310)))
    elif kind=='snare':
        x=.94*sine((201 if fast else 178)*t+.63*(1-decay(t,86)))*decay(t,30)
        x+=noise(t,1040,11900)*1.7*decay(t,18)+noise(t,340,1900)*decay(t,23)
        x=np.tanh(1.65*x)
    elif kind=='clap':
        x=.77*noise(t,800,6460)*decay(t,15)
        for hit in (0,.009,.014,.024):
            x+=2.22*noise(t,830,7300)*decay(np.abs(t-hit),250)
        x=np.tanh(x)
    elif kind=='rim':
        x=(sine(517*t)+.51*sine(1175*t)+1.2*noise(t,1100,7000))*decay(t,63)
    elif kind=='hat':
        x=noise(t,6250,16400)+sum(.071*sine(h*t) for h in [6580,7822,8976,9627,11672])
        x*=decay(t,n)
    elif kind=='brush':
        x=noise(t,4800,13600)*(1-decay(t,110))*decay(t,30)
    elif kind=='hand':
        x=(sine(p+.62*(1-decay(t,90)))+.55*sine(p*1.48)+.45*noise(t,500,3800))*decay(t,22)
    elif kind=='key':
        # Tine piano, felt thump and a bright FM attack.
        x=sine(p+.22*sine(2.99*p)*decay(t,9))+.23*sine(2*p)+.097*sine(5.01*p)*decay(t,5)
        x*=gate(365,10)*decay(t,1.7)*(.92+.08*sine(t*3.6))
    elif kind=='air':
        q=p+side*1.22*t+.016*sine(t*4.2)
        x=gate(11,9)*(sine(q)+.44*sine(2*q)+.17*sine(3*q)+.08*sine(5*q))
    elif kind=='chirp':
        # Rounded voice-like detuned hook. Pitch scoops up into the vowel.
        q=p+.019*sine(t*5.8)+.18*decay(t,34)
        carrier=sine(q+.144*sine(q*2)*decay(t,9))
        x=carrier+.38*sine(q*1.006)+.23*sine(q*2)+.18*sine(q*3+.08*sine(t*3))
        x*=gate(102,24)*(.56+.44*decay(t,7))
    elif kind=='bass':
        q=p+.091*decay(t,35)
        x=(sine(q+.08*sine(q*2)*decay(t,7))+.3*sine(2*q)+.15*sine(3*q))*gate(250,61)
    elif kind=='reese':
        q=p+.064*decay(t,30)
        buzz=sum((sine(i*(q+.91*t))+sine(i*(q-1.07*t)))/i for i in range(2,16))
        x=np.tanh(1.36*sine(q)+.3*sine(q*2)+(.23+.14*sine(t*4.5))*buzz)*gate(250,45)
    elif kind=='bar':
        # Two banks of beaten bronze, damped by hand after each stroke.
        x=sum(a*(sine(p*r)+.39*sine(p*r+side*t*3.45))*decay(t,k)
              for r,a,k in [(1,.82,4),(2.04,.34,8),(2.78,.26,11),(4.26,.21,22),(6.76,.14,35)])
        x=np.tanh(x*gate(900,15)+.33*noise(t,1300,7900)*decay(t,138))
    elif kind=='gong':
        x=gate(49,1.5)*decay(t,.98)*(sine(p+.104*sine(3.4*t))+.52*sine(2.03*p)
             +.28*sine(p*3.31)*decay(t,2.4)+.17*sine(p*4.15)*decay(t,4))
    elif kind=='brass':
        q=p+1.19*side*t+.06*decay(t,43)
        x=np.tanh(sum(sine(h*q)/h for h in range(1,11))+.48*sine(q*.5))*gate(82,34)
    x[:30]*=np.linspace(0,1,30)
    x[-420:]*=np.linspace(1,0,420)
    return x.astype('f')


def hit(bus,at,x,level,pan=0,wet=0):
    i=round(at*step*SR)
    span=min(len(x),size-i)
    if span<=0:
        return
    v=x[:span]*level
    for c,g in enumerate((1-pan,1+pan)):
        a=v*np.float32(np.sqrt(g))
        bus[i:i+span,c]+=a
        if wet:
            space[i:i+span,c]+=a*wet


def kit(b,style):
    pos=b*16
    # Swing the sixteenths independently from the clap and kick.
    def swing(j):
        return pos+j+(.16 if j%2 and not fast else 0)
    stop=12 if style=='cut' else 16
    if style=='half':
        kicks=[0,10] if b%2 else [0,6]
    elif fast:
        kicks=([0,10],[0,7,10],[0,10],[0,6,10,14])[b%4]
    else:
        kicks=([0,6,11],[0,7,10],[0,6,10,15],[0,3,7,10])[b%4]
    for j in kicks:
        if j>=stop:
            continue
        hit(kitbus,swing(j),voice('kick',steps=2),.86 if not j else .77)
        i=round(swing(j)*step*SR)
        curve=1-.81*decay(clock(.34),13 if fast else 11)
        duck[i:i+len(curve)]=np.minimum(duck[i:i+len(curve)],curve)
    for j in ([8] if style=='half' else [4,12]):
        if j<stop:
            hit(kitbus,pos+j,voice('snare',steps=2),.60 if fast else .262,-.04,.14)
            hit(kitbus,pos+j+.067,voice('clap',steps=2),.24 if fast else .53,.12,.26)
    for j in range(stop):
        if j%2 and style=='half':
            continue
        timing=swing(j)+random.uniform(-.025,.025)
        if j%2==0:
            openhat=j%4==2 and (not fast or j==14)
            hit(kitbus,timing,voice('hat',14 if openhat else 43),.205 if openhat else .144,-.24)
        elif j%4==3 or b%2:
            hit(kitbus,timing,voice('brush'),random.uniform(.108,.207),.49)
        if style=='half':
            continue
        if fast and j in (3,7,9,13,15):
            hit(kitbus,timing,voice('snare'),.138 if j in (7,13) else .077,.18*(-1)**b)
        if not fast and j in ((3,9,14) if b%2 else (1,7,13)):
            hit(kitbus,timing,voice('rim'),.134 if j!=7 else .22,.38*(-1)**b,.26)
    if b%4==3:
        for k,j in enumerate((0,1,1.5,2.5,3)):
            hit(kitbus,pos+stop-4+j,voice('hand',58-k*3),.17+.033*k,.41-.18*k,.21)


def swell(b,bars):
    t=clock(16*bars*step)
    u=t/t[-1]
    for side in (-1,1):
        x=noise(t,600,9500)*u**2+.088*sine(172*t*(1+u)+side*t)*u
        hit(space,b*16,x*.19,.92,side*.61)
        hit(space,(b+bars)*16,x[::-1],.16,side*.73)
    for i in range(30):
        if i<16 and i%4 or 16<=i<24 and i%2:
            continue
        hit(kitbus,(b+bars)*16-16+i/2,voice('snare'),.077+.008*i,.22*sine(i*.34))


# Kayuringin. C#m9, Amaj9, E6/9, Badd9. Short notes lean into the swung hats.
garage=[(37,[52,56,59,63]),(33,[52,56,59,61]),(40,[54,56,59,64]),(35,[51,54,59,61])]
call=[
 [(0,76,2),(3,80,2),(6,83,3),(10,80,1),(11,78,1),(14,76,2)],
 [(1,73,2),(5,76,2),(8,80,3),(13,76,2)],
 [(0,71,2),(3,76,2),(6,78,1),(7,80,3),(11,83,2),(14,85,1)],
 [(0,83,3),(5,78,2),(8,75,2),(11,78,1),(14,71,2)],
 [(0,76,2),(3,80,2),(6,83,2),(9,85,2),(12,83,2),(15,80,1)],
 [(2,76,3),(6,73,2),(10,71,2),(13,73,2)],
 [(0,76,3),(4,78,2),(7,80,3),(11,76,2),(14,71,2)],
 [(0,75,2),(3,73,2),(6,71,4),(11,68,1),(14,71,2)]
]


def kayuringin(b):
    start=b*16
    if b==67:
        return
    if b==66:
        for n in garage[0][1]+[73]:
            hit(music,start,voice('key',n,10),.16,0,.42)
        hit(music,start,voice('bass',37,9),.35)
        return
    bridge=28<=b<36
    half=b<4 or bridge or b>=64
    cut=b in [11,27,43,59]
    root,chord=garage[([1,3,0,2] if bridge else [0,1,2,3])[b%4]]
    if b in [10,26,42,58]:
        swell(b,2)
    if b not in (28,29,65):
        kit(b,'cut' if cut else 'half' if half else 'full')
    for i,n in enumerate(chord):
        if half or 12<=b<20 or 44<=b<60:
            hit(music,start,voice('air',n,14,(-1)**i),.056 if half else .036,.62*(-1)**i,.25)
        rhythm=[(0,6),(9,3)] if half else [(0,2),(3.16,1),(6,3),(11.16,1),(14,1.5)]
        for j,d in rhythm:
            if cut and j>=11:
                continue
            hit(music,start+j+i*.046,voice('key',n,d),.105 if half else .086,(i-1.5)*.39,.23)
    groove=[(0,0,6),(10,0,4)] if half else [(0,0,3),(4,0,2),(7,12,1.5),(10,0,3),(14,7,1.7)]
    for j,x,d in groove:
        if cut and j>9:
            continue
        hit(music,start+j,voice('bass',root+x,d),.47 if not x else .36)
    for j,n,d in call[b%8]:
        if cut and j>=10 or half and j>9 or 36<=b<40 and j<8:
            continue
        pos=start+j+(.16 if j%2 else 0)
        if bridge or 20<=b<24 or 60<=b<64:
            hit(lead,pos,voice('key',n-12,d+1),.25,-.18,.51)
        else:
            hit(lead,pos,voice('chirp',n,d*.85),.195,-.06,.46)
        if 12<=b<28 or 44<=b<60:
            hit(lead,pos,voice('chirp',n-12,d),.134,.26,.23)
    if 20<=b<28 or 32<=b<44 or 52<=b<64:
        for j,i in enumerate((2,1,0,3,1,2,3,1)):
            if cut and j>=6:
                break
            hit(music,start+j*2,voice('key',chord[i]+12,1),.092,.50*(-1)**j,.24)


# Simpang Cikunir. G minor pentatonic. The upper and lower bronze players
# finish each other's lines, then switch parts at the second drop.
bronze=[
 [79,82,86,89,86,82,79,74],
 [75,79,82,86,82,79,77,75],
 [70,74,77,82,86,89,86,82],
 [77,81,84,89,84,81,77,72],
 [79,82,86,89,91,89,86,82],
 [79,82,86,82,79,75,77,79],
 [82,77,74,77,82,86,82,77],
 [81,77,72,77,81,84,89,86]
]


def cikunir(b):
    start=b*16
    if b>=86:
        if b==86:
            hit(music,start,voice('gong',43,16),.46,0,.46)
            hit(lead,start,voice('bar',79,12,1),.28,0,.55)
        return
    bridge=36<=b<44
    cut=b in [11,35,51,75,83]
    half=b<4 or bridge or 68<=b<72 or b>=84
    if b in (10,34,50,74):
        swell(b,2)
    if b not in (36,37):
        kit(b,'cut' if cut else 'half' if half else 'full')
    root=[31,39,34,41][b%4]
    phrase=bronze[(b+4*(b>=52))%8]
    if b%4==0:
        hit(music,start,voice('gong',root+12,12),.29,0,.39)
    if b<12 or bridge or 52<=b<68:
        for i,n in enumerate((root+24,root+31,root+36)):
            hit(music,start,voice('air',n,14,(-1)**i),.066,.56*(-1)**i,.22)
    bassline=[(0,0,8),(10,0,4)] if half else [(0,0,5),(6,12,1.6),(8,0,2),(10,0,3),(14,7,1.8)]
    if not bridge:
        for j,x,d in bassline:
            if not cut or j<10:
                hit(music,start+j,voice('reese',root+x,d),.41 if not x else .33)
    for i,n in enumerate(phrase):
        if cut and i>=6 or half and i%2:
            continue
        sign=(-1)**(i+b//52)
        j=[0,2,3,6,8,10,11,14][i]
        if b%4==3:
            j=[0,1,4,6,8,11,12,15][i]
        hit(lead,start+j,voice('bar',n-12 if bridge else n,2,sign),.25,.32*sign,.33)
        if not half and (20<=b<36 or b>=52):
            hit(music,start+j+1,voice('bar',phrase[(i+2)%8]-12,1,-sign),.157,-sign*.54,.16)
        if (12<=b<28 or 52<=b<68 or 76<=b<84) and i in (0,2,3,5,7):
            for side in (-1,1):
                hit(lead,start+j,voice('brass',n-12,2.1,side),.117,side*.52,.18)
    for k,j in enumerate((0,3,6,7,10,13,14)):
        if cut and j>=12:
            continue
        hit(kitbus,start+j+.03,voice('hand',[46,61,53,56][k%4]),.23,.24*(-1)**k,.18)


def render(title,tempo,bars):
    global size,step,fast,random,space,kitbus,music,lead,duck
    step=15/tempo
    fast=tempo>150
    size=round(bars*16*step*SR)
    voice.cache_clear()
    random=np.random.default_rng(tempo+4128)
    space,kitbus,music,lead=[np.zeros((size,2),'f') for _ in range(4)]
    duck=np.ones(size,'f')
    for b in range(bars):
        (cikunir if fast else kayuringin)(b)
    repeats=filt(lead,[425,5900])
    for i,g in enumerate([.24,.114,.053],1):
        d=round(i*step*3*SR)
        music[d:]+=g*repeats[:-d,::-1 if i%2 else 1]
    t=clock(1.63)
    for c in range(2):
        ir=noise(t,255,6500)*decay(t,3.9)*np.clip((t-.021)*62,0,1)
        ir/=np.linalg.norm(ir)
        music[:,c]+=.73*signal.oaconvolve(space[:,c],ir.astype('f'))[:size]
    mix=kitbus+music*duck[:,None]+lead*(.64+.36*duck[:,None])
    # Ease the kit into the first bars, pare down the bridge and leave a
    # pocket before each drop. Use a continuous level curve across sections.
    bridge=36 if fast else 28
    second=bridge+16
    for left,right in [(0,4),(bridge,bridge+6),(bars-4,bars-2)]:
        part=mix[round(left*16*step*SR):round(right*16*step*SR)]
        u=np.linspace(0,1,len(part),dtype='f')
        strength=.72*np.minimum(1,17*u)*(1-u)
        part+=strength[:,None]*(filt(part,1530,'lowpass')-part)
    mix=np.tanh(filt(mix,28,'highpass')*1.03)
    bars_at=[0,4,11,11.91,12,bridge-1,bridge,bridge+5,bridge+8,
             second-.15,second,bars-9,bars-4,bars]
    levels=[-2,-1,-1,-3,0,0,-2.8,-2.5,-1.4,-3,.2,.2,-1,-3]
    mix*=np.interp(np.arange(size),np.array(bars_at)*16*step*SR,
                   10**(np.array(levels)/20)).astype('f')[:,None]
    mix[:120]*=np.linspace(0,1,120)[:,None]
    mix[-SR:]*=np.linspace(1,0,SR)[:,None]
    path=OUT/(title.lower().replace(' ','-')+'.mp3')
    with TemporaryDirectory() as tmp:
        wav=Path(tmp)/'song.wav'
        write(wav,SR,mix)
        cmd=['ffmpeg','-nostdin','-hide_banner','-y','-i',str(wav)]
        report=subprocess.run(cmd+['-af','loudnorm=I=-15:TP=-2:print_format=json','-f','null','-'],
                              check=True,text=True,capture_output=True)
        stats=json.loads(re.search(r'{[^{}]*"input_i"[^{}]*}',report.stderr).group())
        gain=min(-14.95-float(stats['input_i']),-2-float(stats['input_tp']))
        subprocess.run(cmd+['-loglevel','error','-af',f'volume={gain}dB','-c:a','libmp3lame',
                        '-b:a','96k','-metadata','artist=Angkot Balap','-metadata','album=Kalimalang Radio',
                        '-metadata','title='+title,'-metadata',f'TBPM={tempo}',str(path)],check=True)
    print(title,round(size/SR,2),path.stat().st_size,flush=True)


if __name__=='__main__':
    render('Kayuringin',132,68)
    render('Simpang Cikunir',174,88)
