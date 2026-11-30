import random, math, os
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'work', 'photos')
os.makedirs(OUT, exist_ok=True)
from PIL import Image, ImageDraw, ImageFilter
W, H = 1200, 800
def lerp(a, b, t): return tuple(int(a[i] + (b[i]-a[i]) * t) for i in range(3))
def grad(img, top, bottom, y0=0, y1=H):
    d = ImageDraw.Draw(img)
    for y in range(y0, y1):
        d.line([(0, y), (W, y)], fill=lerp(top, bottom, (y - y0) / max(1, y1 - y0)))
def ridge(d, base, amp, color, seed, rough=6):
    r = random.Random(seed)
    pts = [(0, H)]
    phase = [r.random() * 6 for _ in range(rough)]
    for x in range(0, W + 20, 20):
        y = base + sum(math.sin(x / (60 + i * 70) + phase[i]) * amp / (i + 1) for i in range(rough))
        pts.append((x, y))
    pts.append((W, H)); d.polygon(pts, fill=color)
def trees(d, y, color, seed, n=40, h=(40, 110)):
    r = random.Random(seed)
    for _ in range(n):
        x = r.randint(-20, W + 20); th = r.randint(*h); tw = th * 0.35
        d.polygon([(x, y - th), (x - tw, y + 5), (x + tw, y + 5)], fill=color)
SCENES = []
def scene(f): SCENES.append(f); return f
@scene
def sunset_lake(r):
    img = Image.new('RGB', (W, H)); top = r.choice([(40, 40, 90), (60, 30, 80)])
    grad(img, top, (250, 150, 80), 0, 470); grad(img, (230, 130, 80), (40, 40, 70), 470, H)
    d = ImageDraw.Draw(img); sx = r.randint(300, 900)
    d.ellipse([sx - 50, 380, sx + 50, 480], fill=(255, 220, 150))
    trees(d, 470, (25, 25, 40), r.random(), 60, (30, 90))
    for i in range(14): d.line([(sx - 60 + r.randint(-30, 30), 490 + i * 18), (sx + 60 + r.randint(-30, 30), 490 + i * 18)], fill=(250, 190, 120), width=3)
    return img
@scene
def mountains(r):
    img = Image.new('RGB', (W, H)); grad(img, (120, 170, 230), (220, 235, 250)); d = ImageDraw.Draw(img)
    ridge(d, 380, 140, (130, 145, 175), r.random(), 4); ridge(d, 500, 90, (80, 100, 130), r.random(), 5)
    ridge(d, 640, 50, (50, 90, 60), r.random(), 6); return img
@scene
def beach(r):
    img = Image.new('RGB', (W, H)); grad(img, (90, 170, 240), (200, 230, 250), 0, 380)
    grad(img, (30, 130, 180), (80, 190, 200), 380, 560); grad(img, (235, 215, 170), (220, 195, 150), 560, H)
    d = ImageDraw.Draw(img)
    for i in range(5): d.arc([-200 + i * 300, 540, 200 + i * 300, 600], 180, 360, fill=(250, 250, 250), width=4)
    for _ in range(4):
        x, y = r.randint(50, W - 50), r.randint(60, 220); d.ellipse([x, y, x + 140, y + 40], fill=(255, 255, 255)); d.ellipse([x + 40, y - 20, x + 110, y + 30], fill=(255, 255, 255))
    return img
@scene
def forest(r):
    img = Image.new('RGB', (W, H)); grad(img, (170, 210, 190), (90, 140, 100)); d = ImageDraw.Draw(img)
    trees(d, 520, (60, 110, 80), r.random(), 50, (100, 200)); trees(d, 650, (35, 80, 50), r.random(), 40, (150, 280))
    d.rectangle([0, 650, W, H], fill=(70, 100, 50)); trees(d, 820, (20, 50, 30), r.random(), 20, (250, 400)); return img
@scene
def meadow(r):
    img = Image.new('RGB', (W, H)); grad(img, (110, 180, 240), (210, 235, 250), 0, 420); grad(img, (120, 180, 70), (70, 130, 40), 420, H)
    d = ImageDraw.Draw(img); ridge(d, 430, 30, (100, 160, 70), r.random(), 3)
    cols = [(240, 80, 80), (250, 220, 70), (250, 250, 250), (200, 110, 220)]
    for _ in range(400):
        x, y = r.randint(0, W), r.randint(460, H); s = 2 + (y - 440) / 60; c = r.choice(cols); d.ellipse([x - s, y - s, x + s, y + s], fill=c)
    return img
@scene
def winter(r):
    img = Image.new('RGB', (W, H)); grad(img, (150, 180, 220), (235, 240, 250)); d = ImageDraw.Draw(img)
    ridge(d, 450, 60, (220, 230, 240), r.random(), 4); trees(d, 560, (60, 90, 90), r.random(), 30, (80, 180))
    d.rectangle([0, 560, W, H], fill=(245, 248, 252))
    for _ in range(300): x, y = r.randint(0, W), r.randint(0, H); d.ellipse([x, y, x + 4, y + 4], fill=(255, 255, 255))
    return img
@scene
def city(r):
    img = Image.new('RGB', (W, H)); grad(img, (20, 25, 60), (120, 70, 110)); d = ImageDraw.Draw(img); x = 0
    while x < W:
        bw, bh = r.randint(60, 140), r.randint(200, 550); c = r.randint(25, 50); d.rectangle([x, H - bh, x + bw, H], fill=(c, c, c + 15))
        for wy in range(H - bh + 15, H - 10, 26):
            for wx in range(x + 10, x + bw - 12, 22):
                if r.random() < 0.45: d.rectangle([wx, wy, wx + 10, wy + 14], fill=(250, 210, 120))
        x += bw + r.randint(2, 10)
    return img
@scene
def harbour(r):
    img = Image.new('RGB', (W, H)); grad(img, (250, 200, 160), (180, 200, 230), 0, 450); grad(img, (70, 110, 150), (30, 60, 100), 450, H)
    d = ImageDraw.Draw(img)
    for i in range(4):
        bx = 150 + i * 260 + r.randint(-40, 40); by = 470 + r.randint(0, 120); c = r.choice([(200, 50, 50), (240, 240, 240), (40, 90, 170), (230, 180, 40)])
        d.polygon([(bx, by), (bx + 160, by), (bx + 130, by + 40), (bx + 25, by + 40)], fill=c); d.line([(bx + 80, by), (bx + 80, by - 160)], fill=(60, 50, 40), width=5)
        d.polygon([(bx + 85, by - 150), (bx + 85, by - 10), (bx + 150, by - 10)], fill=(250, 245, 235))
    return img
order = [0, 1, 2, 3, 4, 5, 6, 7]
n = 0
for rep in range(5):
    for s in order:
        r = random.Random(rep * 100 + s)
        img = SCENES[s](r).filter(ImageFilter.GaussianBlur(1.2))
        img.save(os.path.join(OUT, f'{n:02d}.jpg'), quality=88); n += 1
print(n)
