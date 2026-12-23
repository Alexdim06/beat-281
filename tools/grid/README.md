# GRID pro benchmark (Dev B)

Builds `app/data/pro-benchmarks.json` (aggregates only) from the free GRID starter data. Metric: see `METRIC.md`.
Until it is run, the bundled file is `{"available": false}` and the game shows no pro comparison.

## Run (manager / PM)
Needs approval for the ~1.4 GB download. Clone OUTSIDE the project:

```sh
cd /path/to/parent-directory     # parent of src/
git clone --depth 1 https://github.com/cloud9esports/stl-hackathon-2026-grid-starter grid-data
export STL_DATA_DIR="$PWD/grid-data"
cd src
python3 tools/grid/aggregate.py                      # all VALORANT series incl. Game Changers (~30 min)
python3 tools/grid/aggregate.py --event-filter 'VCT|Masters'   # tier-1 only (regex on series.csv 'event'); this is what is bundled
python3 tools/grid/aggregate.py --event-filter 'VCT|Masters' --team Cloud9 --label 'VCT Americas' --out app/data/cloud9-lineup.json
```

Needs `zstd` (`brew install zstd`) or Python 3.14+ or `pip install zstandard` for the `.jsonl.zst` files. Python 3.12 stdlib otherwise.
The script prints samples per series to stderr and refuses to write if n < 1000 (`--min-n` to change), if the output is not the fixed aggregate shape, or if the data dir is inside the project.

Tests (synthetic data only): `python3 -m unittest discover tools/grid`

## Licence checklist (before every commit)
- [ ] `grid-data/` is outside `src/` and `STL_DATA_DIR` points there.
- [ ] `git status` shows no `.jsonl`, `.zst`, `.csv` from GRID, no notebooks with outputs, no debug dumps.
- [ ] `app/data/pro-benchmarks.json` has only `available, metricLabel, source, n, quantilesMs (101), generatedAt`.
- [ ] `app/data/cloud9-lineup.json` has only name, duel count and median per player, each from at least 100 duels.
- [ ] No GRID rows, ids or match excerpts in code, tests, docs or screenshots (tests use synthetic data).
- [ ] The source label says GRID. The data licence ends with the hackathon: do not reuse the data after it.
