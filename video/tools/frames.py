import sys
from pathlib import Path

import av

src, out, *times = sys.argv[1:]
want = sorted(float(t) for t in times)
Path(out).mkdir(parents=True, exist_ok=True)
with av.open(src) as box:
    stream = box.streams.video[0]
    for frame in box.decode(stream):
        t = float(frame.pts * stream.time_base)
        while want and t >= want[0]:
            frame.to_image().save(f"{out}/{Path(src).stem}-{want.pop(0):06.2f}.png")
        if not want:
            break
    print(stream.frames, float(stream.duration * stream.time_base) if stream.duration else None)
