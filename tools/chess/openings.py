"""Generate anonymous opening frequencies, using the CC0 archive in sample.py.
Run from the repository root, passing the path to the same ZIP.
"""
import collections
import csv
import io
import json
import re
import sys
import zipfile
from pathlib import Path

books = [collections.defaultdict(collections.Counter) for _ in range(3)]
with zipfile.ZipFile(sys.argv[1]) as z, z.open("chess_data.csv") as source:
    for row in csv.DictReader(io.TextIOWrapper(source, errors="replace"), delimiter=";"):
        if row["time_control"] not in {"180", "300", "600"}:
            continue
        ratings = [int(row["white_elo"]), int(row["black_elo"])]
        moves = re.sub(r'\{[^}]*\}|\d+\.+', '', row["moves"][:680]).split()
        for i, move in enumerate(moves[:12]):
            if not re.fullmatch(r'[a-hKQRBNO][a-h1-8xO+\-]*', move):
                break
            rating = ratings[i % 2]
            band = 0 if rating < 800 else 1 if rating < 1600 else 2
            books[band][" ".join(moves[:i])][move] += 1

lines = ["// Chess.com games, CC0. See tools/chess/openings.py and sample.py.",
         "window.CHESS_OPENINGS=["]
for book, threshold in zip(books, (400, 160, 24)):
    lines.append("{")
    for key in sorted(book):
        total = sum(book[key].values())
        if total < threshold:
            continue
        choices = {k: n for k, n in book[key].most_common(6) if n >= max(5, total*.05)}
        if choices:
            lines.append(json.dumps(key) + ":" + json.dumps(choices, separators=(",", ":")) + ",")
    lines.append("},")
Path("data/chess-openings.js").write_text("\n".join(lines + ["];", ""]), encoding="utf8")
