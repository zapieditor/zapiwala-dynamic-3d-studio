#!/usr/bin/env python3
"""
Zapiwala Dynamic 3D Studio — Pure-Python Mobile/Cloud 3D Toon Renderer
Runs on ANY CPU (Claude Mobile Linux container, PC, or Mac) using ONLY numpy, Pillow, and ffmpeg.
Zero Chrome, zero GPU, zero C compiler required.

Modes:
  python3 mobile_3d_renderer.py --scene scene.json --mode cast   --out work/cast_sheet.png
  python3 mobile_3d_renderer.py --scene scene.json --mode sheet  --out work/shot_sheet.png
  python3 mobile_3d_renderer.py --scene scene.json --mode render --audio work/master_audio.m4a --out output.mp4
"""

import argparse
import json
import math
import os
import subprocess
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFont

# ---------------------------------------------------------------------------
# Color & Math Helpers
# ---------------------------------------------------------------------------

def hex_rgb(h):
    if isinstance(h, (tuple, list)):
        return tuple(int(c) for c in h[:3])
    h = str(h).lstrip("#")
    return (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16))


def shade_rgb(rgb, factor):
    return tuple(max(0, min(255, int(c * factor))) for c in rgb)


def blend_rgb(a, b, t):
    t = max(0.0, min(1.0, float(t)))
    return tuple(int(a[i] * (1.0 - t) + b[i] * t) for i in range(3))


def lerp(a, b, t):
    return a + (b - a) * t


def norm(v):
    v = np.asarray(v, dtype=np.float64)
    n = np.linalg.norm(v)
    return v / n if n > 1e-9 else v


def load_font(size):
    candidates = [
        "/System/Library/Fonts/Supplemental/Arial Bold.ttf",
        "/System/Library/Fonts/Helvetica.ttc",
        "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
        "/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf",
        "/usr/share/fonts/truetype/freefont/FreeSansBold.ttf",
    ]
    for p in candidates:
        if os.path.exists(p):
            try:
                return ImageFont.truetype(p, int(size))
            except Exception:
                pass
    return ImageFont.load_default()


# ---------------------------------------------------------------------------
# 3D Perspective Camera & Painter's-Algorithm Toon Renderer
# ---------------------------------------------------------------------------

class Camera3D:
    def __init__(self, eye, target, w, h, fov_deg=50.0, roll_deg=0.0):
        self.eye = np.asarray(eye, dtype=np.float64)
        self.target = np.asarray(target, dtype=np.float64)
        self.w = w
        self.h = h
        self.f = (h * 0.5) / math.tan(math.radians(fov_deg * 0.5))
        fwd = norm(self.target - self.eye)
        world_up = np.array([0.0, 1.0, 0.0])
        if abs(np.dot(fwd, world_up)) > 0.98:
            world_up = np.array([0.0, 0.0, 1.0])
        right = norm(np.cross(fwd, world_up))
        up = np.cross(right, fwd)
        if abs(roll_deg) > 1e-3:
            r = math.radians(roll_deg)
            cr, sr = math.cos(r), math.sin(r)
            right, up = right * cr + up * sr, -right * sr + up * cr
        self.fwd, self.right, self.up = fwd, right, up

    def project(self, pt):
        v = np.asarray(pt, dtype=np.float64) - self.eye
        z = float(np.dot(v, self.fwd))
        if z <= 0.12:
            return None
        x = float(np.dot(v, self.right))
        y = float(np.dot(v, self.up))
        sx = self.w * 0.5 + (x * self.f) / z
        sy = self.h * 0.5 - (y * self.f) / z
        return (sx, sy, z)

    def radius_px(self, r_world, z):
        return max(1.0, (r_world * self.f) / max(0.2, z))


class ToonCanvas:
    """Collects 3D polygons & discs, sorts back-to-front, renders cel-shaded with ink outlines."""
    def __init__(self, cam, light_dir=(0.45, 0.80, 0.40), ink_color=(18, 16, 28)):
        self.cam = cam
        self.light = norm(light_dir)
        self.ink = ink_color
        self.items = []  # (depth, draw_fn)

    def add_quad(self, pts, color, outline=True, emissive=False, alpha_fade=1.0):
        proj = [self.cam.project(p) for p in pts]
        if any(p is None for p in proj):
            return
        z = sum(p[2] for p in proj) / len(proj)
        # Compute cel-shaded lighting
        p0, p1, p2 = [np.asarray(p, dtype=np.float64) for p in pts[:3]]
        n = norm(np.cross(p1 - p0, p2 - p0))
        if emissive:
            col = hex_rgb(color)
        else:
            ndotl = abs(float(np.dot(n, self.light)))
            band = 1.08 if ndotl > 0.62 else (0.86 if ndotl > 0.28 else 0.64)
            col = shade_rgb(hex_rgb(color), band * alpha_fade)
        xy = [(p[0], p[1]) for p in proj]
        ink = self.ink if outline else None
        lw = max(1, int(self.cam.h / 420))
        self.items.append((z, lambda d, xy=xy, col=col, ink=ink, lw=lw: d.polygon(xy, fill=col, outline=ink, width=lw if ink else 0)))

    def add_box(self, center, size, color, yaw=0.0, outline=True, emissive=False, face_colors=None):
        cx, cy, cz = center
        hx, hy, hz = size[0] * 0.5, size[1] * 0.5, size[2] * 0.5
        c, s = math.cos(yaw), math.sin(yaw)
        local = [
            (-hx, -hy, -hz), (hx, -hy, -hz), (hx, hy, -hz), (-hx, hy, -hz),
            (-hx, -hy, hz), (hx, -hy, hz), (hx, hy, hz), (-hx, hy, hz),
        ]
        verts = [(cx + x * c + z * s, cy + y, cz - x * s + z * c) for (x, y, z) in local]
        faces = [
            ("back", [0, 1, 2, 3]),
            ("front", [4, 5, 6, 7]),
            ("left", [0, 4, 7, 3]),
            ("right", [1, 5, 6, 2]),
            ("top", [3, 2, 6, 7]),
            ("bottom", [0, 1, 5, 4]),
        ]
        fc = face_colors or {}
        for name, idxs in faces:
            self.add_quad([verts[i] for i in idxs], fc.get(name, color), outline=outline, emissive=emissive)

    def add_sphere(self, center, radius, color, outline=True, emissive=False):
        p = self.cam.project(center)
        if p is None:
            return
        sx, sy, z = p
        r = self.cam.radius_px(radius, z)
        base = hex_rgb(color)
        hi = shade_rgb(base, 1.18) if not emissive else base
        lo = shade_rgb(base, 0.72) if not emissive else base
        ink = self.ink if outline else None
        lw = max(1, int(self.cam.h / 380))

        def draw(d, sx=sx, sy=sy, r=r, base=base, hi=hi, lo=lo, ink=ink, lw=lw, em=emissive):
            d.ellipse((sx - r, sy - r, sx + r, sy + r), fill=lo, outline=ink, width=lw if ink else 0)
            if not em and r > 4:
                d.ellipse((sx - r * 0.85, sy - r * 0.90, sx + r * 0.70, sy + r * 0.65), fill=base)
                d.ellipse((sx - r * 0.55, sy - r * 0.65, sx + r * 0.15, sy - r * 0.05), fill=hi)

        self.items.append((z, draw))

    def add_capsule(self, p0, p1, radius, color, outline=True):
        a = self.cam.project(p0)
        b = self.cam.project(p1)
        if a is None or b is None:
            return
        z = (a[2] + b[2]) * 0.5
        r = max(2.0, self.cam.radius_px(radius, z))
        col = hex_rgb(color)
        ink = self.ink if outline else None
        lw_in = max(2, int(r * 2))
        lw_out = lw_in + max(2, int(self.cam.h / 240))

        def draw(d, a=a, b=b, r=r, col=col, ink=ink, lw_in=lw_in, lw_out=lw_out):
            if ink:
                d.line((a[0], a[1], b[0], b[1]), fill=ink, width=lw_out)
                ro = lw_out * 0.5
                d.ellipse((a[0] - ro, a[1] - ro, a[0] + ro, a[1] + ro), fill=ink)
                d.ellipse((b[0] - ro, b[1] - ro, b[0] + ro, b[1] + ro), fill=ink)
            d.line((a[0], a[1], b[0], b[1]), fill=col, width=lw_in)
            d.ellipse((a[0] - r, a[1] - r, a[0] + r, a[1] + r), fill=col)
            d.ellipse((b[0] - r, b[1] - r, b[0] + r, b[1] + r), fill=col)

        self.items.append((z, draw))

    def add_glow(self, center, radius, color, rings=4):
        p = self.cam.project(center)
        if p is None:
            return
        sx, sy, z = p
        r = self.cam.radius_px(radius, z)
        col = hex_rgb(color)

        def draw(d, sx=sx, sy=sy, r=r, col=col, rings=rings):
            for i in range(rings, 0, -1):
                rr = r * (i / rings)
                c = shade_rgb(col, 0.35 + 0.65 * (1.0 - (i - 1) / rings))
                d.ellipse((sx - rr, sy - rr, sx + rr, sy + rr), fill=c)

        self.items.append((z + 0.05, draw))

    def render(self, draw):
        self.items.sort(key=lambda it: it[0], reverse=True)
        for _, fn in self.items:
            fn(draw)


# ---------------------------------------------------------------------------
# Procedural 3D Toon Characters (with Moods, Actions & Lip-Sync)
# ---------------------------------------------------------------------------

def draw_character(tc, spec, state, t, mouth_open=0.0):
    x, y, z = state.get("pos", [0.0, 0.0, 0.0])
    yaw = math.radians(state.get("face", 0.0))
    act = state.get("act", "idle")
    mood = state.get("mood", "normal")
    hold = state.get("hold")

    h = float(spec.get("height", 1.65))
    s = h / 1.65
    skin = spec.get("skin", "#e6a06b")
    c1 = spec.get("c1", "#2a5fd0")
    c2 = spec.get("c2", "#1f2a4d")
    hair = spec.get("hair_color", "#1b1210")
    hair_style = spec.get("hair_style", "short")
    gender = spec.get("gender", "m")

    # Subtle breathing + walk bob
    bob = 0.012 * math.sin(t * 3.0 + x * 2.0)
    if act in ("walk", "run"):
        bob += 0.04 * abs(math.sin(t * (9.0 if act == "run" else 5.5)))

    cyaw, syaw = math.cos(yaw), math.sin(yaw)

    def W(lx, ly, lz):
        return (x + lx * cyaw + lz * syaw, y + ly * s + bob, z - lx * syaw + lz * cyaw)

    # Shadow ellipse on ground
    tc.add_quad(
        [(x - 0.30 * s, y + 0.01, z - 0.22 * s), (x + 0.30 * s, y + 0.01, z - 0.22 * s),
         (x + 0.30 * s, y + 0.01, z + 0.22 * s), (x - 0.30 * s, y + 0.01, z + 0.22 * s)],
        "#12131c", outline=False, emissive=True
    )

    # Legs
    stride = 0.16 * math.sin(t * 7.0) if act in ("walk", "run") else 0.0
    tc.add_capsule(W(-0.11, 0.72, 0.0), W(-0.11, 0.06, stride), 0.075 * s, c2)
    tc.add_capsule(W(0.11, 0.72, 0.0), W(0.11, 0.06, -stride), 0.075 * s, c2)
    # Shoes
    tc.add_sphere(W(-0.11, 0.05, stride + 0.05), 0.075 * s, "#23232b")
    tc.add_sphere(W(0.11, 0.05, -stride + 0.05), 0.075 * s, "#23232b")

    # Torso
    tc.add_box(W(0.0, 1.02, 0.0), (0.38 * s, 0.56 * s, 0.22 * s), c1, yaw=yaw)
    if spec.get("wear") == "saree":
        tc.add_capsule(W(-0.17, 1.28, 0.11), W(0.17, 0.78, 0.11), 0.055 * s, spec.get("c3", "#f0b429"))

    # Arms + Hands based on action
    sh_l, sh_r = W(-0.24, 1.22, 0.0), W(0.24, 1.22, 0.0)
    if act == "panic":
        el_l, ha_l = W(-0.34, 1.38, 0.14), W(-0.22, 1.52, 0.24)
        el_r, ha_r = W(0.34, 1.38, 0.14), W(0.22, 1.52, 0.24)
    elif act == "point":
        el_l, ha_l = W(-0.28, 0.96, 0.04), W(-0.24, 0.80, 0.08)
        el_r, ha_r = W(0.30, 1.20, 0.24), W(0.26, 1.26, 0.52)
    elif act == "stop":
        el_l, ha_l = W(-0.30, 1.18, 0.24), W(-0.24, 1.26, 0.45)
        el_r, ha_r = W(0.30, 1.18, 0.24), W(0.24, 1.26, 0.45)
    elif act == "phone":
        el_l, ha_l = W(-0.28, 0.96, 0.04), W(-0.22, 0.80, 0.10)
        el_r, ha_r = W(0.32, 1.08, 0.16), W(0.20, 1.38, 0.18)
    elif act == "talk":
        g = 0.08 * math.sin(t * 6.5)
        el_l, ha_l = W(-0.30, 1.00, 0.12), W(-0.20, 1.04 + g, 0.28)
        el_r, ha_r = W(0.30, 1.00, 0.12), W(0.20, 1.08 - g, 0.28)
    else:
        el_l, ha_l = W(-0.28, 0.96, 0.03), W(-0.25, 0.76, 0.06)
        el_r, ha_r = W(0.28, 0.96, 0.03), W(0.25, 0.76, 0.06)

    tc.add_capsule(sh_l, el_l, 0.055 * s, c1)
    tc.add_capsule(el_l, ha_l, 0.048 * s, skin)
    tc.add_capsule(sh_r, el_r, 0.055 * s, c1)
    tc.add_capsule(el_r, ha_r, 0.048 * s, skin)

    # Optional Held Prop
    if hold == "phone":
        tc.add_box(ha_r, (0.08 * s, 0.15 * s, 0.02 * s), "#1e293b", yaw=yaw, face_colors={"front": "#93c5fd"})
    elif hold == "torch":
        tc.add_capsule(ha_r, W(0.26, 1.24, 0.60), 0.03 * s, "#94a3b8")
        tc.add_glow(W(0.26, 1.24, 0.66), 0.18 * s, "#fef08a", rings=3)

    # Neck & Big Expressive Toon Head
    head_c = W(0.0, 1.50, 0.0)
    tc.add_capsule(W(0.0, 1.28, 0.0), W(0.0, 1.40, 0.0), 0.055 * s, skin)
    tc.add_sphere(head_c, 0.21 * s, skin)

    # Hair
    if hair_style != "bald":
        tc.add_sphere(W(0.0, 1.58, -0.04), 0.20 * s, hair)
    if hair_style == "bun":
        tc.add_sphere(W(0.0, 1.62, -0.22), 0.10 * s, hair)
    elif hair_style == "long":
        tc.add_box(W(0.0, 1.40, -0.15), (0.34 * s, 0.36 * s, 0.12 * s), hair, yaw=yaw)
    elif hair_style == "cap":
        tc.add_sphere(W(0.0, 1.60, 0.0), 0.20 * s, spec.get("c3", "#1e3a8a"))
        tc.add_box(W(0.0, 1.60, 0.18), (0.28 * s, 0.04 * s, 0.18 * s), spec.get("c3", "#1e3a8a"), yaw=yaw)

    # Face Features (project onto front of head if facing camera)
    fwd_char = np.array([syaw, 0.0, cyaw])
    to_cam = norm(tc.cam.eye - np.asarray(head_c))
    if float(np.dot(fwd_char, to_cam)) > -0.15:
        hp = tc.cam.project(head_c)
        if hp is not None:
            r_px = tc.cam.radius_px(0.21 * s, hp[2])
            blink = (t % 3.7) > 3.55
            p_el = tc.cam.project(W(-0.075, 1.52, 0.18))
            p_er = tc.cam.project(W(0.075, 1.52, 0.18))
            p_mo = tc.cam.project(W(0.0, 1.40, 0.19))

            def draw_face(d, p_el=p_el, p_er=p_er, p_mo=p_mo, r_px=r_px, blink=blink, mood=mood, mouth_open=mouth_open, gender=gender, skin=skin):
                er = max(3.0, r_px * 0.20)
                for ep in (p_el, p_er):
                    if ep is None:
                        continue
                    ex, ey = ep[0], ep[1]
                    if blink:
                        d.line((ex - er, ey, ex + er, ey), fill=(20, 16, 22), width=max(2, int(er * 0.35)))
                    else:
                        ew = er * (1.25 if mood in ("fear", "shock") else 1.0)
                        d.ellipse((ex - ew, ey - ew, ex + ew, ey + ew), fill=(255, 255, 255), outline=(18, 16, 26), width=max(1, int(r_px * 0.05)))
                        pr = ew * (0.42 if mood in ("fear", "shock") else 0.54)
                        d.ellipse((ex - pr, ey - pr, ex + pr, ey + pr), fill=(26, 20, 22))
                        d.ellipse((ex - pr * 0.5, ey - pr * 0.6, ex, ey - pr * 0.1), fill=(255, 255, 255))
                    # Eyebrow
                    by = ey - er * (1.55 if mood in ("fear", "shock") else 1.25)
                    tilt = er * 0.45 if mood == "angry" else (-er * 0.35 if mood in ("fear", "worry") else 0.0)
                    sd = -1 if ep is p_el else 1
                    d.line((ex - er, by - tilt * sd, ex + er, by + tilt * sd), fill=(24, 18, 16), width=max(2, int(er * 0.35)))
                if p_mo is not None:
                    mx, my = p_mo[0], p_mo[1]
                    mw = max(4.0, r_px * (0.28 + 0.10 * mouth_open))
                    mh = max(2.0, r_px * (0.06 + 0.24 * mouth_open + (0.12 if mood == "shock" else 0.0)))
                    if mouth_open > 0.12 or mood == "shock":
                        d.ellipse((mx - mw, my - mh, mx + mw, my + mh), fill=(115, 28, 38), outline=(22, 16, 20), width=max(1, int(r_px * 0.05)))
                        d.rectangle((mx - mw * 0.55, my - mh * 0.8, mx + mw * 0.55, my - mh * 0.25), fill=(250, 248, 242))
                    else:
                        d.arc((mx - mw, my - mw * 0.5, mx + mw, my + mw * 0.5), 15, 165, fill=(40, 20, 24), width=max(2, int(r_px * 0.07)))

            tc.items.append((hp[2] - 0.25, draw_face))


# ---------------------------------------------------------------------------
# Procedural 3D Environment Presets (Dynamic Country & Location Settings)
# ---------------------------------------------------------------------------

def draw_sky_gradient(img, top_hex, horizon_hex, stars=False):
    w, h = img.size
    top = np.array(hex_rgb(top_hex), dtype=np.float32)
    bot = np.array(hex_rgb(horizon_hex), dtype=np.float32)
    t = np.linspace(0.0, 1.0, h, dtype=np.float32)[:, None]
    grad = (top * (1.0 - t) + bot * t).astype(np.uint8)
    arr = np.broadcast_to(grad[:, None, :], (h, w, 3)).copy()
    if stars:
        rng = np.random.default_rng(7)
        sx = rng.integers(0, w, 75)
        sy = rng.integers(0, int(h * 0.55), 75)
        arr[sy, sx] = [245, 248, 255]
    img.paste(Image.fromarray(arr))


def build_environment(tc, env_name, tod, t):
    if env_name == "kitchen":
        # Floor + Back Wall + Left Wall + Counter + Stove + Gas Cylinder
        tc.add_quad([(-3.2, 0, -2.6), (3.2, 0, -2.6), (3.2, 0, 3.2), (-3.2, 0, 3.2)], "#4b5563")
        tc.add_quad([(-3.2, 0, -2.6), (3.2, 0, -2.6), (3.2, 3.2, -2.6), (-3.2, 3.2, -2.6)], "#7ea8a2")
        tc.add_quad([(-3.2, 0, -2.6), (-3.2, 0, 3.2), (-3.2, 3.2, 3.2), (-3.2, 3.2, -2.6)], "#68918b")
        tc.add_box((0.0, 0.45, -2.1), (4.6, 0.90, 0.95), "#cbd5e1", face_colors={"top": "#334155"})
        tc.add_box((0.0, 0.96, -2.0), (0.95, 0.12, 0.55), "#1e293b")
        tc.add_glow((0.0, 1.06, -2.0), 0.14 + 0.02 * math.sin(t * 14), "#38bdf8", rings=3)
        # Red Gas Cylinder
        tc.add_box((1.55, 0.36, -1.9), (0.42, 0.72, 0.42), "#dc2626")
        tc.add_box((-1.6, 1.75, -2.55), (0.45, 0.25, 0.06), "#f8fafc", face_colors={"front": "#facc15"})
        # Subtle rising gas mist orbs
        for i in range(5):
            gy = 0.75 + ((t * 0.45 + i * 0.22) % 1.1)
            tc.add_glow((1.45 + 0.12 * math.sin(t * 2 + i), gy, -1.85), 0.16, "#94a3b8", rings=2)
    elif env_name == "highway":
        tc.add_quad([(-14, 0, -40), (14, 0, -40), (14, 0, 8), (-14, 0, 8)], "#1f2937")
        tc.add_quad([(-3.5, 0.02, -40), (3.5, 0.02, -40), (3.5, 0.02, 8), (-3.5, 0.02, 8)], "#334155")
        shift = (t * 8.0) % 4.0
        for d in range(-36, 8, 4):
            zz = d + shift
            tc.add_quad([(-0.12, 0.04, zz), (0.12, 0.04, zz), (0.12, 0.04, zz + 1.8), (-0.12, 0.04, zz + 1.8)], "#facc15", outline=False, emissive=True)
        for sd in (-4.4, 4.4):
            for d in (-28, -18, -8, 2):
                tc.add_capsule((sd, 0, d), (sd, 4.2, d), 0.08, "#475569")
                tc.add_glow((sd * 0.9, 4.1, d), 0.42, "#fde68a", rings=3)
    elif env_name == "city":
        tc.add_quad([(-6, 0, -14), (6, 0, -14), (6, 0, 6), (-6, 0, 6)], "#374151")
        tc.add_box((-3.8, 3.0, -7.0), (2.8, 6.0, 3.5), "#1e293b")
        tc.add_box((3.8, 3.5, -7.5), (2.8, 7.0, 3.5), "#1e293b")
        for wy in (1.4, 2.8, 4.2):
            tc.add_box((-2.35, wy, -6.5), (0.1, 0.65, 0.8), "#fde047", emissive=True)
            tc.add_box((2.35, wy, -6.8), (0.1, 0.65, 0.8), "#38bdf8", emissive=True)
        tc.add_glow((0.0, 3.6, -4.5), 0.45, "#facc15", rings=3)
    else:  # "village" default
        tc.add_quad([(-10, 0, -18), (10, 0, -18), (10, 0, 8), (-10, 0, 8)], "#5c4a38" if tod != "night" else "#2f2a29")
        # Rural houses on left & right
        tc.add_box((-4.0, 1.4, -6.5), (3.2, 2.8, 3.8), "#c89f74" if tod != "night" else "#5b4a42")
        tc.add_box((4.2, 1.5, -7.2), (3.4, 3.0, 3.8), "#b98967" if tod != "night" else "#4e4347")
        # Warm glowing windows
        tc.add_box((-2.35, 1.5, -5.8), (0.08, 0.7, 0.7), "#fbbf24", emissive=True)
        tc.add_box((2.45, 1.6, -6.4), (0.08, 0.7, 0.7), "#fbbf24", emissive=True)
        # Streetlamp with warm halo
        tc.add_capsule((-2.0, 0, -2.8), (-2.0, 3.6, -2.8), 0.07, "#475569")
        tc.add_glow((-1.7, 3.5, -2.8), 0.42, "#fde68a", rings=3)
        # Trees
        for tx, tz in ((-3.0, -10.5), (3.2, -11.0), (0.2, -13.0)):
            tc.add_capsule((tx, 0, tz), (tx, 2.0, tz), 0.16, "#5c3a21")
            tc.add_sphere((tx, 2.9, tz), 1.1, "#1e4d3b" if tod == "night" else "#2f7d44")


# ---------------------------------------------------------------------------
# Crisp Broadcast HUD & Word-Synced Captions
# ---------------------------------------------------------------------------

def draw_rounded_panel(draw, box, fill, outline=None, radius=18, width=3):
    draw.rounded_rectangle(box, radius=radius, fill=fill, outline=outline, width=width)


def fit_font(draw, text, max_w, base_size):
    size = int(base_size)
    while size > 14:
        f = load_font(size)
        bb = draw.textbbox((0, 0), text, font=f)
        if (bb[2] - bb[0]) <= max_w:
            return f
        size -= 2
    return load_font(14)


def draw_hud(img, scene, t, timeline):
    draw = ImageDraw.Draw(img, "RGBA")
    w, h = img.size
    scale = min(w, h) / 720.0

    # 1. Active HUD cards
    for card in scene.get("hud", []):
        if not (card["t0"] <= t <= card["t1"]):
            continue
        kind = card["kind"]
        if kind == "hook":
            top_txt = card.get("top", "")
            bot_txt = card.get("bottom", "")
            max_tw = int(w * 0.78)
            f_top = fit_font(draw, top_txt, max_tw, 36 * scale)
            f_bot = fit_font(draw, bot_txt, max_tw, 46 * scale)
            y0 = int(h * 0.08)
            box_h = int(148 * scale)
            draw_rounded_panel(draw, (int(w * 0.06), y0, int(w * 0.94), y0 + box_h), (10, 14, 26, 230), (250, 204, 21, 255), radius=int(20 * scale), width=max(2, int(4 * scale)))
            draw.text((w * 0.5, y0 + int(box_h * 0.32)), top_txt, font=f_top, fill=(255, 255, 255, 255), anchor="mm")
            draw.text((w * 0.5, y0 + int(box_h * 0.72)), bot_txt, font=f_bot, fill=(250, 204, 21, 255), anchor="mm")
        elif kind == "meter":
            pct = float(card.get("value", 0.5))
            if "value_end" in card:
                u = (t - card["t0"]) / max(0.01, card["t1"] - card["t0"])
                pct = lerp(pct, float(card["value_end"]), u)
            f_lbl = load_font(int(28 * scale))
            bx0, by0 = int(w * 0.56), int(h * 0.05)
            bx1, by1 = int(w * 0.94), by0 + int(92 * scale)
            draw_rounded_panel(draw, (bx0, by0, bx1, by1), (12, 16, 28, 220), (239, 68, 68, 255) if pct > 0.7 else (250, 204, 21, 255), radius=int(16 * scale), width=max(2, int(3 * scale)))
            draw.text((bx0 + int(18 * scale), by0 + int(24 * scale)), f"{card.get('label', 'DANGER')}: {int(pct * 100)}%", font=f_lbl, fill=(255, 255, 255, 255), anchor="lm")
            bar_x0, bar_y0 = bx0 + int(18 * scale), by0 + int(54 * scale)
            bar_x1, bar_y1 = bx1 - int(18 * scale), by0 + int(74 * scale)
            draw.rounded_rectangle((bar_x0, bar_y0, bar_x1, bar_y1), radius=int(8 * scale), fill=(51, 65, 85, 255))
            fill_x = bar_x0 + int((bar_x1 - bar_x0) * max(0.05, min(1.0, pct)))
            bar_col = (239, 68, 68, 255) if pct > 0.7 else (250, 204, 21, 255)
            draw.rounded_rectangle((bar_x0, bar_y0, fill_x, bar_y1), radius=int(8 * scale), fill=bar_col)

    # 2. Word-Synced Captions (Lower Third — Never covers faces)
    if timeline and scene.get("captions", True):
        active_line = None
        for ln in timeline.get("lines", []):
            if ln["start"] <= t <= ln["end"] + 0.12:
                active_line = ln
                break
        if active_line:
            words = active_line.get("words", [])
            f_cap = load_font(int(48 * scale))
            # Show up to 5 words centered around current spoken word
            cur_idx = 0
            for idx, (_, ws, we) in enumerate(words):
                if t >= ws:
                    cur_idx = idx
            chunk_start = (cur_idx // 4) * 4
            chunk = words[chunk_start : chunk_start + 4]
            if chunk:
                cy = int(h * 0.84)
                full_str = " ".join(c[0] for c in chunk)
                bbox = draw.textbbox((0, 0), full_str, font=f_cap)
                tw = bbox[2] - bbox[0]
                cx = (w - tw) * 0.5
                for idx_c, (wtxt, ws, we) in enumerate(chunk):
                    is_now = (chunk_start + idx_c) == cur_idx
                    fill = (250, 204, 21, 255) if is_now else (255, 255, 255, 255)
                    # Crisp stroke
                    sw = max(2, int(5 * scale))
                    draw.text((cx, cy), wtxt, font=f_cap, fill=fill, stroke_width=sw, stroke_fill=(8, 10, 18, 255))
                    wb = draw.textbbox((0, 0), wtxt + " ", font=f_cap)
                    cx += wb[2] - wb[0]


# ---------------------------------------------------------------------------
# Frame Render & Modes (cast / sheet / render)
# ---------------------------------------------------------------------------

def render_frame(scene, shot, t, w, h, timeline=None, amp_env=None, show_hud=True):
    tod = shot.get("tod", scene.get("tod", "night"))
    sky_map = {
        "night": ("#070b24", "#1b2b5e", True),
        "dusk": ("#2e295e", "#e08452", False),
        "day": ("#3b82f6", "#cfe8ff", False),
    }
    top_c, hor_c, stars = sky_map.get(tod, sky_map["night"])
    img = Image.new("RGB", (w, h), hex_rgb(top_c))
    draw_sky_gradient(img, top_c, hor_c, stars=stars)

    u = (t - shot["t0"]) / max(0.01, shot["t1"] - shot["t0"])
    u = max(0.0, min(1.0, u))
    eye0 = np.array(shot.get("eye", [0.0, 1.55, 3.6]), dtype=np.float64)
    eye1 = np.array(shot.get("eye_end", eye0), dtype=np.float64)
    at0 = np.array(shot.get("at", [0.0, 1.35, 0.0]), dtype=np.float64)
    at1 = np.array(shot.get("at_end", at0), dtype=np.float64)
    eye = lerp(eye0, eye1, u)
    at = lerp(at0, at1, u)

    # Subtle handheld shake
    shake = float(shot.get("hand", 0.02))
    if shake > 0:
        eye = eye + np.array([math.sin(t * 4.3) * shake, math.cos(t * 5.1) * shake * 0.7, 0.0])

    cam = Camera3D(eye, at, w, h, fov_deg=float(shot.get("fov", 48.0)))
    tc = ToonCanvas(cam)
    build_environment(tc, shot.get("env", scene.get("env", "village")), tod, t)

    # Determine active speaker for lip-sync
    speaker = None
    if timeline:
        for ln in timeline.get("lines", []):
            if ln["start"] <= t <= ln["end"]:
                speaker = ln["who"]
                break
    mouth_amp = 0.0
    if amp_env is not None and len(amp_env):
        idx = min(len(amp_env) - 1, max(0, int(t * 30)))
        mouth_amp = float(amp_env[idx])

    cast = scene.get("cast", {})
    for name, st in shot.get("chars", {}).items():
        if name not in cast:
            continue
        mo = mouth_amp if (speaker == name or st.get("act") == "talk") else 0.0
        draw_character(tc, cast[name], st, t, mouth_open=mo)

    draw = ImageDraw.Draw(img)
    tc.render(draw)
    if show_hud:
        draw_hud(img, scene, t, timeline)
    return img


def load_amp_envelope(audio_path, fps=30):
    if not audio_path or not os.path.exists(audio_path):
        return None
    res = subprocess.run(
        ["ffmpeg", "-v", "error", "-i", str(audio_path), "-ac", "1", "-ar", "16000", "-f", "f32le", "-"],
        capture_output=True,
    )
    if res.returncode != 0 or not res.stdout:
        return None
    wav = np.frombuffer(res.stdout, dtype=np.float32)
    hop = max(1, 16000 // fps)
    n = len(wav) // hop
    rms = np.sqrt((wav[: n * hop].reshape(n, hop) ** 2).mean(axis=1) + 1e-12)
    peak = max(0.05, float(np.percentile(rms, 95)))
    return np.clip(rms / peak, 0.0, 1.0)


def main():
    p = argparse.ArgumentParser()
    p.add_argument("--scene", required=True)
    p.add_argument("--timeline", help="Optional voice_timeline.json")
    p.add_argument("--audio", help="Optional master_audio.m4a for muxing & lip-sync")
    p.add_argument("--mode", choices=["cast", "cast4", "sheet", "render"], default="render")
    p.add_argument("--out", required=True)
    p.add_argument("--fps", type=int, default=30)
    p.add_argument("--fast", action="store_true", help="Render at 720p for ultra-fast mobile turnaround")
    args = p.parse_args()

    scene = json.loads(Path(args.scene).read_text(encoding="utf-8"))
    timeline = json.loads(Path(args.timeline).read_text(encoding="utf-8")) if args.timeline and os.path.exists(args.timeline) else None
    ratio = scene.get("ratio", "9:16")
    if ratio == "16:9":
        W, H = (1280, 720) if args.fast else (1920, 1080)
    elif ratio == "1:1":
        W, H = (720, 720) if args.fast else (1080, 1080)
    else:
        W, H = (720, 1280) if args.fast else (1080, 1920)

    out_path = Path(args.out)
    out_path.parent.mkdir(parents=True, exist_ok=True)

    if args.mode in ("cast", "cast4"):
        cast = scene.get("cast", {})
        names = list(cast.keys())
        chars = {}
        for i, nm in enumerate(names):
            xp = (i - (len(names) - 1) * 0.5) * 1.15
            chars[nm] = {"pos": [xp, 0.0, 0.0], "face": 0.0, "act": "idle", "mood": "happy"}
        shot = {"t0": 0.0, "t1": 1.0, "env": scene.get("env", "village"), "tod": "day", "eye": [0.0, 1.35, 3.6 + 0.5 * len(names)], "at": [0.0, 1.15, 0.0], "chars": chars, "hand": 0.0}
        if args.mode == "cast":
            img = render_frame(scene, shot, 0.2, 1280, 720, show_hud=False)
            img.save(out_path)
            print(f"OK: Cast sheet saved -> {out_path}")
            return

        # 4-Option 2x2 Character Cast Sheet Selector (cast_options_4x.png)
        presets = [
            ("OPTION 1: CLASSIC VIBRANT FAMILY", [("#2563eb", "#1e293b", "#facc15"), ("#eab308", "#be185d", "#f59e0b"), ("#7c3aed", "#312e81", "#facc15"), ("#ea580c", "#1e3a8a", "#fef08a")]),
            ("OPTION 2: MODERN URBAN / STREETWEAR", [("#0f766e", "#111827", "#38bdf8"), ("#e11d48", "#1f2937", "#fda4af"), ("#2563eb", "#0f172a", "#93c5fd"), ("#f59e0b", "#1e293b", "#fde047")]),
            ("OPTION 3: TRADITIONAL / CULTURAL", [("#b45309", "#451a03", "#fde047"), ("#be123c", "#881337", "#facc15"), ("#047857", "#064e3b", "#fde68a"), ("#d97706", "#78350f", "#fef08a")]),
            ("OPTION 4: HIGH-POP SHORTS CONTRAST", [("#ef4444", "#1d4ed8", "#fde047"), ("#ec4899", "#4c1d95", "#fef08a"), ("#06b6d4", "#1e1b4b", "#facc15"), ("#84cc16", "#1e3a8a", "#ffffff")]),
        ]
        pw, ph = 960, 540
        grid = Image.new("RGB", (pw * 2, ph * 2), (10, 14, 24))
        for idx, (label, palette) in enumerate(presets):
            var_scene = json.loads(json.dumps(scene))
            for ci, nm in enumerate(names):
                c1, c2, c3 = palette[ci % len(palette)]
                var_scene["cast"][nm]["c1"] = c1
                var_scene["cast"][nm]["c2"] = c2
                var_scene["cast"][nm]["c3"] = c3
            panel = render_frame(var_scene, shot, 0.2, pw, ph, show_hud=False)
            d = ImageDraw.Draw(panel)
            d.rounded_rectangle([18, 16, 560, 64], radius=12, fill=(15, 23, 42), outline=(250, 204, 21), width=3)
            d.text((34, 28), label, fill=(250, 204, 21), font=load_font(22))
            grid.paste(panel, ((idx % 2) * pw, (idx // 2) * ph))
        grid.save(out_path)
        print(f"OK: 4-Option Cast Sheet saved -> {out_path}")
        return

    shots = scene["shots"]
    if args.mode == "sheet":
        cols = min(3, len(shots))
        rows = math.ceil(len(shots) / cols)
        tw, th = (360, 640) if ratio == "9:16" else (480, 270)
        sheet = Image.new("RGB", (cols * tw, rows * th), (12, 14, 20))
        for idx, sh in enumerate(shots):
            mid = (sh["t0"] + sh["t1"]) * 0.5
            fr = render_frame(scene, sh, mid, tw, th, timeline=timeline)
            sheet.paste(fr, ((idx % cols) * tw, (idx // cols) * th))
        sheet.save(out_path)
        print(f"OK: Shot contact sheet saved -> {out_path}")
        return

    # Full MP4 render piped directly to FFmpeg
    duration = float(scene.get("duration", shots[-1]["t1"]))
    total_frames = int(round(duration * args.fps))
    amp_env = load_amp_envelope(args.audio, fps=args.fps)

    cmd = [
        "ffmpeg", "-v", "error", "-y",
        "-f", "rawvideo", "-vcodec", "rawvideo", "-pix_fmt", "rgb24",
        "-s", f"{W}x{H}", "-r", str(args.fps), "-i", "-",
    ]
    if args.audio and os.path.exists(args.audio):
        cmd += ["-i", str(args.audio), "-c:a", "aac", "-b:a", "192k", "-shortest"]
    cmd += ["-c:v", "libx264", "-preset", "medium", "-crf", "19", "-pix_fmt", "yuv420p", "-movflags", "+faststart", str(out_path)]

    proc = subprocess.Popen(cmd, stdin=subprocess.PIPE)
    for fi in range(total_frames):
        t = fi / args.fps
        sh = shots[-1]
        for s_item in shots:
            if s_item["t0"] <= t < s_item["t1"]:
                sh = s_item
                break
        fr = render_frame(scene, sh, t, W, H, timeline=timeline, amp_env=amp_env)
        proc.stdin.write(fr.tobytes())
    proc.stdin.close()
    ret = proc.wait()
    if ret != 0:
        raise RuntimeError(f"FFmpeg exited with code {ret}")
    print(f"OK: Rendered {total_frames} frames ({duration:.2f}s) -> {out_path}")


if __name__ == "__main__":
    main()
