"""Jatiwaringin Sore. Run .venv-art/bin/python tools/music/jatiwaringin.py.

A 56-bar city pop tune. The studio mixer, drum synthesis and brass are
shared with the Pekayon sessions. No recorded instruments or samples.
"""
from functools import lru_cache
from tempfile import TemporaryDirectory
from pathlib import Path
import subprocess

import numpy as np
from scipy.io.wavfile import write
from pekayon import Session, SR, RADIO, sine, hz, env, filt, measure


class Evening(Session):
    @lru_cache(None)
    def voice(self, instrument, note, length):
        if instrument not in ('sax', 'tines', 'strat', 'slap', 'choir'):
            return super().voice(instrument, note, length)
        duration = length * self.step
        t = np.arange(round(SR * (duration + .38))) / SR
        phase = t * hz(note)
        attack, release = 270, 35
        if instrument == 'sax':
            # A quick scoop and a slower vibrato entering on longer notes.
            p = phase - .53*(1-env(t, 36)) + .104*sine(5.4*t)*np.clip((t-.09)*4, 0, 1)
            reed = sum(sine(k*p)/k**.85 for k in range(1, 11))
            x = np.tanh(1.18*reed + .24*sine(2*p))
            x += .35*filt(x, (700, 1780), 'bandpass')
            x += self.noise(t, 980, 6700) * (.044 + .35*env(t, 27))
            x *= .83 + .08*env(t, 13) + .04*sine(t*5.36)
            attack, release = 65, 24
        elif instrument == 'tines':
            # FM bell attack on top of a mellow electric piano.
            p = phase + .093*sine(3.003*phase)*env(t, 7.2)
            x = sine(p) + .33*sine(phase*2.004)*env(t, 3.1)
            x += .32*sine(phase*1.001 + .036*sine(t*.89))
            x *= (.89 + .11*sine(4.3*t)) * env(t, 1.05)
            release = 12
        elif instrument == 'strat':
            p = phase + .048*(1-env(t, 90))
            x = sum((sine(i*p)+.51*sine(i*(p+.13*sine(1.37*t)))) *
                    np.sin(i*.61)*env(t, 3+i*.8)/i**.88 for i in range(1, 15))
            x = filt(np.tanh(x*1.21), (440, 4870), 'bandpass')
            x += self.noise(t, 1400, 8700)*env(t, 105)*.65
            release = 57
        elif instrument == 'slap':
            p = phase + .097*(1-env(t, 120))
            x = sine(p) + .43*sine(2*p)*env(t, 4) + .16*sine(3*p)
            x += sum(sine(i*p)/i**.44 for i in range(4, 15))*env(t, 31)*.68
            x = np.tanh(x*1.31)*env(t, 1.19) + .32*self.noise(t, 990, 6100)*env(t, 120)
            release = 60
        else:
            p = phase + .06*sine(4.2*t)
            x = .48*(sine(p) + sine(1.005*p) + .28*sine(2.001*p) + .18*sine(2.998*p))
            attack, release = 7, 11
        return ((1-env(t, attack))*x*env(np.maximum(t-duration, 0), release)
                * np.minimum(1, (t[-1]-t)*130)).astype('f')


# Bass, piano upper structure and saxophone line, in sixteenths. Each
# chorus walks down Fmaj9 to E7 and resolves via A minor and D9.
CHORUS = [
    (29, (52,57,60,67), [(0,76,3),(4,79,1),(6,81,5),(12,79,2),(14,76,2)]),
    (28, (50,56,59,64), [(0,74,5),(6,71,2),(9,68,2),(12,71,3)]),
    (33, (55,59,60,64), [(0,72,3),(4,76,1),(6,79,4),(11,76,1),(12,72,3)]),
    (38, (54,57,60,64), [(0,74,6),(7,72,1),(9,69,3),(13,72,2)]),
    (38, (53,57,60,64), [(0,76,3),(4,77,1),(6,81,5),(12,79,1),(14,77,2)]),
    (31, (53,57,59,64), [(0,76,4),(6,74,2),(9,71,3),(13,74,2)]),
    (36, (52,55,59,62), [(0,76,5),(6,74,2),(9,72,5)]),
    (36, (52,57,58,62), [(2,67,2),(6,69,2),(9,70,2),(12,72,3)])]
VERSE = [
    (33, (52,55,59,60), [(2,64,2),(5,67,1),(6,69,5),(13,72,2)]),
    (38, (54,57,60,64), [(0,74,6),(9,72,2),(12,69,2)]),
    (31, (53,57,59,62), [(2,67,2),(5,69,1),(6,71,4),(12,74,2)]),
    (36, (52,55,59,62), [(0,76,4),(6,74,2),(9,71,4)]),
    (29, (52,57,60,67), [(0,72,2),(3,69,2),(6,67,3),(10,64,3)]),
    (28, (50,55,59,64), [(2,67,2),(6,71,2),(9,74,4)]),
    (38, (53,57,60,64), [(0,72,3),(4,74,2),(7,76,5)]),
    (31, (53,57,59,64), [(0,74,4),(6,71,2),(9,67,2)])]
BRIDGE = [
    (34, (53,57,60,62), [(2,77,4),(7,74,3),(11,72,3)]),
    (39, (55,58,62,65), [(0,70,6),(8,67,2),(12,70,3)]),
    (32, (55,60,63,70), [(0,72,6),(8,75,3),(12,79,3)]),
    (31, (53,56,59,62), [(0,77,6),(7,74,2),(10,71,3)])]


def compose(s):
    for bar in range(56):
        b = 16*bar
        chorus = 12 <= bar < 20 or 28 <= bar < 36 or 44 <= bar < 52
        bridge = 36 <= bar < 44
        opening = bar < 4
        coda = bar >= 52
        i = (bar-4) % 8
        if bar == 55:
            s.hit('c', b, .175, -.31)
            s.hit('k', b, .62)
            s.note('slap', b, 36, 7, .39)
            for k, p in enumerate((52,55,59,62,64,67,72)):
                s.note('tines', b+.16*k, p, 9, .17, (k-3)*.23, .34, .37)
            s.note('sax', b, 72, 5, .225, .05, .3)
            return
        if opening:
            root, chord, melody = CHORUS[bar]
        elif coda:
            root, chord, melody = CHORUS[bar-48]
        elif bridge:
            root, chord, melody = BRIDGE[i%4]
        else:
            root, chord, melody = (CHORUS if chorus else VERSE)[i]
        if bar in (0,4,12,20,28,36,44,52):
            s.hit('c', b, .164 if bar else .119, -.33)
        sparse = 36 <= bar < 40 or bar < 2
        fill = i == 7 or bar == 3
        limit = 12 if fill else 16
        if not sparse:
            for j in ([0,6,8,11,14] if chorus and i%2 else [0,6,10] if i%2 else [0,3,8,10]):
                if j < limit:
                    s.hit('k', b+j, .69 if not j%8 else .54)
            for j in (4,12):
                s.hit('s', b+j+.055, .438 if chorus else .35, -.055)
                s.hit('r', b+j+.06, .145, .17)
            for j in [7.2,14.8]:
                if j < limit and i%2:
                    s.hit('s', b+j, .09, .16)
        else:
            s.hit('k', b, .39)
            s.hit('r', b+12, .216, .18)
        for j in range(0, limit, 2):
            if not sparse:
                s.hit('o' if j%8==6 and chorus else 'h', b+j, .142 if j%4 else .087, -.38)
            s.hit('a', b+j+1, .094 if j%4 else .056, .52)
        if fill:
            for k, stroke in enumerate('ssutud'):
                s.hit(stroke, b+12+k*.65, .19+k*.046, -.5+k*.195)
        bass = ([(0,0,8),(10,7,2)] if sparse else
                [(0,0,3.9),(6,7,1.6),(8,0,1.5),(11,12,1.8),(14,7,1.7)] if i%2 else
                [(0,0,2.6),(3,12,.88),(6,0,1.8),(9,7,1.6),(11,12,1.5),(14,0,1.2)])
        for j, interval, length in bass:
            if j < limit:
                s.note('slap', b+j, root+interval, length, .445 if not interval else .343, send=.035)
        for k, p in enumerate(chord):
            pan = (k-1.5)*.39
            s.note('tines', b+.064*k, p, 12 if sparse else 5.6, .137, pan)
            if not sparse:
                s.note('tines', b+6+k*.046, p, 4, .105, pan)
                s.note('tines', b+11+k*.046, p, 3, .095, pan)
                for j in ([2,7,10,14] if i%2 else [2,6,11,14]):
                    if j < limit:
                        s.note('strat', b+j+.069*k, p+12, .67 if j!=6 else 1.16, .109, -.55, .14)
            if chorus or opening or bridge:
                s.note('choir', b+.08*k, p, 14.8, .082, -pan)
            if chorus and i in (1,3,6,7):
                for j in (3,6,11):
                    s.note('brass', b+j+.025*k, p, 1.36, .086, .39)
        for j,p,length in melody:
            if 4 <= bar < 8 or 36 <= bar < 40:
                s.note('tines', b+j, p, length+1, .247, .075, .34)
                s.note('glass', b+j, p+12, 2.8, .074, .35, .19)
            else:
                s.note('sax', b+j, p, length*.93, .268, .047, .258, .287)
                if opening or bar >= 44 or 28 <= bar < 32:
                    s.note('tines', b+j, p-12, length, .144, -.24, .21)
        if i%2 or bridge:
            for k,p in enumerate(reversed(chord[1:])):
                s.note('strat', b+12+1.36*k, p+12, 2.6, .191, .59, .35, .26)


def render():
    song = Evening(112)
    compose(song)
    RADIO.mkdir(exist_ok=True)
    out = RADIO/'jatiwaringin.mp3'
    with TemporaryDirectory() as folder:
        master = Path(folder)/'mix.wav'
        write(master, SR, song.mix())
        loudness, peak = measure(master)
        gain = min(-14.95-loudness, -2.1-peak)
        subprocess.run(['ffmpeg', '-nostdin', '-loglevel', 'error', '-i', str(master),
                        '-af', f'volume={gain}dB', '-codec:a', 'libmp3lame', '-b:a', '96k',
                        '-metadata', 'title=Jatiwaringin Sore', '-metadata', 'artist=Angkot Balap',
                        '-metadata', 'album=Kalimalang Radio', '-metadata', 'genre=City pop',
                        '-metadata', 'TBPM=112', '-y', str(out)], check=True)
    print(out, out.stat().st_size, 'bytes, LUFS / true peak', measure(out))


if __name__ == '__main__':
    render()
