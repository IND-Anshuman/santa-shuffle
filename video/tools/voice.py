import asyncio
import json
from pathlib import Path

import av
import edge_tts

ROOT = Path(__file__).resolve().parents[1] / "remotion"
SHEET = ROOT / "src" / "timing.json"
VOICE = "en-US-AndrewNeural"
RATE = "-4%"


def seconds(path: Path) -> float:
    with av.open(str(path)) as box:
        stream = box.streams.audio[0]
        end = 0.0
        for frame in box.decode(stream):
            end = float(frame.pts * stream.time_base) + frame.samples / frame.sample_rate
        return round(end, 3)


async def speak(text: str, out: Path) -> list:
    talk = edge_tts.Communicate(text, VOICE, rate=RATE, boundary="WordBoundary")
    words = []
    with out.open("wb") as f:
        async for chunk in talk.stream():
            if chunk["type"] == "audio":
                f.write(chunk["data"])
            elif chunk["type"] == "WordBoundary":
                words.append([round(chunk["offset"] / 1e7, 3), chunk["text"]])
    return words


async def main() -> None:
    sheet = json.loads(SHEET.read_text())
    for s, scene in enumerate(sheet["scenes"]):
        for l, line in enumerate(scene["lines"]):
            name = f"vo-{s}-{l}.mp3"
            out = ROOT / "public" / "audio" / name
            if line.get("text") != line.get("said") or not out.exists():
                line["words"] = await speak(line["text"], out)
            line["file"] = name
            line["said"] = line["text"]
            line["seconds"] = seconds(out)
            end = line["at"] + line["seconds"]
            nxt = scene["lines"][l + 1]["at"] if l + 1 < len(scene["lines"]) else scene["seconds"]
            flag = "" if end + 0.3 <= nxt else "  overlaps"
            print(f"{s}.{l} at {line['at']:5.1f} for {line['seconds']:5.2f} ends {end:5.2f}{flag}")
    SHEET.write_text(json.dumps(sheet, indent=2) + "\n")


asyncio.run(main())
