"""Run from the root with an uncompressed Lichess puzzles CSV (CC0).
https://database.lichess.org/#puzzles
The first UCI move sets up the tactic. The solver plays the second move.
"""
import csv
import json
import sys
from itertools import islice
from pathlib import Path

topics = {"Mate in one": {"mateIn1"}, "Mate in two": {"mateIn2"},
          "Forks": {"fork"}, "Pins & skewers": {"pin", "skewer"},
          "Sacrifices": {"sacrifice"}, "Endgames": {"endgame"}}
pools = {name: [] for name in topics}
seen = set()
with open(sys.argv[1], encoding="utf8") as source:
    for row in islice(csv.DictReader(source), 64999):
        moves = row["Moves"].split()
        if int(row["Popularity"]) < 93 or int(row["NbPlays"]) < 100 or len(moves) not in (2, 4, 6, 8):
            continue
        tags = set(row["Themes"].split())
        key = row["FEN"].split()[0]
        if key in seen or "mate" in tags and not {"mateIn1", "mateIn2"} & tags:
            continue
        for name, themes in topics.items():
            if themes & tags:
                pools[name].append(dict(id=row["PuzzleId"], rating=int(row["Rating"]),
                                        fen=row["FEN"], line=row["Moves"]))
                seen.add(key)
                break

lines = ["// Lichess CC0 • https://database.lichess.org/#puzzles • tools/import-chess-puzzles.py",
         "window.CHESS_PUZZLES={"]
for name, pool in pools.items():
    pool.sort(key=lambda p: p["rating"])
    assert len(pool) >= 100
    lines.append(json.dumps(name) + ":[")
    for i in range(100):
        puzzle = pool[(2*i+1)*len(pool)//200]
        lines.append(json.dumps(puzzle, separators=(",", ":")) + ",")
    lines.append("],")
Path("data/chess-puzzles.js").write_text("\n".join(lines + ["};", ""]), encoding="utf8")
