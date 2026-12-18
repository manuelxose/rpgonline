"""Renders the title theme: an original score played by a small synthesized orchestra. No samples, no borrowed melody.

  python art/scripts/theme_music.py            # -> apps/web/public/assets/music/title.ogg
  python art/scripts/theme_music.py --stems D  # also writes one WAV per section of the orchestra into folder D

Needs NumPy, Numba and FFmpeg. D minor, 3/4: whistle and harp, then war drums and a male choir, then everybody.
It starts and ends in silence, so the game can loop it without a seam.
"""
import argparse, subprocess, sys, tempfile, wave
from pathlib import Path

import numpy as np
from numba import njit

OUT = Path(__file__).resolve().parents[2] / 'apps/web/public/assets/music/title.ogg'
SR = 48000
BEAT = 60 / 92
BAR = 3 * BEAT
BARS = 71
N = int((BARS * BAR + 3) * SR)
rng = np.random.default_rng(1187)


def hz(m): return 440 * 2 ** ((m - 69) / 12)


# ------------------------------------------------------------------ sound sources
@njit(cache=True, fastmath=True)
def section(out, start, hold, f0, players, amp, attack, release, lo, hi, vib, detune, spread, centre, scoop, swell, air, seed):
    """Several players on one note: band-limited saws, each with its own tuning, vibrato, timing and seat,
    through a low-pass that opens with the loudness (what makes bows and brass sound played, not switched on)."""
    np.random.seed(seed)
    n = int(hold + release * 4)
    for _ in range(players):
        off = start + int(abs(np.random.normal(0, .012)) * SR)
        cents = np.random.normal(0, detune)
        rate = 5.2 + np.random.normal(0, .45)
        depth = vib * (.7 + .6 * np.random.random())
        vp = np.random.random() * 6.283
        phase = np.random.random()
        seat = centre + spread * (2 * np.random.random() - 1)
        gl, gr = np.cos((seat + 1) * .7854), np.sin((seat + 1) * .7854)
        drift, e, z1, z2, g = 0., 0., 0., 0., 0.
        inc = f0 / SR
        for i in range(n):
            k = off + i
            if k >= out.shape[1]: break
            if i % 32 == 0:
                t = i / SR
                drift = drift * .995 + np.random.normal(0, .35)
                v = depth * min(1., max(0., (t - .18) / .5)) * np.sin(6.283 * rate * t + vp)
                inc = f0 * 2 ** ((cents + drift + v - scoop * np.exp(-t / .06)) / 1200) / SR
                target = (1 - swell + swell * np.sin(3.1416 * min(1., i / hold))) if i < hold else 0.
                tau = attack if i < hold else release
                a = 1 - np.exp(-32 / (tau * SR))
                e += (target - e) * a
                g = np.tan(3.1416 * min(.45, (lo + (hi - lo) * e ** 1.6) / SR))
            phase += inc
            if phase >= 1: phase -= 1
            x = 2 * phase - 1
            if phase < inc:
                u = phase / inc; x -= u + u - u * u - 1
            elif phase > 1 - inc:
                u = (phase - 1) / inc; x -= u * u + u + u + 1
            x += air * np.random.normal(0, 1)
            h = (x - (1.5 + g) * z1 - z2) / (1 + g * (g + 1.5))
            b = g * h + z1; z1 = g * h + b
            low = g * b + z2; z2 = g * b + low
            s = low * e * amp
            out[0, k] += s * gl
            out[1, k] += s * gr


@njit(cache=True, fastmath=True)
def whistle(out, start, hold, f0, f_from, amp, seed):
    """Low wooden whistle: near-sine, breath noise around the pitch, glide from the previous note, late vibrato."""
    np.random.seed(seed)
    phase = 0.; e = 0.; b1 = 0.; b2 = 0.; drift = 0.
    for i in range(int(hold + .5 * SR)):
        k = start + i
        if k >= out.shape[1]: break
        t = i / SR
        if i % 32 == 0: drift = drift * .99 + np.random.normal(0, .4)
        v = min(1., max(0., (t - .25) / .6)) * np.sin(6.283 * 4.9 * t)
        f = f0 * (f_from / f0) ** np.exp(-t / .022) * 2 ** ((drift + 13 * v) / 1200)
        e += ((1. if i < hold else 0.) - e) * (1 - np.exp(-1 / ((.045 if i < hold else .09) * SR)))
        phase += f / SR
        p = 6.28318 * phase
        tone = np.sin(p) + .22 * np.sin(2 * p) + .10 * np.sin(3 * p) + .025 * np.sin(4 * p)
        w = 2 * np.sin(3.1416 * min(.2, f * 2 / SR))
        b1 += w * b2; b2 += w * (np.random.normal(0, 1) - b1 - .35 * b2)
        s = (tone * (1 + .10 * v) + b2 * (.05 + .25 * np.exp(-t / .03))) * e * amp
        out[0, k] += s * .76; out[1, k] += s * .65


@njit(cache=True, fastmath=True)
def pluck(out, start, f0, amp, pan, seed):
    """Harp string (Karplus-Strong), plucked a third of the way along."""
    np.random.seed(seed)
    period = SR / f0 - .5
    L = int(period); frac = period - L
    line = np.zeros(L + 1)
    for i in range(L): line[i] = np.random.random() * 2 - 1
    for _ in range(3):
        for i in range(1, L): line[i] = .5 * (line[i] + line[i - 1])
    cut = max(1, L // 3)
    src = line.copy()
    for i in range(L): line[i] = src[i] - .8 * src[(i + cut) % L]
    loss = .5 ** (1 / (f0 * (1.5 if f0 < 300 else .9)))
    gl, gr = np.cos((pan + 1) * .7854), np.sin((pan + 1) * .7854)
    pos = 0; prev = 0.
    for i in range(int(4.5 * SR)):
        k = start + i
        if k >= out.shape[1]: break
        a = line[pos]; b = line[(pos + 1) % L]
        y = a + (b - a) * (1 - frac)
        line[pos] = loss * (.5 * (y + prev)); prev = y
        pos = (pos + 1) % L
        out[0, k] += y * amp * gl; out[1, k] += y * amp * gr


@njit(cache=True, fastmath=True)
def drum(out, start, f0, amp, decay, slap, pan, seed):
    """War drum: skin modes that fall in pitch as the blow dies, plus the stick."""
    np.random.seed(seed)
    ratio = np.array([1., 1.594, 2.136, 2.653, 3.6]); level = np.array([1., .5, .32, .2, .1])
    phase = np.random.random(5) * .6
    gl, gr = np.cos((pan + 1) * .7854), np.sin((pan + 1) * .7854)
    z = 0.; z2 = 0.
    for i in range(int(decay * 6 * SR)):
        k = start + i
        if k >= out.shape[1]: break
        t = i / SR
        f = f0 * (1 + .7 * np.exp(-t / .028))
        s = 0.
        for m in range(5):
            phase[m] += 6.28318 * f * ratio[m] / SR
            s += level[m] * np.sin(phase[m]) * np.exp(-t * (1 + 1.6 * m) / decay)
        z += .13 * (np.random.normal(0, 1) - z); z2 += .13 * (z - z2)
        s = (s * min(1., t / .0015) + slap * 3 * z2 * np.exp(-t / .022)) * amp
        out[0, k] += s * gl; out[1, k] += s * gr


# ------------------------------------------------------------------ filters (whole stems, zero phase)
def shape(x, curve):
    """Multiplies the spectrum by curve(frequency)."""
    n = 2 ** int(np.ceil(np.log2(x.shape[1])))
    f = np.fft.rfftfreq(n, 1 / SR)
    return np.fft.irfft(np.fft.rfft(x, n) * curve(np.maximum(f, 1)), n)[:, :x.shape[1]]


def bumps(*peaks, low=30, high=14000):
    """A body: resonances (Hz, width in octaves, dB) between a high-pass and a low-pass."""
    def curve(f):
        db = sum(g * np.exp(-.5 * (np.log2(f / c) / w) ** 2) for c, w, g in peaks)
        return 10 ** (db / 20) / (1 + (low / f) ** 4) / (1 + (f / high) ** 4)
    return curve


def vowel(*formants, floor=.012):
    """A throat: only the formants (Hz, bandwidth, level) get out."""
    def curve(f):
        a = sum(g / np.sqrt(1 + ((f - c) / (b * .5)) ** 2) for c, b, g in formants)
        return (a + floor) / (1 + (70 / f) ** 4)
    return curve


MALE_AH = vowel((610, 130, 1), (1040, 150, .55), (2450, 260, .5), (2900, 300, .42), (3400, 400, .2))
MALE_OH = vowel((400, 110, 1), (790, 130, .38), (2400, 260, .10), (2800, 300, .07))
WOMEN_AH = vowel((800, 170, 1), (1180, 190, .6), (2900, 300, .4), (3800, 420, .25))
WOMEN_OO = vowel((390, 140, 1), (820, 170, .22), (2700, 300, .05))


def hall(x, wet):
    """Stone hall: 3.4 s in the lows, shorter in the highs, with early reflections from the walls."""
    n = int(4.2 * SR)
    t = np.arange(n) / SR
    noise = rng.normal(0, 1, (2, n))
    ir = np.zeros((2, n))
    for lo, hi, rt in ((40, 250, 3.4), (250, 1000, 3.0), (1000, 3500, 2.2), (3500, 9000, 1.2)):
        ir += shape(noise, lambda f: (f >= lo) * (f < hi) * 1.) * 10 ** (-3 * t / rt)
    ir *= np.minimum(1, t / .03)
    ir = np.pad(ir, ((0, 0), (int(.028 * SR), 0)))[:, :n]
    for ms, g in ((19, .5), (31, .42), (43, .34), (59, .28), (77, .2)):
        for c in (0, 1): ir[c, int((ms + 3.7 * c) * SR / 1000)] += g * 9
    ir /= np.sqrt((ir ** 2).sum(1, keepdims=True))
    m = 2 ** int(np.ceil(np.log2(x.shape[1] + n)))
    tail = np.fft.irfft(np.fft.rfft(x, m) * np.fft.rfft(ir, m), m)[:, :x.shape[1]]
    return x * (1 - wet * .5) + tail * wet


# ------------------------------------------------------------------ score (MIDI notes; lengths in beats)
CHORDS = {  # bass, then four voices
    'Dm': (38, 50, 57, 62, 65), 'Bb': (34, 53, 58, 62, 65), 'F': (41, 53, 57, 60, 65), 'C': (36, 52, 55, 60, 64),
    'Gm': (43, 50, 55, 58, 62), 'A': (33, 52, 57, 61, 64),
}
THEME = [  # (chord, melody)
    ('Dm', [(62, 2), (65, 1)]), ('Dm', [(69, 2.5), (67, .5)]), ('Bb', [(65, 1), (67, .5), (65, .5), (62, 1)]), ('F', [(69, 2), (72, 1)]),
    ('C', [(67, 1.5), (69, .5), (64, 1)]), ('Gm', [(74, 2), (72, .5), (70, .5)]), ('Bb', [(70, 1), (69, 1), (65, 1)]), ('C', [(64, 3)]),
    ('Dm', [(74, 2), (69, 1)]), ('F', [(72, 1.5), (69, .5), (65, 1)]), ('C', [(67, 1), (69, 1), (72, 1)]), ('Gm', [(70, 2), (69, .5), (67, .5)]),
    ('Bb', [(65, 1), (74, 1.5), (72, .5)]), ('F', [(69, 2), (65, 1)]), ('C', [(67, 1), (65, .5), (64, .5), (60, 1)]), ('Dm', [(62, 3)]),
]
DESCANT = [74, 77, 77, 72, 76, 74, 77, 76, 77, 81, 79, 74, 77, 81, 79, 74]
CELLO = [53, 57, 52, 58, 53, 57, 55, 50]
BUILD = ['Dm', 'Dm', 'Bb', 'C', 'Dm', 'F', 'Gm', 'A']
INTRO, VERSE, RISE, WAR, GLORY, REST = 0, 4, 20, 28, 44, 60

STEMS = ('whistle', 'harp', 'strings', 'ostinato', 'chant', 'men', 'women', 'solo', 'horns', 'brass', 'drums', 'cymbals', 'wind')
stem = {k: np.zeros((2, N)) for k in STEMS}
seeds = iter(range(1, 10 ** 6))


def at(bar, beat=0., human=.006): return max(0, int((bar * BAR + beat * BEAT + rng.normal(0, human)) * SR) + SR // 10)
def beats(b): return int(b * BEAT * SR)


def strings(bar, beat, m, length, amp, hi=3600, attack=.16, players=9, centre=0.):
    section(stem['strings'], at(bar, beat), beats(length), hz(m), players, amp, attack, .22, 260, hi, 11, 7, .75, centre, 0, .25, .02, next(seeds))


def sing(where, bar, beat, m, length, amp, attack=.14, players=12, vib=20):
    section(stem[where], at(bar, beat), beats(length), hz(m), players, amp, attack, .2, 420, 4200, vib, 11, .8, 0, 35, .2, .05, next(seeds))


def horn(where, bar, beat, m, length, amp, hi=2300, players=5, attack=.055):
    section(stem[where], at(bar, beat), beats(length * .96), hz(m), players, amp, attack, .12, 180, hi, 5, 5, .35, -.25 if where == 'horns' else .3, 45, .12, .015, next(seeds))


def harp(bar, chord, amp):
    bass, a, b, c, d = CHORDS[chord]
    for i, m in enumerate((bass + 12, a, b, c, d, c)):
        pluck(stem['harp'], at(bar, i * .5), hz(m), amp * (1 if i == 0 else .62 + .1 * rng.random()), -.5 + i * .16, next(seeds))


def hit(bar, beat, size, amp):
    """size 2 = great drum, 1 = taiko, 0 = small drum. Two or three drummers who never land exactly together."""
    f0, decay, slap = ((98, .16, .9), (68, .30, .7), (46, .62, .45))[size]
    for pan in ((-.5, .5) if size < 2 else (-.2, .25, 0)):
        drum(stem['drums'], at(bar, beat, .007), f0 * (1 + rng.normal(0, .02)), amp * (.85 + .3 * rng.random()), decay, slap, pan, next(seeds))


def cymbal(bar, rise, amp):
    """A rolled cymbal that grows for `rise` beats and breaks on the downbeat of `bar`."""
    peak, up, down = at(bar, 0, 0), beats(rise), int(3.2 * SR)
    t = np.arange(-up, down) / SR
    env = np.where(t < 0, np.exp(t / (rise * BEAT * .24)) * .7, np.exp(-np.maximum(t, 0) / .75))
    metal = shape(rng.normal(0, 1, (2, len(t))), bumps((5200, .5, 9), (8800, .35, 8), low=2600, high=13000)) * env
    stem['cymbals'][:, peak - up:peak + down] += metal * amp


def war_bar(bar, power, fill=False):
    """One bar of the war rhythm: drums and low strings."""
    hit(bar, 0, 2, 1.0 * power); hit(bar, 0, 1, .8 * power)
    hit(bar, 1, 1, .5 * power); hit(bar, 1.5, 1, .38 * power); hit(bar, 2, 1, .72 * power)
    for b in (.5, 2.5): hit(bar, b, 0, .3 * power)
    if fill:
        for i in range(6): hit(bar, 1.5 + i * .25, 0 if i % 2 else 1, (.35 + .1 * i) * power)


def ostinato(bar, chord, power, up):
    bass, fifth = CHORDS[chord][0] + up, CHORDS[chord][2] + up
    for i, m in enumerate((bass + 12, bass + 12, fifth, bass + 12, bass + 24, fifth)):
        for octave, c in ((0, .35), (-12, .5)):
            section(stem['ostinato'], at(bar, i * .5), int(.13 * SR), hz(m + octave), 6, power * (1 if i % 3 == 0 else .7), .012, .07, 300, 3000, 0, 6, .4, c, 0, 0, .05, next(seeds))


def chant(bar, chord, power, up):
    """The men hammer the rhythm on the root and the fifth, an octave apart."""
    bass = CHORDS[chord][0] + up
    if bass < 36: bass += 12
    for beat, length, a in ((0, .8, 1), (1, .4, .7), (1.5, .4, .75), (2, .85, .95)):
        for m, g in ((bass, 1), (bass + 12, .9), (bass + 19, .55)):
            sing('chant', bar, beat, m, length, a * g * power, attack=.028, players=10, vib=6)


def melody(play, first, line, up=0):
    for i, (_, notes) in enumerate(line):
        b = 0.
        for m, length in notes:
            play(first + i, b, m + up, length)
            b += length


def compose():
    # Intro: one great drum, harp and open strings. It must be heard at once, on small speakers too
    for m, a in ((26, .5), (38, .9), (50, .9), (57, .75), (62, .6)): strings(INTRO, 0, m, 13, a, hi=2200, attack=.35)
    hit(0, 0, 2, 1); hit(0, 0, 1, .8); hit(2, 0, 2, .7); hit(2, 0, 1, .5)
    for b in range(4): harp(b, 'Dm', 1.1)
    sing('men', 1, 0, 38, 9, .5, attack=1.2); sing('men', 1, 0, 45, 9, .35, attack=1.2)

    # Verse: the whistle tells the tune; strings, then a lone voice, join it
    last = [hz(62)]
    def blow(bar, beat, m, length):
        whistle(stem['whistle'], at(bar, beat, .012), int(beats(length) * .94), hz(m + 12), last[0], 1., next(seeds)); last[0] = hz(m + 12)
    melody(blow, VERSE, THEME)
    for i, (chord, _) in enumerate(THEME):
        bar, grow = VERSE + i, .45 + .55 * i / 15
        harp(bar, chord, .9)
        for v, m in enumerate(CHORDS[chord]): strings(bar, 0, m, 3.1, grow * (.9 if v == 0 else .5), hi=1500 + 900 * grow, attack=.3, centre=.5 - v * .25)
        if i >= 8:
            strings(bar, 0, CELLO[i - 8], 3.1, .9, hi=2400, attack=.2, players=5, centre=.4)
            sing('solo', bar, 0, CHORDS[chord][4] + 12, 3.1, .8, attack=.3, players=3)

    # Rise: drums and men. Every bar louder than the one before
    for i, chord in enumerate(BUILD):
        bar, power = RISE + i, .38 + .62 * i / 7
        war_bar(bar, power, fill=i in (3, 7))
        ostinato(bar, chord, power, 0)
        chant(bar, chord, power, 0)
        if i >= 4:
            for m in CHORDS[chord][1:]: strings(bar, 0, m + 12, 3.1, .35 * power, attack=.4)
            horn('brass', bar, 0, CHORDS[chord][0] + 12, 2.9, .7 * power, hi=1300, attack=.2)
    cymbal(WAR, 6, 1)

    # War: the horns take the tune. Glory: a tone higher, with the women and the violins above
    for first, up, power in ((WAR, 0, .9), (GLORY, 2, 1.)):
        glory = first == GLORY
        line = THEME if not glory else THEME[:15] + [('Dm', [(62, 3)])]
        melody(lambda bar, beat, m, length: [horn('horns', bar, beat, m - 12, length, 1.), horn('horns', bar, beat, m, length, .55, hi=3000, players=3)], first, line, up)
        if glory: melody(lambda bar, beat, m, length: [strings(bar, beat, m + 12, length, .85, hi=6000, attack=.07, players=12, centre=-.4), strings(bar, beat, m, length, .6, hi=5000, attack=.07, centre=-.3)], first, line, up)
        for i, (chord, _) in enumerate(line):
            if i == 7: chord = 'A'
            bar, notes = first + i, CHORDS[chord]
            war_bar(bar, power, fill=i % 4 == 3)
            ostinato(bar, chord, power * .9, up)
            if i % 4 < 2 or glory: chant(bar, chord, power * .7, up)
            for m in notes[1:4]: sing('men', bar, 0, m + up, 3.05, .6)
            for m in notes[1:]: strings(bar, 0, m + 12 + up, 3.05, .3 if not glory else .4, hi=4200, centre=.1)
            horn('brass', bar, 0, notes[0] + 12 + up, 2.9, .8, hi=1500, attack=.08); horn('brass', bar, 0, notes[2] + up, 2.9, .45, hi=1500, attack=.1)
            if glory or i >= 8:
                for m, g in ((DESCANT[i], .9 if glory else .5), (notes[4] + 12, .5), (notes[3] + 12, .4)): sing('women', bar, 0, m + up, 3.05, g)
        cymbal(first, 1, .8); cymbal(first + 8, 3, .8)
    cymbal(GLORY, 5, .9); cymbal(REST, 3, .7)
    hit(REST, 0, 2, 1.1)

    # Rest: the hall empties. The whistle remembers the end of the tune
    for i, chord in enumerate(('Dm', 'Bb', 'F', 'C', 'Bb', 'F', 'C', 'Dm')):
        bar, fade = REST + i, 1 - .085 * i
        long = 3.1 if i < 7 else 7
        harp(bar, chord, .9 * fade)
        for v, m in enumerate(CHORDS[chord]): strings(bar, 0, m, long, fade * (.8 if v == 0 else .45), hi=1600, attack=.4, centre=.5 - v * .25)
        for m in CHORDS[chord][2:4]: sing('men', bar, 0, m - 0, long, .5 * fade, attack=.4)
        sing('solo', bar, 0, CHORDS[chord][4] + 12, long, .6 * fade, attack=.4, players=3)
    melody(blow, REST + 4, THEME[12:16])
    pluck(stem['harp'], at(REST + 8), hz(38), .8, 0, next(seeds)); pluck(stem['harp'], at(REST + 8, .06), hz(50), .6, .2, next(seeds))

    t = np.arange(N) / SR
    gust = .55 + .3 * np.sin(t * .41) + .15 * np.sin(t * .97 + 1)
    stem['wind'] += shape(rng.normal(0, 1, (2, N)), bumps((420, .5, 14), (900, .3, 7), low=180, high=1500)) * gust * np.clip(1.3 - t / (RISE * BAR), .12, 1)


# ------------------------------------------------------------------ mix: level in dB RMS over the loudest ten seconds, hall
VOICE = bumps((300, .5, 3), (3000, .5, 2), low=60)
MIX = {
    'whistle': (-25.5, .42, bumps((2200, .7, 2), low=300, high=9000)),
    'harp': (-28, .38, bumps((240, .6, 3), (2600, .7, 4), low=50)),
    'strings': (-23, .38, bumps((280, .35, 4), (520, .3, 2), (2900, .6, 5), low=36, high=9500)),
    'ostinato': (-26, .22, bumps((190, .4, 3), (1500, .6, 3), low=45, high=8000)),
    'chant': (-22, .38, lambda f: MALE_AH(f) * .6 + MALE_OH(f) * .6),
    'men': (-24, .5, MALE_AH), 'women': (-24.5, .55, WOMEN_AH), 'solo': (-29, .6, WOMEN_OO),
    'horns': (-19.5, .36, bumps((340, .4, 4), (700, .4, 3), low=70, high=5000)),
    'brass': (-24.5, .32, bumps((220, .4, 4), (600, .4, 2), low=40, high=4000)),
    'drums': (-20.5, .30, bumps((58, .4, 1), (320, .6, -2), (2200, .8, 6), low=30, high=9000)),
    'cymbals': (-39, .4, None), 'wind': (-41, .2, None),
}


def loudest(x):
    p = np.convolve((x ** 2).mean(0)[::480], np.ones(1000) / 1000, 'valid')
    return 10 * np.log10(p.max() + 1e-12)


def save(path, x):
    with wave.open(str(path), 'wb') as w:
        w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes((np.clip(x.T, -1, 1) * 32767).astype('<i2').tobytes())


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--stems', help='folder for one WAV per orchestral section')
    a = ap.parse_args()
    compose()
    mix = np.zeros((2, N))
    for name, (level, wet, curve) in MIX.items():
        x = stem[name] if curve is None else shape(stem[name], curve)
        x = hall(x, wet)
        x *= 10 ** ((level - loudest(x)) / 20)
        mix += x
        if a.stems:
            Path(a.stems).mkdir(parents=True, exist_ok=True)
            save(Path(a.stems) / f'{name}.wav', x)
    mix = shape(mix, lambda f: 10 ** ((7 / (1 + (1500 / f) ** 2) - 2.5 / (1 + (f / 110) ** 2)) / 20))  # air on top, less weight below
    mix /= np.abs(mix).max()
    mix = np.tanh(mix * 1.5) / np.tanh(1.5)  # glue for the peaks of the drums
    fade = int(4 * SR)
    mix[:, -fade:] *= np.cos(np.linspace(0, np.pi / 2, fade)) ** 2
    mix[:, :SR // 20] *= np.linspace(0, 1, SR // 20)
    if not np.isfinite(mix).all() or np.abs(mix[:, -10:]).max() > 1e-3: sys.exit('The loop point is not silent')
    OUT.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory() as tmp:
        save(Path(tmp) / 'mix.wav', mix * .7)
        subprocess.run(['ffmpeg', '-hide_banner', '-loglevel', 'error', '-y', '-i', str(Path(tmp) / 'mix.wav'), '-c:a', 'libopus', '-b:a', '128k',
                        '-metadata', 'title=Ashes of the Hollow', str(OUT)], check=True)
    print(f'{OUT.name}: {N / SR:.1f} s, {OUT.stat().st_size / 1e6:.2f} MB')


if __name__ == '__main__':
    main()
