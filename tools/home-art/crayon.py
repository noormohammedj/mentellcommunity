"""A tiny crayon / soft-pastel renderer for the home page art.

Every shape is drawn the way a crayon is used: a slightly wobbly outline and a fill made of
many hatch strokes, and the pigment only sticks to the tops of the paper grain, so the paper
shows through. Nothing here is traced or generated; each scene file places the shapes by hand.
"""
import math
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

RNG = np.random.default_rng(7)


def hexrgb(h):
    h = h.lstrip('#')
    return np.array([int(h[i:i + 2], 16) for i in (0, 2, 4)], dtype=np.float32) / 255.0


def periodic_noise(h, w, sigma, rng=RNG):
    """Gaussian-blurred white noise, blurred in Fourier space so it tiles seamlessly."""
    n = rng.random((h, w)).astype(np.float32)
    fy = np.fft.fftfreq(h)[:, None]
    fx = np.fft.fftfreq(w)[None, :]
    g = np.exp(-2 * (math.pi ** 2) * (sigma ** 2) * (fx ** 2 + fy ** 2))
    out = np.real(np.fft.ifft2(np.fft.fft2(n) * g)).astype(np.float32)
    out -= out.min()
    out /= max(out.max(), 1e-6)
    return out


def paper_grain(h, w, rng=RNG):
    """Paper tooth: fine speckle + a few fibres + soft mottling, 0..1, tiles seamlessly."""
    fine = periodic_noise(h, w, 0.7, rng)
    mid = periodic_noise(h, w, 2.2, rng)
    big = periodic_noise(h, w, 18, rng)
    g = 0.55 * fine + 0.3 * mid + 0.15 * big
    # fibres: short faint lines in all directions, drawn with wrap-around
    im = Image.new('L', (w, h), 0)
    d = ImageDraw.Draw(im)
    for _ in range(int(w * h / 900)):
        x, y = rng.random() * w, rng.random() * h
        a = rng.random() * math.pi
        L = rng.uniform(4, 14)
        v = int(rng.uniform(40, 110))
        for ox in (-w, 0, w):
            for oy in (-h, 0, h):
                d.line([(x + ox, y + oy), (x + ox + math.cos(a) * L, y + oy + math.sin(a) * L)], fill=v, width=1)
    fib = np.asarray(im, dtype=np.float32) / 255.0
    g = g - 0.35 * fib
    g -= g.min()
    g /= g.max()
    return g


def wobble(n, amp, rng=RNG, freqs=(1.3, 2.9, 6.1)):
    t = np.linspace(0, 1, n)
    out = np.zeros(n)
    for i, f in enumerate(freqs):
        out += math.sin(rng.random() * 6.28) * 0 + (amp / (i + 1)) * np.sin(2 * math.pi * f * t + rng.random() * 6.28)
    return out


def resample(pts, step=3.0):
    pts = np.asarray(pts, dtype=np.float64)
    seg = np.sqrt(((pts[1:] - pts[:-1]) ** 2).sum(1))
    total = seg.sum()
    if total < 1e-6:
        return pts
    n = max(int(total / step), 2)
    cum = np.concatenate([[0], np.cumsum(seg)])
    s = np.linspace(0, total, n)
    x = np.interp(s, cum, pts[:, 0])
    y = np.interp(s, cum, pts[:, 1])
    return np.stack([x, y], 1)


def jitter_path(pts, amp, rng=RNG, closed=False):
    p = resample(pts, 3.0)
    if len(p) < 3:
        return p
    d = np.gradient(p, axis=0)
    nrm = np.stack([-d[:, 1], d[:, 0]], 1)
    nrm /= np.maximum(np.linalg.norm(nrm, axis=1, keepdims=True), 1e-6)
    w = wobble(len(p), amp, rng)
    if closed:
        w = w - np.linspace(0, 1, len(p)) * (w[-1] - w[0])
    return p + nrm * w[:, None]


# ---------- shape helpers -----------------------------------------------------------
def ellipse(cx, cy, rx, ry, rot=0.0, a0=0.0, a1=2 * math.pi, n=120):
    t = np.linspace(a0, a1, n)
    x = rx * np.cos(t)
    y = ry * np.sin(t)
    c, s = math.cos(rot), math.sin(rot)
    return np.stack([cx + x * c - y * s, cy + x * s + y * c], 1)


def bezier(*ctrl, n=60):
    P = np.asarray(ctrl, dtype=np.float64)
    t = np.linspace(0, 1, n)[:, None, None]
    Q = np.repeat(P[None], n, 0)
    while Q.shape[1] > 1:
        Q = (1 - t) * Q[:, :-1] + t * Q[:, 1:]
    return Q[:, 0]


def path(*segs):
    out = []
    for s in segs:
        s = np.asarray(s)
        out.append(s if not out else s[1:])
    return np.concatenate(out, 0)


def rrect(x0, y0, x1, y1, r, n=16):
    pts = []
    for cx, cy, a in ((x1 - r, y0 + r, -90), (x1 - r, y1 - r, 0), (x0 + r, y1 - r, 90), (x0 + r, y0 + r, 180)):
        for k in range(n + 1):
            t = math.radians(a + 90 * k / n)
            pts.append((cx + r * math.cos(t), cy + r * math.sin(t)))
    pts.append(pts[0])
    return np.array(pts)


# ---------- the canvas --------------------------------------------------------------
class Canvas:
    def __init__(self, w, h, seed=7, grain=None):
        self.w, self.h = w, h
        self.rng = np.random.default_rng(seed)
        self.rgb = np.zeros((h, w, 3), np.float32)
        self.a = np.zeros((h, w), np.float32)
        self.grain = grain if grain is not None else paper_grain(h, w, self.rng)
        self.edge_noise = periodic_noise(h, w, 3.0, self.rng)

    # pigment sticks to the high points of the paper; pressure decides how deep it reaches
    def deposit(self, cov, col, pressure=0.85, box=None):
        col = hexrgb(col) if isinstance(col, str) else np.asarray(col, np.float32)
        if box is None:
            box = (0, 0, self.w, self.h)
        x0, y0, x1, y1 = box
        g = self.grain[y0:y1, x0:x1]
        tooth = np.clip((g + pressure - 0.62) * 3.2, 0, 1)
        A = np.clip(cov * tooth, 0, 1)
        rgb = self.rgb[y0:y1, x0:x1]
        a = self.a[y0:y1, x0:x1]
        out_a = A + a * (1 - A)
        safe = np.maximum(out_a, 1e-6)[..., None]
        self.rgb[y0:y1, x0:x1] = (col[None, None] * A[..., None] + rgb * (a * (1 - A))[..., None]) / safe
        self.a[y0:y1, x0:x1] = out_a

    def _box(self, pts, pad):
        x0 = int(max(0, math.floor(pts[:, 0].min() - pad)))
        y0 = int(max(0, math.floor(pts[:, 1].min() - pad)))
        x1 = int(min(self.w, math.ceil(pts[:, 0].max() + pad)))
        y1 = int(min(self.h, math.ceil(pts[:, 1].max() + pad)))
        return x0, y0, x1, y1

    def line(self, pts, col, width=4.0, pressure=0.85, jitter=1.2, passes=2, closed=False, taper=True):
        pts = np.asarray(pts, np.float64)
        box = self._box(pts, width * 3 + 8)
        x0, y0, x1, y1 = box
        if x1 <= x0 or y1 <= y0:
            return
        for p in range(passes):
            q = jitter_path(pts, jitter * (1 + 0.5 * p), self.rng, closed) - [x0, y0]
            im = Image.new('L', (x1 - x0, y1 - y0), 0)
            d = ImageDraw.Draw(im)
            n = len(q)
            for i in range(n - 1):
                f = 1.0
                if taper and not closed:
                    e = min(i, n - 2 - i) / max(n * 0.12, 1)
                    f = 0.55 + 0.45 * min(e, 1)
                wv = width * f * (0.85 + 0.3 * self.rng.random()) * (1 if p == 0 else 0.7)
                d.line([tuple(q[i]), tuple(q[i + 1])], fill=int(255 * (0.8 + 0.2 * self.rng.random())), width=max(1, int(round(wv))))
                if wv > 3:
                    r = wv / 2
                    d.ellipse([q[i][0] - r, q[i][1] - r, q[i][0] + r, q[i][1] + r], fill=230)
            im = im.filter(ImageFilter.GaussianBlur(0.7))
            cov = np.asarray(im, np.float32) / 255.0
            self.deposit(cov * (1.0 if p == 0 else 0.75), col, pressure - 0.08 * p, box)

    def fill(self, poly, col, angle=35, spacing=5.0, width=6.0, pressure=0.8, passes=2, base=0.45, rag=1.0, wob=1.5, clip=None):
        poly = np.asarray(poly, np.float64)
        poly = jitter_path(poly, wob, self.rng, closed=True)
        box = self._box(poly, 14)
        x0, y0, x1, y1 = box
        if x1 <= x0 or y1 <= y0:
            return
        W, H = x1 - x0, y1 - y0
        m = Image.new('L', (W, H), 0)
        ImageDraw.Draw(m).polygon([tuple(p) for p in (poly - [x0, y0])], fill=255)
        m = np.asarray(m.filter(ImageFilter.GaussianBlur(2.2)), np.float32) / 255.0
        en = self.edge_noise[y0:y1, x0:x1]
        m = np.clip((m - 0.5 + (en - 0.5) * 0.55 * rag) * 5 + 0.5, 0, 1)
        if clip is not None:
            cm = Image.new('L', (W, H), 0)
            ImageDraw.Draw(cm).polygon([tuple(p) for p in (np.asarray(clip, np.float64) - [x0, y0])], fill=255)
            m = m * (np.asarray(cm.filter(ImageFilter.GaussianBlur(1.0)), np.float32) / 255.0)
        hatch = Image.new('L', (W, H), 0)
        d = ImageDraw.Draw(hatch)
        R = math.hypot(W, H) / 2 + 10
        cx, cy = W / 2, H / 2
        for p in range(passes):
            ang = math.radians(angle + p * self.rng.uniform(18, 40) * (1 if p % 2 else -1))
            dx, dy = math.cos(ang), math.sin(ang)
            nx, ny = -dy, dx
            t = -R
            while t < R:
                c = (cx + nx * t, cy + ny * t)
                k = 7
                pts = []
                for j in range(k):
                    u = -R + 2 * R * j / (k - 1)
                    off = self.rng.normal(0, 0.9)
                    pts.append((c[0] + dx * u + nx * off, c[1] + dy * u + ny * off))
                wv = width * self.rng.uniform(0.6, 1.15)
                d.line(pts, fill=int(self.rng.uniform(150, 255)), width=max(1, int(round(wv))))
                t += spacing * self.rng.uniform(0.7, 1.35)
        hatch = np.asarray(hatch.filter(ImageFilter.GaussianBlur(0.8)), np.float32) / 255.0
        cov = np.maximum(hatch * 0.95, base) * m
        self.deposit(cov, col, pressure, box)

    def dots(self, pts, col, r=3.0, pressure=0.85):
        for (x, y) in pts:
            self.fill(ellipse(x, y, r, r * 0.9, n=24), col, spacing=2, width=3, pressure=pressure, base=0.8, rag=0.4, wob=0.3)

    def image(self):
        out = np.concatenate([self.rgb, self.a[..., None]], 2)
        return Image.fromarray(np.clip(out * 255 + 0.5, 0, 255).astype(np.uint8), 'RGBA')

    def save(self, fn, q=86, size=None):
        im = self.image()
        if size:
            im = im.resize(size, Image.LANCZOS)
        if fn.endswith('.webp'):
            im.save(fn, 'WEBP', quality=q, method=6)
        else:
            im.save(fn)
