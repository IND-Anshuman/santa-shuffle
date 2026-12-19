from look import *

CENTER = np.array([-2.4, -0.6, 0])
RADIUS = 2.35
NAMES = ["Aarav", "Meera", "Kabir", "Ishita", "Rohan", "Zoya"]
FIRST = [("Aarav", "Meera"), ("Meera", "Kabir"), ("Kabir", "Aarav"), ("Ishita", "Rohan"), ("Rohan", "Zoya"), ("Zoya", "Ishita")]
FINAL = [("Aarav", "Rohan"), ("Rohan", "Kabir"), ("Kabir", "Zoya"), ("Zoya", "Ishita"), ("Ishita", "Meera"), ("Meera", "Aarav")]


def spot(i: int) -> np.ndarray:
    angle = PI / 2 - i * TAU / len(NAMES)
    return CENTER + RADIUS * np.array([np.cos(angle), np.sin(angle), 0])


def outward(i: int) -> np.ndarray:
    d = spot(i) - CENTER
    return d / np.linalg.norm(d)


def person(i: int) -> VGroup:
    ring = Circle(radius=0.56, fill_color=DUSK, fill_opacity=1, stroke_color=CREAM, stroke_width=2.5)
    return VGroup(ring, sans(NAMES[i], 21)).move_to(spot(i))


def gift(a: str, b: str, color: str = MARIGOLD) -> Arrow:
    i, j = NAMES.index(a), NAMES.index(b)
    return Arrow(spot(i), spot(j), buff=0.62, color=color, stroke_width=5, max_tip_length_to_length_ratio=0.1, tip_length=0.22)


def tick(text: str, color: str = PINE, mark: str = "✓") -> VGroup:
    return VGroup(mono(mark, 24, color), sans(text, 24)).arrange(RIGHT, buff=0.25)


class Derangement(Beat):
    index = 4

    def construct(self):
        head = self.kicker("04", "Who gives to whom")
        self.play(FadeIn(head, shift=RIGHT * 0.3), run_time=0.7)

        self.until(self.at(0))
        people = VGroup(*[person(i) for i in range(len(NAMES))])
        self.play(LaggedStart(*[GrowFromCenter(p) for p in people], lag_ratio=0.12), run_time=1.6)
        term = serif("a derangement", 52, CREAM)
        rule = mono("give(p) ≠ p  for every p", 24, MARIGOLD)
        title = VGroup(term, rule).arrange(DOWN, aligned_edge=LEFT, buff=0.25).move_to([4.2, 2.3, 0])
        self.play(Write(term), run_time=1.0)
        self.play(FadeIn(rule, shift=UP * 0.15), run_time=0.6)

        self.until(self.at(1))
        checks = VGroup(
            tick("everyone gives to exactly one"),
            tick("nobody draws themselves"),
            tick("rules and vetoes honored"),
            tick("no two-person swaps"),
        ).arrange(DOWN, aligned_edge=LEFT, buff=0.32)
        checks.next_to(title, DOWN, buff=0.7).align_to(title, LEFT)
        self.play(FadeIn(checks[0], shift=RIGHT * 0.2), run_time=0.5)

        self.until(self.at(1) + 1.6)
        loops = VGroup()
        for i in range(len(NAMES)):
            loop = Circle(radius=0.22, color=CRANBERRY, stroke_width=3).move_to(spot(i) + outward(i) * 0.8)
            loops.add(VGroup(loop, Cross(loop, stroke_color=CRANBERRY, stroke_width=3, scale_factor=0.8)))
        self.play(LaggedStart(*[Create(l) for l in loops], lag_ratio=0.1), FadeIn(checks[1], shift=RIGHT * 0.2), run_time=1.0)

        self.until(self.at(1) + 3.5)
        couple = DashedLine(spot(2), spot(3), buff=0.6, color=CRANBERRY, stroke_width=4)
        couple_label = sans("rule: couple", 18, CRANBERRY).move_to(couple.get_center() + RIGHT * 0.95 + DOWN * 0.1)
        veto = DashedLine(spot(5), spot(1), buff=0.62, color=CRANBERRY, stroke_width=4).add_tip(tip_length=0.2)
        veto_label = sans("veto", 18, CRANBERRY).next_to(veto.get_center(), UP, buff=0.12)
        self.play(Create(couple), Create(veto), FadeIn(couple_label), FadeIn(veto_label), FadeIn(checks[2], shift=RIGHT * 0.2), run_time=1.0)

        self.until(self.at(1) + 5.2)
        self.play(FadeIn(checks[3], shift=RIGHT * 0.2), run_time=0.5)

        self.until(self.at(2) - 0.5)
        self.play(FadeOut(loops), couple.animate.set_opacity(0.35), veto.animate.set_opacity(0.35), couple_label.animate.set_opacity(0.5), veto_label.animate.set_opacity(0.5), run_time=0.5)
        steps = VGroup(
            tick("solve: valid assignment", MARIGOLD, "1"),
            tick("shuffle: fair, at random", MARIGOLD, "2"),
            tick("seal: one row per giver", MARIGOLD, "3"),
        ).arrange(DOWN, aligned_edge=LEFT, buff=0.32)
        steps.next_to(checks, DOWN, buff=0.6).align_to(checks, LEFT)
        first = VGroup(*[gift(a, b) for a, b in FIRST])
        self.play(LaggedStart(*[GrowArrow(g) for g in first], lag_ratio=0.12), FadeIn(steps[0], shift=RIGHT * 0.2), run_time=1.4)

        self.until(self.at(2) + 1.9)
        final = VGroup(*[gift(a, b) for a, b in FINAL])
        self.play(FadeIn(steps[1], shift=RIGHT * 0.2), run_time=0.4)
        self.play(ReplacementTransform(first, final), run_time=1.3, rate_func=rate_functions.ease_in_out_cubic)

        self.until(self.at(2) + 3.8)
        locks = VGroup(*[lock().scale(0.5).move_to(spot(i) + outward(i) * 0.82) for i in range(len(NAMES))])
        self.play(FadeIn(steps[2], shift=RIGHT * 0.2), LaggedStart(*[FadeIn(l, scale=0.6) for l in locks], lag_ratio=0.1), final.animate.set_color(AIRMAIL), run_time=1.2)
        star = final[0].copy().set_color(MARIGOLD)
        self.play(Create(star), people[0][0].animate.set_stroke(MARIGOLD, 4), people[4][0].animate.set_stroke(MARIGOLD, 4), run_time=0.8)
        self.finish()
