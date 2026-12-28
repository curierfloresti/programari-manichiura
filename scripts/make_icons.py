"""Make the PWA icons (PNG) without external libraries."""
import struct, zlib, os

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "public", "icons")
os.makedirs(OUT, exist_ok=True)


def write_png(path, w, h, rgba):
    raw = b"".join(b"\x00" + bytes(rgba[y * w * 4:(y + 1) * w * 4]) for y in range(h))

    def chunk(tag, data):
        return struct.pack(">I", len(data)) + tag + data + struct.pack(">I", zlib.crc32(tag + data) & 0xFFFFFFFF)

    png = b"\x89PNG\r\n\x1a\n"
    png += chunk(b"IHDR", struct.pack(">IIBBBBB", w, h, 8, 6, 0, 0, 0))
    png += chunk(b"IDAT", zlib.compress(raw, 9))
    png += chunk(b"IEND", b"")
    with open(path, "wb") as f:
        f.write(png)


def lerp(a, b, t):
    return a + (b - a) * t


def clamp(v, lo=0.0, hi=1.0):
    return lo if v < lo else hi if v > hi else v


def rrect(x, y, x0, y0, x1, y1, r):
    if x < x0 or x > x1 or y < y0 or y > y1:
        return False
    cx = min(max(x, x0 + r), x1 - r)
    cy = min(max(y, y0 + r), y1 - r)
    return (x - cx) ** 2 + (y - cy) ** 2 <= r * r


def circle(x, y, cx, cy, r):
    return (x - cx) ** 2 + (y - cy) ** 2 <= r * r


ROSE = (180, 67, 108)
ROSE_LIGHT = (214, 98, 136)
WHITE = (255, 255, 255, 255)
PALE = (255, 236, 243, 255)
DOT = (214, 120, 150, 255)
DOT_HI = (180, 67, 108, 255)


def calendar(x, y):
    """White calendar with header band, two rings and a 3x3 dot grid. 0..1 coords."""
    bx0, bx1 = 0.2, 0.8
    by0, by1 = 0.27, 0.8
    # rings (above the body and overlapping the header)
    for rx in (0.34, 0.66):
        if rrect(x, y, rx - 0.03, by0 - 0.08, rx + 0.03, by0 + 0.1, 0.03):
            return PALE
    if not rrect(x, y, bx0, by0, bx1, by1, 0.085):
        return None
    if y < by0 + 0.135:
        return WHITE
    pad = 0.06
    ix0, ix1 = bx0 + pad, bx1 - pad
    iy0, iy1 = by0 + 0.135 + 0.075, by1 - pad
    step_x = (ix1 - ix0) / 3.0
    step_y = (iy1 - iy0) / 3.0
    for i in range(3):
        for j in range(3):
            cx = ix0 + step_x * (j + 0.5)
            cy = iy0 + step_y * (i + 0.5)
            if circle(x, y, cx, cy, 0.031):
                return DOT_HI if (i == 1 and j == 1) else DOT
    return WHITE


def rgb(t):
    return (int(lerp(ROSE[0], ROSE_LIGHT[0], t)), int(lerp(ROSE[1], ROSE_LIGHT[1], t)), int(lerp(ROSE[2], ROSE_LIGHT[2], t)))


def render(size, maskable=False):
    SS = 2
    buf = [0] * (size * size * 4)
    for py in range(size):
        for px in range(size):
            R = G = B = A = 0
            for sy in range(SS):
                for sx in range(SS):
                    u = (px + (sx + 0.5) / SS) / size
                    v = (py + (sy + 0.5) / SS) / size
                    col = None
                    if not maskable and not rrect(u, v, 0.0, 0.0, 1.0, 1.0, 0.22):
                        r, g, b, a = 0, 0, 0, 0
                    else:
                        t = clamp((u + v) / 2)
                        r, g, b = rgb(t)
                        if not maskable and circle(u, v, 0.25, 0.18, 0.36):
                            r, g, b = int(lerp(r, 255, 0.10)), int(lerp(g, 255, 0.10)), int(lerp(b, 255, 0.10))
                        col = calendar(u, v)
                        if col is not None:
                            r, g, b, _ = col
                        a = 255
                    R += r * a
                    G += g * a
                    B += b * a
                    A += a
            n = SS * SS
            i = (py * size + px) * 4
            if A > 0:
                buf[i] = int(R / A)
                buf[i + 1] = int(G / A)
                buf[i + 2] = int(B / A)
                buf[i + 3] = int(A / n)
    return buf


for size, mask, name in [
    (512, False, "icon-512.png"),
    (512, True, "maskable-512.png"),
    (192, False, "icon-192.png"),
    (180, False, "apple-touch-icon.png"),
]:
    write_png(os.path.join(OUT, name), size, size, render(size, mask))
    print("wrote", name)
