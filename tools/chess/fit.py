"""Fit a conditional move distribution. Requires numpy and scipy."""
import json
import sys

import numpy as np
from scipy.optimize import minimize
from scipy.special import softmax

rows = [json.loads(line) for f in sys.argv[1:] for line in open(f)]
rows = [r for r in rows if r["depth"] >= 2]
size = len(rows)
width = max(len(x["moves"]) for x in rows)
level = np.array([x["bucket"] for x in rows])/12
train = np.array([not x["test"] for x in rows])
chosen = np.array([x["human"] for x in rows])
idx = np.arange(size)
data = np.zeros((size, width, 5))
valid = np.zeros((size, width), bool)
for i, row in enumerate(rows):
    count = len(row["moves"])
    data[i, :count] = [v[:5] for v in row["moves"]]
    valid[i, :count] = True
raw, quick, ref, capture, check = data.transpose(2, 0, 1)
gap = np.clip(np.where(valid, quick, -40000).max(axis=1, keepdims=True)-quick, 0, 1200)
median = np.nanmedian(np.where(valid, raw, np.nan), axis=1, keepdims=True)
features = np.stack([capture, check, np.clip((raw-median)/120, -2, 2),
                     -np.log1p(gap/100), -np.minimum(1, gap/100),
                     -np.log1p(np.clip(raw-quick, 0, 1000)/100)], axis=2)
# Two components: following the principal variation vs making an intuitive
# choice. Fit the latter with a common intercept and rating slope per feature.
focus = .035+.54*level**1.55


def objective(p):
    logits = features @ p[:6] + (features @ p[6:])*level[:, None]
    logits[~valid] = -np.inf
    prob = softmax(logits, axis=1)
    intuitive = (1-focus)*prob[idx, chosen]
    likelihood = intuitive+focus*(chosen == 0)
    loss = -np.log(likelihood[train]).sum()
    prob[idx, chosen] -= 1
    gradient = np.einsum('ij,ijk->ik', prob, features)*(train*intuitive/likelihood)[:, None]
    return loss+p@p, np.r_[gradient.sum(axis=0), level@gradient]+2*p


result = minimize(objective, np.zeros(12), method='BFGS', jac=True)
print("Training decisions", train.sum(), "held out", (~train).sum())
print("Intercept and rating slope", result.x.reshape(2, 6).round(4))
