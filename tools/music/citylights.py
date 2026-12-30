"""Original Bekasi Kota and Galaxy Park arrangements for Angkot Balap.

Run .venv-art/bin/python tools/music/citylights.py from kalimalang.
Requires numpy, scipy and ffmpeg with libmp3lame. No samples or soundfonts.
Pitch numbers follow MIDI. The scores count sixteenth notes from each bar.
"""
from functools import lru_cache
from pathlib import Path
import math
import re
import subprocess
import tempfile

import numpy as np
from scipy import signal
from scipy.io import wavfile

RATE = 44100
OUT = Path(__file__).resolve().parents[2] / 'public' / 'radio'


def sine(p):
    return np.sin(p * math.tau)


def clock(t):
    return np.arange(round(t * RATE)) / RATE


def limit(x):
    return np.clip(x, 0, 1)


def filt(x, cut, mode='highpass'):
    return signal.sosfilt(signal.butter(2, cut, btype=mode, fs=RATE, output='sos'), x, axis=0).astype('f')


def raw(t, rng, band):
    noise = filt(rng.standard_normal(len(t)), band, 'bandpass')
    return noise / np.std(noise)


def fall(t, speed):
    return np.exp(-speed*t)


def kit(rng, orbit):
    t = clock(.54)
    phase = (50 if orbit else 54)*t + 5.8*(1-fall(t,29)) + .88*(1-fall(t,515))
    body = sine(phase)*fall(t,7.7 if orbit else 9.2)
    hit = .175*raw(t,rng,[1800,6900])*fall(t,285)
    kick = np.tanh((body+hit+.12*sine(phase*2)*fall(t,22))*1.85)
    snare = (.8*sine(183*t+.7*(1-fall(t,72)))+.37*sine(342*t))*fall(t,28)
    snare += .45*raw(t,rng,[1600,11300])*fall(t,19)
    clap = 0
    for delay in [0,.008,.015,.027]:
        e = np.maximum(0,t-delay)
        clap += .41*raw(t,rng,[950,6950])*limit(e*3300)*fall(e,20 if delay>.02 else 161)
    toms = [np.tanh((sine(f*t+1.34*(1-fall(t,29)))+.21*sine(1.54*f*t))*1.4 +
                    .078*raw(t,rng,[540,5900]))*fall(t,16) for f in [182,146,106]]
    t = clock(1.72)
    metal = sum(np.sign(sine(f*t))*np.sign(sine(f*1.467*t)) for f in [405,710,931,1490])
    cym = .77*raw(t,rng,[6980,15200]) + .43*filt(metal,6490)
    hat = cym[:7000]*fall(t[:7000],68)
    open_hat = cym[:14000]*fall(t[:14000],17)
    shake = raw(t[:9000],rng,[4910,12490])*limit(t[:9000]*63)*fall(t[:9000],42)
    crash = (.52*cym+.5*raw(t,rng,[3200,10940]))*fall(t,3.7)
    return (kick,snare,clap,*toms,hat,open_hat,shake,crash)


@lru_cache(maxsize=380)
def voice(name, note, steps, step, detune):
    length = steps*step
    attack, release = {
        'slap':(.0018,.042), 'keys':(.005,.19), 'chick':(.001,.032),
        'horn':(.017,.073), 'pad':(.14,.63), 'chime':(.002,.61),
        'sub':(.002,.035), 'pulse':(.004,.17), 'sky':(.019,.164)
    }[name]
    t = clock(length+release)
    hz = 440*2**((note-69+detune/100)/12)
    p = hz*t
    gate = np.sin(limit(t/attack)*math.pi/2)**2 * limit((length+release-t)/release)**2
    if name == 'slap':
        p += .19*(1-fall(t,62))
        pluck = .27*fall(t,36)*sine(p*3.007)
        x = sine(p+pluck) + .45*sine(2*p)*fall(t,12) + .23*sine(p*4.015)*fall(t,22)
        x = np.tanh(1.28*x) * (.43+.57*fall(t,5.2))
    elif name == 'keys':
        # Tine and pickup. The hammer produces a short, bright FM onset.
        v = .111*fall(t,11)*sine(2.001*p)+.21*fall(t,61)*sine(5.07*p)
        x = (.71*sine(p+v)+.25*sine(.9981*p)+.11*sine(2.008*p)*fall(t,4))*fall(t,1.89)
    elif name == 'chick':
        x = sum(sine(k*p+.016*k*fall(t,80))/k**.63 for k in range(2,10))
        x *= fall(t,27)
    elif name == 'horn':
        # A small scoop into the pitch, lip vibrato, and a blooming upper register.
        p += .28*fall(t,38)+.042*sine(t*5.81)*limit((t-.057)*9)
        brightness = (.48+.62*fall(t,8))*limit(t*51)
        x = .79*sine(p)+.52*sine(2*p)
        x += brightness*(.44*sine(3*p)+.31*sine(4*p)+.17*sine(5*p)+.094*sine(7*p))
        x = np.tanh(x*1.09)*(.82+.18*fall(t,10))
    elif name == 'pad':
        x = sum((sine(k*p+.016*sine(.42*t))+sine(k*p*1.004+.08))/k**1.65
                for k in range(1,6))*.5
        x *= .85+.12*sine(t*.79)
    elif name == 'chime':
        x = (sine(p+.086*fall(t,7)*sine(p*2.011))+.29*sine(p*2.002)
             +.18*sine(p*3.98)*fall(t,3.8))*fall(t,4.77)
    elif name == 'sub':
        x = np.tanh(1.24*sine(p)+.51*sine(p*2)+.22*sine(3*p)+.19*sine(6*p)*fall(t,40))
        x *= .74+.26*fall(t,12)
    elif name == 'pulse':
        x = sum(sine(k*p)/k**.82*fall(t,k*6) for k in range(1,9))*fall(t,3.6)
    else:
        # A spread of saw oscillators behind a centred, slightly rippling square.
        p += .036*sine(5.44*t)*limit(t*4)
        width = .1 if detune<0 else .38
        saws = sum(2*np.mod(p*r+phase,1)-1 for r,phase in
                   [(1.0,.5),(.994,.28+width),(1.008,width),(.988,.42+width)])
        x = filt(.83*sine(p)+.226*sine(3*p)-.47*saws,4050,'lowpass')
        x = np.tanh(x)*(.8+.2*fall(t,9))
    return (x*gate).astype('f')


class Studio:
    def __init__(self, orbit):
        self.orbit = orbit
        self.bpm = 136 if orbit else 124
        self.bars = 68 if orbit else 64
        self.step = 15/self.bpm
        self.rng = np.random.default_rng(70223 if orbit else 53003)
        self.kit = kit(self.rng,orbit)
        self.n = round(self.bars*16*self.step*RATE)
        self.drums,self.bass,self.chords,self.lead,self.send = [
            np.zeros((self.n,2),dtype='f') for _ in range(5)]
        self.pump = np.ones(self.n,dtype='f')
        t = clock(3.42*self.step)
        self.duck = 1-(.89 if orbit else .63)*np.exp(-(t/(.105 if orbit else .076))**2)
        self.bar = 0

    def index(self, pos):
        swing = 0 if self.orbit else .108*(int(pos)%2)
        return round((self.bar*16+pos+swing)*self.step*RATE)

    def mix(self, bus, start, x, volume, pan, fx):
        n = min(self.n-start,len(x))
        if n<=0:
            return
        for channel,bal in enumerate((1-pan,1+pan)):
            wave = x[:n]*(volume*math.sqrt(bal))
            bus[start:start+n,channel] += wave
            if fx:
                self.send[start:start+n,channel] += wave*fx

    def hit(self, i, pos, amount, pan=0, fx=0):
        start = self.index(pos)
        self.mix(self.drums,start,self.kit[i],amount,pan,fx)
        if i==0:
            self.pump[start:start+len(self.duck)] = self.duck[:self.n-start]

    def note(self, bus, sound, pos, note, steps, amount, pan=0, fx=.1, cents=0, late=0):
        x = voice(sound,note,steps,self.step,cents)
        self.mix(bus,self.index(pos)+round(late*RATE),x,amount,pan,fx)

    def spread(self, bus, sound, pos, note, steps, amount, fx):
        for side in [-1,1]:
            self.note(bus,sound,pos,note,steps,amount*.58,side*.74,fx,
                      6*side,.007 if side>0 else 0)

    def swell(self, beats, amount):
        t = clock(self.step*4*beats)
        start = self.index(0)-len(t)
        for pan in [-.72,.72]:
            x = raw(t,self.rng,[1100,10200])
            x *= (t/t[-1])**3 * limit((t[-1]-t)*27)
            self.mix(self.drums,start,x,amount,pan,.44)

    def drums_for(self, breakdown, build, drop, cut):
        i = self.bar
        h = self.hit
        if drop:
            h(9,0,.2,.25,.3)
            if i:
                self.swell(8 if self.orbit else 4,.092)
        if not breakdown:
            for pos in (0,4,8,12):
                if cut and pos>=12:
                    continue
                h(0,pos,.82 if self.orbit else .72)
                if pos%8==4:
                    h(1,pos,.244 if self.orbit else .338)
                    h(2,pos+.062,.305,-.11,.21)
                    h(2,pos+.11,.154,.53,.35)
                h(7,pos+2,.115 if i%4==3 else .099,.22,.075)
                h(6,pos,.058,-.42)
                if self.orbit and i%8<4:
                    continue
                for j in [1,3]:
                    h(8,pos+j,.073 if j==3 else .048,-.56,.12)
        elif i%2 and i!=self.bars-1:
            h(2,12,.177,.14,.6)
        if build:
            n = 1 if cut else 2 if i%4==2 else 4
            for j in range(0,16,n):
                h(1,j,.069+.185*(i%4+j/16)/4,.21*math.cos(j),.3)
        elif cut and not breakdown:
            for j,k in enumerate((3,3,4,5)):
                h(k,12+j,.27+.037*j,.52-.31*j,.23)
        elif not self.orbit and not breakdown:
            h(1,7,.087,.06,.13)
            if i%2:
                h(4,10,.113,-.19,.22)
                h(1,15,.134,.11,.19)

    def finish(self,title,genre):
        rng = self.rng
        # Offline stereo chamber with decorrelated reflections and tempo echo.
        for k in range(2):
            t = clock(2.7 if self.orbit else 1.34)
            ir = raw(t,rng,[295,6980])*fall(t,2.99 if self.orbit else 5.75)
            ir *= limit((t-.022)*127)
            ir = (ir/np.linalg.norm(ir)).astype('f')
            self.send[:,k] = signal.oaconvolve(self.send[:,k],ir)[:self.n]
        echo = filt(filt(self.lead,420),4820,'lowpass')
        for n in range(1,5):
            gap = round(n*self.step*(3 if self.orbit else 6)*RATE)
            self.send[gap:,n%2] += echo[:-gap,1-n%2]*(.42 if self.orbit else .27)**n
        p = self.pump[:,None]
        mix = self.drums+self.bass*p + self.chords*(.16+.84*p)
        mix += self.lead*(.61+.39*p) + self.send*(.72+.28*p)
        # Keep bass in the centre and open up the upper stereo image.
        side = filt((mix[:,0]-mix[:,1])*.5,290)
        mix[:,0] += side*(.19 if self.orbit else .37)
        mix[:,1] -= side*(.19 if self.orbit else .37)
        # Pull back in the solo and let the transients return with the kick.
        for a,b in ([(24,32),(36,40)] if self.orbit else [(24,28),(48,52)]):
            lane = mix[round(a*16*self.step*RATE):round(b*16*self.step*RATE)]
            x = np.linspace(0,1,len(lane),dtype='f')
            dip = (limit(x*15)*limit((1-x)*3))[:,None]
            lane += dip*(.21*filt(lane,2500,'lowpass')-.395*lane)
        mix = np.tanh(filt(mix,29)*1.18)
        mix[:100] *= np.linspace(0,1,100)[:,None]
        mix[-RATE:] *= np.linspace(1,0,RATE)[:,None]
        path = OUT / (title.lower().replace(' ','-')+'.mp3')
        with tempfile.TemporaryDirectory() as d:
            wav = Path(d)/'mix.wav'
            wavfile.write(wav,RATE,mix.astype('f'))
            cmd = ['ffmpeg','-nostdin','-nostats','-hide_banner','-y','-i',str(wav)]
            stats = subprocess.run(cmd+['-af','ebur128=peak=true:framelog=verbose','-f','null','-'],
                                   check=True,capture_output=True,text=True).stderr
            loud = float(re.search(r'I:\s+(-?[\d.]+) LUFS',stats).group(1))
            peak = float(re.search(r'Peak:\s+(-?[\d.]+) dBFS',stats).group(1))
            gain = min(-15-loud,-2.1-peak)
            subprocess.run(cmd+['-loglevel','error','-af',f'volume={gain}dB','-c:a','libmp3lame',
                            '-b:a','96k','-metadata','artist=Angkot Balap','-metadata','album=Kalimalang Radio',
                            '-metadata','title='+title,'-metadata','genre='+genre,'-metadata',
                            'TBPM='+str(self.bpm),str(path)],check=True)
        assert path.stat().st_size<1650000
        print(title,'seconds',round(self.n/RATE,2),'bytes',path.stat().st_size,'master gain',gain,flush=True)
        voice.cache_clear()


# F# Dorian. Three horns in close voicing trade two bars with a higher
# response. Each tuple is (position, pitch, duration, interval below).
HORN = [
    [(0,73,2,4),(3,76,1,3),(5,73,1,4),(6,71,1,3),(8,69,3,3),(13,68,1,4),(14,69,1,3)],
    [(0,71,2,3),(3,75,2,4),(6,76,1,3),(7,75,2,4),(10,71,2,3),(14,68,1,5)],
    [(0,66,1,2),(2,68,2,4),(5,71,2,3),(8,76,1,5),(10,75,2,4),(13,71,2,3)],
    [(0,68,3,3),(5,65,2,4),(8,61,3,5),(13,65,1,4),(15,68,1,3)],
    [(0,73,2,4),(3,76,1,3),(5,73,1,4),(6,71,1,3),(8,69,3,3),(12,73,1,4),(14,76,1,3)],
    [(0,78,4,3),(6,75,1,4),(8,71,2,3),(12,73,1,5),(14,71,1,3)],
    [(0,68,2,4),(3,71,2,3),(6,75,3,4),(11,78,2,3),(14,75,1,4)],
    [(0,73,4,5),(6,71,2,3),(9,68,2,3),(12,65,1,4),(14,68,1,3)]
]
CHANGES = [
    (30,[52,57,61,68]),(35,[51,57,61,68]),(28,[51,56,59,66]),(37,[53,56,59,63]),
    (30,[52,57,61,68]),(35,[51,57,61,68]),(32,[54,59,63,70]),(37,[54,56,59,61])
]
BRIDGE = [(33,[52,56,61,71]),(32,[54,59,63,70]),(30,[52,57,61,68]),(37,[53,56,59,63])]
SOLO = [
    [(0,73,5),(6,76,2),(8,80,1),(10,78,4),(15,76,1)],
    [(0,75,2),(3,71,1),(4,68,2),(7,71,1),(9,75,2),(12,78,3)],
    [(0,76,3),(5,73,3),(9,69,3),(14,68,1)],
    [(0,68,3),(4,65,2),(6,68,1),(8,71,1),(10,73,3),(14,68,1)]
]


def patriot():
    s = Studio(False)
    for i in range(s.bars):
        s.bar = i
        row = i%8
        bridge = 24<=i<32 or 48<=i<56
        final = i==63
        instrumental = 8<=i<16 or 40<=i<48
        root,chord = BRIDGE[i%4] if bridge else CHANGES[row]
        if final:
            root,chord = CHANGES[0]
        rest = 24<=i<28 or 48<=i<52 or final
        cut = row==7 and not final
        s.drums_for(rest,i in [30,31,54,55],i in [0,8,16,32,40,56],cut)
        if final:
            s.hit(0,0,.84)
            s.hit(9,0,.21,.32,.41)
        # Walking pickups into the next root, slap octave, and clipped doubles.
        upcoming = (BRIDGE[(i+1)%4] if bridge else CHANGES[(row+1)%8])[0]
        bass = [(0,0,2.45),(3,12,.64),(5,7,.64),(6,0,1.32),(9,12,1.45),
                (11,7,.67),(12,0,1.46),(14,upcoming-root-2,.75),(15,upcoming-root-1,.67)]
        if i%2:
            bass = [(0,0,3.24),(4,7,.73),(6,12,1.2),(8,0,1.53),(10,0,1.35),
                    (13,7,.65),(14,12,.92),(15,upcoming-root+1,.72)]
        if rest:
            bass = [(0,0,5),(7,7,2),(10,12,3)] if not final else [(0,0,8)]
        for pos,interval,length in bass:
            if cut and pos>=12:
                continue
            s.note(s.bass,'slap',pos,root+interval,length,.415 if interval==0 else .339,fx=0)
        rhythm = [(1,1.48),(4,1.39),(7,2.68),(12,1.52)] if i%2 else [(0,2.4),(3,1.52),(6,3),(11,1.52),(14,1)]
        if rest:
            rhythm = [(0,6.64),(9,4.31)] if not final else [(0,7)]
        for pos,length in rhythm:
            if cut and pos>=12:
                continue
            for k,note in enumerate(chord):
                s.note(s.chords,'keys',pos,note,length,.121,(k-1.5)*.341,.16,late=.004*k)
        if i>=4 and not rest:
            for pos in ([2,5,10,15] if i%2 else [2,7,9,13]):
                for k,note in enumerate(chord[-3:]):
                    s.note(s.chords,'chick',pos,note+12,.7,.058,-.52 if pos<8 else .6,.19,late=.002*k)
        if bridge or i>=40:
            for note in chord[1:]:
                s.spread(s.chords,'pad',0,note,8 if final else 14,.072,.39)
        if instrumental:
            for pos,note,length,_ in HORN[row]:
                if pos>=12 and cut:
                    continue
                s.note(s.lead,'chime',pos,note+12,length,.151,-.25,.29)
                s.note(s.lead,'keys',pos,note,length,.196,.23,.19)
        elif bridge:
            for pos,note,length in SOLO[i%4]:
                s.note(s.lead,'keys',pos,note,length,.229,.26,.24)
                s.note(s.lead,'chime',pos,note,length,.144,-.27,.32)
            if i>=52:
                for k,note in enumerate(chord[1:]):
                    s.note(s.lead,'horn',10,note,1,.107,(k-1)*.47,.28)
        else:
            hook = HORN[row] if not final else [(0,78,6,5)]
            for pos,note,length,interval in hook:
                if cut and pos>=12:
                    continue
                s.note(s.lead,'horn',pos,note,length,.196,-.06,.25)
                s.note(s.lead,'horn',pos,note-interval,length,.096,.47,.21,7,.009)
                if i>=16 or pos%4==0:
                    s.note(s.lead,'horn',pos,note-12,length,.114,-.53,.14,-8,.005)
                if i>=56:
                    s.note(s.lead,'chime',pos,note+12,length,.073,.06,.3)
    s.finish('Patriot City','Disco House')


# B minor. The recurring descent is answered by an ascending octave leap.
# A suspended turnaround at bar eight leads to the tonic rather than the
# relative major chord in the first ending.
ORBIT = [
    [(0,78,5),(6,74,2),(9,71,3),(14,69,1)],
    [(0,73,4),(6,76,1),(8,81,5),(14,76,1)],
    [(0,78,6),(8,74,2),(11,73,2),(14,71,1)],
    [(0,69,5),(7,66,2),(10,69,2),(13,74,2)],
    [(0,78,5),(6,74,2),(9,71,2),(12,74,1),(14,78,1)],
    [(0,81,4),(6,85,2),(8,83,2),(11,81,3)],
    [(0,78,5),(6,76,2),(9,74,3),(13,73,2)],
    [(0,71,7),(9,66,2),(12,69,2),(14,71,1)]
]
ORBIT_BED = [
    (31,[55,59,62,69]),(33,[52,57,61,71]),(35,[54,59,62,69]),(30,[54,57,62,69]),
    (31,[55,59,62,69]),(33,[52,57,61,69]),(30,[54,57,62,66]),(35,[54,59,62,66])
]


def galaxy():
    s = Studio(True)
    for i in range(s.bars):
        s.bar = i
        row = i%8
        root,chord = ORBIT_BED[row]
        final = i>=64
        if final:
            root,chord = ORBIT_BED[[0,1,2,7][i-64]]
        air = 24<=i<32 or i in [0,1,66,67]
        build = 12<=i<16 or 32<=i<40
        drop = i in [0,4,16,24,40,56,66]
        cut = i in [7,15,23,35,39,47,55,63]
        s.drums_for(air or 36<=i<40,build,drop,cut)
        if i==66:
            s.hit(0,0,.73)
        if i==67:
            break
        # Pulsed bass with a short octave under each offbeat hi-hat.
        if (not air and i<36) or 40<=i<66:
            for beat in range(4):
                if cut and beat==3:
                    continue
                for offset,interval,level in [(1,0,.244),(2,0,.465),(3,12,.226)]:
                    if build and offset!=2:
                        continue
                    s.note(s.bass,'sub',beat*4+offset,root+interval,.836,level,fx=0)
        elif i<36 or i==66:
            s.note(s.bass,'sub',0,root,9,.255,fx=0)
        for k,note in enumerate(chord):
            s.spread(s.chords,'pad',0,note,15.4 if not cut else 11.2,
                     .137 if air else .105,.42)
            if 16<=i<24 or 40<=i<64:
                for j in (2,6,10,14):
                    if not cut or j<12:
                        s.spread(s.chords,'sky',j,note,1.26,.056,.164)
        # Alternating gated notes fall between the sustained hook notes.
        order = [0,2,1,3,1,2,3,2,0,2,1,3,2,1,3,1]
        for j,index in enumerate(order):
            if (air and j%2) or (cut and j>=12):
                continue
            pitch = chord[index]+12
            if 8<=i<16 or 32<=i<40 or 48<=i<56:
                pitch += 12 if j in [3,6,11,14] else 0
            s.note(s.chords,'pulse',j,pitch,.67,.104 if build or air else .078,
                   .47*math.cos(j*1.68),.36)
        if 8<=i<16 or 32<=i<40 or 48<=i<56:
            for pos,index in [(0,3),(3,2),(6,1),(8,2),(11,3),(14,1)]:
                if cut and pos>=12:
                    continue
                s.spread(s.lead,'chime',pos,chord[index]+12,2.5,.208,.58)
                if i>=48 or build and i%8>=4:
                    s.spread(s.lead,'sky',pos,chord[index],1.5,.161,.26)
        else:
            hook = ORBIT[row] if not final else ORBIT[4+i-64]
            if i==66:
                hook = [(0,71,9)]
            for j,note,length in hook:
                if cut and j>=12:
                    continue
                if i<24 or i>=40:
                    s.spread(s.lead,'sky',j,note,length,.279,.29)
                    s.note(s.lead,'sky',j,note-12,length,.119,fx=.255)
                s.spread(s.lead,'chime',j,note,length,.125 if not air else .269,.43)
                if 56<=i<64:
                    s.note(s.lead,'chime',j,note+12,length,.083,.07,.32)
                if 24<=i<32:
                    s.note(s.lead,'keys',j,note-12,length,.252,-.12,.4)
        if i in [12,36]:
            s.swell(6,.054)
    s.finish('Orbit Galaxy','Progressive Trance')


if __name__ == '__main__':
    patriot()
    galaxy()
