"""Jatibening Rush — original score for Angkot Balap.

Run from kalimalang with .venv-art/bin/python tools/music/jatibening.py
Requires numpy, scipy and ffmpeg. Every voice is synthesized here.
Grid times are in 16th notes at 172 BPM. MIDI note 42 = F#2.
"""
from functools import lru_cache
from pathlib import Path
import json
import re
import subprocess
import tempfile
import numpy as np
from scipy import signal
from scipy.io import wavfile

SR, BPM = 44100, 172
STEP = 60 / BPM / 4
BAR = STEP * 16
N = round((96 * BAR + 2.3) * SR)
R = np.random.default_rng(7481)
pi = np.pi
S = lambda c: np.sin(2*pi*c)
hz = lambda n: 440 * 2 ** ((n-69)/12)
time = lambda s: np.arange(round(s * SR)) / SR
clip = lambda x: np.clip(x, 0, 1)
buf = lambda: np.zeros((N, 2), np.float32)
kit, music, room, echoes = buf(), buf(), buf(), buf()
bass = np.zeros(N, np.float32)
pump = np.ones(N, np.float32)

def filt(x, cut, kind="highpass", poles=2):
    return signal.sosfilt(signal.butter(poles, cut, kind, fs=SR, output="sos"), x, axis=0).astype(np.float32)

def noise(t, a=1000, b=16800):
    z = filt(R.normal(size=len(t)), (a,b), "bandpass")
    return z / np.std(z)

def panmix(bus, t0, x, amp, pan=0, send=0, delay=0):
    i = round(t0*STEP*SR)
    n = min(len(x), N-i)
    val = np.asarray(x[:n], np.float32)
    if val.ndim == 1:
        val = val[:,None]
    p = (.25 + .25 * pan) * pi
    val = val * np.array((np.cos(p),np.sin(p)), np.float32) * amp
    bus[i:i+n] += val
    if send:
        room[i:i+n] += send * val
    if delay:
        echoes[i:i+n] += delay * val

def duck(pos, depth, fall):
    t = time(.32)
    i = round(pos*STEP*SR)
    pump[i:i+len(t)] *= 1 - depth * np.exp(-np.maximum(0, t-.022)/fall)

def drums():
    t = time(.49)
    thump = S(53*t + 2.3*(1-np.exp(-t/.028)) + .64*(1-np.exp(-t/.0024)))
    click = noise(t,2500,11500)*np.exp(-t/.0024)
    kick = np.tanh(1.8*thump*np.exp(-t/.107) + .28*click)*clip((.235-t)/.069)
    sweep = S(192*t + 2.2*(1-np.exp(-t/.013)))
    skin = (.83*sweep + .18*S(334*t) + .1*S(491*t))*np.exp(-t/.064)
    wire = noise(t,1600,9800)*.47*np.exp(-t/.072)
    palms = sum(np.exp(-np.abs(t-a)/.003) for a in (.002,.009,.014,.022))
    clap = noise(t,750,3400) * (.55*palms + .33*np.exp(-np.maximum(t-.022,0)/.09))
    snare = filt(np.tanh(skin*1.9 + wire + .86*clap), 125)
    rim = (S(710*t)+.4*S(1220*t)+.55*noise(t,900,7200))*np.exp(-t/.013)
    t = time(1.7)
    brassy = sum(S(t*f) for f in (3508,5172,6829,8811,10968,12693))*.095
    metal = .64*noise(t,7100) + .28*noise(t,3800,10400) + brassy
    hats = [metal[:round(s*6*SR)] * np.exp(-t[:round(s*6*SR)]/s) for s in (.016,.042,.105)]
    shaker = noise(t,5600,12400) * clip(t/.011)*np.exp(-t/.023)
    crash = metal*np.exp(-t/.46) * clip((1.7-t)/.35)
    return kick,snare,clap,rim,hats,shaker[:8900],crash

kick,snare,clap,rim,hats,shaker,crash = drums()
@lru_cache(None)
def tom(n):
    t=time(.29)
    return (S(t*hz(n)+1.1*(1-np.exp(-t/.019)))+.23*noise(t,300,3300))*np.exp(-t/.056)

def beat(bar, section):
    p = bar*16
    fill = bar%8 == 7
    big = bar in (15,47,63,87)
    broken = section == "broken"
    drive = section in ("drop","broken","finale")
    half = section == "half"
    if bar < 2 or bar in (48,49,94,95):
        return
    if drive:
        kicks = ([0,10],[0,7,10],[0,10,14],[0,3,10])[bar%4]
        if broken: kicks = ([0,6,10],[0,3,10,13.5])[bar%2]
        snares = [4,12]
    elif half:
        kicks,snares = [0,6,11],[8]
    else:
        kicks = [] if bar < 4 else [0,10]
        snares = [4,12]
    if fill: kicks = [0,9] if not big else [0]
    for s in kicks:
        panmix(kit,p+s,kick,1 if s in (0,10) else .78)
        duck(p+s,.78,.082)
    for s in snares:
        if big and s==12: continue
        panmix(kit,p+s,snare,.76 if drive or half else .57,send=.29)
        panmix(kit,p+s+.19,clap,.34 if not half else .51,.32,.31)
        duck(p+s,.24,.05)
    for i in range(16):
        if (big and i>=8) or (bar==93 and i>8): break
        swing = .063*(i%2)+R.uniform(0,.029)
        if i%2==0 and (not half or i%4==2):
            h = 2 if i==14 or (broken and i==6) else int(i%4==2)
            panmix(kit,p+i+swing,hats[h],.135 if h==2 else .18 if h else .12,-.22,.09)
        if drive or i%4==3:
            panmix(kit,p+i+swing,shaker,.104 if i%2 else .048,.32,.07)
        if i in (3,7,11,15) and drive and (i+bar)%3==0:
            panmix(kit,p+i+swing,rim,.22,.51,.21,.14)
    if drive:
        for i in ([3,7,9,15] if broken else [7,9]):
            panmix(kit,p+i+.065,snare,.14 if i==9 else .19,-.29,.07)
    if bar in (33,37,41,45,65,69,73,77,81,85):
        # Tuned kendang-style high and low call, sliding off the backbeat.
        for i,n,level in ((2,61,.26),(6,54,.33),(6.8,65,.17),(11,61,.26),(14,54,.31)):
            panmix(kit,p+i+.06,tom(n),level,.4 if n>54 else -.38,.32,.25)
    if bar in (14,15,62,63):
        for i in range(0,12 if big else 16,1 if big else 2):
            panmix(kit,p+i,snare,.19+i*.026,pan=.34*(-1)**i,send=.19)
    if fill:
        for i,n in enumerate((57,54,49,42)):
            panmix(kit,p+(8 if big else 12)+i,tom(n),.67,.53-.32*i,.3,.16)
        if not big:
            panmix(kit,p+15.5,snare,.43,-.2,.18)
            panmix(kit,p+15,snare,.43,.1,.2)


# F# minor. Keep the sub mono and use a separate high-passed chorus voice.
chords = {
    "D": (26,[54,57,61,64]),
    "E": (28,[52,59,62,66,68]),
    "F#": (30,[54,57,61,64,68]),
    "C#": (25,[52,56,57,61,66]),
    "B": (35,[54,57,61,62,66]),
    "A": (33,[52,57,59,61,64]),
}
road = ("D","E","F#","C#")
turn = ("D","B","F#","E")
sky = ("B","D","A","E")

def reese(p,n,length,gain,slide=0,bite=0):
    t=time(STEP*length)
    f=hz(n)
    base=f*t + f*.072*(2**(slide/12)-1)*(np.exp(-np.maximum(0,t[-1]-t-.012)/.072)-1)
    env=clip(t/.007)*clip((t[-1]-t)/.023)
    main = np.tanh(1.16*S(base) + .24*S(base*2)+.1*S(base*3))
    i=round(p*STEP*SR)
    bass[i:i+len(t)] += gain*main*env
    detunes = []
    for sign in (-1,1):
        ph = base*2 + sign*.078*S(.74*t) + .14*S(base*2 + .12*S(t*3))*(.58+bite)
        overtone = sum(S(ph*k)/k**1.1 for k in range(1,10))
        upper = np.tanh(1.9*overtone)
        detunes.append(filt(upper,155))
    wave=np.stack(detunes,axis=1)*env[:,None]*(.44 + .2*S(t*2.87)+.72*np.exp(-t/.12))[:,None]
    panmix(music,p,wave,gain*(.52 if bite else .36))

@lru_cache(256)
def voice(style,n,length):
    f=hz(n)
    if style=="pad":
        t=time(STEP*length+.6)
        x=[]
        for detune in (-1,1):
            w=0
            for factor in (.994,1.002,1.009):
                phase=t*f*factor+R.random()+detune*.13*S(t*1.45+R.random())
                w+=sum(S(k*phase)/k**1.27 for k in range(1,7))
            x.append(filt(w,2200,'lowpass'))
        return np.stack(x,axis=1)*clip(t/.18)[:,None]*clip((t[-1]-t)/.62)[:,None]*.48
    t=time(STEP*length+.16)
    hold = clip(t/.004)*clip((t[-1]-t)/.16)
    if style=="bell":
        # Metallophone transient over a rounded electric piano tone.
        shimmer = sum(S(t*f*r)*a*np.exp(-t/b) for r,a,b in
                      [(1,.65,.29),(2.015,.25,.17),(2.78,.12,.092),(5.42,.09,.078)])
        return hold*(shimmer+.5*S(t*f+.1*S(2*t*f)*np.exp(-t/.078))*np.exp(-t/.34))
    if style=="pluck":
        return hold*np.exp(-t/.1)*sum(S(t*k*f)*np.exp(-t*k*7)/k for k in range(1,12))
    if style=="lead":
        d = t*f - .0036*f*(1-np.exp(-t/.029)) + .033*S(t*5.8)*clip((t-.10)/.13)
        parts=[]
        for factor in (-1,1):
            a=d+factor*.004*t*f
            x=sum((S(a*k)+S(k*(d-factor*.003*t*f)))*np.exp(-t*k*.94)/k for k in range(1,11))*.44
            parts.append(np.tanh(1.3*x+.33*S(d*.5)))
        return np.stack(parts,axis=1)*hold[:,None]*clip(t/.017)[:,None]
    raise ValueError(style)

# Each phrase spans two bars. The last note anticipates the next chord.
phrases = [
 [(0,78,5),(6,76,2),(9,73,2),(12,69,4),(18,71,2),(21,73,3),(26,76,3),(30,78,2)],
 [(0,80,4),(6,78,2),(9,76,6),(17,71,1),(20,73,2),(23,76,2),(26,78,3)],
 [(0,81,5),(6,80,2),(9,78,4),(14,76,1),(17,73,2),(20,76,5),(26,78,4)],
 [(0,73,6),(9,71,2),(12,69,4),(18,68,2),(21,69,2),(24,73,3),(30,76,2)],
]
answer = [
 [(0,73,4),(4,69,1),(6,78,4),(12,76,2),(15,73,7),(24,69,2),(27,71,2),(30,73,2)],
 [(0,74,6),(9,73,1),(12,71,3),(17,69,2),(20,66,4),(26,69,2),(30,71,2)],
 [(0,73,5),(6,76,2),(9,78,6),(18,76,3),(23,73,3),(28,69,3)],
 [(0,71,5),(7,68,1),(9,71,3),(14,73,4),(21,76,2),(24,78,2),(27,80,3)],
]

def score(b):
    phrase=b//2%4
    p=b*16
    mode=("intro","build","drop","drop","broken","broken",
          "half","half","drop","drop","finale","outro")[b//8]
    cut=b in (15,47,63,87,95)
    quiet=mode in ("intro","build","half","outro")
    alt=mode=="broken" or 56<=b<64
    root,notes=chords[(turn if alt else sky if 48<=b<56 else road)[phrase]]
    beat(b,mode)
    if not b%2:
        for j,key in enumerate(notes):
            panmix(music,p,voice("pad",key,27 if b+1 in (15,47,63,87,95) else 32),
                   .112 if quiet else .088,((-1)**j)*.22,.52)
        hook=(answer if alt else phrases)[phrase]
        for i,(s,n,d) in enumerate(hook):
            if b in (14,46,62,86,94) and s>=25: continue
            if 48<=b<56: continue
            if (24<=b<32 or 40<=b<48 or 72<=b<88 or 56<=b<64) and (s<17 or mode!="broken"):
                panmix(music,p+s,voice("lead",n,d),.275 if not quiet else .21,0,.44,.41)
            if (b<8 or b>=88 or 32<=b<40 or 56<=b<64 or b in (12,14)) and i%2 and s<16:
                continue
            if 32<=b<40 and s>=16: continue
            panmix(music,p+s,voice("bell",n,4+d),.295 if not quiet else .346,.09,.56,.47)
            if b>=80 and b<88:
                panmix(music,p+s,voice("bell",n-12,d),.175,-.21,.27)
    if 64<=b<80 and b%2==0:
        # Answer the metallophone with a sustained descending countermelody.
        for i,n in enumerate(((85,81),(83,80),(81,80),(80,76))[phrase]):
            panmix(music,p+i*16+1,voice('lead',n,9 if i else 11),.128,.32,.58,.25)
    if b>=4 and b<95:
        if quiet:
            reese(p,root,10 if cut else 15.9,.32 if b<8 else .45)
        else:
            fifth=7 if root!=35 else -5
            line = ([(0,0,5.8),(6,12,2),(9,0,4.6),(14,fifth,1.9)],
                    [(0,0,2.8),(3,12,3.8),(7,0,4),(12,fifth,1.7),(14,0,1.8)],
                    [(0,0,9.8),(10,0,3.7),(14,12,1.8)],
                    [(0,0,4.8),(5,0,2),(7,12,2.8),(10,0,5.8)])[b%4]
            if alt: line=[(0,0,2.8),(3,12,2.8),(6,0,3.9),(10,fifth,2.8),(13,0,2.8)]
            for s,shift,d in line:
                if cut and s>=10: break
                reese(p+s,root+shift,d,.685 if not shift else .47,-5 if s>=10 and b%2 else 0,alt)
    if b<2 or b>=95: return
    for i,st in enumerate([0,3,6,8,11,14]):
        if (b<8 and i%2) or (cut and st>8): continue
        k=(0,2,1,3,2,1)[i]
        panmix(music,p+st+.015,voice('pluck',notes[k]+12,2),(.189 if quiet else .137),
               (-1)**i*.6,.22,.42)
    if not quiet:
        for st in ([2,5,11] if alt else [2,6,14]):
            if cut and st>8: continue
            for i,key in enumerate(notes):
                panmix(music,p+st+i*.018,voice('pluck',key,3),.126,.29*(-1)**i,.24,.18)
    if 48<=b<56:
        for i,st in enumerate([0,5,8,10,14]):
            note=notes[[0,2,3,1,2][i]]+12
            panmix(music,p+st,voice('bell',note,9),.36,.33*(-1)**i,.38,.51)


def transitions():
    for b in (0,8,16,24,32,40,48,56,64,72,80,88,95):
        if b:
            panmix(kit,b*16,crash,.17 if b in (16,32,64,80) else .105,-.36,.44)
        t=time(1.62)
        x=S(36*t + 2.6*(1-np.exp(-t/.093))) * clip(t/.002) * np.exp(-t/.348)
        panmix(kit,b*16,x,.41 if b in (0,48,95) else .21)
    for end in (8,16,32,48,56,64,80,88):
        t=time(BAR*(4 if end in (16,64) else 2))
        y=t/t[-1]
        f=83*t[-1]/3.1*(np.exp(3.1*y)-1)
        rise=(noise(t,1200,9200)*.88 + S(f)*.42 + S(f*1.015)*.33)
        rise=rise*y**2*(.46+.54*(S(t*(1+9*y))*.5+.5))*clip((1-y)*19)
        panmix(music,16*end-len(t)/SR/STEP,rise,.16,.19,.4)
        panmix(kit,16*end-4,crash[::-1],.1,.45,.55)
    for b in (16,64,80):
        t=time(.68)
        for j,m in enumerate((78,81,85)):
            x=S(hz(m)*t+1.2*(1-np.exp(-t/.014)))*np.exp(-t/.124)
            panmix(music,b*16-4+j*1.28,x,.26,.29*(-1)**j,.45,.4)

def master():
    for b in range(96): score(b)
    transitions()
    echo=filt(filt(echoes,340),6600,"lowpass")
    for n,amt in ((3,.55),(6,.27),(9,.14),(12,.08)):
        d=round(n*STEP*SR)
        tail=echo[:-d,::-1] if n%2 else echo[:-d]
        music[d:]+=amt*tail
        room[d:]+=amt*.29*tail
    irt=time(1.65)
    for c in range(2):
        ir=noise(irt,320,6800)*np.exp(-irt/.28)*clip((irt-.019)/.018)
        ir /= np.linalg.norm(ir)
        music[:,c]+=.35*signal.oaconvolve(room[:,c],ir.astype(np.float32))[:N]
    music[:]=filt(music,97)
    # Leave room for the hard transient and the engine in the game.
    music[:] *= (.18+.82*pump[:,None])
    music[:] += (bass*pump)[:,None]*.86
    # Let the downbeat breathe. Pull back the high frequencies along the
    # build, then let the full kit cut through the transition at the drop.
    points = [0, 3, 6, 14, 15.9, 16, 47.9, 48, 54, 58, 62, 63.9, 64, 88, 92, 96]
    db = [-2,-2,-1,-1.5,-3, 0, 0,-3,-3,-2,-1,-3,.3,.3,-1,-4]
    mix = music + kit
    for left,right in [(0,8),(12,16),(48,55),(60,64),(90,96)]:
        section=mix[round(left*BAR*SR):round(right*BAR*SR)]
        t=np.linspace(0,1,len(section))
        strength = clip(t*12) * clip((1-t)*38) * (.35+.6*t if right in (16,64,96) else 1-t*.78)
        section+=strength[:,None]*(filt(section,1500,'lowpass')-section)
    mix = filt(mix,28)
    mix *= np.interp(np.arange(N), np.array(points)*BAR*SR, 10**(np.array(db)/20)).astype(np.float32)[:,None]
    mix[:]=np.tanh(1.12*mix)
    mix[-SR*3:] *= np.linspace(1.,0.,SR*3)[:,None]
    mix[:160] *= np.linspace(0.,1.,160)[:,None]
    return mix

def render():
    output=Path(__file__).resolve().parents[2]/'public/radio/jatibening-rush.mp3'
    output.parent.mkdir(exist_ok=True)
    with tempfile.TemporaryDirectory() as td:
        wav=Path(td)/'mix.wav'
        wavfile.write(wav,SR,master())
        cmd=['ffmpeg','-nostdin','-hide_banner','-i',str(wav)]
        scan=subprocess.run(cmd+['-af','loudnorm=I=-15:TP=-2:print_format=json','-f','null','-'],
                            capture_output=True,check=True,text=True)
        report=json.loads(re.search(r'\{[^}]+\}',scan.stderr).group())
        gain=min(-15-float(report['input_i']), -2-float(report['input_tp']))
        print('Raw mix LUFS',report['input_i'],'TP',report['input_tp'],'gain',gain,flush=True)
        subprocess.run(cmd+['-loglevel','error','-af',f'volume={gain}dB','-codec:a','libmp3lame',
                            '-b:a','112k','-metadata','title=Jatibening Rush','-metadata','artist=Angkot Balap',
                            '-metadata','album=Kalimalang Radio','-y',str(output)],check=True)
if __name__=='__main__':
    render()
