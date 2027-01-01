"""Sample anonymous move decisions from the CC0 Chess.com games archive.
https://www.kaggle.com/datasets/leandrocouto/chess-games-from-chess-com
Run with Python, python-chess, the downloaded ZIP and an output filename.
"""
import collections
import csv
import io
import json
import random
import re
import sys
import zipfile

import chess

rng = random.Random(214)
counts = collections.Counter()
groups = [[] for _ in range(13)]
# The file is sorted by player, so reservoir-sample across the whole archive.
with zipfile.ZipFile(sys.argv[1]) as z, z.open('chess_data.csv') as source:
    for row in csv.DictReader(io.TextIOWrapper(source, errors='replace'), delimiter=';'):
        if row['time_control'] not in {'180', '300', '600'}:
            continue
        side = rng.randrange(2)
        rating = int(row[('white_elo', 'black_elo')[side]])
        band = round((rating-200)/150)
        if not 0 <= band < len(groups):
            continue
        counts[band] += 1
        group = groups[band]
        i = rng.randrange(counts[band])
        if len(group) >= 2400 and i >= len(group):
            continue
        entry = (rating, side, row['moves'])
        if len(group) < 2400:
            group.append(entry)
        else:
            group[i] = entry

with open(sys.argv[2], 'w') as out:
    for band, group in enumerate(groups):
        rng.shuffle(group)
        valid = 0
        for rating, side, line in group:
            moves = re.sub(r'\{[^}]*\}|\d+\.+', '', line).split()
            if len(moves) < 17:
                continue
            ply = rng.randrange(12+side, min(len(moves)-1,90), 2)
            board = chess.Board()
            try:
                for san in moves[:ply]:
                    board.push_san(san)
                if board.legal_moves.count() < 3:
                    continue
                move = board.parse_san(moves[ply]).uci()
            except ValueError:
                continue
            print(json.dumps([board.fen(), move, rating, valid % 4 == 0]), file=out)
            valid += 1
            if valid >= 1800:
                break
        print(200+band*150, counts[band], valid, flush=True)
