"""Render Neon Bekasi. Run with Python 3, numpy, scipy and ffmpeg (libmp3lame).
All notes, percussion and acoustic responses are synthesized here.
"""
import functools
import math
from pathlib import Path
import re
import subprocess
from tempfile import TemporaryDirectory

import numpy as np
from scipy import signal, io

RATE = 44100
BEAT = 60 / 124
TAU = math.tau
rng = np.random.default_rng(402)
N = round(72 * 4 * BEAT * RATE)
out = Path(__file__).resolve().parents[2] / 'public' / 'radio' / 'neon-bekasi.mp3'
out.parent.mkdir(parents=True, exist_ok=True)

# Dry drums, bass, harmony, lead, reverb send.
drums, bass, keys, lead, room = [np.zeros((2, N), np.float32) for _ in range(5)]
duck = np.ones(N, np.float32)


def clock(length):
    return np.arange(round(length * RATE)) / RATE


def hz(note):
    return 440 * 2 ** ((note - 69) / 12)


def filt(wave, cut, kind='lowpass', order=2):
    return signal.sosfilt(signal.butter(order, cut, btype=kind, fs=RATE, output='sos'), wave)


def noise(t):
    return rng.standard_normal(len(t))


def tail(t, attack, release):
    return np.clip(t / attack, 0, 1) * np.clip((t[-1] - t) / release, 0, 1)


def put(bus, beat, wave, level, pan=0, send=0):
    start = round(beat * RATE * BEAT)
    size = min(N - start, len(wave))
    if size <= 0:
        return
    for channel, side in enumerate((-1, 1)):
        v = wave[:size] * (level * math.sqrt(1 + side * pan))
        bus[channel, start:start + size] += v
        if send:
            room[channel, start:start + size] += v * send


def hit(beat, wave, level, pan=0, send=0):
    put(drums, beat, wave, level, pan, send)


# A sine drum drops to F#1. The first 30 ms contain the beater.
t = clock(.43)
knock = np.sin(TAU * (46.25 * t + 1.5 * (1 - np.exp(-t / .021)) + .55 * (1 - np.exp(-t / .002))))
kick = np.tanh(1.7 * knock * np.exp(-t * 9.8) + .25 * noise(t) * np.exp(-t * 600)) * tail(t, .0005, .025)
recovery = 1 - .74 * np.exp(-np.maximum(t - .038, 0) / .085)
t = clock(.54)
shell = np.sin(TAU * (181 * t + .95 * (1 - np.exp(-t * 140)))) * np.exp(-t * 20)
claps = sum(np.where(t > off, np.exp(-100 * (t - off)), 0) for off in [.002, .015, .028])
wires = filt(noise(t), [1200, 11000], 'bandpass') * (.45 * claps + .54 * np.exp(-t * 9.5))
snare = np.tanh(1.45 * (shell + wires)) * tail(t, .0008, .16)
t = clock(.36)
hat_metal = np.prod([np.sign(np.sin(TAU * f * t)) for f in [471, 611, 765, 902, 1100]], axis=0)
hat = filt(filt(noise(t) + .56 * hat_metal, 6200, 'highpass'), 14800) * tail(t, .0005, .09)
tight = hat * np.exp(-t * 52)
loose = hat * np.exp(-t * 11)
t = clock(2.8)
crash = filt(filt(noise(t), 4600, 'highpass'), 12800) * np.exp(-t * 1.95) * tail(t, .004, .2)


def thump(at, volume):
    hit(at, kick, volume)
    i = round(at * BEAT * RATE)
    a = duck[i:i + len(recovery)]
    a[:] = np.minimum(a, recovery[:len(a)])


def sweep(at, length):
    t = clock(length * BEAT)
    ramp = t / t[-1]
    hiss = noise(t)
    rise = (filt(hiss, [400, 1900], 'bandpass') * (1 - ramp) +
            filt(hiss, [2200, 9300], 'bandpass') * ramp) * ramp ** 2
    rise += .23 * np.sin(TAU * (190 * t + 140 * t * ramp * ramp)) * ramp ** 3
    hit(at - length, rise * tail(t, .06, .09), .093, -.15, .4)
    hit(at, crash, .17, .12, .2)


@functools.lru_cache(None)
def saw_table(partials):
    spectrum = np.zeros(2049, complex)
    h = np.arange(1, partials + 1)
    spectrum[h] = 1j * (1250 / h) * (1 - .38 * h / partials)
    table = np.fft.irfft(spectrum)
    return np.append(table, table[0])


def saw(phase, freq):
    table = saw_table(max(2, min(95, int(16300 / freq))))
    x = (phase % 1) * 4096
    i = x.astype(np.int32)
    return table[i] + (x - i) * (table[i + 1] - table[i])


@functools.lru_cache(None)
def motor(note, steps):
    t = clock(BEAT * steps / 4)
    f = hz(note)
    phase = t * f + .039 * (1 - np.exp(-145 * t))
    pluck = np.exp(-t * 12)
    body = np.sin(TAU * phase + .54 * pluck * np.sin(TAU * phase * 2))
    edge = -.85 * saw(phase, f) - .35 * saw(phase * 2.009, 2 * f)
    grit = np.tanh(body + edge * (.32 + .88 * pluck))
    return filt(grit, 1120) * (.77 + .23 * pluck) * tail(t, .006, .046)


@functools.lru_cache(None)
def chip(note, long=False):
    t = clock(.76 if long else .37)
    f = hz(note)
    # Bell-like FM transient with a woody lower octave.
    transient = np.exp(-t * 23)
    v = np.sin(TAU * f * t + (1.6 * transient + .34) * np.sin(TAU * f * 2.003 * t))
    v += .48 * np.sin(TAU * f * t * 2.004) + .22 * np.sin(TAU * f * t * 3.01)
    return v * np.exp(-t * (5 if long else 13)) * tail(t, .002, .08)


@functools.lru_cache(None)
def ribbon(note, steps, slide, side):
    # Detuned pair plus a pulse, slight scoops on long notes and vibrato
    # delayed until the attack resolves.
    t = clock(steps * BEAT / 4 + .108)
    f = hz(note)
    vibrato = .0034 * np.sin(TAU * (5.7 * t + .05 * side)) * (1 - np.exp(-t * 4))
    pitch = 1 + vibrato - slide * .118 * np.exp(-t * 54)
    p = np.cumsum(pitch) * (f / RATE) * (1 + side * .0032)
    v = .85 * saw(p, f) + .49 * saw(p * .996 + .17, f)
    v -= .44 * saw(p + .39 + .06 * np.sin(7 * t), f)
    v += .32 * np.sin(TAU * (.5 * p + .5))
    v = filt(v, 2580)
    return np.tanh(v * 1.5) * tail(t, .013, .122) * (.71 + .29 * np.exp(-t * 9))


@functools.lru_cache(None)
def pad(note, side, bright):
    t = clock(BEAT * 4 + .32)
    f = hz(note)
    p = f * t * (1 + side * .0028)
    chord = saw(p + .18, f) + .72 * saw(p * (1 - side * .0065) + .07 * side, f)
    chord += .55 * saw(p * 2.007 + .25 + .04 * np.sin(t * 10), 2 * f)
    cutoff = 2450 if bright else 930
    mellow = filt(chord, 680)
    v = mellow + (filt(chord, cutoff) - mellow) * np.exp(-t * 2.1)
    return v * tail(t, .044 if bright else .13, .37)


# Bass, keyboard voicing, high arpeggio pool.
D = (26, [50, 57, 61, 64, 66], [66, 69, 73, 76])
E = (28, [52, 59, 61, 64, 68], [68, 71, 73, 76])
F = (30, [54, 57, 61, 64, 68], [69, 73, 76, 80])
A = (25, [52, 57, 61, 64, 69], [64, 69, 73, 76])
C = (25, [49, 56, 59, 65, 68], [65, 68, 71, 73])
B = (35, [50, 54, 59, 61, 66], [66, 71, 73, 74])
SUS = (25, [49, 56, 59, 61, 66], [66, 68, 71, 73])
HOME = (30, [49, 54, 57, 61, 68], [66, 68, 69, 73])
cycle = [D, E, F, A, D, E, C, HOME]
bridge = [B, A, E, F, B, D, SUS, C]
changes = [D, E, SUS, C] + cycle * 3 + bridge + cycle * 4 + [HOME] * 4
assert len(changes) == 72

# Motif in 16th-note positions. Two four-bar phrases, the second answers
# the rising syncopation of the first over a C# dominant.
hook = [
    [(0, 73, 5), (6, 69, 2), (8, 73, 3), (11, 76, 4)],
    [(0, 71, 6), (7, 68, 2), (10, 71, 2), (12, 73, 2), (14, 76, 2)],
    [(0, 78, 6), (7, 76, 2), (10, 73, 3), (14, 69, 2)],
    [(0, 73, 8), (10, 71, 2), (12, 69, 3)],
    [(0, 73, 5), (6, 69, 2), (8, 73, 3), (11, 76, 4)],
    [(0, 80, 5), (6, 76, 2), (8, 71, 3), (12, 76, 3)],
    [(0, 77, 6), (6, 73, 4), (11, 71, 3), (14, 68, 2)],
    [(0, 69, 4), (4, 68, 2), (6, 66, 8)]]
for bar, (root, chord, arpeggio) in enumerate(changes):
    start = bar * 4
    row = (bar - 4) % 8
    chorus = 12 <= bar < 28 or 44 <= bar < 60
    quiet = bar < 4 or 28 <= bar < 36 or bar >= 68
    drop = bar in (3, 11, 27, 35, 43, 59, 67)
    last = 12 if drop else 16
    if bar > 68:
        # Ring out the tonic over the delay as the next track approaches.
        for side in (-1, 1):
            for note in chord:
                put(keys, start, pad(note, side, False), (.049, .026, .009)[bar - 69],
                    side * .87, .22)
        if bar == 69:
            for i, tone in enumerate((73, 69, 68, 66)):
                put(lead, start + .75 * i, chip(tone, True), .081, -.25, .6)
        continue
    if bar in (4, 12, 20, 28, 36, 44, 52, 60, 68):
        sweep(start, 8 if bar in (12, 36, 44) else 4)
    for j, note in enumerate(chord):
        for side in (-1, 1):
            put(keys, start, pad(note, side, chorus or bar == 68),
                (.076 if quiet else .057) * (1 - .045 * j), side * .87, .22)
    if not quiet:
        for i in range(0, last, 4):
            thump(start + i / 4, .88)
        for i in range(0, last, 2):
            offbeat = i % 4 == 2
            at = start + i / 4
            n = root + (12 if offbeat and (i != 6 or chorus) else 0)
            if i == 14 and row in (1, 3, 5):
                n = root + 7
            split = i in (6, 14) and chorus and row % 2 == 0
            put(bass, at, motor(n, 1 if split else 2), .33 if offbeat else .42)
            if split:
                put(bass, at + .25, motor(root, 1), .28)
            hit(at, loose if offbeat else tight, .145 if offbeat else .077, -.29)
            if chorus:
                hit(at + .263, tight, .07 * rng.uniform(.56, 1.1), .38)
        for b in (1, 3):
            if b * 4 < last:
                hit(start + b + .008, snare, .54, .032, .37)
        if row in (1, 5) and not drop:
            hit(start + 3.765, snare, .127, -.3, .23)
    elif bar == 68:
        thump(start, .72)
        put(bass, start, motor(root, 12), .33)
    else:
        thump(start, .62)
        if bar >= 28:
            thump(start + 1.75, .5)
            hit(start + 2, snare, .4, -.05, .63)
            for i in (2, 6, 10, 14):
                hit(start + i / 4, tight, .103, .3)
        put(bass, start, motor(root, 14), .25)
    if drop:
        for i, n in enumerate((55, 52, 49, 42)):
            t = clock(.35)
            tom = np.sin(TAU * (hz(n) * t + 1.18 * (1 - np.exp(-t * 40)))) * np.exp(-8 * t)
            hit(start + 3 + i / 4, tom * tail(t, .001, .08), .36, .4 - i * .26, .36)
        if bar in (11, 43):
            for i in range(8):
                hit(start + 2 + i * .125, snare, .1 + .032 * i, -.1, .19)
    figure = [0, 2, 1, 3, 1, 2, 0, 1] if row % 2 == 0 else [0, 1, 3, 2, 1, 3, 2, 0]
    for i, tone in enumerate(figure):
        if i * 2 >= last or bar == 68 and i > 3:
            continue
        note = arpeggio[tone]
        if 36 <= bar < 44:
            note -= 12
        put(keys, start + i * .5, chip(note, quiet), .04 if chorus else .075, .48 * (-1)**i, .34)
    if chorus:
        for when, note, steps in hook[row]:
            for side in (-1, 1):
                put(lead, start + when / 4, ribbon(note, steps, steps >= 4, side), .113, side * .54, .22)
                if bar >= 44:
                    put(lead, start + when / 4, ribbon(note - 12, steps, False, side), .055, -side * .65, .16)
            if bar >= 52:
                put(lead, start + when / 4, chip(note + 12), .045, .12, .4)
    elif bar >= 4 and bar < 68:
        for when, note, steps in hook[row]:
            if when == 0 or when >= 8 and steps >= 3:
                tone = arpeggio[2] if 28 <= bar < 36 else note
                put(lead, start + when / 4, chip(tone - 12, True), .18, -.1, .5)
    if bar == 68:
        for i, tone in enumerate((54, 61, 66, 69, 73, 78)):
            put(lead, start + i * .125, chip(tone, True), .14, .4 * (-1)**i, .8)

# Dotted eighth delays, then stereo room with short pre-delay and a
# high-frequency roll-off. Duck the sustained instruments on the downbeats.
for channel in range(2):
    t = clock(2.45)
    ir = filt(noise(t), [280, 6100], 'bandpass') * tail(t, .045, .25) * np.exp(-t * 3)
    ir /= np.linalg.norm(ir)
    room[channel] = signal.oaconvolve(room[channel], ir.astype(np.float32))[:N]
for n in range(1, 5):
    gap = round(BEAT * RATE * .75 * n)
    room[n % 2, gap:] += .4 ** n * lead[1 - n % 2, :-gap]
mix = drums + bass * duck + (keys + room * .75) * (.36 + .64 * duck) + lead * (.68 + .32 * duck)
mix = filt(mix, 27, 'highpass')
mix[:, -RATE * 4:] *= np.linspace(1, 0, RATE * 4)
mix = np.tanh(mix * .99).astype(np.float32)
with TemporaryDirectory() as tmp:
    wav = Path(tmp) / 'mix.wav'
    io.wavfile.write(wav, RATE, mix.T)
    command = ['ffmpeg', '-hide_banner', '-nostdin', '-y', '-i', str(wav)]
    report = subprocess.run(command + ['-af', 'ebur128', '-f', 'null', '-'], capture_output=True,
                            text=True, check=True).stderr
    measured = float(re.findall(r'I:\s+(-?[.\d]+) LUFS', report)[-1])
    gain = min(-14.6 - measured, -2.1 - 20 * math.log10(np.max(abs(mix))))
    print('input LUFS', measured, 'gain', gain)
    subprocess.run(command + ['-loglevel', 'error', '-af', f'volume={gain}dB', '-c:a', 'libmp3lame',
                              '-b:a', '112k', '-metadata', 'title=Neon Bekasi',
                              '-metadata', 'album=Angkot Balap', str(out)], check=True)
