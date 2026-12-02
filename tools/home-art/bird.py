"""Kuruvi, a male house sparrow, drawn in crayon. Local units: ~230 wide at s=1, facing left.

One chubby silhouette (head and body together), then the sparrow's markings are laid on top
and clipped to it: brown streaky back, grey crown, chestnut behind the eye, white cheek, black bib.
"""
import math
import numpy as np
from crayon import ellipse, bezier, path

C = dict(
    belly='#ECE5D8', belly_shade='#BFB8AE', crown='#8C97A3', chestnut='#A4552B', back='#A8743F',
    cheek='#F7F2E8', bib='#24201D', wing='#93612F', streak='#33241A', bar='#F6F0E4', tail='#6E4A2E',
    line='#45291A', beak='#36302D', eye='#120E0C', leg='#C49B86',
)

# head + body in one line, beak base at (-86,-40)
SIL = path(
    bezier((-86, -44), (-90, -70), (-60, -86), (-34, -80), n=30),     # forehead to crown
    bezier((-34, -80), (-10, -74), (-4, -52), (10, -42), n=24),        # nape
    bezier((10, -42), (40, -30), (66, -18), (84, -4), n=24),           # back to rump
    bezier((84, -4), (82, 30), (50, 56), (6, 58), n=30),               # rump round to belly
    bezier((6, 58), (-40, 60), (-74, 34), (-80, 0), n=30),             # belly to chest
    bezier((-80, 0), (-84, -18), (-86, -26), (-86, -32), n=12),        # throat to beak
)


class Bird:
    def __init__(self, cv, x, y, s=1.0, flip=False):
        self.cv, self.x, self.y, self.s, self.flip = cv, x, y, s, flip

    def T(self, pts):
        p = np.asarray(pts, np.float64).copy()
        if self.flip:
            p[:, 0] = -p[:, 0]
        return p * self.s + [self.x, self.y]

    def fill(self, pts, col, clip=False, **k):
        k.setdefault('spacing', 3.0 * max(self.s, 0.6))
        k.setdefault('width', 4.0 * max(self.s, 0.6))
        if clip:
            k['clip'] = self.T(SIL)
        self.cv.fill(self.T(pts), col, **k)

    def line(self, pts, col, w=3.2, **k):
        self.cv.line(self.T(pts), col, width=w * max(self.s, 0.7), **k)

    def tail(self, spread=False):
        if spread:
            t = [(60, -6), (128, -46), (146, -22), (146, 4), (132, 26), (64, 24)]
        else:
            t = [(62, -8), (124, -30), (136, -14), (130, 4), (70, 22)]
        self.fill(t, C['tail'], angle=-20, pressure=0.85)
        self.line(t + [t[0]], C['line'], 2.6, closed=True, jitter=0.8)
        self.line([(76, -4), (128, -18)], '#2E1F14', 1.8, pressure=0.6)

    def body(self):
        # solid underlayer so cage bars never show through the bird
        self.fill(SIL, C['belly'], angle=70, pressure=1.4, base=1.0, rag=0.2, wob=0.6)
        self.fill(SIL, C['belly'], angle=70, pressure=0.85, base=0.65)
        self.fill(ellipse(0, 50, 70, 26), C['belly_shade'], clip=True, angle=10, pressure=0.62, base=0.3, passes=1)
        # brown back, clipped to the silhouette
        back = path(bezier((-30, -90), (20, -70), (70, -40), (100, -10), n=30), bezier((100, -10), (60, 10), (0, 0), (-30, -30), n=30))
        self.fill(back, C['back'], clip=True, angle=-30, pressure=0.85, base=0.55)
        for i in range(5):
            x = 4 + i * 15
            self.line([(x, -46 + i * 6), (x + 18, -36 + i * 6)], C['streak'], 2.4, pressure=0.7, jitter=0.5)

    def head(self):
        # chestnut band from behind the eye round the nape
        band = path(bezier((-64, -52), (-40, -66), (-14, -66), (4, -46), n=24), bezier((4, -46), (-10, -26), (-34, -24), (-56, -34), n=24))
        self.fill(band, C['chestnut'], clip=True, angle=30, pressure=0.88, base=0.6)
        # grey crown cap
        cap = path(bezier((-82, -58), (-70, -90), (-30, -92), (-10, -62), n=30), bezier((-10, -62), (-34, -66), (-60, -60), (-82, -58), n=20))
        self.fill(cap, C['crown'], clip=True, angle=-15, pressure=0.85, base=0.6)
        # white cheek
        self.fill(ellipse(-46, -30, 22, 14, 0.15), C['cheek'], clip=True, angle=20, pressure=0.92, base=0.75)
        # black bib down the chest
        bib = path(bezier((-87, -34), (-86, -10), (-80, 10), (-70, 22), n=20), bezier((-70, 22), (-56, 24), (-52, 8), (-58, -10), n=16), bezier((-58, -10), (-64, -24), (-76, -32), (-87, -34), n=12))
        self.fill(bib, C['bib'], clip=True, angle=65, pressure=0.88, base=0.65)
        self.line([(-86, -46), (-72, -48), (-60, -46)], C['bib'], 3.4, pressure=0.8, jitter=0.4)

    def beak(self):
        bk = [(-84, -50), (-108, -42), (-84, -32)]
        self.fill(bk, C['beak'], angle=0, pressure=0.95, base=0.85, wob=0.4, rag=0.3)
        self.line([(-86, -42), (-104, -42)], '#8A817B', 1.3, pressure=0.6, jitter=0.2)

    def eye(self):
        self.fill(ellipse(-62, -50, 8.5, 9.5), C['eye'], spacing=1.5, width=3, pressure=1.0, base=0.97, wob=0.3, rag=0.15)
        self.fill(ellipse(-64.5, -53.5, 2.8, 2.8), '#FFFFFF', spacing=1, width=2, pressure=1.0, base=1.0, wob=0.1, rag=0.1)

    def wing_folded(self):
        w = path(bezier((-24, -24), (10, -40), (58, -20), (90, 4), n=40),
                 bezier((90, 4), (56, 24), (14, 30), (-14, 16), n=40),
                 bezier((-14, 16), (-28, 6), (-30, -12), (-24, -24), n=16))
        self.fill(w, C['wing'], angle=-25, pressure=0.88, base=0.6)
        for i in range(6):
            x = -8 + i * 15
            self.line([(x, -20 + i * 3), (x + 18, 6 + i * 2.4)], C['streak'], 2.6, pressure=0.75, jitter=0.6)
        self.line(bezier((-12, 2), (16, 12), (46, 14), (70, 8), n=20), C['bar'], 3.2, pressure=0.92, jitter=0.5)
        self.line(w, C['line'], 2.4, jitter=0.7, closed=True, pressure=0.75)

    def wing_up(self, far=False):
        if far:
            w = [(-6, -40), (-30, -96), (-16, -150), (8, -144), (22, -86), (26, -40)]
            self.fill(w, '#6B4526', angle=80, pressure=0.75)
            return
        w = path(bezier((-14, -40), (-8, -90), (14, -150), (56, -178), n=40),
                 bezier((56, -178), (64, -130), (72, -80), (62, -24), n=40),
                 bezier((62, -24), (30, -16), (0, -22), (-14, -40), n=20))
        self.fill(w, C['wing'], angle=75, pressure=1.4, base=1.0, rag=0.2, wob=0.6)
        self.fill(w, '#B07A42', angle=75, pressure=0.7, base=0.2)
        for i in range(5):
            self.line([(10 + i * 10, -64 - i * 3), (22 + i * 10, -146 + i * 12)], C['streak'], 2.4, pressure=0.72, jitter=0.6)
        self.line(bezier((0, -62), (22, -66), (44, -62), (64, -52), n=20), C['bar'], 3.2, pressure=0.92, jitter=0.5)
        self.line(w, C['line'], 2.4, jitter=0.8, closed=True, pressure=0.75)

    def legs(self):
        for x in (-12, 14):
            self.line([(x, 54), (x - 2, 74)], C['leg'], 3.4, pressure=0.92, jitter=0.3)
            self.line([(x - 12, 76), (x + 7, 76)], C['leg'], 3.0, pressure=0.92, jitter=0.3)

    def outline(self):
        self.line(SIL, C['line'], 2.8, jitter=0.9, closed=True, pressure=0.8)

    def draw(self, pose='sit'):
        if pose == 'fly':
            self.wing_up(far=True)
            self.tail(spread=True)
            self.body(); self.head(); self.outline(); self.beak(); self.eye()
            self.wing_up()
            self.line([(-4, 54), (12, 62), (24, 60)], C['leg'], 3.0, pressure=0.8)
        else:
            self.tail(); self.legs()
            self.body(); self.head(); self.outline(); self.beak(); self.eye()
            self.wing_folded()
