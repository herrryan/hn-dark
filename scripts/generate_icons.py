#!/usr/bin/env python3
"""
Generate pixel-perfect PNG icons for Dark Mode Suite Chrome Extension
(Hacker News, Google Docs, and X.com).
Uses pure Python standard library (zlib, struct, math) - zero dependencies.
Generates:
  - icons/icon-16.png (16x16)
  - icons/icon-48.png (48x48)
  - icons/icon-128.png (128x128)
"""

import math
import os
import struct
import zlib


def create_png_rgba(width, height, pixel_data):
    """Creates a valid 32-bit RGBA PNG binary string."""
    def chunk(tag, data):
        return (
            struct.pack('>I', len(data))
            + tag
            + data
            + struct.pack('>I', zlib.crc32(tag + data) & 0xFFFFFFFF)
        )

    raw_bytes = bytearray()
    for row in pixel_data:
        raw_bytes.append(0)
        for r, g, b, a in row:
            raw_bytes.extend((int(r), int(g), int(b), int(a)))

    compressed = zlib.compress(bytes(raw_bytes), 9)

    png = bytearray(b'\x89PNG\r\n\x1a\n')
    png.extend(chunk(b'IHDR', struct.pack('>IIBBBBB', width, height, 8, 6, 0, 0, 0)))
    png.extend(chunk(b'IDAT', compressed))
    png.extend(chunk(b'IEND', b''))
    return bytes(png)


def draw_dark_mode_icon(size):
    """
    Renders a dark rounded squircle icon with an Apple-blue crescent moon
    and three subtle accent stars representing HN, Google Docs, and X.com.
    """
    grid = [[(0, 0, 0, 0) for _ in range(size)] for _ in range(size)]
    radius = size * 0.22
    center_x = (size - 1) / 2.0
    center_y = (size - 1) / 2.0

    bg_top = (28, 30, 38)
    bg_bottom = (12, 13, 18)
    border_color = (41, 151, 255)
    moon_top = (100, 210, 255)
    moon_bottom = (41, 151, 255)
    star_orange = (255, 159, 10)
    star_white = (245, 245, 247)

    scale = 4

    for y in range(size):
        for x in range(size):
            total_r, total_g, total_b, total_a = 0.0, 0.0, 0.0, 0.0
            for sy in range(scale):
                for sx in range(scale):
                    px = x + (sx + 0.5) / scale
                    py = y + (sy + 0.5) / scale

                    pad = size * 0.04
                    bx = min(max(px, pad + radius), size - 1 - pad - radius)
                    by = min(max(py, pad + radius), size - 1 - pad - radius)
                    dist = math.hypot(px - bx, py - by)

                    if dist <= radius:
                        t = py / float(size)
                        r = bg_top[0] * (1 - t) + bg_bottom[0] * t
                        g = bg_top[1] * (1 - t) + bg_bottom[1] * t
                        b = bg_top[2] * (1 - t) + bg_bottom[2] * t

                        if dist >= radius - (size * 0.045):
                            r = r * 0.45 + border_color[0] * 0.55
                            g = g * 0.45 + border_color[1] * 0.55
                            b = b * 0.45 + border_color[2] * 0.55

                        nx = (px - center_x) / (size * 0.5)
                        ny = (py - center_y) / (size * 0.5)

                        # Crescent moon: outer circle minus offset inner circle
                        d_outer = math.hypot(nx + 0.05, ny - 0.03)
                        d_cutout = math.hypot(nx - 0.19, ny + 0.16)
                        in_moon = (d_outer <= 0.50) and (d_cutout >= 0.43)

                        # Two subtle accent dots (orange + silver) on upper right
                        d_dot1 = math.hypot(nx - 0.36, ny + 0.32)
                        d_dot2 = math.hypot(nx - 0.48, ny + 0.05)

                        if in_moon:
                            mt = (ny + 0.55) / 1.1
                            mt = max(0.0, min(1.0, mt))
                            r = moon_top[0] * (1 - mt) + moon_bottom[0] * mt
                            g = moon_top[1] * (1 - mt) + moon_bottom[1] * mt
                            b = moon_top[2] * (1 - mt) + moon_bottom[2] * mt
                        elif d_dot1 <= 0.075:
                            r, g, b = star_orange
                        elif d_dot2 <= 0.055 and size >= 32:
                            r, g, b = star_white

                        total_r += r
                        total_g += g
                        total_b += b
                        total_a += 255.0

            num_samples = scale * scale
            avg_a = total_a / num_samples
            if avg_a > 0:
                grid[y][x] = (
                    int(total_r / num_samples),
                    int(total_g / num_samples),
                    int(total_b / num_samples),
                    int(avg_a)
                )

    return create_png_rgba(size, size, grid)


def main():
    script_dir = os.path.dirname(os.path.abspath(__file__))
    icons_dir = os.path.join(os.path.dirname(script_dir), 'icons')
    os.makedirs(icons_dir, exist_ok=True)

    for s in (16, 48, 128):
        png_data = draw_dark_mode_icon(s)
        filepath = os.path.join(icons_dir, f'icon-{s}.png')
        with open(filepath, 'wb') as f:
            f.write(png_data)
        print(f"Generated {filepath} ({s}x{s}, {len(png_data)} bytes)")


if __name__ == '__main__':
    main()
