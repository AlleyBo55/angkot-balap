"""Render Kalimalang Express from its score. Requires numpy, scipy and ffmpeg.

Run with .venv-art/bin/python tools/music/express.py at the project root.
Everything starts as sines, filtered noise and gated oscillators.
"""
from functools import lru_cache
from pathlib import Path
import json
import re
import subprocess
import tempfile
import numpy as np
from scipy.signal import butter, sosfilt
from scipy.io.wavfile import write

SR = 44100
BPM = 140
BEAT = 60 / BPM
BARS = 80
N = round(BARS * 4 * BEAT * SR)
TAU = 2 * np.pi
rng = np.random.default_rng(12208)
out = Path(__file__).resolve().parents[2] / 'public/radio/kalimalang-express.mp3'
drums, band, bells, space = [np.zeros((N, 2), dtype='f') for _ in range(4)]
duck = np.ones(N, dtype='f')


def hz(n):
    return 440 * 2**((n - 69)/12)


def time(seconds):
    return np.arange(round(SR*seconds))/SR


def filt(x, freq, mode='lowpass', order=2):
    return sosfilt(butter(order, freq, fs=SR, btype=mode, output='sos'), x, axis=0)


def sin(cycles):
    return np.sin(TAU*cycles)


def fall(t, a):
    return np.exp(-a*t)


def noise(t, lo, hi):
    return filt(rng.standard_normal(t.shape), (lo, hi), 'bandpass')


def play(bus, pos, tone, volume, pan=0, human=0):
    idx = max(0, round(SR * (pos * BEAT + rng.uniform(-human, human))))
    n = min(N-idx, len(tone))
    if n <= 0:
        return
    gain = volume * rng.uniform(.97, 1.03)
    bus[idx:idx+n, 0] += tone[:n] * gain * np.sqrt(1-pan)
    bus[idx:idx+n, 1] += tone[:n] * gain * np.sqrt(1+pan)


def taper(x, ms=6):
    n = min(len(x), round(SR*ms/1000))
    x[-n:] *= np.linspace(1, 0, n)
    return x


# A descending membrane and a separate, much shorter beater transient.
t = time(.345)
kick = taper(np.tanh(1.47*(sin(49*t + 2.1*(1-fall(t,51)) + .42*(1-fall(t,630))) *
                          fall(t,8.6) + .21*noise(t,1800,6400)*fall(t,350))))
t = time(.31)
clap = noise(t,900,6300)*(.54*fall(t,19))
for onset in (0,.008,.016,.023):
    clap += noise(t,750,7800)*(t>=onset)*np.exp(-180*np.abs(t-onset))
clap = taper(.75*np.tanh(clap + .57*fall(t,30)*sin(188*t+.43*(1-fall(t,62)))))
t = time(.32)
snap = taper((1.13*noise(t,1450,8000) + .79*sin(208*t + .76*(1-fall(t,40))))*fall(t,22))
hats = []
for length in (.029, .046, .146):
    t = time(length*3.7)
    grain = noise(t,6600,15300)
    grain += .14*sum(sin(t*f) for f in [7410,8328,9912,11650,12110])
    hats.append(taper(grain*fall(t,1.44/length)))
# Hand drum pairs. Deep strokes bend up under pressure, rim slaps have a
# separate air-column resonance and a dry slap from the heel of the hand.
hands = []
for f, decay, bend in [(103,13,2.24),(156,22,.86),(323,49,.34),(245,30,-.54)]:
    t = time(.39)
    p = t*f + bend*(t*4-(1-fall(t,14))*.72) + .33*(1-fall(t,180))
    head = (sin(p)+.48*sin(p*1.53)*fall(t,9)+.30*sin(2.06*p))*fall(t,decay)
    hand = noise(t,610,6200)*fall(t,105)*(.72 if f>200 else .32)
    hands.append(taper(np.tanh(head+hand)))


@lru_cache(None)
def gong(note):
    t = time(3.3)
    p = hz(note)*t
    return taper((1-fall(t,57))*(
        sin(p + .10*sin(4.7*t))*fall(t,1.7) +
        .47*sin(2.07*p)*fall(t,2.1) + .26*sin(3.21*p)*fall(t,2.9) +
        .14*sin(7.08*p)*fall(t,4.8) + .08*noise(t,160,2600)*fall(t,12)))


@lru_cache(None)
def key(note, muted=False, pair=1):
    # The beating pair of bronze bars has shared fundamentals and
    # increasingly inharmonic upper modes. Damp the previous key by hand.
    t = time(.48 if muted else 1.25)
    p = hz(note) * t
    ring = np.zeros_like(t)
    for ratio, amp, decay in [(1,.8,4.6),(2.02,.26,8),(2.73,.30,12),
                              (4.46,.22,18),(6.76,.13,26),(8.21,.07,42)]:
        ring += amp * fall(t,decay) * (sin(p*ratio) + .5*sin(p*ratio+pair*3.3*t))
    body = (1-fall(t,510))*(ring + .36*sin(p*.5)*fall(t,14))
    attack = .36*noise(t,1050,6600)*fall(t,136)
    return taper(np.tanh(body+attack) * (fall(t,12) if muted else 1))


@lru_cache(None)
def bamboo(note):
    t = time(.31)
    p = hz(note)*t
    x = (sin(p)+.42*sin(p*1.99)+.22*sin(3.83*p)+.12*sin(1.011*p))
    x *= (1-fall(t,114))*fall(t,18)
    return taper(x + .24*noise(t,350,4100)*fall(t,98))


@lru_cache(None)
def bass(note, duration):
    t = time(duration*BEAT)
    p = hz(note)*t + .018*(1-fall(t,120))
    growl = sum(sin(i*p)/i for i in range(2,15))
    w = .92*sin(p)+.28*sin(2*p)+(.13+.51*fall(t,24))*growl
    return taper(np.tanh(w*1.32)*(1-fall(t,330)), 24)


@lru_cache(None)
def brass(note, duration, detune):
    t = time(duration*BEAT+.11)
    p = hz(note)*t + detune*t + .011*sin(5*t)
    saw = sum((sin(i*p)+.46*sin(i*p*.994))/i for i in range(1,12))
    w = .46*sin(.5*p) + .27*sin(p) + saw*(.22+.48*fall(t,16))
    gate = np.exp(-40*np.maximum(t-(duration*BEAT-.013),0))
    return taper(np.tanh(w)*(1-fall(t,173))*gate)


@lru_cache(None)
def pad(note, shift):
    t = time(4.92*BEAT)
    p = hz(note)*t+shift*t
    warm = sin(p)+.41*sin(2*p)+.20*sin(3*p)+.09*sin(4*p)
    gate = np.minimum(1,t/.17)*np.minimum(1,(t[-1]-t)/.55)
    return warm*gate*(.82+.18*sin(1.08*t))


def thump(beat, strength=1):
    play(drums,beat,kick,.88*strength)
    lo = round(beat*BEAT*SR)
    width = min(round(.27*SR),N-lo)
    duck[lo:lo+width] = np.minimum(duck[lo:lo+width], 1-.8*strength*np.exp(-np.arange(width)/(SR*.087)))


def sweep(beat, beats, amount, rising):
    t = time(beats*BEAT)
    r = t/t[-1]
    if not rising:
        r = 1-r
    for pan in (-.72,.72):
        x = .41*noise(t,460,3700)+.45*noise(t,3500,10900)*r
        if rising:
            x += .13*sin(188*t*(1+2*r))
        play(space,beat,taper(x*r**2,35),amount,pan)


# Two answering phrases over Dm7, Bbmaj7, Fadd9, C6. Sixteenth-note offsets.
tune = [
 [(0,74,2),(3,77,1),(6,81,3),(10,79,1),(12,77,2),(15,74,1)],
 [(2,72,2),(5,74,1),(7,77,2),(11,74,2),(14,69,1)],
 [(0,72,2),(3,77,2),(6,81,2),(9,84,2),(12,81,3)],
 [(0,79,3),(5,77,1),(7,79,2),(10,72,2),(14,69,1),(15,72,1)],
 [(0,74,3),(4,77,1),(6,81,3),(11,79,1),(14,77,2)],
 [(0,81,2),(3,84,2),(6,81,1),(8,77,3),(12,74,1),(14,72,1)],
 [(0,69,3),(5,72,1),(7,74,2),(10,77,1),(12,81,2),(15,79,1)],
 [(2,77,2),(6,74,3),(11,72,1),(14,74,2)]
]
chords = [(38,[53,57,60,62]),(34,[53,57,62,65]),(41,[53,57,60,67]),(36,[52,55,60,69])]
handpat = [
 [(0,0),(3,2),(5,3),(6,1),(8,0),(11,2),(13,3),(14,1),(15,2)],
 [(1,2),(2,1),(5,3),(7,2),(8,0),(10,1),(11,3),(13,2),(14,0)],
 [(0,0),(2,1),(5,2),(6,3),(9,0),(11,1),(13,3),(15,2)],
 [(2,1),(3,2),(5,3),(6,0),(9,2),(10,1),(11,3),(12,0),(14,3),(15,1)]
]
for bar in range(BARS):
    base=4*bar
    drop=16<=bar<32 or 48<=bar<72
    build=8<=bar<16 or 40<=bar<48
    bridge=32<=bar<40 or 56<=bar<60
    final=60<=bar<72
    intro=bar<8
    cut=bar in (15,31,47,55,71,79)
    rest=3 if cut else 4
    root, chord=chords[bar % 4]
    if bar in (0,8,16,24,32,40,48,56,60,64,72,78):
        play(space,base,gong(root+12),.24)
        sweep(base,4,.19,False)
    if bar in (6,12,22,30,38,44,54,58,62,70):
        sweep(base,16 if bar in (12,44) else 8,.22,True)
    if bar in (15,47):
        play(space,base+3.04,key(86),.23)
    # Underlying harmony and pre-drop string pulse.
    for n in chord:
        for s in (-1,1):
            play(band,base,pad(n,.77*s),.026 if drop else .039,s*.75)
    for j,n in enumerate([0,2,1,3,1,2,3,1]):
        if bar>=76 or j>=rest*2:
            continue
        if bridge or build or bar in range(4,8) or final:
            play(bells,base+j*.5,bamboo(chord[n]+(12 if j%2 else 0)),.16 if not drop else .10,.48*(-1)**j,.004)
    # Bass pockets between kicks.
    if drop and not bridge:
        for j,s,d in [(0,0,1.42),(2,0,1.6),(5,12,.81),(6,0,1.69),(8,0,1.43),(10,0,1.77),(13,7,.83),(14,0,1.75)]:
            if j/4<rest:
                play(band,base+j/4,bass(root+s,d/4),.46 if not s else .29)
    elif bar<76:
        play(band,base,bass(root,2.8 if cut else 3.8),.23)
    if drop or bridge or bar<8 or bar>=72 or 10<=bar<12 or 42<=bar<44:
        phrase=tune[bar%8]
        for j,n,dur in phrase:
            if j/4>=rest or (intro and j%2) or (bar>=76 and j>6):
                continue
            if bridge or intro or bar>=72:
                n-=12
            pos=base+j/4
            pair=1 if j%2 else -1
            play(bells,pos,key(n,dur==1,pair),.26 if not drop else .215,pair*.19,.003)
            if drop and not bridge:
                for s in (-1,1):
                    play(band,pos,brass(n-12,dur/4,s*1.74),.131,s*.52)
                if final or 24<=bar<32:
                    play(bells,pos,key(n-12,True),.16,-pair*.39,.005)
    if bar==79:
        play(bells,base,key(62),.29)
        play(space,base,gong(50),.41)
    if bar>=78:
        continue
    if bar>=4 and not bridge:
        for step in range(rest):
            if (bar<8 or bar>=76) and step%2:
                continue
            thump(base+step,1 if drop else .79)
    if bridge and bar>=36:
        for step in (0,1.75,3.25):
            thump(base+step,.83)
    if (bar>=4 and not bridge) or (bridge and bar>=36):
        for step in ((2,) if bridge else (1,3)):
            if step<rest:
                play(drums,base+step,clap,.48,-.025)
                play(drums,base+step+.016,snap,.25,.09)
        for step in range(rest):
            play(drums,base+step+.5,hats[2 if drop else 1],.21,.22,.003)
            if bar>=8:
                play(drums,base+step+.27,hats[0],.108,-.47,.005)
                play(drums,base+step+.77,hats[1],.087,.41,.003)
    if not bridge or bar in (34,35,38,39,57,59):
        for j,drum in handpat[bar%4]:
            if j/4>=rest:
                continue
            swung=j*.25+(.028 if j%2 else 0)
            vol=[.36,.29,.21,.24][drum]*(.85 if drop else 1)
            play(drums,base+swung,hands[drum],vol,[-.11,.15,-.31,.3][drum],.004)
    if bar in (12,44,58):
        length=16 if bar!=58 else 8
        for i in range((length-1)*8):
            sec=i/8
            div=4 if sec<length*.49 else 2 if sec<length-3 else 1
            if i%div==0:
                play(drums,base+sec,snap,.12+.32*sec/length,.21*sin(sec))
    elif bar%4==3 and not cut:
        for i in range(5):
            play(drums,base+3+i*.19,hands[(i+1)%4],.15+.028*i,.25*sin(i*.3))

# Dotted-eighth, alternating stereo mallet repeats and an extremely short room.
for shift, gain in [(0.75,.21),(1.50,.10),(2.25,.048),(.049,.11),(.091,.073)]:
    offset=round(shift*BEAT*SR)
    space[offset:]+=bells[:-offset,::-1]*gain
band+=bells
band*=duck[:,None]
mix=band+drums+space
mix=filt(mix,30,'highpass')
mix=np.tanh(mix*.77)
mix[:220]*=np.linspace(0,1,220)[:,None]
mix[-SR:]*=np.linspace(1,0,SR)[:,None]
with tempfile.TemporaryDirectory() as temp:
    source=Path(temp)/'mix.wav'
    write(source,SR,mix.astype('f'))
    cmd=['ffmpeg','-hide_banner','-nostdin','-y','-i',str(source)]
    target='loudnorm=I=-15:TP=-1.75:LRA=9'
    stats=subprocess.run(cmd+['-af',target+':print_format=json','-f','null','-'],stderr=subprocess.PIPE,text=True,check=True)
    info=json.loads(re.search(r'{[^{}]*"input_i"[^{}]*}',stats.stderr).group())
    target+=(':measured_I={input_i}:measured_TP={input_tp}:measured_LRA={input_lra}:'
             'measured_thresh={input_thresh}:offset={target_offset}:linear=true').format(**info)
    subprocess.run(cmd+['-loglevel','error','-af',target,'-ar',str(SR),'-c:a','libmp3lame','-b:a','112k',
                '-metadata','title=Kalimalang Express','-metadata','artist=Angkot Balap',
                '-metadata','album=Angkot Balap','-metadata','TBPM=140',str(out)],check=True)
print(out)
