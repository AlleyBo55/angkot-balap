"""Lintas Pondok Gede, an original 128 BPM score for Angkot Balap.
Render with .venv-art/bin/python tools/music/pondok.py and FFmpeg on PATH.
Every instrument, including the rattling bamboo, starts from oscillators
and seeded noise. Positions and note durations are in sixteenths.
"""
from functools import lru_cache
import json
from pathlib import Path
import re
import subprocess
from tempfile import TemporaryDirectory

import numpy as np
from scipy import signal
from scipy.io.wavfile import write

SR, BPM, BARS = 44100, 128, 64
STEP = 15/BPM
N = round(16*STEP*BARS*SR)
OUT = Path(__file__).resolve().parents[2]/'public/radio/pondok-gede.mp3'
rng = np.random.default_rng(893386)
drums, strings, tune, room = [np.zeros((N,2),'f') for _ in range(4)]
duck = np.ones(N,'f')


def clock(seconds):
    return np.arange(round(SR*seconds))/SR


def sin(p):
    return np.sin(2*np.pi*p)


def fall(t,rate):
    return np.exp(-rate*t)


def hz(n):
    return 440*2**((n-69)/12)


def filt(x,cut,mode='bandpass'):
    return signal.sosfilt(signal.butter(2,cut,btype=mode,fs=SR,output='sos'),x,axis=0).astype('f')


def noise(t,lo,hi):
    return filt(rng.standard_normal(len(t)),(lo,hi))


def fade(x):
    x[:28] *= np.linspace(0,1,28)
    x[-380:] *= np.linspace(1,0,380)
    return x.astype('f')


def play(bus,at,sound,amp,pan=0,wet=0):
    i = round(at*STEP*SR)
    n = min(N-i,len(sound))
    if n<=0:
        return
    for c,p in enumerate([1-pan,1+pan]):
        v = sound[:n]*np.float32(amp*p**.5)
        bus[i:i+n,c] += v
        if wet:
            room[i:i+n,c] += wet*v


@lru_cache(None)
def bamboo(note,steps,side):
    # Each shake knocks a pair of tubes at slightly different instants.
    # Alternating shoulders of the frame excite different overtones.
    duration = steps*STEP
    wave = clock(duration+.23)*0
    start = 0
    stroke = 0
    for _ in range(16):
        if start >= duration:
            break
        for octave in (0,1):
            i = round((start+rng.uniform(0,.009)+octave*.002)*SR)
            length = min(len(wave)-i,round(SR*.23))
            t = np.arange(length)/SR
            p = hz(note+12*octave)*t*(1+side*.002+rng.uniform(-.0025,.0025))
            tube = sin(p)+.21*sin(1.995*p)+.42*sin(2.86*p)*fall(t,18)
            tube += .15*sin(4.31*p)*fall(t,43)+.26*noise(t,930,5500)*fall(t,92)
            env = (1-fall(t,1050))*fall(t,18+5*octave)
            level = (.61 if octave else .96)*(.81 if stroke%2 else 1)
            wave[i:i+length] += tube*env*level
        stroke += 1
        start += rng.uniform(.055,.077)
    return fade(np.tanh(wave))


@lru_cache(None)
def pick(note,steps,bass=False):
    # Pluck and pickup positions give each string its own spectral notches.
    t = clock(steps*STEP+.086)
    p = hz(note)*t-.038*fall(t,76)
    x = np.zeros_like(t)
    for k in range(1,23 if bass else 15):
        amp = sin(k*.104)*sin(k*(.157 if bass else .123))/k
        mode = k*(1+.000041*k*k)**.5
        x += amp*sin(p*mode)*fall(t,(1 if bass else 4)+k**1.5*.32)
    x += noise(t,1100,8800)*fall(t,142)*(.084 if bass else .24)
    if bass:
        x = x*.7+.59*sin(p)+.22*sin(2*p)*fall(t,8)
    x = np.tanh(x*(1.18 if bass else 1.87))
    return fade(x*fall(np.maximum(0,t-steps*STEP),86))


@lru_cache(None)
def flute(n,steps):
    t = clock(steps*STEP+.22)
    p = t*hz(n)+.019*sin(5.66*t)+.32*fall(t,27)
    x = sin(p)+.22*sin(2*p)+.19*sin(3*p)+.07*sin(5*p)
    x += noise(t,1370,7800)*(.07+.38*fall(t,39))
    env = (1-fall(t,90))*fall(np.maximum(t-steps*STEP,0),31)
    return fade(x*env*(.86+.14*sin(t*5.2)))


@lru_cache(None)
def organ(n,steps,side):
    t = clock(steps*STEP+.29)
    q = t*hz(n)+side*(.66*t+.052*sin(t*3.1))
    x = sin(q)+.44*sin(q*2)+.26*sin(q*3)+.13*sin(q*4)
    x += .31*sin(q*6)*fall(t,22)
    env = (1-fall(t,74))*fall(np.maximum(t-steps*STEP,0),21)
    return fade(x*env*(.88+.12*side*sin(t*3.65)))


def percussion():
    t = clock(.365)
    p = 47*t+2.73*(1-fall(t,44))+.251*(1-fall(t,437))
    kick = fade(np.tanh(1.62*sin(p)*fall(t,10)+.3*noise(t,1950,7100)*fall(t,250)))
    t = clock(.267)
    claps = []
    for voice in range(2):
        x = 1.12*noise(t,800,6700)*fall(t,24)
        for j in (0,.009,.022):
            x += 1.38*noise(t,950,8400)*fall(np.abs(t-j-rng.uniform(0,.005)),198)
        claps.append(fade(np.tanh(x)))
    wood = fade((sin(193*t+.56*(1-fall(t,105)))+.58*sin(328*t)+noise(t,690,2700))*fall(t,32))
    cymbals = []
    for rate in (13,53,28):
        t = clock(.326)
        x = noise(t,6500,16100)
        x += .057*sum(sin(f*t) for f in [6610,8102,9144,10418,13560])
        cymbals.append(fade(x*fall(t,rate)*(1-fall(t,112 if rate==28 else 1830))))
    congas = []
    for freq in (149,213,308,382):
        t = clock(.32)
        p = freq*t+.56*(1-fall(t,121))-.31*(1-fall(t,11))
        x = sin(p)+.66*sin(p*1.59)*fall(t,11)+.35*sin(p*2.12)*fall(t,21)
        x += noise(t,810,5400)*.83*fall(t,76)
        congas.append(fade(np.tanh(x)*fall(t,13+freq*.025)))
    return kick, claps, wood, cymbals, congas


kick, claps, wood, hats, congas = percussion()


def groove(bar,stop,lite):
    base = bar*16
    if bar not in (0,28,29,62,63):
        hits = (0,10) if lite else (0,4,8,12)
        for j in hits:
            if j>=stop:
                break
            play(drums,base+j,kick,.75 if lite else .88)
            i = round((base+j)*STEP*SR)
            t = clock(.37)
            duck[i:i+len(t)] = 1-(.58 if lite else .77)*fall(t,11)
        for j in ((8,) if lite else (4,12)):
            if j>=stop:
                break
            play(drums,base+j,wood,.44,0,.17)
            for s in (-1,1):
                play(drums,base+j+.058+s*.041,claps[int(s>0)],.336,.37*s,.23)
    for j in range(stop):
        if j%2 and lite:
            continue
        at = base+j+rng.uniform(0,.045)
        if j%4==2 and not lite:
            play(drums,at,hats[0],.188,-.24,.086)
        elif j%2:
            play(drums,at+.055,hats[2],rng.uniform(.112,.179),.47)
        elif bar>0:
            play(drums,at,hats[1],.136,-.28)
    pattern = [
        [(0,0),(3,2),(6,1),(7,2),(10,0),(13,1),(15,3)],
        [(1,2),(4,0),(6,2),(9,1),(11,0),(14,1)],
        [(0,0),(2,2),(5,1),(7,3),(10,0),(13,2),(15,1)],
        [(0,0),(3,3),(5,2),(8,0),(11,1),(13,3),(14,2),(15,1)]
    ]
    for j,h in pattern[bar%4]:
        if j<stop:
            play(drums,base+j+rng.uniform(0,.05),congas[h],(.32 if lite else .235)*rng.uniform(.84,1.09),
                 [-.15,.31,-.45,.23][h],.17)
    if bar%4==3:
        for i in range(6):
            play(drums,base+stop-3+i*.5,congas[(7-i)%4],.096+.037*i,.45-.16*i,.18)


# Eb major. The first four bars climb from I to IV. The reply starts
# on the relative minor and leans on Bb before resolving to Eb.
harmony = [
    (39,[55,58,62,65]), (41,[56,60,63,67]), (43,[58,62,65,67]), (32,[55,58,60,63]),
    (36,[55,58,62,63]), (32,[55,58,60,63]), (41,[56,60,63,67]), (34,[53,58,60,62])
]
hook = [
    [(0,75,3),(3,79,2),(6,82,3),(10,84,2),(13,82,2)],
    [(0,80,3),(4,79,1),(5,77,2),(9,75,1),(10,77,3)],
    [(0,79,2),(3,82,2),(6,86,3),(10,82,1),(11,79,2),(14,77,2)],
    [(0,75,3),(6,72,2),(9,75,2),(12,80,3)],
    [(0,79,3),(3,82,2),(6,84,3),(10,82,1),(11,79,1),(14,75,2)],
    [(0,72,3),(3,75,1),(5,77,2),(8,80,2),(11,79,3)],
    [(0,77,3),(4,75,2),(7,72,2),(10,68,2),(13,72,3)],
    [(0,70,3),(4,74,2),(6,77,3),(11,82,2),(14,77,1)]
]
reply = [
    [(0,70,5),(6,75,3),(12,77,2)], [(0,80,4),(5,79,3),(9,77,5)],
    [(0,74,2),(3,77,3),(7,82,5)], [(0,80,2),(5,79,3),(10,75,4)],
    [(0,72,3),(5,75,2),(9,79,5)], [(0,80,4),(5,75,2),(8,72,3),(12,68,2)],
    [(0,72,3),(4,77,4),(9,80,4)], [(0,77,5),(6,74,3),(10,70,3)]
]


def instruments(b):
    base = 16*b
    breakbeat = b<4 or 28<=b<36 or b>=60
    stop = 12 if b in (11,27,39,59) else 16
    groove(b,stop,breakbeat)
    # The eight-bar breakdown starts on the minor and strips back to
    # solo flute before the rhythm section re-enters in the second half.
    phrase = b%8 if 28<=b<36 else (b-4)%8
    root,chord = harmony[phrase]
    chorus = 12<=b<28 or 40<=b<60
    for i,n in enumerate(chord):
        if breakbeat or chorus:
            for side in (-1,1):
                play(strings,base,organ(n,min(11,stop-3),side),.046 if breakbeat else .028,.74*side,.2)
        chops = [(2,1.7),(7,.68),(10,1.13),(15,.69)] if b%2 else [(2,1.05),(5,.8),(6,1.14),(11,.93),(14,.8)]
        for j,d in chops:
            if j>=stop or breakbeat and j not in (2,10,11):
                continue
            lag = .042*(i if j%2==0 else 3-i)
            play(strings,base+j+lag,pick(n,d),.104 if d>=1 else .083,.16*i-.42,.16)
            if chorus:
                play(strings,base+j+.12-lag*.54,pick(n,.72),.053,.51,.14)
    if b not in [28,29]:
        octave = 12 if root<40 else 0
        tones = [(0,0,3),(3,12,1),(6,7,1.6),(8,0,2.6),(11,12,1.6),(14,7,1.4)]
        if b%2:
            tones = [(0,0,2),(2,12,1.7),(5,7,2),(8,0,3),(12,octave,1),(14,7,1.7)]
        if breakbeat:
            tones = [(0,0,5),(6,7,1.8),(10,0,4)]
        for j,x,d in tones:
            if j<stop:
                play(strings,base+j,pick(root+x,d,True),.47 if not x else .37)
    for j,n,d in (reply if 20<=b<36 or 48<=b<52 else hook)[phrase]:
        if j>=stop:
            continue
        if b in (28,29,30,31):
            play(tune,base+j,flute(n,d),.283,.12,.56)
            continue
        for s in (-1,1):
            play(tune,base+j+rng.uniform(0,.049),bamboo(n,d,s),.18,.49*s,.29)
        if chorus or b<4:
            play(tune,base+j,flute(n-12,d*.89),.195,-.06,.34)
        if 44<=b<60 and j in (0,6,10):
            play(tune,base+j,pick(n-12,d),.14,.42,.25)
    if 20<=b<28 or 32<=b<40 or 48<=b<56:
        for k,i in enumerate((0,2,1,3,2,0,3,1)):
            if k*2<stop:
                play(strings,base+k*2,bamboo(chord[i]+12,1,1),.129,.65*(-1)**k,.27)


def transitions():
    for b in (4,12,20,28,36,40,52,60):
        for s in (-1,1):
            t = clock(2.18)
            wash = noise(t,1800,12100)*fall(t,2.7)
            play(drums,b*16,wash,.168,.69*s,.37)
        if b not in (12,28,40,60):
            continue
        t = clock(STEP*32)
        u = t/t[-1]
        for s in (-1,1):
            lift = noise(t,940,8200)+.121*sin(t*(156+210*u+s))
            play(strings,b*16-32,fade(lift*u**2),.186,.61*s,.29)
        for j in range(23):
            if j<12 and j%4 or 12<=j<18 and j%2:
                continue
            play(drums,b*16-16+j*.5,wood,.123+.009*j,.33*sin(j*.16),.32)
        # A small bamboo pickup in the last open beat of the break.
        for i,n in enumerate([70,74,77]):
            play(tune,b*16-3+i,bamboo(n,.92,1),.254,.39-.35*i,.37)
    for n in [55,58,62,63]:
        play(strings,62*16,organ(n,11,1),.119,0,.34)
    for s in (-1,1):
        play(tune,62*16,bamboo(75,7,s),.23,.47*s,.53)
    play(strings,62*16,pick(39,8,True),.44)
    play(drums,62*16,kick,.77)
    # The two halves of the ensemble answer the held Eb with a last flourish.
    for i,(j,n) in enumerate([(10,70),(13,75),(16,79),(18,82),(21,87)]):
        play(tune,62*16+j,bamboo(n,2.3,(-1)**i),.234-.018*i,.46*(-1)**i,.62)


def mixdown():
    for b in range(62):
        instruments(b)
    transitions()
    # Alternating dotted-eighth reflections through a band-limited delay.
    echo = filt(tune,[360,5100])
    for count,amt in [(1,.218),(2,.109),(3,.056)]:
        offset = round(count*3*STEP*SR)
        strings[offset:] += amt*echo[:-offset,::-1 if count%2 else 1]
    t = clock(1.59)
    for c in range(2):
        ir = noise(t,270,6400)*fall(t,4.26)*np.clip((t-.019)/.017,0,1)
        ir /= np.linalg.norm(ir)
        strings[:,c] += .72*signal.oaconvolve(room[:,c],ir.astype('f'))[:N]
    mix = drums+strings*duck[:,None]+tune*(.64+.36*duck[:,None])
    mix = np.tanh(filt(mix,29,'highpass')*.96)
    at = [0,3,4,11.88,12,27,28,31,36,39.84,40,59,60,62,64]
    gain = [-1.9,-1.8,-1,-1.4,0,0,-2.9,-2.3,-1,-2.1,.3,.3,-1,-1,-3]
    level = np.interp(np.arange(N),np.array(at)*16*STEP*SR,10**(np.array(gain)/20))
    mix *= level.astype('f')[:,None]
    mix[:130] *= np.linspace(0,1,130)[:,None]
    mix[-SR:] *= np.linspace(1,0,SR)[:,None]
    return mix


def render():
    with TemporaryDirectory() as temp:
        source = Path(temp)/'mix.wav'
        write(source,SR,mixdown())
        cmd = ['ffmpeg','-nostdin','-hide_banner','-y','-i',str(source)]
        scan = subprocess.run(cmd+['-af','loudnorm=I=-15:TP=-2:print_format=json','-f','null','-'],
                              capture_output=True,check=True,text=True)
        report = json.loads(re.search(r'{[^{}]*"input_i"[^{}]*}',scan.stderr).group())
        gain = min(-14.95-float(report['input_i']),-2-float(report['input_tp']))
        subprocess.run(cmd+['-loglevel','error','-af',f'volume={gain}dB','-c:a','libmp3lame',
                            '-b:a','96k','-metadata','title=Lintas Pondok Gede',
                            '-metadata','artist=Angkot Balap','-metadata','album=Kalimalang Radio',
                            '-metadata',f'TBPM={BPM}',str(OUT)],check=True)
    print(OUT,N/SR,OUT.stat().st_size)


if __name__=='__main__':
    render()
