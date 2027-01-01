"""Summarize one or more outputs of validate.js."""
import sys
import numpy as np

rows = np.concatenate([np.loadtxt(f, ndmin=2) for f in sys.argv[1:]])
print("Rating, moves, human loss (cp), bot loss (cp), human 150+ loss %, bot 150+ loss %")
for rating in range(200, 2001, 150):
    data = rows[rows[:, 0] == rating, 1:]
    if not len(data):
        continue
    print(rating, len(data), *data.mean(axis=0).round(1),
          *((data >= 150).mean(axis=0)*100).round(1))
print("All", len(rows), *rows[:, 1:].mean(axis=0).round(2))
