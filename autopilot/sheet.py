"""Draws a sheet of random casts so you can see how varied the characters are (used by the Preview workflow)."""
import sys
from pathlib import Path

from PIL import Image, ImageDraw

from . import cast, config, render
from .drawing import bold, label

PILLARS = ("ai_tech", "money", "english", "career")
MOODS = ("happy", "laughing", "smug", "shocked", "confused", "neutral")


def main(path: str = "preview/characters.png", count: int = 12) -> None:
    columns, tile_w, tile_h = 4, 540, 450
    rows = (count + columns - 1) // columns
    sheet = Image.new("RGB", (columns * tile_w, rows * tile_h), (20, 18, 30))
    for index in range(count):
        drawn = cast.generate(1000 + index * 7919, PILLARS[index % 4])
        scene = render.background("studio", drawn["theme"]["name"]).copy()
        names = []
        for number, (role, x) in enumerate(zip(("learner", "friend", "guide"), (200, 530, 860))):
            who = drawn["looks"][role]
            layer = Image.new("RGBA", (config.WIDTH, config.HEIGHT), (0, 0, 0, 0))
            render.draw_person(layer, who, x, render.GROUND, 1.16, MOODS[(index + number) % len(MOODS)], 0,
                               0, False, "wave" if number == 2 else "idle", 1.0 + number)
            render._place(scene, layer, 1.0)
            names.append((x, who["name"]))
        tile = scene.convert("RGB").crop((0, 480, 1080, 1380))
        draw = ImageDraw.Draw(tile)
        for x, name in names:
            label(draw, x, 860, name, bold(40))
        sheet.paste(tile.resize((tile_w, tile_h)), ((index % columns) * tile_w, (index // columns) * tile_h))
    Path(path).parent.mkdir(parents=True, exist_ok=True)
    sheet.save(path)
    print(f"Character sheet saved: {path}")


if __name__ == "__main__":
    main(*sys.argv[1:2])
