# Kamurocho chess bot calibration

The 13 ratings from 200 to 2,000 approximate the strength of online players in short games. They are local matchmaking targets. Measuring a Chess.com rating would require rated games against that player pool. In particular, the limits on a slow phone, bullet time pressure, Chess960 and a player's ability to exploit a repeated weakness can all change actual playing strength.

## What runs in the game

The existing chess.js rules board handles games, move legality and results. The local search in `game/chess-search.js` explores a private board. It scores material, piece activity, pawn structure, king safety and endgames. It follows forcing moves past the nominal search depth and caches positions within one decision. The game selects only moves that its rules board allows. It keeps the match clock running while a worker thinks. If the browser blocks workers, the game uses a shorter local search.

Standard games sample common continuations for the bot's rating group. Chess960 skips this step. Each bot has its own node, depth and time limits. Higher ratings more often follow a calculated line. On other turns the bot weighs checks, captures, immediate gains, likely recaptures and how far a move falls behind its alternatives. This lets a beginner occasionally find a tactic or take an apparently free piece that is actually defended.

## Data and limits

The source is Leandro Couto's [Chess Games from Chess.com](https://www.kaggle.com/datasets/leandrocouto/chess-games-from-chess-com) on Kaggle, listed as CC0. The game ships the fitted weights and aggregate opening frequencies. It does not need the archive, usernames, an external engine or a network connection.

- Use games with 180, 300 or 600 seconds per side and no increment. Sample one side per game and group it by the nearest bot rating within 75 points. Reservoir sampling avoids taking just the first players in the file.
- Sample one decision per game after the first 12 half-moves, with at least three options. Reserve every fourth decision in each shuffled group for validation. The opening counts cover only the first 12 half-moves and are disabled during validation.
- Grade 1,110 positions per group. The reference is the game's own three-ply search with extensions for checks and captures and a 60,000-node cap. Discard positions with fewer than two completed plies. Fit the six intuitive weights and their slopes against rating on the training decisions. Search budgets and the probability of following the calculated line are design parameters.
- Validate by letting each bot play its own group's held-out positions once with seeded choices, its normal node limit and no wall-clock cutoff. Compare both moves with the same reference, capping the loss at 500 centipawns per position. One pawn is 100 centipawns. This measures move quality under this evaluator. It favors moves that the engine understands and cannot establish exact ratings. The split is by decision, so a player can occur in both samples.

The first run used 10,739 training decisions and 3,602 validation decisions. Mean capped loss was 78.1 for humans and 79.0 for bots. Individual groups are noisy at about 277 decisions each. For example, the 650 bot lost 114.9 against 99.9 for players, while the 2,000 bot lost 26.3 against 38.6. Use fresh positions before tuning against these results.

## Reproduction

Run from the repository root. The offline scripts use Node and Python with the `chess`, `numpy` and `scipy` packages. Download the source ZIP containing `chess_data.csv` and keep intermediate files outside the repository.

```sh
archive=/path/to/archive.zip
work=$(mktemp -d)
python tools/chess/openings.py "$archive"
python tools/chess/sample.py "$archive" "$work/sample.jsonl"
node tools/chess/grade.js "$work/sample.jsonl" > "$work/grades.jsonl"
python tools/chess/fit.py "$work/grades.jsonl"
node tools/chess/validate.js "$work/sample.jsonl" "$work/grades.jsonl" > "$work/validation.txt"
python tools/chess/report.py "$work/validation.txt"
```

The two rows from the fit correspond to `baseline` and `slope` in `game/kamurocho-chess.js`. Review and update these manually when refitting. Both grading and validation accept an optional zero-based shard number and shard count as their final two arguments. Concatenate all shards of each output before advancing.

The beginner comparison uses the same positions for both versions. A large mistake in this table costs at least 150 centipawns by the reference search. The old bots used a wall-clock limit, so their results vary by machine.

| Rating | Positions | Chess.com | Previous bot | Updated bot |
| --- | ---: | ---: | ---: | ---: |
| 200 | 278 | 33.5% | 47.8% | 33.8% |
| 350 | 275 | 30.2% | 43.3% | 26.2% |
| 500 | 277 | 25.6% | 47.7% | 27.4% |
| 650 | 276 | 23.6% | 21.7% | 25.4% |

```sh
git show 6a5f466c:game/kamurocho-chess.js > "$work/old.cjs"
CHESS_BOT_FILE="$work/old.cjs" MAX_ELO=650 node tools/chess/validate.js "$work/sample.jsonl" "$work/grades.jsonl" > "$work/old.txt"
python tools/chess/report.py "$work/old.txt"
```

For an independent tactics check, run `node tools/chess/tactics.js`. This uses every fifth entry starting at index 2 in each of the six local puzzle sets. It counts a matching first move or an immediate mate. In one timed run the strongest bot scored 94/120 versus 75/120 for revision `6a5f466c`. Results can vary with CPU load. To compare an earlier version, pass its saved `game/kamurocho-chess.js` path as the first argument.

Run `node tools/chess/matches.js` for a longer test of complete games. Each bot below the top plays four games against a stronger bot, twice per color. The opponent is three steps up or the top of the ladder, whichever comes first. Each row gives the higher-rated bot's score. A game reaching the test's safety limit is reported separately. This is a check on relative strength. Self-play cannot calibrate ratings against people.
