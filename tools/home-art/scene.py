"""Home page art: Kuruvi trapped in a brass loan cage on a wooden manai, kolam on a red-oxide floor.

Run:  python3 scene.py   (writes /img/home/*.webp and a preview PNG)
Every layer is the same 1000x1100 canvas so the page can stack them and animate them with CSS:
  scene  : kolam, stool, back of the cage, perch, plant, EMI tag
  bird   : Kuruvi sitting on the perch      bird-fly : Kuruvi with wings up (same spot)
  front  : the front bars of the cage (over the bird)
  door   : the cage door (swings open around x=44.9%)
  lock   : the padlock with a rupee sign     key : the Mentell key (sun yellow)
Also the page backgrounds (wall and floor tiles) and the hand-drawn phone frame.
"""
import math
import os
import sys
import numpy as np
from PIL import Image
from crayon import Canvas, ellipse, bezier, path, rrect, paper_grain, periodic_noise, hexrgb
from bird import Bird

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
OUT = os.path.join(ROOT, 'img', 'home')
os.makedirs(OUT, exist_ok=True)
W, H = 1000, 1100
GRAIN = paper_grain(H, W, np.random.default_rng(3))

BRASS, BRASS_D, BRASS_L = '#D6A23C', '#7E5410', '#F2CD72'
WOOD, WOOD_D, WOOD_L = '#C07E45', '#6E3F1C', '#DDA36B'
INK = '#0B2545'
CX = 500
RX, RIM_Y, RIM_RY = 165, 420, 30
BASE_Y, BASE_RY = 700, 34
DOOR = (-17, 17)          # door spans these angles on the front of the cage (degrees)
PERCH_Y = 612


def cv(seed):
    return Canvas(W, H, seed=seed, grain=GRAIN)


def bar_x(th):
    return CX + RX * math.sin(math.radians(th))


def front_bar(c, th, w=5.0, p=0.85, col=BRASS_D):
    x = bar_x(th)
    dy = math.cos(math.radians(th))
    top = RIM_Y + RIM_RY * dy
    bot = BASE_Y + BASE_RY * dy
    c.line([(x, top), (x, bot)], col, w, pressure=p, jitter=0.9)
    # dome bar up to the top knob
    c.line(bezier((x, top), (x + (x - CX) * 0.05, 310), (CX + (x - CX) * 0.45, 262), (CX, 250), n=40), col, w * 0.9, pressure=p, jitter=0.9)


def letters_EMI(c, x, y, s, col):
    """E M I written by hand, top-left at (x,y), letter height 40*s."""
    h = 40 * s
    w = 22 * s
    def L(*pts):
        c.line([(x + px * w, y + py * h) for px, py in pts], col, 4.2 * s, pressure=0.95, jitter=0.5)
    L((0, 0), (0, 1)); L((0, 0), (0.9, 0)); L((0, 0.5), (0.75, 0.5)); L((0, 1), (0.95, 1))
    x += 30 * s
    L((0, 1), (0.05, 0), (0.55, 0.65), (1.05, 0), (1.1, 1))
    x += 38 * s
    L((0, 0), (0, 1))


def rupee(c, x, y, s, col):
    def L(*pts):
        c.line([(x + px * s, y + py * s) for px, py in pts], col, 3.6 * s, pressure=0.98, jitter=0.35)
    L((-9, -12), (10, -12)); L((-9, -5), (10, -5))
    L((-9, -12), (-2, -12), (4, -10), (5, -6), (2, -2), (-8, 0), (8, 13))


# ------------------------------------------------------------------ scene (behind the bird)
def scene():
    c = cv(11)
    # kolam: rice-flour white on the floor around the manai
    kc = '#FBF7EE'
    # soft shadow under the manai
    c.fill(ellipse(CX, 896, 240, 30), '#7A2A0E', angle=0, pressure=0.55, base=0.5, passes=1)
    pts = []
    for i in range(400):
        t = 2 * math.pi * i / 400
        r = 1 + 0.16 * math.cos(8 * t)
        pts.append((CX + 290 * r * math.cos(t), 872 + 62 * r * math.sin(t)))
    c.line(np.array(pts), kc, 4.0, pressure=0.85, jitter=0.8, closed=True)
    for i in range(8):
        t = 2 * math.pi * i / 8
        c.dots([(CX + 280 * math.cos(t), 872 + 60 * math.sin(t))], kc, r=5.5, pressure=0.95)
    for i in range(32):
        t = 2 * math.pi * (i + 0.5) / 32
        c.dots([(CX + 356 * math.cos(t), 872 + 80 * math.sin(t))], kc, r=4.0, pressure=0.9)

    # manai (low wooden stool): back legs, top, front legs
    for (x0, x1) in ((372, 368), (628, 632)):
        c.fill([(x0 - 10, 735), (x0 + 10, 735), (x1 + 8, 838), (x1 - 8, 838)], WOOD_D, angle=90, pressure=0.85)
    top = ellipse(CX, 722, 215, 48)
    c.fill(path(ellipse(CX, 722, 215, 48, 0, 0, math.pi, 40), [(285, 722), (285, 752)], ellipse(CX, 752, 215, 48, 0, math.pi, 0, 40)[::-1] if False else ellipse(CX, 752, 215, 48, 0, math.pi, 0, 40), [(715, 752), (715, 722)]), WOOD_D, angle=10, pressure=0.85)
    c.fill(top, WOOD, angle=-8, pressure=0.85, base=0.55)
    c.fill(ellipse(CX - 40, 712, 120, 22), WOOD_L, angle=-8, pressure=0.6, base=0.2, passes=1)
    c.line(top, WOOD_D, 4.0, closed=True, jitter=1.0, pressure=0.85)
    c.line(ellipse(CX, 752, 215, 48, 0, 0, math.pi, 40), WOOD_D, 4.0, jitter=1.0)
    for (x0, x1) in ((320, 296), (680, 704)):
        c.fill([(x0 - 14, 770), (x0 + 14, 770), (x1 + 11, 905), (x1 - 11, 905)], WOOD, angle=90, pressure=0.88)
        c.line([(x0 - 14, 770), (x1 - 11, 905), (x1 + 11, 905), (x0 + 14, 770)], WOOD_D, 3.4, jitter=0.6)

    # cage: shadow inside, tray, back bars, perch
    c.fill(ellipse(CX, BASE_Y, RX, BASE_RY), '#9C7A3A', angle=0, pressure=0.55, base=0.3, passes=1)
    for th in range(-80, 81, 16):
        x = bar_x(th)
        dy = math.cos(math.radians(th))
        c.line([(x, RIM_Y - RIM_RY * dy), (x, BASE_Y - BASE_RY * dy)], '#B99350', 3.0, pressure=0.55, jitter=0.8)
    c.line(ellipse(CX, RIM_Y, RX, RIM_RY, 0, math.pi, 2 * math.pi, 50), BRASS_D, 4.0, pressure=0.75)
    c.line(ellipse(CX, BASE_Y, RX, BASE_RY, 0, math.pi, 2 * math.pi, 50), BRASS_D, 4.0, pressure=0.7)
    # perch
    c.fill(rrect(380, PERCH_Y - 7, 640, PERCH_Y + 7, 6), WOOD, angle=0, pressure=0.9, base=0.7)
    c.line([(380, PERCH_Y), (640, PERCH_Y)], WOOD_D, 3.0, pressure=0.7)

    # potted plant on the right (it reaches up past the floor line, like a lamp in a room)
    pot = [(735, 820), (865, 820), (850, 935), (750, 935)]
    leafs = [((800, 820), (725, 560), 44, '#1E7F48'), ((800, 820), (870, 520), 40, '#2E9A58'), ((800, 820), (795, 450), 42, '#1E7F48'),
             ((800, 820), (915, 650), 34, '#3FAE68'), ((800, 820), (685, 690), 32, '#3FAE68')]
    for (b, t, wd, col) in leafs:
        bx, by = b; tx, ty = t
        dx, dy = tx - bx, ty - by
        L = math.hypot(dx, dy); nx, ny = -dy / L, dx / L
        mid1 = (bx + dx * 0.45 + nx * wd, by + dy * 0.45 + ny * wd)
        mid2 = (bx + dx * 0.45 - nx * wd, by + dy * 0.45 - ny * wd)
        leaf = path(bezier(b, mid1, (tx + nx * 4, ty + ny * 4), t, n=30), bezier(t, (tx - nx * 4, ty - ny * 4), mid2, b, n=30))
        c.fill(leaf, col, angle=math.degrees(math.atan2(dy, dx)) + 25, pressure=0.88, base=0.55)
        c.line([b, t], '#0F5A2E', 2.4, pressure=0.7, jitter=0.8)
        c.line(leaf, '#0F5A2E', 2.6, closed=True, pressure=0.7, jitter=0.8)
    c.fill(pot, '#2F7DC0', angle=15, pressure=0.92, base=0.85)
    c.fill([(731, 808), (869, 808), (867, 838), (733, 838)], '#1F6FB2', angle=0, pressure=0.9, base=0.65)
    c.line([(753, 875), (849, 875)], '#F3F9FF', 4.0, pressure=0.9, jitter=0.8)
    c.line([(731, 808), (869, 808), (867, 838), (850, 935), (750, 935), (733, 838), (731, 808)], INK, 3.4, jitter=0.8, pressure=0.8)

    # EMI tag hanging off the left of the cage
    c.line([(336, 466), (300, 506)], '#6E5A46', 2.4, pressure=0.8, jitter=0.4)
    tag = [(206, 508), (318, 500), (324, 562), (212, 570)]
    c.fill(tag, '#FFF6DE', angle=20, pressure=0.92, base=0.8)
    c.line(tag + [tag[0]], '#8B6A3E', 3.0, jitter=0.6, closed=True)
    letters_EMI(c, 224, 516, 0.92, '#B93C12')
    return c


def front():
    c = cv(21)
    for th in range(-84, 85, 12):
        if DOOR[0] - 2 <= th <= DOOR[1] + 2:
            # only the dome part above the door
            x = bar_x(th)
            dy = math.cos(math.radians(th))
            top = RIM_Y + RIM_RY * dy
            c.line([(x, top), (x, 530)], BRASS_D, 5.0, pressure=0.85, jitter=0.6)
            c.line(bezier((x, top), (x + (x - CX) * 0.05, 310), (CX + (x - CX) * 0.45, 262), (CX, 250), n=40), BRASS_D, 4.5, pressure=0.85, jitter=0.9)
            continue
        front_bar(c, th)
    # shiny brass on the left edge bars
    for th in (-70, -60):
        x = bar_x(th) + 3
        c.line([(x, RIM_Y + 20), (x, BASE_Y - 10)], BRASS_L, 2.2, pressure=0.7, jitter=0.6)
    # rim, middle band, tray
    c.line(ellipse(CX, RIM_Y, RX, RIM_RY, 0, 0, math.pi, 60), BRASS_D, 7.0, pressure=0.9)
    c.line(ellipse(CX, RIM_Y + 4, RX, RIM_RY, 0, 0.1, math.pi - 0.1, 60), BRASS, 4.0, pressure=0.8)
    tray = path(ellipse(CX, BASE_Y, RX + 8, BASE_RY + 4, 0, 0, math.pi, 50), [(CX - RX - 8, BASE_Y), (CX - RX - 8, BASE_Y + 26)],
                ellipse(CX, BASE_Y + 26, RX + 8, BASE_RY + 4, 0, math.pi, 0, 50), [(CX + RX + 8, BASE_Y + 26), (CX + RX + 8, BASE_Y)])
    c.fill(tray, BRASS, angle=0, pressure=0.9, base=0.65)
    c.line(ellipse(CX, BASE_Y + 8, RX, BASE_RY, 0, 0.2, math.pi - 0.2, 50), BRASS_L, 3.0, pressure=0.7)
    c.line(tray, BRASS_D, 4.0, closed=True, jitter=0.8)
    # top knob and hanging ring
    c.fill(ellipse(CX, 250, 26, 12), BRASS, pressure=0.9, base=0.7)
    c.line(ellipse(CX, 250, 26, 12), BRASS_D, 3.4, closed=True)
    c.line(ellipse(CX, 214, 24, 26, 0, 0, 2 * math.pi, 50), BRASS_D, 6.0, closed=True, pressure=0.9)
    return c


def door():
    c = cv(31)
    x0, x1 = bar_x(DOOR[0]), bar_x(DOOR[1])
    y0, y1 = 530, 694
    for i in range(4):
        x = x0 + (x1 - x0) * (i + 0.5) / 4
        c.line([(x, y0 + 4), (x, y1 - 4)], BRASS_D, 4.6, pressure=0.88, jitter=0.6)
    c.line(rrect(x0, y0, x1, y1, 8), BRASS_D, 7.0, closed=True, pressure=0.92, jitter=0.8)
    c.line([(x0 + 6, y0 + 6), (x1 - 6, y0 + 6)], BRASS_L, 2.6, pressure=0.8)
    return c


def lock(c=None):
    c = c or cv(41)
    x, y = bar_x(DOOR[1]) + 4, 608
    c.line(path(ellipse(x, y - 6, 17, 24, 0, math.pi, 2 * math.pi, 30)), '#5D6F86', 6.5, pressure=0.95, jitter=0.4, taper=False)
    body = rrect(x - 27, y - 8, x + 27, y + 40, 10)
    c.fill(body, '#B93C12', angle=30, pressure=0.92, base=0.75)
    c.line(body, '#6E1E05', 3.6, closed=True, jitter=0.6)
    rupee(c, x, y + 16, 1.05, '#FFF6DE')
    return c


def key():
    c = cv(51)
    x, y = bar_x(DOOR[1]) + 34, 630
    c.fill(rrect(x, y - 6, x + 86, y + 6, 5), '#FFC233', angle=0, pressure=0.95, base=0.8)
    c.fill([(x + 12, y + 4), (x + 26, y + 4), (x + 26, y + 20), (x + 12, y + 20)], '#FFC233', pressure=0.95, base=0.8)
    c.fill([(x + 32, y + 4), (x + 42, y + 4), (x + 42, y + 15), (x + 32, y + 15)], '#FFC233', pressure=0.95, base=0.8)
    ring = ellipse(x + 112, y, 30, 30)
    c.fill(ring, '#FFC233', angle=40, pressure=0.95, base=0.8)
    c.fill(ellipse(x + 116, y, 11, 11), '#F3F9FF', pressure=1.0, base=1.0, rag=0.2)
    c.line(ring, '#8A5C00', 3.6, closed=True, jitter=0.6)
    c.line(ellipse(x + 116, y, 11, 11), '#8A5C00', 2.6, closed=True, jitter=0.3)
    c.line([(x, y - 6), (x + 84, y - 6)], '#8A5C00', 3.0, jitter=0.4)
    c.line([(x, y + 6), (x + 10, y + 6), (x + 12, y + 20), (x + 26, y + 20), (x + 26, y + 6), (x + 32, y + 6), (x + 32, y + 15), (x + 42, y + 15), (x + 42, y + 6), (x + 84, y + 6)], '#8A5C00', 3.0, jitter=0.4)
    return c


BIRD = dict(x=512, s=1.0)


def bird(pose):
    c = cv(61 if pose == 'sit' else 62)
    Bird(c, BIRD['x'], PERCH_Y - 76 * BIRD['s'], BIRD['s']).draw(pose)
    return c


# ------------------------------------------------------------------ page backgrounds
def wall_tile(w=640, h=640):
    """Pale morning-sky wall in soft pastel, seamless."""
    rng = np.random.default_rng(8)
    base = hexrgb('#D3EAFA')
    g = paper_grain(h, w, rng)
    blot = periodic_noise(h, w, 40, rng)
    shade = (g - 0.5) * 0.06 + (blot - 0.5) * 0.05
    img = np.clip(base[None, None] + shade[..., None] * np.array([0.9, 0.95, 1.0]), 0, 1)
    # faint crayon strokes, drawn with wrap so the tile has no seams
    c = Canvas(w * 3, h * 3, seed=9)
    c.grain = np.tile(g, (3, 3))
    c.edge_noise = np.tile(periodic_noise(h, w, 3, rng), (3, 3))
    for _ in range(55):
        x, y = rng.random() * w, rng.random() * h
        a = math.radians(rng.uniform(-30, 30) + 20)
        L = rng.uniform(40, 120)
        col = '#BFDDF5' if rng.random() < 0.6 else '#E6F3FD'
        for ox in (0, w, 2 * w):
            for oy in (0, h, 2 * h):
                c.line([(x + ox, y + oy), (x + ox + math.cos(a) * L, y + oy + math.sin(a) * L)], col, rng.uniform(5, 9), pressure=0.45, jitter=1.2, passes=1)
    rgb, a = c.rgb[h:2 * h, w:2 * w], c.a[h:2 * h, w:2 * w]
    img = img * (1 - a[..., None] * 0.7) + rgb * (a[..., None] * 0.7)
    Image.fromarray((img * 255).astype(np.uint8)).save(os.path.join(OUT, 'wall.webp'), 'WEBP', quality=80, method=6)


def floor_tile(w=480, h=360):
    """Red-oxide floor with pastel hatch blocks (like a woven mat), seamless."""
    rng = np.random.default_rng(12)
    base = hexrgb('#C4552E')
    g = paper_grain(h, w, rng)
    img = np.clip(base[None, None] + ((g - 0.5) * 0.10)[..., None], 0, 1)
    c = Canvas(w * 3, h * 3, seed=13)
    c.grain = np.tile(g, (3, 3))
    c.edge_noise = np.tile(periodic_noise(h, w, 3, rng), (3, 3))
    cols, rows = 4, 4
    cw, rh = w / cols, h / rows
    for i in range(cols):
        for j in range(rows):
            horiz = (i + j) % 2 == 0
            x0, y0 = i * cw + 10, j * rh + 10
            for k in range(4):
                if horiz:
                    y = y0 + 10 + k * (rh - 30) / 3
                    seg = [(x0 + rng.uniform(0, 6), y), (x0 + cw - 20 - rng.uniform(0, 6), y + rng.uniform(-3, 3))]
                else:
                    x = x0 + 10 + k * (cw - 30) / 3
                    seg = [(x, y0 + rng.uniform(0, 6)), (x + rng.uniform(-3, 3), y0 + rh - 20 - rng.uniform(0, 6))]
                for ox in (0, w, 2 * w):
                    for oy in (0, h, 2 * h):
                        c.line([(px + ox, py + oy) for px, py in seg], '#AD4220', rng.uniform(9, 13), pressure=0.5, jitter=1.0, passes=1)
    rgb, a = c.rgb[h:2 * h, w:2 * w], c.a[h:2 * h, w:2 * w]
    img = img * (1 - a[..., None] * 0.75) + rgb * (a[..., None] * 0.75)
    Image.fromarray((img * 255).astype(np.uint8)).save(os.path.join(OUT, 'floor.webp'), 'WEBP', quality=80, method=6)


def floor_edge(w=640, h=36):
    """The dark skirting line where wall meets floor, repeat-x."""
    c = Canvas(w * 3, h, seed=14)
    for ox in (0, w, 2 * w):
        c.fill([(ox - 20, 6), (ox + w + 20, 8), (ox + w + 20, 30), (ox - 20, 28)], '#8E2F10', angle=0, spacing=4, width=6, pressure=0.8, base=0.6, wob=2.5)
    im = c.image().crop((w, 0, 2 * w, h))
    im.save(os.path.join(OUT, 'floor-edge.webp'), 'WEBP', quality=82, method=6)


def phone(w=380, h=800, s=2):
    """Hand-drawn phone outline with the camera pill, transparent inside."""
    c = Canvas(w * s, h * s, seed=15)
    m = 10 * s
    c.line(rrect(m, m, w * s - m, h * s - m, 46 * s), '#141414', 9 * s, pressure=0.92, jitter=2.2, closed=True, passes=2, taper=False)
    pill = rrect(w * s / 2 - 70 * s, 26 * s, w * s / 2 + 70 * s, 52 * s, 13 * s)
    c.fill(pill, '#141414', angle=0, spacing=3 * s, width=5 * s, pressure=0.95, base=0.85)
    c.save(os.path.join(OUT, 'phone.webp'), q=82)


def circle_loop():
    """The hand-drawn loop around the phone's button (like circling a word with a crayon)."""
    c = Canvas(560, 200, seed=16)
    c.line(ellipse(280, 100, 248, 70, -0.05, -0.5, 2 * math.pi + 0.35, 140), '#4FA6E6', 9, pressure=0.9, jitter=2.4, passes=2)
    c.save(os.path.join(OUT, 'loop.webp'), q=82)


def save(c, name):
    c.save(os.path.join(OUT, name + '.webp'), q=84)
    return c


if __name__ == '__main__':
    layers = dict(scene=scene(), bird=bird('sit'), front=front(), door=door(), lock=lock(), key=key())
    fly = bird('fly')
    for k, v in layers.items():
        save(v, k)
    save(fly, 'bird-fly')
    if '--bg' in sys.argv or not os.path.exists(os.path.join(OUT, 'wall.webp')):
        wall_tile(); floor_tile(); floor_edge(); phone(); circle_loop()
    # preview: everything stacked on the wall/floor
    pv = Image.new('RGBA', (W, H), (211, 234, 250, 255))
    fl = Image.open(os.path.join(OUT, 'floor.webp')).convert('RGBA')
    for x in range(0, W, fl.width):
        for y in range(480, H, fl.height):
            pv.alpha_composite(fl, (x, y))
    for k in ('scene', 'bird', 'front', 'door', 'lock', 'key'):
        pv.alpha_composite(layers[k].image())
    pv.save('/tmp/claude-0/art/preview.png')
