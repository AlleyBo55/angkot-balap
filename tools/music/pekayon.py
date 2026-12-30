"""Original two-minute Pekayon scores. Run .venv-art/bin/python tools/music/pekayon.py.
NumPy, SciPy and FFmpeg only. All positions and lengths are in sixteenth notes.
"""
from functools import lru_cache
from pathlib import Path
from tempfile import TemporaryDirectory
import re
import subprocess

import numpy as np
from scipy import signal
from scipy.io import wavfile

SR = 44100
RADIO = Path(__file__).resolve().parents[2] / 'public/radio'


def sine(x):
    return np.sin(2*np.pi*x)


def hz(m):
    return 440*2**((m-69)/12)


def env(t, decay):
    return np.exp(-t*decay)


def filt(x, f, mode='lowpass'):
    return signal.sosfilt(signal.butter(2, f, btype=mode, fs=SR, output='sos'), x, axis=0)


class Session:
    def __init__(self, bpm):
        self.step = 15/bpm
        self.rng = np.random.default_rng(bpm*923)
        self.n = 120*SR
        self.kit, self.music, self.delay, self.room = [
            np.zeros((self.n, 2), 'f') for _ in range(4)]
        self.pump = np.ones(self.n, 'f')
        self.rush = bpm == 144
        self.drums = self.kit_sounds()

    def noise(self, t, lo, hi):
        return filt(self.rng.standard_normal(len(t)), (lo,hi), 'bandpass')

    def kit_sounds(self):
        t = np.arange(int(.56*SR))/SR
        click = self.noise(t, 1350, 8100)*env(t, 310)
        f = 48 if self.rush else 58
        kick = np.tanh(1.8*(sine(f*t + 2.3*(1-env(t,39)) + .44*(1-env(t,545))) *
                            env(t,10 if self.rush else 14) + .36*click))
        body = sine(182*t + .67*(1-env(t,95))) + .41*sine(333*t)
        snare = body*env(t,28)+1.38*self.noise(t,960,10400)*env(t,18)
        for start in [.007,.016,.024]:
            snare += self.noise(t,630,5100)*env(abs(t-start),150)
        rim = .62*sine(860*t)*env(t,110)+sine(451*t)*env(t,68)+1.4*click
        kit = {'k':kick, 's':np.tanh(snare*1.34), 'r':np.tanh(rim)}
        # The large drum bends up as the palm presses in, the small drum
        # has a short, noisy edge stroke. The muted heel damps both modes.
        for name, pitch, bend, decay in [('d',94,49,11), ('u',153,-37,16),
                                          ('t',294,24,37), ('p',380,-70,56)]:
            phase = (pitch+bend)*t - bend*(1-env(t,24))/24 + .18*(1-env(t,360))
            skin = sine(phase)+.49*sine(phase*1.59)+.3*sine(phase*2.13)
            kit[name] = np.tanh(1.42*skin*env(t,decay) + (1 if decay<20 else 2)*click)
        for name, decay in [('h',72),('o',16),('a',33),('c',3.2)]:
            t = np.arange(round(SR*6/decay))/SR
            sizzle = self.noise(t,5100,15400)+.11*sum(sine(t*k) for k in (7130,7654,9787,10245))
            if name=='c':
                sizzle += self.noise(t,1600,6700)*.47
            if name=='a':
                sizzle *= 1-env(t,72)
            kit[name] = sizzle*env(t,decay)
        return kit

    def add(self, pos, x, volume, pan=0, send=.08, echo=0, drum=False):
        offset = (pos%2)*(.026 if self.rush else .092) if pos%1==0 else 0
        at = max(0,round(SR*((pos+offset)*self.step+self.rng.uniform(-.0022,.0022))))
        n = min(len(x), self.n-at)
        if n<=0:
            return
        amp = volume*self.rng.uniform(.965,1.035)
        y = x[:n,None].astype('f') * (amp*np.sqrt([1-pan,1+pan])).astype('f')
        span = slice(at,at+n)
        (self.kit if drum else self.music)[span] += y
        if send:
            self.room[span] += y*send
        if echo:
            self.delay[span] += y*echo

    def hit(self, name, pos, volume, pan=0):
        self.add(pos,self.drums[name],volume,pan,.025 if name=='k' else .16,drum=True)
        if name=='k':
            at=round(pos*self.step*SR)
            u=self.pump[at:at+int(.28*SR)]
            taper=(.76 if self.rush else .56)*volume
            np.minimum(u,1-taper*env(np.arange(len(u))/SR,13),out=u)

    @lru_cache(None)
    def voice(self, instrument, note, length):
        duration = length*self.step
        t = np.arange(round(SR*(duration+.12)))/SR
        p = t*hz(note)
        attack, release = 240, 40
        if instrument=='bass':
            # Muted finger bass with a short string buzz at the fret.
            p += .063*(1-env(t,135))
            x = sine(p)+(.29+.21*env(t,28))*sine(2*p)+.19*sine(3*p)
            x += .29*env(t,48)*sum(sine(i*p) for i in (5,7,9,11))
            x = np.tanh(x*1.45)*env(t,1.85)
        elif instrument=='drive':
            # Sub and asymmetrically clipped octave pair through a cabinet.
            p += .1*(1-env(t,91))
            reed = sum(sine(i*p)/i for i in range(1,15))
            x = .76*sine(p)+.61*np.tanh((reed+.43*sine(2.01*p))*(1.4+env(t,5)))
            x = filt(x,1580)
        elif instrument=='reed':
            # Syncing the saw teeth at octave intervals makes the main riff
            # bite, with a slower detuned pair sustaining its long notes.
            p += .016*sine(t*5.4) - .29*(1-env(t,42))
            saw = sum((sine(i*p)+.58*sine(i*(p*1.005)))/i for i in range(1,12))
            x = np.tanh(saw*(.87+.74*env(t,17))+.65*sine(.5*p))
            x = filt(x,3550)
        elif instrument=='flute':
            attack, release = 75, 32
            # Airy attacks scoop up to pitch, vibrato enters after the attack.
            p += -.58*(1-env(t,39))+.086*sine(5.55*t)*np.minimum(1,t*5)
            x = sine(p)+.23*sine(2*p)+.12*sine(3*p)+.035*sine(5*p)
            x *= .87+.06*sine(5.5*t)+.07*env(t,9)
            x += self.noise(t,1150,7200)*(.09+.4*env(t,34))
        elif instrument=='string':
            p += .053*(1-env(t,113))
            x = sum(sine(p*i)*env(t,i*3.5)*np.sin(i*.66)/i for i in range(1,12))
            x = np.tanh(1.62*x+.31*self.noise(t,600,6800)*env(t,138))
        elif instrument=='brass':
            p -= .13*(1-env(t,63))
            x = sum((sine(i*p)+.56*sine(i*(p-1.9*t)))/i**.84 for i in range(1,10))
            x = np.tanh(x*.89)*(.61+.39*env(t,10))
            attack=92
        elif instrument=='glass':
            x = sum(a*sine(p*i)*env(t,d) for a,i,d in
                    [(1,1,4.8),(.37,2.01,8),(.26,2.76,12),(.23,4.57,18),(.11,6.2,25)])
            x += .25*sine(p+3*t)*env(t,5)
        else:
            attack,release = 9,12
            x = (sine(p)+.78*sine(1.004*p)+.29*sine(2*p)+.11*sine(3.003*p))*.55
        return ((1-env(t,attack))*x*env(np.maximum(t-duration,0),release)*
                np.minimum(1,(t[-1]-t)*135)).astype('f')

    def note(self, instrument, pos, pitch, length, gain, pan=0, echo=0, send=.18):
        self.add(pos,self.voice(instrument,pitch,length),gain,pan,send,echo)

    def transition(self, bar):
        t = np.arange(round(16*self.step*SR))/SR
        u=t/t[-1]
        for side in (-.74,.74):
            x=self.noise(t,1400,10100)*u**2
            if self.rush:
                x+=.32*sine(99*t*(1+u*5))*u**2
            self.add(bar*16-16,x*np.minimum(1,(1-u)*36),.118,side,.3)
        self.hit('c',bar*16,.22,-.32)

    def mix(self):
        # Dotted-eighth ping pong and a diffuse, short stereo room.
        early=filt(self.delay,(390,5800),'bandpass').astype('f')
        for n,gain in enumerate([.53,.27,.155,.071],1):
            offset=round(3*n*self.step*SR)
            self.music[offset:]+=gain*early[:-offset,::(-1 if n%2 else 1)]
        del early
        t=np.arange(round(SR*1.35))/SR
        for side in range(2):
            ir=self.noise(t,390,6100)*env(t,4.7)*np.clip((t-.012)*90,0,1)
            ir/=np.linalg.norm(ir)
            self.music[:,side]+=signal.oaconvolve(self.room[:,side],ir.astype('f'))[:self.n]*.58
        self.music *= self.pump[:,None]
        self.music += self.kit
        x=filt(self.music,30,'highpass')
        x=np.tanh(x*1.13).astype('f')
        x[:90]*=np.linspace(0,1,90)[:,None]
        x[-SR:]*=np.linspace(1,0,SR)[:,None]
        return x


# E minor. The off-beat riff and the rising answer share the same pickup.
A = [
 [(0,64,2),(3,67,1),(5,69,1),(6,71,3),(10,67,1),(12,64,2),(15,62,1)],
 [(0,64,5),(6,67,2),(9,64,1),(11,62,1),(12,60,3)],
 [(0,62,2),(3,67,1),(6,71,3),(10,74,2),(13,71,2)],
 [(0,69,4),(6,66,2),(9,62,2),(12,66,1),(14,69,2)]]
B = [
 [(0,76,5),(6,71,2),(9,74,2),(12,76,3)],
 [(0,79,3),(4,76,1),(6,72,2),(9,71,2),(12,67,3)],
 [(0,71,2),(3,74,2),(6,79,3),(10,78,1),(12,74,3)],
 [(0,78,3),(4,74,2),(7,69,2),(10,71,2),(12,74,3)]]


def rush(s):
    for bar in range(72):
        b=16*bar
        root,voicing=[(28,[55,59,64]),(36,[55,60,64]),(31,[55,59,62]),(38,[54,57,62])][bar%4]
        chorus=16<=bar<32 or 48<=bar<64
        breakaway=32<=bar<40
        build=bar in (14,15,46,47)
        cut=bar in (7,15,23,31,39,47,55,63,67,70)
        end=12 if cut else 16
        if bar==71:
            s.hit('k',b,.86)
            s.hit('c',b,.22,-.34)
            s.note('drive',b,28,5,.44)
            for pitch in [52,55,59,64,71]:
                s.note('brass',b,pitch,3,.125,.44 if pitch%2 else -.44,.3)
            break
        if bar in (8,16,24,32,40,48,56,64):
            s.transition(bar)
        if bar==0:
            s.hit('c',0,.21,-.33)
        # Layered kick, backbeat, ghost notes and an off-grid shaker.
        pattern=([0,6,10,13],[0,3,7,10,14],[0,6,9,11],[0,3,6,10,15])[bar%4]
        if breakaway:
            pattern=[0,10] if bar%2==0 else [3,10]
        for at in pattern:
            if at<end:
                s.hit('k',b+at,.81 if at else .95)
        for at in ([8] if breakaway else [4,12]):
            if at<=end:
                s.hit('s',b+at,.64,-.04)
                s.hit('r',b+at+.08,.23,.36)
        if not breakaway:
            for at in [2.82,7.18,11.22,14.8]:
                if at<end and s.rng.random()>.24:
                    s.hit('s',b+at,.145,.29)
        for j in range(end):
            if j%2==0 or chorus:
                name='o' if j%8==6 and not breakaway else 'h'
                s.hit(name,b+j,(.195 if j%4==2 else .12 if j%2==0 else .058),-.33)
            if j%2:
                s.hit('a',b+j,.148,.5)
        if build or bar%8==7:
            for i in range(8):
                if cut and i>5:break
                s.hit('s',b+10+i*(.625 if cut else .75),.13+.045*i,.43-i*.12)
        if breakaway:
            s.note('bass',b,root,9,.37)
        else:
            riff=([(0,0,3),(5,12,1),(6,0,3),(10,0,2),(13,7,2)] if bar%2==0 else
                  [(0,0,2),(3,0,3),(7,12,1),(8,0,2),(10,7,3),(14,12,1)])
            for at,interval,length in riff:
                if at<end:
                    s.note('drive',b+at,root+interval,length,.405,send=.024)
        for k,pitch in enumerate(voicing):
            if chorus or breakaway or bar<4:
                s.note('pad',b,pitch,15,.115,(k-1)*.68)
            for step in ([0,6,11] if chorus else [3,10] if not breakaway else []):
                s.note('brass',b+step,pitch,1.45,.117,(k-1)*.48,.14)
        phrase=B if chorus or breakaway else A
        for j,(at,pitch,length) in enumerate(phrase[bar%4]):
            if at>=end or (8<=bar<14 or 40<=bar<46) and j%2:continue
            if breakaway:
                s.note('glass',b+at,pitch,4,.275,-.1,.58,.55)
            else:
                s.note('reed',b+at,pitch,length*.91,.272,-.07,.28)
                if chorus and bar%8>=4:
                    s.note('brass',b+at+.06,pitch-12,length*.83,.18,.34)
                elif bar%8>=4:
                    s.note('glass',b+at+.04,pitch+12,2,.105,.44,.22)
        if breakaway or 40<=bar<48 or 56<=bar<64:
            for i in range(0,end,2):
                s.note('string',b+i,voicing[(i//2)%3]+12,1.6,.166,(-1)**(i//2)*.61,.21)

# A minor with a raised leading note on the turnaround. A breathy flute
# answers the short, swung plucks. Longer phrases leave gaps for kendang.
C = [
 [(0,76,2),(3,72,1),(4,74,2),(7,76,3),(11,79,1),(12,76,2),(14,72,1)],
 [(0,74,4),(5,72,1),(7,69,3),(11,67,1),(12,69,3)],
 [(0,71,2),(3,74,1),(5,79,3),(9,81,1),(10,79,2),(13,74,2)],
 [(0,76,5),(6,72,1),(7,71,1),(8,72,3),(13,76,2)],
 [(0,77,2),(3,76,1),(4,77,2),(7,81,3),(11,79,1),(12,77,3)],
 [(0,76,3),(4,72,2),(7,69,2),(10,72,1),(12,76,3)],
 [(0,74,3),(4,77,1),(6,76,1),(7,74,3),(11,72,1),(12,69,3)],
 [(0,71,3),(4,68,2),(7,71,2),(10,74,1),(12,76,3)]]
D = [
 [(0,81,4),(5,79,1),(6,76,3),(10,72,2),(13,76,2)],
 [(0,77,3),(4,74,3),(8,69,2),(11,72,2),(14,74,1)],
 [(0,79,5),(6,74,1),(7,71,3),(11,74,1),(12,79,2)],
 [(0,76,5),(7,74,1),(8,72,5)],
 [(0,69,2),(3,72,2),(6,77,2),(9,76,1),(10,77,1),(11,81,4)],
 [(0,79,2),(3,76,1),(4,72,3),(9,69,3)],
 [(0,69,2),(3,72,1),(4,74,3),(8,77,2),(11,76,1),(12,74,2)],
 [(0,71,3),(4,76,3),(9,74,1),(10,71,1),(12,68,3)]]


def circuit(s):
    for bar in range(64):
        b=bar*16
        root,chord=[(33,[55,60,64]),(38,[53,57,60]),(31,[55,59,62]),(36,[55,60,64]),
                    (29,[53,57,60]),(33,[52,57,60]),(38,[53,57,62]),(28,[56,59,62])][bar%8]
        hook=8<=bar<16 or 24<=bar<32 or 40<=bar<56
        solo=32<=bar<40
        cut=bar%8==7
        if bar==63:
            s.hit('d',b,.57)
            s.hit('k',b,.76)
            s.hit('c',b,.19)
            for k,pitch in enumerate([33,52,57,60,64,69]):
                s.note('string',b+k*.12,pitch,8,.27,(k-3)*.19,.38,.4)
            s.note('flute',b+1,81,4,.23,0,.24)
            break
        if bar in (8,16,24,32,40,48,56):
            s.transition(bar)
        if not solo or bar>=36:
            for at in ([0,6,8,14] if hook else [0,8,11]):
                if not cut or at<12:s.hit('k',b+at,.72 if at%8==0 else .48)
            for at in (4,12):
                s.hit('r',b+at,.42,.16)
                if hook:s.hit('s',b+at+.06,.265,-.12)
        for i in range(16):
            if i%2==1:
                s.hit('a',b+i,.168 if i%4==3 else .117,.47)
            elif not solo:
                s.hit('o' if i%4==2 and hook else 'h',b+i,.131 if i%4 else .076,-.43)
        strokes=('d..t.uptd..t.u.t','u.p.d.tu..ptd.ut','d..tu.p.d.tu..pt','u.tpdt.ud.tpudut')
        for i,name in enumerate(strokes[bar%4]):
            if name=='.' or cut and i>=10:continue
            volume={'d':.42,'u':.36,'t':.286,'p':.209}[name]
            s.hit(name,b+i,volume*(1.2 if solo else .91),-.27 if name in 'du' else .32)
        if cut:
            for j,name in enumerate('tputpuud'):
                s.hit(name,b+10+j*.735,.235+j*.034,.48-j*.13)
        # Fingered bass anticipates beat one. A muted upstroke and a wide
        # strum land on different sides of the offbeat.
        if not solo or bar>=36:
            for at,interval,length in [(0,0,2.6),(3,12,.82),(6,7,1.5),(8,0,2.4),(11,7,1),(14,12,1.55)]:
                if cut and at>=11:break
                s.note('bass',b+at,root+interval,length,.51 if not interval else .385,send=.04)
            for pos in [2,6,10,14]:
                if cut and pos>10:break
                for j,pitch in enumerate(chord):
                    s.note('string',b+pos+j*.077,pitch,.9 if pos==6 else 1.56,.203,-.48)
                    if pos!=6:
                        s.note('string',b+pos+.22-j*.05,pitch+12,.7,.094,.61)
        for j,pitch in enumerate(chord):
            if hook and bar%2:
                for at in (0,3,11):
                    s.note('brass',b+at,pitch,1.46,.127,(j-1)*.44)
            if hook or solo:
                s.note('pad',b,pitch,15,.079,(j-1)*.68)
        phrase=D if hook else C
        flute=hook or bar%8 in (1,3,4,7)
        for i,(at,pitch,length) in enumerate(phrase[bar%8]):
            if cut and at>=11:break
            if flute and length>=3 and i%2==0 and at>0:
                s.note('flute',b+at-.45,pitch-2,.35,.158,.11)
            if flute:
                s.note('flute',b+at,pitch,length*.93,.249,.082,.235,.30)
            if not flute or bar>=48 or bar%4==0:
                s.note('string',b+at,pitch,length,.293 if not flute else .169,-.11,.23)
                s.note('glass',b+at+.06,pitch-12,length+.45,.154,.32,.16)
        if bar%8 in (1,3,5) or solo:
            for i in range(3):
                s.note('glass',b+12+1.33*i,chord[2-i]+12,2,.142,.51,.31)


def measure(path):
    cmd=['ffmpeg','-hide_banner','-nostdin','-i',str(path),'-af','ebur128=peak=true','-f','null','-']
    log=subprocess.run(cmd,capture_output=True,text=True,check=True).stderr
    return tuple(float(re.findall(key+r':\s+([-0-9.]+)',log)[-1]) for key in ['I','Peak'])


def render(score,bpm,title,genre):
    song=Session(bpm)
    score(song)
    RADIO.mkdir(exist_ok=True)
    output=RADIO/(title.lower().replace(' ','-')+'.mp3')
    with TemporaryDirectory() as td:
        wav=Path(td)/'master.wav'
        wavfile.write(wav,SR,song.mix())
        loudness,peak=measure(wav)
        gain=min(-14.95-loudness,-2.1-peak)
        subprocess.run(['ffmpeg','-nostdin','-loglevel','error','-i',str(wav),'-af',f'volume={gain}dB',
                        '-codec:a','libmp3lame','-b:a','96k','-metadata','title='+title,
                        '-metadata','artist=Angkot Balap','-metadata','album=Kalimalang Radio',
                        '-metadata','genre='+genre,'-y',str(output)],check=True)
    print(title,output.stat().st_size,'bytes, LUFS / true peak',measure(output),flush=True)
    song.voice.cache_clear()


if __name__=='__main__':
    render(rush,144,'Tol Barat','Big beat')
    render(circuit,128,'Gang Pekayon','Koplo funk')
