import json
import random
from pathlib import Path

import manimpango
from fontTools.ttLib import TTFont
from manim import *

HERE = Path(__file__).resolve().parent
SHEET = json.loads((HERE.parent / "remotion" / "src" / "timing.json").read_text())

NIGHT = "#1b1f35"
DUSK = "#252a45"
CREAM = "#fbf6ec"
MUTED = "#9aa0b8"
CRANBERRY = "#d9465e"
PINE = "#3f9a7c"
MARIGOLD = "#f2a93b"
AIRMAIL = "#6f83d6"

config.background_color = NIGHT


def _fonts() -> None:
    made = HERE / "fonts"
    made.mkdir(exist_ok=True)
    source = HERE.parent / "remotion" / "public" / "fonts"
    for woff, ttf in (("fraunces-latin-wght-normal", "Fraunces"), ("inter-latin-wght-normal", "Inter")):
        out = made / f"{ttf}.ttf"
        if not out.exists():
            font = TTFont(source / f"{woff}.woff2")
            font.flavor = None
            font.save(out)
        manimpango.register_font(str(out))


_fonts()


def serif(s: str, size: float = 48, color: str = CREAM, **kw) -> Text:
    return Text(s, font="Fraunces", font_size=size, color=color, **kw)


def sans(s: str, size: float = 30, color: str = CREAM, **kw) -> Text:
    return Text(s, font="Inter", font_size=size, color=color, **kw)


def mono(s: str, size: float = 24, color: str = CREAM, **kw) -> Text:
    return Text(s, font="DejaVu Sans Mono", font_size=size, color=color, **kw)


def plate(mob: Mobject, fill: str = DUSK, stroke: str | None = None, pad: float = 0.3, radius: float = 0.16) -> VGroup:
    box = RoundedRectangle(
        corner_radius=radius,
        width=mob.width + 2 * pad,
        height=mob.height + 2 * pad,
        fill_color=fill,
        fill_opacity=1,
        stroke_color=stroke or fill,
        stroke_width=2.5 if stroke else 0,
    ).move_to(mob)
    return VGroup(box, mob)


def key(color: str = MARIGOLD) -> VGroup:
    ring = Annulus(inner_radius=0.13, outer_radius=0.27, color=color, fill_opacity=1, stroke_width=0)
    shaft = Rectangle(width=0.8, height=0.11, fill_color=color, fill_opacity=1, stroke_width=0)
    shaft.next_to(ring, RIGHT, buff=-0.05)
    teeth = VGroup(
        *[
            Rectangle(width=0.08, height=0.17, fill_color=color, fill_opacity=1, stroke_width=0)
            .move_to(shaft.get_right() + LEFT * x + DOWN * 0.12)
            for x in (0.06, 0.24)
        ]
    )
    return VGroup(ring, shaft, teeth)


def lock(color: str = MARIGOLD) -> VGroup:
    body = RoundedRectangle(corner_radius=0.06, width=0.5, height=0.4, fill_color=color, fill_opacity=1, stroke_width=0)
    loop = Arc(radius=0.16, start_angle=0, angle=PI, color=color, stroke_width=7)
    loop.next_to(body, UP, buff=-0.02)
    hole = Dot(radius=0.05, color=NIGHT).move_to(body)
    return VGroup(loop, body, hole)


def noise(seed: int, rows: int = 3, width: int = 22) -> str:
    pick = random.Random(seed)
    chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/"
    return "\n".join("".join(pick.choice(chars) for _ in range(width)) for _ in range(rows))


class Beat(Scene):
    index = 0

    def at(self, line: int) -> float:
        return SHEET["scenes"][self.index]["lines"][line]["at"]

    def until(self, t: float) -> None:
        gap = t - self.time
        if gap > 1 / 60:
            self.wait(gap)

    def finish(self) -> None:
        self.until(SHEET["scenes"][self.index]["seconds"] + 0.5 / config.frame_rate)

    def kicker(self, number: str, title: str) -> VGroup:
        head = VGroup(mono(number, 22, MARIGOLD), sans(title, 30, CREAM)).arrange(RIGHT, buff=0.3)
        return head.to_corner(UL, buff=0.6)
