import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1] / "remotion"
sheet = json.loads((ROOT / "src" / "timing.json").read_text())


def stamp(t: float) -> str:
    ms = round(t * 1000)
    return f"{ms // 3600000:02}:{ms // 60000 % 60:02}:{ms // 1000 % 60:02},{ms % 1000:03}"


cues = []
start = 0.0
for scene in sheet["scenes"]:
    for line in scene["lines"]:
        words = line["words"]
        groups = -(-len(words) // 9)
        size = -(-len(words) // groups)
        for g in range(0, len(words), size):
            chunk = words[g : g + size]
            last = g + size >= len(words)
            begin = start + line["at"] + chunk[0][0]
            end = start + line["at"] + (line["seconds"] if last else words[g + size][0])
            cues.append((begin, end, " ".join(w for _, w in chunk)))
    start += scene["seconds"]

text = "\n".join(f"{n}\n{stamp(a)} --> {stamp(b)}\n{t}\n" for n, (a, b, t) in enumerate(cues, 1))
out = ROOT / "out" / "santa-shuffle.srt"
out.parent.mkdir(exist_ok=True)
out.write_text(text)
print(len(cues), "cues")
