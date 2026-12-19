from look import *

MAIN = -1.9
SIDE = 0.8
LANE = MAIN - 3.05


def state(name: str, x: float, y: float) -> VGroup:
    box = RoundedRectangle(corner_radius=0.14, width=3.0, height=0.72, fill_color=DUSK, fill_opacity=1, stroke_color=AIRMAIL, stroke_width=2.5)
    return VGroup(box, sans(name, 24)).move_to([x, y, 0])


def end(label: str, x: float, y: float) -> VGroup:
    ring = Circle(radius=0.16, color=MUTED, stroke_width=3)
    core = Dot(radius=0.08, color=MUTED)
    mark = VGroup(ring, core).move_to([x, y, 0])
    return VGroup(mark, sans(label, 18, MUTED).next_to(mark, RIGHT, buff=0.2))


def pill(text: str, color: str) -> VGroup:
    words = mono(text, 16, color)
    box = RoundedRectangle(corner_radius=0.22, width=words.width + 0.5, height=0.48, fill_color=NIGHT, fill_opacity=1, stroke_color=color, stroke_width=2.5)
    return VGroup(box, words.move_to(box))


def link(a: Mobject, b: Mobject) -> Arrow:
    return Arrow(a.get_bottom(), b.get_top(), buff=0.06, color=MUTED, stroke_width=3, max_tip_length_to_length_ratio=0.25)


def payload(extra: bool = False) -> VGroup:
    lines = '{\n  circleId: "c-hostel",\n  version: 3' + (',\n  solve: { ok: true }' if extra else "") + "\n}"
    text = mono(lines, 24, CREAM, t2c={'"c-hostel"': MARIGOLD, " 3": MARIGOLD, "true": PINE})
    title = sans("State at this step", 22, MUTED)
    body = plate(text, pad=0.35)
    return VGroup(title, body).arrange(DOWN, aligned_edge=LEFT, buff=0.25)


class StepFunctions(Beat):
    index = 3

    def construct(self):
        head = self.kicker("03", "The draw workflow")
        self.play(FadeIn(head, shift=RIGHT * 0.3), run_time=0.7)

        start = Dot(radius=0.12, color=MUTED).move_to([MAIN, 2.95, 0])
        validate = state("Validate", MAIN, 2.15)
        solve = state("SolveAndSeal", MAIN, 1.0)
        choice_box = Square(side_length=0.9, fill_color=DUSK, fill_opacity=1, stroke_color=MARIGOLD, stroke_width=2.5).rotate(PI / 4)
        choice = VGroup(choice_box, sans("Sealed?", 17)).move_to([MAIN, -0.2, 0])
        publish = state("PublishReceipt", MAIN, -1.4)
        notify = state("Notify", MAIN, -2.4)
        drawn = end("Drawn", MAIN, -3.25)
        explain = state("Explain", SIDE + 0.6, -1.4)
        explained = end("Explained", SIDE + 0.6, -2.4)

        arrows = VGroup(
            link(start, validate),
            link(validate, solve),
            link(solve, choice),
            link(choice, publish),
            link(publish, notify),
            link(notify, drawn[0]),
            link(explain, explained[0]),
        )
        side_path = VMobject(color=MUTED, stroke_width=3).set_points_as_corners(
            [choice.get_right(), [SIDE + 0.6, choice.get_y(), 0], explain.get_top() + UP * 0.08]
        )
        side_tip = Triangle(color=MUTED, fill_opacity=1, stroke_width=0).scale(0.09).rotate(PI).next_to(explain, UP, buff=0.02)
        yes = sans("ok", 16, PINE).next_to(arrows[3], LEFT, buff=0.12)
        no = sans("no draw", 16, CRANBERRY).next_to(side_path, UP, buff=0.1)

        self.until(self.at(0))
        nodes = [start, validate, solve, choice, publish, notify, drawn, explain, explained]
        self.play(LaggedStart(*[FadeIn(n, shift=DOWN * 0.15) for n in nodes], lag_ratio=0.12), run_time=2.0)
        self.play(Create(arrows), Create(side_path), FadeIn(side_tip), FadeIn(yes), FadeIn(no), run_time=1.0)

        token = pill("{ circleId, version }", MARIGOLD).move_to([LANE, start.get_y(), 0])
        self.play(FadeIn(token, shift=RIGHT * 0.3), run_time=0.5)

        def visit(target: Mobject, run: float = 0.8) -> None:
            outline = target[0]
            self.play(token.animate.move_to([LANE, target.get_y(), 0]), outline.animate.set_stroke(MARIGOLD, 4), run_time=run)

        def leave(target: Mobject, color: str = AIRMAIL) -> None:
            self.play(target[0].animate.set_stroke(color, 2.5), run_time=0.25)

        self.until(self.at(1))
        visit(validate)
        name = pill("Aarav → Rohan", CRANBERRY).next_to(token, DOWN, buff=0.9)
        self.play(FadeIn(name, shift=UP * 0.2), run_time=0.5)
        self.play(name.animate.next_to(token, DOWN, buff=0.12), run_time=0.6)
        cross = Cross(name, stroke_color=CRANBERRY, stroke_width=5)
        refused = sans("never in state", 18, CRANBERRY).next_to(name, DOWN, buff=0.15)
        self.play(Create(cross), FadeIn(refused), run_time=0.5)
        self.play(FadeOut(VGroup(name, cross, refused), shift=DOWN * 0.3), run_time=0.7)

        self.until(self.at(2))
        panel = payload().move_to([3.7, 1.75, 0])
        self.play(FadeIn(panel, shift=LEFT * 0.3), run_time=0.8)
        leave(validate)
        visit(solve)

        self.until(self.at(3) - 0.4)
        self.play(FadeOut(panel), run_time=0.4)
        inside_title = sans("Inside SolveAndSeal: plaintext stays in memory", 20, MUTED)
        pairs = mono("Aarav → Rohan\nMeera → Zoya\nKabir → Aarav\n…", 22, CREAM)
        memory = DashedVMobject(RoundedRectangle(corner_radius=0.16, width=3.0, height=pairs.height + 0.6, color=CREAM, stroke_width=2), num_dashes=40)
        box = VGroup(memory, pairs.move_to(memory))
        sealed = VGroup(lock().scale(0.7), sans("Sealed rows", 22), mono("ciphertext", 16, MUTED)).arrange(DOWN, buff=0.15)
        sealed.next_to(box, RIGHT, buff=1.1)
        to_seal = Arrow(box.get_right(), sealed.get_left(), buff=0.1, color=MARIGOLD, stroke_width=3)
        seal_label = sans("KMS", 16, MARIGOLD).next_to(to_seal, UP, buff=0.08)
        result = mono('returns only { ok: true }', 18, PINE)
        inner = VGroup(inside_title, VGroup(box, to_seal, seal_label, sealed), result).arrange(DOWN, buff=0.25, aligned_edge=LEFT)
        inner.move_to([3.6, 1.7, 0])
        guide_lines = VGroup(
            DashedLine(solve.get_corner(UR), memory.get_corner(UL), color=MUTED, stroke_width=1.5),
            DashedLine(solve.get_corner(DR), memory.get_corner(DL), color=MUTED, stroke_width=1.5),
        )
        self.play(Create(guide_lines), FadeIn(VGroup(inside_title, box), shift=LEFT * 0.2), run_time=0.9)
        self.play(GrowArrow(to_seal), FadeIn(seal_label), FadeIn(sealed, shift=RIGHT * 0.2), run_time=0.9)
        self.play(FadeIn(result, shift=UP * 0.15), run_time=0.6)

        self.until(19.6)
        self.play(FadeOut(VGroup(inner, guide_lines)), run_time=0.5)
        after = payload(True).move_to([3.7, 1.75, 0])
        self.play(FadeIn(after, shift=LEFT * 0.3), run_time=0.6)
        leave(solve)
        visit(choice, 0.6)
        leave(choice, MARIGOLD)
        visit(publish, 0.6)
        leave(publish)
        visit(notify, 0.6)
        leave(notify)
        self.play(token.animate.move_to([LANE, drawn.get_y(), 0]), drawn[0].animate.set_color(PINE), drawn[1].animate.set_color(PINE), run_time=0.6)
        self.finish()
