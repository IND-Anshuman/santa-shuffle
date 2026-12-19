from look import *


def row(giver: str, seed: int) -> VGroup:
    body = VGroup(mono(giver, 22), mono(noise(seed, 1, 14), 22, MUTED), lock(MUTED).scale(0.6)).arrange(RIGHT, buff=0.4)
    return plate(body, pad=0.22)


def context(giver: str, color: str) -> VGroup:
    text = mono(
        f'{{ circleId: "c-hostel",\n  giverId:  "{giver}",\n  purpose:  "pairing" }}',
        22,
        t2c={f'"{giver}"': color, '"pairing"': color},
    )
    return plate(text, stroke=color)


class Seal(Beat):
    index = 2

    def construct(self):
        head = self.kicker("02", "Sealing a pairing")
        self.play(FadeIn(head, shift=RIGHT * 0.3), run_time=0.7)

        self.until(self.at(0))
        pairing = plate(serif("Aarav  →  Rohan", 42, NIGHT), fill=CREAM, pad=0.35)
        pairing.move_to(LEFT * 4.1 + UP * 1.3)
        pairing_label = sans("Aarav's pairing", 22, MUTED).next_to(pairing, UP, buff=0.25)
        self.play(FadeIn(pairing, shift=UP * 0.3), FadeIn(pairing_label), run_time=0.9)

        self.until(self.at(1))
        ctx = context("u-aarav", MARIGOLD).move_to(LEFT * 4.1 + DOWN * 1.1)
        ctx_label = sans("encryption context", 22, MARIGOLD).next_to(ctx, UP, buff=0.2)
        self.play(FadeIn(ctx[0]), FadeIn(ctx_label), run_time=0.5)
        self.play(Write(ctx[1]), run_time=1.2)

        kms_body = VGroup(key(), sans("AWS KMS", 32), mono("PairingKey", 20, MUTED)).arrange(DOWN, buff=0.22)
        kms_box = RoundedRectangle(corner_radius=0.2, width=3.2, height=2.6, fill_color=DUSK, fill_opacity=1, stroke_color=AIRMAIL, stroke_width=3)
        kms = VGroup(kms_box, kms_body).move_to(RIGHT * 0.4 + UP * 0.1)
        self.play(FadeIn(kms, scale=0.9), run_time=0.8)

        self.until(self.at(1) + 3.2)
        flying = VGroup(pairing.copy(), ctx.copy())
        self.play(flying.animate.scale(0.15).move_to(kms_box), run_time=1.3, rate_func=rate_functions.ease_in_cubic)
        self.remove(flying)
        self.play(Flash(kms_box.get_center(), color=MARIGOLD, line_length=0.4, flash_radius=1.7), kms_box.animate.set_stroke(MARIGOLD), run_time=0.7)
        self.play(kms_box.animate.set_stroke(AIRMAIL), run_time=0.3)

        blob = plate(mono(noise(0x616C6F6B, 3, 18), 24, MUTED), pad=0.3)
        seal_icon = lock().scale(0.8).next_to(blob, UP, buff=0.15).align_to(blob, LEFT)
        bound = mono('bound to c-hostel · u-aarav · pairing', 16, MARIGOLD)
        sealed = VGroup(blob, seal_icon)
        sealed.move_to(RIGHT * 4.6 + UP * 0.3)
        bound.next_to(blob, DOWN, buff=0.3)
        start = sealed.copy().scale(0.15).move_to(kms_box)
        self.play(Transform(start, sealed), run_time=1.0)
        self.remove(start)
        self.add(sealed)
        self.play(FadeIn(bound, shift=UP * 0.2), run_time=0.6)

        self.until(12.0)
        rows = VGroup(row("u-aarav", 1), row("u-meera", 2), row("u-kabir", 3)).arrange(DOWN, buff=0.25)
        rows.move_to(LEFT * 3.9 + DOWN * 0.4)
        rows_label = sans("Sealed table", 22, MUTED).next_to(rows, UP, buff=0.3).align_to(rows, LEFT)
        self.play(
            FadeOut(VGroup(pairing, pairing_label, ctx, ctx_label, bound), shift=LEFT * 0.4),
            ReplacementTransform(sealed, rows[0]),
            kms.animate.move_to(RIGHT * 0.6 + DOWN * 0.4),
            run_time=1.4,
        )
        self.play(FadeIn(rows[1:], shift=UP * 0.2, lag_ratio=0.3), FadeIn(rows_label), run_time=0.9)

        self.until(self.at(2))
        ask = plate(mono('asked as giverId "u-aarav"', 22, t2c={'"u-aarav"': PINE}), stroke=PINE, pad=0.22)
        ask.next_to(kms, UP, buff=0.45)
        self.play(FadeIn(ask, shift=DOWN * 0.2), rows[0][0].animate.set_stroke(PINE, 3), run_time=0.7)
        token = rows[0][1][1].copy()
        self.play(token.animate.scale(0.6).move_to(kms_box), run_time=0.9)
        self.remove(token)
        match = mono("sealed for u-aarav = asked u-aarav  ✓", 20, PINE).next_to(kms, DOWN, buff=0.35)
        self.play(FadeIn(match, shift=UP * 0.15), kms_box.animate.set_stroke(PINE), run_time=0.6)
        opened = plate(serif("Rohan", 50, NIGHT), fill=CREAM, pad=0.35).move_to(RIGHT * 4.6 + DOWN * 0.4)
        opened_label = sans("plaintext, for Aarav only", 22, PINE).next_to(opened, UP, buff=0.25)
        self.play(GrowFromPoint(opened, kms_box.get_right()), FadeIn(opened_label), run_time=0.8)

        self.until(20.6)
        self.play(
            FadeOut(VGroup(ask, match, opened, opened_label)),
            rows[0][0].animate.set_stroke(width=0),
            kms_box.animate.set_stroke(AIRMAIL),
            run_time=0.7,
        )

        self.until(self.at(3))
        bug = plate(mono('bug: reads row "u-meera" while asked as "u-aarav"', 22, t2c={'"u-meera"': CRANBERRY, '"u-aarav"': PINE}), stroke=CRANBERRY, pad=0.22)
        bug.next_to(kms, UP, buff=0.45)
        self.play(FadeIn(bug, shift=DOWN * 0.2), rows[1][0].animate.set_stroke(CRANBERRY, 3), run_time=0.7)
        token = rows[1][1][1].copy()
        self.play(token.animate.scale(0.6).move_to(kms_box), run_time=0.9)
        self.remove(token)
        miss = mono("sealed for u-meera ≠ asked u-aarav  ✗", 20, CRANBERRY).next_to(kms, DOWN, buff=0.35)
        self.play(FadeIn(miss, shift=UP * 0.15), kms_box.animate.set_stroke(CRANBERRY), Wiggle(kms, scale_value=1.04), run_time=0.9)
        shut = plate(mono(noise(7, 2, 14), 22, MUTED), pad=0.28)
        shut_lock = lock(CRANBERRY).scale(0.8).next_to(shut, UP, buff=0.15).align_to(shut, LEFT)
        denied = VGroup(shut, shut_lock).move_to(RIGHT * 4.6 + DOWN * 0.3)
        error = mono("InvalidCiphertextException", 19, CRANBERRY).next_to(shut, DOWN, buff=0.3)
        self.play(FadeIn(denied, shift=RIGHT * 0.3), FadeIn(error), run_time=0.8)

        self.until(28.4)
        moral = sans("The context is part of the seal. Wrong context, no plaintext.", 30, CREAM)
        moral.to_edge(DOWN, buff=0.7)
        self.play(FadeIn(moral, shift=UP * 0.2), run_time=0.9)
        self.finish()
