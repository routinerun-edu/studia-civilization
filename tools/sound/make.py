"""게임 소리를 만듭니다. 실행: python3 tools/sound/make.py [이름...]  (numpy와 ffmpeg 필요)
음악과 효과음은 모두 이 파일의 악보와 악기 계산으로 만든 것이라 다른 곳의 음원을 쓰지 않습니다.
음악 파일은 앞뒤에 PAD초씩 이어지는 부분을 더 넣어, sound.js가 틈 없이 되풀이합니다."""
import os, subprocess, sys, tempfile, wave, zlib
from multiprocessing import Pool
import numpy as np

SR, PAD = 44100, .25
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'assets', 'sound')
rng = np.random.default_rng(7)
NAMES = {'C': 0, 'D': 2, 'E': 4, 'F': 5, 'G': 7, 'A': 9, 'B': 11}


def hz(n):
    """'F#5' 같은 음이름을 진동수로"""
    return 440 * 2 ** ((NAMES[n[0]] + ('#' in n) - ('b' in n) + 12 * int(n[-1]) - 57) / 12)


def tt(sec): return np.arange(int(sec * SR)) / SR


def noise(n, lo, hi):
    """lo~hi Hz만 남긴 잡음"""
    f = np.fft.rfft(rng.standard_normal(n)); x = np.fft.rfftfreq(n, 1 / SR)
    f *= 1 / (1 + (lo / np.maximum(x, 1)) ** 4) / (1 + (x / hi) ** 4)
    y = np.fft.irfft(f, n); return y / (np.abs(y).max() + 1e-9)


def edge(y, a=.004, r=.03):
    n, m = int(a * SR), int(r * SR); y = y.copy()
    if n: y[:n] *= np.linspace(0, 1, n)
    if m: y[-m:] *= np.linspace(1, 0, m) ** 2
    return y


# ── 악기: (진동수, 길이) -> 소리 ──
def harp(f, d, bright=1.0):
    t = tt(max(1.6, d + 1.2)); y = 0
    for n in range(1, 13):
        if f * n > 9000: break
        y = y + np.sin(np.pi * n * .23) / n ** (1.35 / bright) * np.sin(2 * np.pi * f * n * (1 + .00012 * n * n) * t) * np.exp(-t * (1.5 + f / 500 + n * 1.1))
    return edge(y, .002, .2)


def marimba(f, d):
    t = tt(1.1)
    y = np.sin(2 * np.pi * f * t) * np.exp(-t * (4 + f / 220)) + .28 * np.sin(2 * np.pi * f * 3.93 * t) * np.exp(-t * 16) + .1 * np.sin(2 * np.pi * f * 9.6 * t) * np.exp(-t * 45)
    y[:600] += .1 * noise(600, 400, 3000) * np.linspace(1, 0, 600)
    return edge(y, .002, .1)


def bell(f, d):
    t = tt(2.2)
    y = np.sin(2 * np.pi * f * t) * np.exp(-t * 2.6) + .35 * np.sin(2 * np.pi * f * 2.003 * t) * np.exp(-t * 4) + .16 * np.sin(2 * np.pi * f * 4.02 * t) * np.exp(-t * 9) + .07 * np.sin(2 * np.pi * f * 6.7 * t) * np.exp(-t * 18)
    return edge(y, .002, .3)


def flute(f, d):
    t = tt(d + .12); vib = 1 + .0045 * np.clip((t - .25) / .4, 0, 1) * np.sin(2 * np.pi * 5.1 * t)
    ph = 2 * np.pi * np.cumsum(f * vib) / SR
    y = np.sin(ph) + .28 * np.sin(2 * ph) + .09 * np.sin(3 * ph) + .03 * np.sin(4 * ph)
    y = y * (1 + .05 * np.sin(2 * np.pi * 5.1 * t)) + .05 * noise(len(t), 1200, 5000)
    env = np.minimum(1, t / .07) * np.where(t > d - .03, np.exp(-(t - d + .03) * 22), 1)
    return edge(y * env, .01, .04)


def rich(f, t, top, tilt=1.0, spread=.0018):
    """살짝 어긋난 세 줄을 겹친 톱니 소리"""
    y = 0
    for k in (-1, 0, 1):
        g, p = f * (1 + k * spread), rng.uniform(0, 6)
        for n in range(1, int(min(40, 11000 / f)) + 1):
            y = y + np.sin(2 * np.pi * g * n * t + p * n) / n ** tilt / (1 + (f * n / top) ** 3)
    return y / 3


def strings(f, d):
    t = tt(d + .7); env = np.minimum(1, t / .45) ** 1.3 * np.where(t > d, np.exp(-(t - d) * 5), 1)
    return edge(rich(f, t, 1500, 1.05) * env, .01, .1)


def spicc(f, d):
    t = tt(.34); return edge(rich(f, t, 2300, .95) * np.minimum(1, t / .012) * np.exp(-t * 11), .004, .06)


def horn(f, d):
    t = tt(d + .16); env = np.minimum(1, t / .05) * (.78 + .22 * np.exp(-t * 5)) * np.where(t > d - .04, np.exp(-(t - d + .04) * 16), 1); y = 0
    for n in range(1, 13):
        y = y + np.sin(2 * np.pi * f * n * t + .3 * n) / n ** .9 / (1 + (f * n / (900 + 1300 * env)) ** 3)
    return edge(y * env, .008, .05)


def bass(f, d):
    t = tt(d + .25); y = np.sin(2 * np.pi * f * t) + .5 * np.sin(4 * np.pi * f * t) * np.exp(-t * 3) + .22 * np.sin(6 * np.pi * f * t) * np.exp(-t * 7)
    return edge(y * np.exp(-t * 1.7) * np.where(t > d, np.exp(-(t - d) * 16), 1), .005, .05)


def drum(f=70, d=.45, drop=1.2, snap=.15):
    t = tt(d); ph = 2 * np.pi * np.cumsum(f * (1 + drop * np.exp(-t * 32))) / SR
    y = np.sin(ph) * np.exp(-t * 5.5 / d * .6); k = int(.03 * SR); y[:k] += snap * noise(k, 300, 3500) * np.linspace(1, 0, k)
    return edge(y, .002, .05)


def hiss(d, lo, hi, fall): t = tt(d); return edge(noise(len(t), lo, hi) * np.exp(-t * fall), .003, .02)


shaker = lambda: hiss(.09, 5000, 11000, 42)
snare = lambda: np.concatenate([hiss(.2, 900, 7000, 22)]) + .6 * np.pad(drum(185, .15, .3, 0), (0, int(.2 * SR) - int(.15 * SR)))
def block(f=900): t = tt(.12); return edge((np.sin(2 * np.pi * f * t) + .4 * np.sin(2 * np.pi * f * 2.4 * t)) * np.exp(-t * 45), .001, .02)
def cym(d=1.6): return hiss(d, 3500, 12000, 3)
def swell(d): t = tt(d); return edge(noise(len(t), 1500, 9000) * (t / d) ** 2.5, .01, .08)


class Mix:
    """loop이면 끝을 넘은 소리가 처음으로 돌아와 이음매가 없습니다."""
    def __init__(self, sec, loop): self.n = int(round(sec * SR)); self.loop = loop; self.dry = np.zeros((2, self.n)); self.wet = np.zeros((2, self.n))

    def add(self, y, at, vol=.3, pan=0., wet=.3):
        i, a = int(round(at * SR)), (pan + 1) * np.pi / 4
        if self.loop: idx = (i + np.arange(len(y))) % self.n
        else: y = y[:max(0, self.n - i)]; idx = i + np.arange(len(y))
        for c, g in enumerate((np.cos(a), np.sin(a))):
            np.add.at(self.dry[c], idx, y * vol * g); np.add.at(self.wet[c], idx, y * vol * g * wet)

    def out(self, room=1.8, lufs=-18.):
        n = self.n if self.loop else self.n + int(room * SR); t = tt(room); res = []
        for c in range(2):
            ir = noise(len(t), 180, 5200) * np.exp(-t * 5.2 / room) * np.minimum(1, t / .012); ir /= np.sqrt((ir ** 2).sum())
            m = max(n, len(ir)); w = np.fft.irfft(np.fft.rfft(self.wet[c], m) * np.fft.rfft(ir, m), m)[:n]
            res.append(self.dry[c] + w if self.loop else (np.pad(self.dry[c], (0, n - self.n)) + w)[:self.n])
        y = np.array(res); f = np.fft.rfft(y); f *= 1 / (1 + (35 / np.maximum(np.fft.rfftfreq(y.shape[1], 1 / SR), 1)) ** 4); y = np.fft.irfft(f, y.shape[1])
        if not self.loop: k = int(.12 * SR); y[:, -k:] *= np.linspace(1, 0, k)
        return y


def notes(text):
    """'A4:1 D5:.5 r:1' -> [(음, 시작, 길이)]"""
    at, res = 0, []
    for w in text.replace('|', ' ').split():
        n, d = w.split(':'); d = float(d)
        if n != 'r': res.append((n, at, d))
        at += d
    return res, at


CH = {'D': 'D F# A', 'A': 'A C# E', 'Bm': 'B D F#', 'G': 'G B D', 'Em': 'E G B', 'F#m': 'F# A C#', 'C': 'C E G', 'Am': 'A C E', 'Dm': 'D F A', 'Bb': 'A# D F', 'F': 'F A C', 'Gm': 'G A# D'}


def voice(ch, low):
    """화음을 low 위로 가까이 쌓습니다."""
    res = []
    for n in CH[ch].split():
        o = 1
        while hz(n + str(o)) < hz(low): o += 1
        res.append(n + str(o))
    return sorted(res, key=hz)


class Song(Mix):
    def __init__(self, bpm, chords, root=None):
        self.b = 60 / bpm; self.ch = chords.split(); super().__init__(len(self.ch) * 4 * self.b, True)

    def put(self, y, beat, vol, pan=0., wet=.3, human=.006):
        self.add(y, max(0, beat * self.b + rng.normal(0, human)), vol * rng.uniform(.9, 1.06), pan, wet)

    def tune(self, ins, text, start, vol, pan=0., wet=.45, up=1., hold=.96):
        ns, total = notes(text)
        for n, at, d in ns: self.put(ins(hz(n) * up, d * self.b * hold), start + at, vol, pan, wet, .004)
        return total


THEME_A = 'A4:1 D5:1 E5:.5 F#5:1.5 | E5:1.5 C#5:.5 A4:2 | B4:1 D5:1 F#5:.5 A5:1.5 | G5:1 F#5:.5 E5:.5 D5:2 | A4:1 D5:1 E5:.5 F#5:1.5 | B5:1.5 A5:.5 G5:1 F#5:1 | E5:1 G5:1 F#5:.5 E5:.5 D5:1 | E5:3 r:1'
THEME_B = 'B5:1.5 A5:.5 G5:1 B5:1 | A5:1.5 G5:.5 E5:2 | F#5:1 A5:1 C#6:1 A5:1 | B5:2 F#5:2 | G5:1 A5:.5 B5:.5 D6:1 B5:1 | A5:1.5 F#5:.5 E5:1 C#5:1 | D5:3 r:1 | r:4'


def title():  # 로그인과 첫 화면: 별이 뜨는 저녁
    s = Song(80, 'D A Bm G D G Em A G A F#m Bm G A D D')
    for i, c in enumerate(s.ch):
        v, hi = voice(c, 'A3'), voice(c, 'D4')
        for n in voice(c, 'F#3'): s.put(strings(hz(n), 4 * s.b), i * 4, .055 if i < 8 else .075, rng.uniform(-.5, .5), .5)
        s.put(bass(hz(CH[c].split()[0] + '2'), 3.4 * s.b), i * 4, .26, 0, .15)
        run = [v[0], v[1], v[2], hi[2] if hz(hi[2]) > hz(v[2]) else v[1], v[2], v[1], v[2], v[1]]
        for k, n in enumerate(run): s.put(harp(hz(n), .5), i * 4 + k * .5, .15 if k % 4 else .2, -.35, .5)
        if i % 2: s.put(bell(hz(voice(c, 'D6')[i % 3]), 1), i * 4 + 2.5, .045, .6, .8)
    s.tune(bell, THEME_A, 0, .2, .15, .6); s.tune(harp, THEME_A, 0, .22, .15, .5)
    s.tune(flute, THEME_B, 32, .15, .1, .55); s.tune(bell, THEME_B, 32, .05, .3, .7)
    for k, n in enumerate('A4 D5 F#5 A5 D6 F#6'.split()): s.put(harp(hz(n), 1), 60 + k * .5, .13, -.3 + k * .12, .6)
    return s.out(2.6)


def town():  # 내 도시: 부지런한 마을의 낮
    s = Song(98, 'G Em C D G Em Am D C D Bm Em C D G G Em C G D Em C Am D')
    for i, c in enumerate(s.ch):
        part, v, root = i // 8, voice(c, 'B3'), CH[c].split()[0]
        s.put(bass(hz(root + '2'), 1.3 * s.b), i * 4, .3, 0, .12); s.put(bass(hz(voice(c, 'D2')[1 if i % 2 else 0]), .8 * s.b), i * 4 + 2.5, .2, 0, .12)
        beat = [0, .5, 1.5, 2, 3, 3.5] if part != 2 else [0, 1.5, 3]
        for k, b in enumerate(beat): s.put(marimba(hz(v[(k * 2 + i) % 3]), .4), i * 4 + b, .2, -.4, .3)
        for b in (1, 3): s.put(harp(hz(v[2]), .3), i * 4 + b, .09, .45, .4); s.put(harp(hz(v[1]), .3), i * 4 + b, .07, .45, .4)
        if part:
            for n in v: s.put(strings(hz(n), 4 * s.b), i * 4, .035, rng.uniform(-.6, .6), .5)
        if part != 2 or i > 19:
            for b in range(8): s.put(shaker(), i * 4 + b * .5, .05 if b % 2 else .028, .3, .15)
            s.put(drum(95, .3, .6, .1), i * 4, .16, -.1, .2); s.put(drum(130, .22, .5, .1), i * 4 + 2.5, .1, .2, .2)
        if i % 4 == 3: s.put(block(850), i * 4 + 3, .07, .5, .3); s.put(block(640), i * 4 + 3.5, .07, .5, .3)
    s.tune(bell, 'D5:1 G5:1 A5:.5 B5:1.5 | B5:.5 A5:.5 G5:1 r:2 | E5:1 G5:1 A5:.5 G5:1.5 | A5:1 F#5:1 D5:2 | D5:1 G5:1 A5:.5 B5:1.5 | D6:1 B5:.5 A5:.5 G5:2 | A5:1 C6:1 B5:.5 A5:.5 G5:1 | A5:3 r:1', 0, .13, .15, .5)
    s.tune(flute, 'E5:1.5 G5:.5 C6:2 | B5:1 A5:1 F#5:2 | F#5:1 B5:1 D6:2 | B5:1 G5:3 | C6:1 B5:.5 A5:.5 G5:2 | A5:1 B5:1 A5:1 F#5:1 | G5:3 r:1 | r:4', 32, .13, .1, .5)
    s.tune(marimba, 'G5:1 B5:1 E5:2 | G5:1 C6:1 E5:2 | D5:1 B5:1 G5:2 | F#5:1 A5:1 D5:2 | G5:1 B5:1 E5:2 | C6:1 B5:1 A5:1 G5:1 | A5:2 E5:2 | F#5:2 r:2', 64, .22, .2, .5)
    return s.out(1.6)


def world():  # 대륙과 선생님 섬: 넓은 바다와 새 땅
    s = Song(76, 'D C G D Bm C Em A G D Em Bm G A D D')
    for i, c in enumerate(s.ch):
        root, v = CH[c].split()[0], voice(c, 'A3')
        for n in voice(c, 'F3') + [root + '3']: s.put(strings(hz(n), 4 * s.b), i * 4, .075 if i < 8 else .09, rng.uniform(-.6, .6), .55)
        s.put(bass(hz(root + '2'), 3.6 * s.b), i * 4, .27, 0, .2)
        for b, f, g in ((0, 62, .3), (1.5, 78, .14), (2, 62, .2), (3.5, 78, .12)): s.put(drum(f, .7, .7, .06), i * 4 + b, g, -.1, .45)
        up = v + voice(c, 'D5'); up = sorted(set(up), key=hz)
        for k in range(8): s.put(harp(hz(up[[0, 1, 2, 3, 4, 3, 2, 1][k] % len(up)]), .5), i * 4 + k * .5, .12, -.4 + k * .1, .5)
        if i % 8 == 7: s.put(swell(1.8 * s.b), i * 4 + 2.2, .035, .2, .5)
    s.tune(flute, 'D5:2 A5:2 | G5:1 E5:1 C5:2 | B4:1 D5:1 G5:1 B5:1 | A5:3 r:1 | F#5:1 B5:1 D6:2 | C6:1 G5:1 E5:2 | G5:1 F#5:.5 E5:.5 B4:2 | C#5:1 E5:1 A4:2', 0, .15, .1, .6)
    b = 'B5:2 D6:2 | A5:3 F#5:1 | G5:1 F#5:1 E5:2 | F#5:1 D5:1 B4:2 | D5:1 G5:1 B5:2 | A5:1 E5:1 C#5:2 | D5:4 | r:4'
    s.tune(horn, b, 32, .12, -.15, .6, .5); s.tune(flute, b, 32, .09, .25, .6)
    return s.out(3.0)


def battle():  # 대전과 별빛 결전: 씩씩하게, 무섭지 않게
    s = Song(132, 'Dm Dm Bb C Dm Dm Bb A F C Gm Dm Bb C Dm A Bb C F Dm Gm Bb A A')
    for i, c in enumerate(s.ch):
        part, root, v = i // 8, CH[c].split()[0], voice(c, 'A3'); lo = voice(c, 'D3')
        for k in range(8): s.put(spicc(hz(lo[[0, 0, 2, 0, 1, 0, 2, 1][k]]), .2), i * 4 + k * .5, .15 if k % 4 else .2, -.35, .25); s.put(spicc(hz(v[[0, 0, 2, 0, 1, 0, 2, 1][k]]), .2), i * 4 + k * .5, .07, .35, .3)
        for b in (0, 1.5, 2, 3): s.put(bass(hz(root + '2'), .45 * s.b), i * 4 + b, .27, 0, .1)
        for b, g in ((0, .4), (1.5, .22), (2, .32), (3.5, .18)): s.put(drum(68, .4, 1.1, .2), i * 4 + b, g, 0, .2)
        for b in (1, 3): s.put(snare(), i * 4 + b, .1 if part != 2 else .07, .1, .25)
        for k in range(8): s.put(shaker(), i * 4 + k * .5, .035, .4, .1)
        if part:
            for n in v: s.put(strings(hz(n), 4 * s.b), i * 4, .04, rng.uniform(-.6, .6), .4)
        if i % 8 == 0: s.put(cym(), i * 4, .06, -.3, .4)
    for k in range(8): s.put(drum(95 + k * 9, .3, .7, .2), 92 + k * .5, .2 + k * .02, -.4 + k * .1, .25)
    s.tune(horn, 'A4:1 D5:1 E5:.5 F5:1.5 | E5:.5 D5:.5 A4:1 D5:2 | D5:1 F5:1 G5:.5 A#5:1.5 | G5:1 E5:1 C5:2 | A4:1 D5:1 E5:.5 F5:1.5 | A5:1.5 G5:.5 F5:1 D5:1 | F5:1 D5:1 F5:.5 G5:.5 F5:1 | E5:1 C#5:1 A4:2', 0, .16, -.1, .35, .5)
    s.tune(flute, 'C5:1 F5:1 A5:2 | G5:1.5 E5:.5 C5:2 | A#5:1 A5:.5 G5:.5 D5:2 | F5:1 E5:1 D5:2 | D5:.5 F5:.5 A#5:1 F5:2 | E5:.5 G5:.5 C6:1 G5:2 | A5:2 F5:1 D5:1 | E5:2 r:2', 32, .14, .15, .4)
    c = 'D5:1 D5:.5 F5:.5 A#5:2 | C5:1 E5:.5 G5:.5 C6:2 | A5:1 G5:.5 F5:.5 C5:2 | D5:1 F5:1 A5:2 | G5:1 A#5:1 D6:2 | D6:1 A#5:1 F5:2 | E5:1 A5:1 C#6:2 | r:4'
    s.tune(horn, c, 64, .13, -.1, .35, .5); s.tune(bell, c, 64, .06, .3, .4)
    return s.out(1.2)


# ── 효과음 ──
def fx(sec): return Mix(sec, False)
def arp(m, ins, ns, at, gap, vol, wet=.35, d=.4):
    for k, n in enumerate(ns.split()): m.add(ins(hz(n), d), at + k * gap, vol, -.3 + .6 * k / max(1, len(ns.split()) - 1), wet)

def tap(): m = fx(.16); m.add(marimba(hz('G5'), .1)[:int(.15 * SR)], 0, .5, 0, .05); return m.out(.2)
def tick(): m = fx(.14); m.add(block(1050), 0, .5, 0, .05); return m.out(.2)
def open_(): m = fx(.4); arp(m, marimba, 'D5 A5', 0, .06, .4, .15); return m.out(.4)
def close(): m = fx(.4); arp(m, marimba, 'A5 D5', 0, .06, .35, .15); return m.out(.4)
def coin(): m = fx(.9); arp(m, bell, 'A5 D6 F#6', 0, .07, .4, .3); return m.out(.6)
def flag(): m = fx(.8); m.add(drum(120, .2, .8, .3), 0, .5); arp(m, harp, 'D5 A5 D6', .07, .06, .5, .3); return m.out(.6)
def build():
    m = fx(2.1)
    for k in range(4): m.add(block(520 + 60 * (k % 2)), k * .19, .5, -.15 + .3 * (k % 2), .2); m.add(drum(150, .16, .6, .4), k * .19, .45, 0, .15)
    arp(m, harp, 'D5 F#5 A5 D6', .82, .08, .5, .4); m.add(bell(hz('D6'), 1), 1.14, .25, 0, .5); return m.out(1)
def learn(): m = fx(1.6); arp(m, harp, 'D4 E4 F#4 A4 B4 D5 E5 F#5 A5', 0, .05, .4, .4); arp(m, bell, 'D6 A6', .45, .1, .3, .6); return m.out(1.2)
def hit(): m = fx(.45); m.add(drum(105, .3, 1.8, .6), 0, .9, 0, .15); m.add(hiss(.16, 500, 3500, 26), 0, .45, 0, .15); return m.out(.4)
def guard():
    m = fx(.6); t = tt(.5); m.add(drum(170, .16, .8, .4), 0, .5, 0, .1)
    m.add(edge(sum(a * np.sin(2 * np.pi * f * t) * np.exp(-t * k) for f, a, k in ((740, .6, 11), (1190, .4, 14), (1930, .25, 20), (2810, .12, 28))), .001, .05), 0, .45, 0, .2); return m.out(.5)
def spc():
    m = fx(1.3); t = tt(.42); ph = 2 * np.pi * np.cumsum(240 + 700 * (t / .42) ** 2) / SR
    m.add(edge(np.sin(ph) * (t / .42) ** 1.5, .01, .03), 0, .3, -.2, .3); m.add(swell(.42), 0, .4, .2, .3)
    m.add(drum(58, .75, 2.2, .5), .42, .95, 0, .3); m.add(hiss(.5, 300, 4000, 8), .42, .4, 0, .4); arp(m, bell, 'D6 F6 A6', .46, .05, .18, .5); return m.out(1)
def dice():
    m = fx(.2); m.add(block(1250), 0, .4, -.2, .1); m.add(block(980), .05, .3, .2, .1); return m.out(.2)
def win():
    m = fx(2.7); ns, _ = notes('A4:.5 A4:.5 A4:.5 D5:1.5 C#5:.5 D5:.5 E5:.5 F#5:3'); b = .2
    for n, at, d in ns: m.add(horn(hz(n), d * b * .9), at * b, .42, -.1, .35); m.add(bell(hz(n) * 2, .3), at * b, .14, .3, .4)
    for n in ('D3', 'F#3', 'A3'): m.add(horn(hz(n), .7), .3, .13, .2, .3)
    for n in ('D3', 'A3', 'D4', 'F#4', 'A4'): m.add(horn(hz(n), .75), 1.2, .13, rng.uniform(-.4, .4), .4)
    for at in (0, .1, .2, .3, 1.2): m.add(drum(85, .35, 1, .2), at, .4, 0, .3)
    m.add(cym(1.4), 1.2, .16, .2, .4); arp(m, harp, 'D5 F#5 A5 D6 F#6', 1.25, .06, .28, .5); return m.out(1.5)
def lose(): m = fx(1.7); arp(m, flute, 'A4 F#4 G4', 0, .27, .3, .4, .25); arp(m, harp, 'E4 A4 C#5 D5', .84, .1, .35, .4); return m.out(1.2)
def era():
    m = fx(4.6); b = .3; m.add(swell(.85), 0, .3, 0, .4)
    for n, at, d in notes('A4:1 D5:1 E5:.5 F#5:1.5 | A5:1 G5:.5 F#5:.5 A5:4')[0]:
        m.add(horn(hz(n) / 2, d * b), at * b, .3, -.15, .4); m.add(horn(hz(n), d * b), at * b, .22, .1, .4); m.add(bell(hz(n) * 2, d), at * b, .12, .3, .5)
    for c, at, d in (('D', 0, 4), ('G', 4, 2), ('D', 6, 4)):
        for n in voice(c, 'A3') + [CH[c].split()[0] + '3']: m.add(strings(hz(n), d * b), at * b, .13, rng.uniform(-.5, .5), .4)
        m.add(bass(hz(CH[c].split()[0] + '2'), d * b), at * b, .4)
    for at in (0, 4, 5, 5.5, 6): m.add(drum(62, .6, 1.2, .25), at * b, .5, 0, .35)
    m.add(cym(2), 6 * b, .2, .2, .5); arp(m, harp, 'D5 F#5 A5 D6 F#6 A6', 6 * b, .07, .25, .6); return m.out(2.2)
def login(): m = fx(2.2); arp(m, harp, 'D4 F#4 A4 D5 F#5 A5 D6', 0, .065, .42, .5); arp(m, bell, 'A5 D6 F#6', .5, .14, .3, .6); return m.out(1.6)
def discover(): m = fx(2.4); m.add(swell(.6), 0, .28, -.3, .5); arp(m, flute, 'D5 A5', .45, .22, .24, .5, .3); m.add(flute(hz('F#5'), .8), .9, .22, 0, .5); arp(m, bell, 'D6 F#6 A6 D7', .9, .08, .24, .6); m.add(drum(66, .6, .9, .1), .9, .5, 0, .4); return m.out(1.8)
def oops(): m = fx(.5); arp(m, marimba, 'E4 C4', 0, .11, .55, .15); return m.out(.4)


MUSIC = {f.__name__: f for f in (title, town, world, battle)}
EFFECT = {'open': open_, **{f.__name__: f for f in (tap, tick, close, coin, flag, build, learn, hit, guard, spc, dice, win, lose, era, login, discover, oops)}}
PEAK = {'tap': .3, 'tick': .3, 'dice': .35, 'open': .28, 'close': .25, 'oops': .4, 'coin': .5, 'flag': .55, 'era': .8, 'win': .75}


def write(name, y, rate, extra=()):
    with tempfile.TemporaryDirectory() as d:
        p = os.path.join(d, 'a.wav')
        with wave.open(p, 'wb') as w: w.setnchannels(len(y)); w.setsampwidth(2); w.setframerate(SR); w.writeframes((np.clip(y.T, -1, 1) * 32767).astype('<i2').tobytes())
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', p, '-map_metadata', '-1', '-b:a', rate, *extra, os.path.join(OUT, name + '.mp3')], check=True)


def make(k):
    global rng
    rng = np.random.default_rng(zlib.crc32(k.encode())); y = (EFFECT.get(k) or MUSIC[k])()
    if k in MUSIC:
        n, p = y.shape[1], int(PAD * SR); y *= .1 / np.sqrt((y ** 2).mean()); y = np.tanh(y * 1.15) / 1.15  # 평균 크기를 맞추고 튀는 곳만 부드럽게 누릅니다.
        write(k, np.concatenate([y[:, -p:], y, y[:, :p]], 1), '112k'); return f'{k}: {n / SR:.4f}초'
    y *= PEAK.get(k, .6) / np.abs(y).max(); write(k, y.mean(0, keepdims=True) if y.shape[1] < SR * .7 else y, '80k'); return f'{k}: {y.shape[1] / SR:.2f}초'


if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    with Pool() as pool:
        for line in pool.imap_unordered(make, sys.argv[1:] or [*MUSIC, *EFFECT]): print(line, flush=True)
