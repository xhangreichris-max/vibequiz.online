"""The six carol tracks for the film card: OUR OWN arrangements of public-domain melodies, played by our own synth
(numpy), rendered offline. No samples, no soundfonts, no one else's recording.

  python xmas/tools/make_carols.py            → xmas/public/audio/carols/<id>.mp3 (commit them)

Each track: ~40 s, stereo 44.1 kHz, a light reverb, normalised to -16 LUFS integrated (ITU-R BS.1770 K-weighting +
gating), peaks under -1 dBFS, 0.15 s fade-in and 1.5 s fade-out, MP3 96 kbps (lameenc). The film uses the first 30 s.

Melody sources (all public domain; notes transcribed into the tables below):
  jingle  Jingle Bells (James Lord Pierpont, 1857), chorus
  silent  Silent Night (Franz Xaver Gruber, 1818)
  deck    Deck the Hall (Welsh air "Nos Galan"), as in "The Everyday Song Book" (1927)
  wish    We Wish You a Merry Christmas (traditional English)
  tree    O Tannenbaum (traditional German, Ernst Anschütz 1824), the common melody
  joy     Joy to the World (Lowell Mason, "The Modern Psalmist", 1839, No. 144)
"""

import math
import os

import numpy as np
from scipy.signal import fftconvolve, lfilter

SR = 44100
OUT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "public", "audio", "carols")
TARGET_LUFS, LENGTH = -16.0, 40.0
mtof = lambda m: 440.0 * 2 ** ((m - 69) / 12)

# ------------------------------------------------------------------ melodies: [midi note | None (rest), beats]
JINGLE = [[64, 1], [64, 1], [64, 2], [64, 1], [64, 1], [64, 2], [64, 1], [67, 1], [60, 1.5], [62, .5], [64, 4],
          [65, 1], [65, 1], [65, 1.5], [65, .5], [65, 1], [64, 1], [64, 1], [64, .5], [64, .5], [64, 1], [62, 1], [62, 1], [64, 1], [62, 2], [67, 2],
          [64, 1], [64, 1], [64, 2], [64, 1], [64, 1], [64, 2], [64, 1], [67, 1], [60, 1.5], [62, .5], [64, 4],
          [65, 1], [65, 1], [65, 1.5], [65, .5], [65, 1], [64, 1], [64, 1], [64, .5], [64, .5], [67, 1], [67, 1], [65, 1], [62, 1], [60, 4]]
SILENT = [[67, 1.5], [69, .5], [67, 1], [64, 3], [67, 1.5], [69, .5], [67, 1], [64, 3], [74, 2], [74, 1], [71, 3], [72, 2], [72, 1], [67, 3],
          [69, 2], [69, 1], [72, 1.5], [71, .5], [69, 1], [67, 1.5], [69, .5], [67, 1], [64, 3], [69, 2], [69, 1], [72, 1.5], [71, .5], [69, 1],
          [67, 1.5], [69, .5], [67, 1], [64, 3], [74, 2], [74, 1], [77, 1.5], [74, .5], [71, 1], [72, 3], [76, 3], [72, 1], [67, 1], [64, 1],
          [67, 1.5], [65, .5], [62, 1], [60, 6]]
# Deck the Hall, F major, from the 1927 ABC (L:1/8 → a quarter note = 1 beat): c3 B A2 G2 | F2 G2 A2 F2 | G A B G A3 G | F2 E2 F4 ...
_A = [[72, 1.5], [70, .5], [69, 1], [67, 1], [65, 1], [67, 1], [69, 1], [65, 1], [67, .5], [69, .5], [70, .5], [67, .5], [69, 1.5], [67, .5], [65, 1], [64, 1], [65, 2]]
DECK = _A + _A + [[67, 1.5], [69, .5], [70, 1], [67, 1], [69, 1.5], [70, .5], [72, 1], [67, 1], [69, .5], [71, .5], [72, 1], [74, .5], [76, .5], [77, 1], [76, 1], [74, 1], [72, 2],
                  [72, 1.5], [70, .5], [69, 1], [67, 1], [65, 1], [67, 1], [69, 1], [65, 1], [74, .5], [74, .5], [74, .5], [74, .5], [72, 1.5], [70, .5], [69, 1], [67, 1], [65, 2]]
WISH = [[62, 1], [67, 1], [67, .5], [69, .5], [67, .5], [66, .5], [64, 1], [64, 1], [64, 1], [69, 1], [69, .5], [71, .5], [69, .5], [67, .5],
        [66, 1], [62, 1], [62, 1], [71, 1], [71, .5], [72, .5], [71, .5], [69, .5], [67, 1], [64, 1], [62, .5], [62, .5], [64, 1], [69, 1], [66, 1], [67, 3]]
# O Tannenbaum, G major 3/4 (Wikipedia score): pickup d8 | g8. g16 g4 a | b8. b16 b4. b8 | a b c4 fis, | a g r8 ...
_TC = [[62, .5], [67, .75], [67, .25], [67, 1], [69, 1], [71, .75], [71, .25], [71, 1.5], [71, .5], [69, .5], [71, .5], [72, 1], [66, 1], [69, 1], [67, 1], [None, .5]]
_TV = [[74, .5], [74, .5], [71, .5], [76, 1.5], [74, .5], [74, .5], [72, .5], [72, 1.5], [72, .5], [72, .5], [69, .5], [74, 1.5], [72, .5], [72, .5], [71, .5], [71, 1], [None, .5]]
TREE = _TC + _TV + _TC
# Joy to the World, D major 2/4 (Lowell Mason 1839, as in the Wikipedia score)
_HN = [[74, .5], [74, .5], [73, .5], [71, .5], [69, .5], [69, .75], [67, .25], [66, .5]]   # "and heav'n and na-ture sing"
JOY = [[74, 1], [73, .75], [71, .25], [69, 1.5], [67, .5], [66, 1], [64, 1], [62, 1.5], [69, .5], [71, 1.5], [71, .5], [73, 1.5], [73, .5], [74, 3.5]] \
    + _HN + _HN + [[66, .5], [66, .5], [66, .5], [66, .5], [66, .25], [67, .25], [69, 1.5], [67, .25], [66, .25], [64, .5], [64, .5], [64, .5], [64, .25], [66, .25],
                   [67, 1.5], [66, .25], [64, .25], [66, .5], [74, 1], [71, .5], [69, .75], [67, .25], [66, .5], [67, .5], [66, 1], [64, 1], [62, 2]]

# chords: [root midi (bass octave), quality, beats], from t = 0 (a pickup gets the tonic)
C, F, G, D, A, E, B, Bb = 48, 41, 43, 50, 45, 52, 47, 46
JINGLE_CH = [[C, 'M', 8], [C, 'M', 8], [F, 'M', 4], [C, 'M', 4], [D, '7', 4], [G, '7', 4], [C, 'M', 8], [C, 'M', 8], [F, 'M', 4], [C, 'M', 4], [G, '7', 4], [C, 'M', 4]]
SILENT_CH = [[C, 'M', 6], [C, 'M', 6], [G, '7', 6], [C, 'M', 6], [F, 'M', 6], [C, 'M', 6], [F, 'M', 6], [C, 'M', 6], [G, '7', 6], [C, 'M', 6], [G, '7', 6], [C, 'M', 6]]
_DA = [[F, 'M', 4], [F, 'M', 2], [C, '7', 2], [F, 'M', 2], [C, '7', 2], [F, 'M', 4]]
DECK_CH = _DA + _DA + [[C, 'M', 4], [F, 'M', 2], [C, 'M', 2], [G, 'M', 2], [C, 'M', 2], [G, '7', 2], [C, 'M', 2],
                       [F, 'M', 4], [F, 'M', 4], [Bb, 'M', 2], [C, '7', 2], [F, 'M', 4]]
WISH_CH = [[G, 'M', 1], [G, 'M', 3], [C, 'M', 3], [A, '7', 3], [D, 'M', 3], [B, '7', 3], [E, 'm', 3], [C, 'M', 1.5], [D, '7', 1.5], [G, 'M', 3]]
_TCC = [[G, 'M', .5], [G, 'M', 3], [G, 'M', 2], [D, '7', 1], [A, 'm', 2], [D, '7', 1], [G, 'M', 2.5]]
_TVC = [[G, 'M', .5], [G, '7', 1], [C, 'M', 2], [D, '7', 3], [D, '7', 3], [G, 'M', 2.5]]
TREE_CH = _TCC + _TVC + _TCC
JOY_CH = [[D, 'M', 2], [D, 'M', 1.5], [G, 'M', .5], [A, '7', 2], [D, 'M', 2], [G, 'M', 2], [A, '7', 2], [D, 'M', 4],
          [D, 'M', 4], [D, 'M', 4], [D, 'M', 4], [A, '7', 4], [D, 'M', 1], [G, 'M', 1], [D, 'M', 1], [A, '7', 1], [A, '7', 2], [D, 'M', 2]]

TRACKS = {
    'jingle': dict(mel=JINGLE, ch=JINGLE_CH, bpm=112, beats_per_bar=4, lead='piano', pad=.5, bass='pizz', bells=True, intro=8),
    'silent': dict(mel=SILENT, ch=SILENT_CH, bpm=112, beats_per_bar=3, lead='box', pad=.8, bass='soft', bells=False, intro=0),
    'deck':   dict(mel=DECK, ch=DECK_CH, bpm=100, beats_per_bar=4, lead='piano', pad=.8, bass='soft', bells=False, intro=0),
    'wish':   dict(mel=WISH, ch=WISH_CH, bpm=156, beats_per_bar=3, lead='box', pad=.5, bass='pizz', bells=False, intro=0, repeat=4),
    'tree':   dict(mel=TREE + _TV + _TC, ch=TREE_CH + _TVC + _TCC, bpm=92, beats_per_bar=3, lead='piano', pad=.9, bass='soft', bells=False, intro=0),
    'joy':    dict(mel=JOY, ch=JOY_CH, bpm=125, beats_per_bar=2, lead='piano', pad=.7, bass='soft', bells=False, intro=0, repeat=2, celesta=True),
}

# ------------------------------------------------------------------ instruments (return mono float arrays)
def env(n, a, d_tau):
    t = np.arange(n) / SR
    e = np.exp(-t / d_tau)
    k = max(1, int(a * SR))
    e[:k] *= np.linspace(0, 1, k)
    return e


def music_box(f, dur, vel=1.0):
    n = int((dur + 2.2) * SR); t = np.arange(n) / SR
    s = (np.sin(2 * np.pi * f * t) * env(n, .003, 1.1) + .35 * np.sin(2 * np.pi * f * 2 * t) * env(n, .002, .5)
         + .12 * np.sin(2 * np.pi * f * 4.07 * t) * env(n, .001, .18) + .05 * np.sin(2 * np.pi * f * 6.1 * t) * env(n, .001, .07))
    return s * vel * .5


def piano(f, dur, vel=1.0):
    n = int((dur + 1.8) * SR); t = np.arange(n) / SR
    s = np.zeros(n)
    for k, (amp, tau) in enumerate([(1, 1.6), (.45, .9), (.25, .6), (.12, .4), (.06, .25), (.03, .15)], start=1):
        s += amp * np.sin(2 * np.pi * f * k * (1 + .0004 * k * k) * t) * env(n, .004, tau * (440 / max(f, 110)) ** .3)
    rel = int((dur + .08) * SR)   # damper: the note dies soon after its length
    if rel < n:
        s[rel:] *= np.exp(-np.arange(n - rel) / (SR * .25))
    return s * vel * .32


def celesta(f, dur, vel=1.0):
    n = int((dur + 1.5) * SR); t = np.arange(n) / SR
    return vel * .3 * (np.sin(2 * np.pi * f * t) + .3 * np.sin(2 * np.pi * f * 3.0 * t) * env(n, .001, .2)) * env(n, .002, .8)


def pad(freqs, dur, vel=1.0):
    n = int((dur + .6) * SR); t = np.arange(n) / SR
    s = np.zeros(n)
    for f in freqs:
        for det in (-.004, 0, .0045):
            ff = f * (1 + det)
            for k in range(1, 9):   # a soft saw: 1/k harmonics, high ones rolled off
                s += np.sin(2 * np.pi * ff * k * t + det * 400) / k * math.exp(-k / 3.2)
    a, r = int(.35 * SR), int(.5 * SR)
    e = np.ones(n); e[:a] = np.linspace(0, 1, a) ** 2
    hold = int(dur * SR)
    if hold < n:
        e[hold:] *= np.linspace(1, 0, n - hold) ** 1.5
    return s * e * vel * .028


def bass_note(f, dur, kind, vel=1.0):
    n = int((dur + .6) * SR); t = np.arange(n) / SR
    if kind == 'pizz':
        s = (np.sin(2 * np.pi * f * t) + .4 * np.sin(2 * np.pi * f * 2 * t)) * env(n, .004, .32)
    else:
        s = (np.sin(2 * np.pi * f * t) + .25 * np.sin(2 * np.pi * f * 2 * t)) * env(n, .03, 1.2)
        hold = int(dur * .95 * SR)
        if hold < n:
            s[hold:] *= np.linspace(1, 0, n - hold)
    return s * vel * .34


def sleigh(dur, rng):
    n = int((dur + .25) * SR)
    s = rng.standard_normal(n)
    # many small bells: noise through a high band, a fast shimmer
    from scipy.signal import butter, sosfilt
    s = sosfilt(butter(4, [5500, 11000], btype='band', fs=SR, output='sos'), s)
    t = np.arange(n) / SR
    return s * np.exp(-t / .09) * (1 + .5 * np.sin(2 * np.pi * 28 * t)) * .12


CHORD = {'M': [0, 4, 7], 'm': [0, 3, 7], '7': [0, 4, 7, 10]}


def render(cfg, seed):
    rng = np.random.default_rng(seed)
    spb = 60.0 / cfg['bpm']
    reps = cfg.get('repeat', 1)
    mel = cfg['mel'] * reps
    chords = cfg['ch'] * reps
    intro = cfg.get('intro', 0) * spb
    total = intro + sum(b for _, b in mel) * spb + 2.5
    L = np.zeros(int(total * SR) + SR * 3); R = np.zeros_like(L)

    def add(sig, at, pan=0.0, gain=1.0):
        i = max(0, int(at * SR)); j = min(len(L), i + len(sig))
        g_l, g_r = gain * math.cos((pan + 1) * math.pi / 4), gain * math.sin((pan + 1) * math.pi / 4)
        L[i:j] += sig[:j - i] * g_l; R[i:j] += sig[:j - i] * g_r

    lead = {'box': music_box, 'piano': piano}[cfg['lead']]
    # melody (gentle humanising: tiny timing and velocity changes, same every render)
    t = intro
    for i, (m, b) in enumerate(mel):
        if m is not None:
            v = .85 + .15 * rng.random()
            add(lead(mtof(m), b * spb, v), t + rng.normal(0, .004), pan=.12)
            if cfg.get('celesta') and i % 2 == 0:
                add(celesta(mtof(m + 12), b * spb, .35), t, pan=-.3)
        t += b * spb
    # chords: pad (mid register) + bass on the beat
    t = intro if cfg.get('intro', 0) == 0 else 0
    pre = []
    if cfg.get('intro', 0):   # intro: bass + bells on the tonic chord before the melody
        pre = [[chords[0][0], chords[0][1], cfg['intro']]]
    for root, q, b in pre + chords:
        notes = [root + 24 + x for x in CHORD[q]]
        add(pad([mtof(n) for n in notes], b * spb, cfg['pad']), t, pan=-.15)
        bt, beats = t, b
        while beats > .01:   # bass: on each strong beat (every 2 beats in 4/4, each bar start in 3/4)
            step = 2 if cfg['beats_per_bar'] == 4 else (cfg['beats_per_bar'] if b >= cfg['beats_per_bar'] else b)
            step = min(step, beats)
            add(bass_note(mtof(root), step * spb, cfg['bass'], .9), bt, pan=0)
            bt += step * spb; beats -= step
        t += b * spb
    if cfg.get('bells'):
        for k in range(int((total - 2.5) / spb)):
            add(sleigh(spb * .5, rng), k * spb, pan=.25, gain=1.0 if k % 2 == 0 else .55)
            add(sleigh(spb * .5, rng), (k + .5) * spb, pan=.25, gain=.35)
    # reverb: a soft room (decaying noise impulse), mixed in
    n_ir = int(1.8 * SR); ir_t = np.arange(n_ir) / SR
    irl = rng.standard_normal(n_ir) * np.exp(-ir_t / .42); irr = rng.standard_normal(n_ir) * np.exp(-ir_t / .45)
    irl /= np.sqrt(np.sum(irl ** 2)); irr /= np.sqrt(np.sum(irr ** 2))
    wl, wr = fftconvolve(L, irl)[:len(L)], fftconvolve(R, irr)[:len(R)]
    L, R = L + .22 * wl, R + .22 * wr
    return np.stack([L, R])


# ------------------------------------------------------------------ loudness (ITU-R BS.1770-4) + mastering
def k_weight(x):
    # pre-filter (high shelf) + RLB high-pass, coefficients for 48 kHz re-derived for SR (bilinear, as in pyloudnorm)
    def shelf(fs):
        f0, G, Q = 1681.974450955533, 3.999843853973347, .7071752369554196
        K = math.tan(math.pi * f0 / fs); Vh = 10 ** (G / 20); Vb = Vh ** .4996667741545416
        a0 = 1 + K / Q + K * K
        b = [(Vh + Vb * K / Q + K * K) / a0, 2 * (K * K - Vh) / a0, (Vh - Vb * K / Q + K * K) / a0]
        a = [1, 2 * (K * K - 1) / a0, (1 - K / Q + K * K) / a0]
        return b, a

    def hp(fs):
        f0, Q = 38.13547087602444, .5003270373238773
        K = math.tan(math.pi * f0 / fs)
        a = [1, 2 * (K * K - 1) / (1 + K / Q + K * K), (1 - K / Q + K * K) / (1 + K / Q + K * K)]
        return [1, -2, 1], a
    b1, a1 = shelf(SR); b2, a2 = hp(SR)
    return lfilter(b2, a2, lfilter(b1, a1, x, axis=-1), axis=-1)


def lufs(x):
    y = k_weight(x)
    blk, hop = int(.4 * SR), int(.1 * SR)
    z = np.array([np.mean(y[:, i:i + blk] ** 2, axis=1).sum() for i in range(0, y.shape[1] - blk, hop)])
    lk = -.691 + 10 * np.log10(z + 1e-12)
    z = z[lk > -70]
    rel = -.691 + 10 * np.log10(z.mean()) - 10
    z = z[(-.691 + 10 * np.log10(z + 1e-12)) > rel]
    return -.691 + 10 * np.log10(z.mean())


def master(x):
    n = int(LENGTH * SR)
    x = x[:, :n] if x.shape[1] >= n else np.pad(x, ((0, 0), (0, n - x.shape[1])))
    x = x - x.mean(axis=1, keepdims=True)
    x *= 10 ** ((TARGET_LUFS - lufs(x)) / 20)
    # peaks: a soft limiter towards -1 dBFS (tanh knee), then re-check loudness once
    ceil = 10 ** (-1.2 / 20)
    x = ceil * np.tanh(x / ceil)
    x *= 10 ** ((TARGET_LUFS - lufs(x)) / 20)
    x = np.clip(x, -ceil, ceil)
    fi, fo = int(.15 * SR), int(1.5 * SR)
    x[:, :fi] *= np.linspace(0, 1, fi)
    x[:, -fo:] *= np.linspace(1, 0, fo) ** 1.6
    return x


def mp3(x, path):
    import lameenc
    enc = lameenc.Encoder(); enc.set_bit_rate(96); enc.set_in_sample_rate(SR); enc.set_channels(2); enc.set_quality(2)
    pcm = (np.clip(x.T, -1, 1) * 32767).astype('<i2').tobytes()
    data = enc.encode(pcm) + enc.flush()
    with open(path, 'wb') as f:
        f.write(data)
    return len(data)


def main():
    os.makedirs(OUT, exist_ok=True)
    for i, (tid, cfg) in enumerate(TRACKS.items()):
        x = master(render(cfg, 20261225 + i))
        size = mp3(x, os.path.join(OUT, tid + '.mp3'))
        peak = 20 * math.log10(np.abs(x).max() + 1e-12)
        print(f"  {tid:7s} {x.shape[1] / SR:5.1f} s  {lufs(x):6.2f} LUFS  peak {peak:5.2f} dBFS  {size // 1024} KB")


if __name__ == '__main__':
    main()
