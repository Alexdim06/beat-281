#!/usr/bin/env python3
"""Count round-level attacker win rates from the external GRID match feeds."""
from __future__ import annotations

import argparse
import csv
import json
import os
import re
import sys
from collections import Counter
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

from aggregate import ROOT, learn_teams, open_text, team_id

DEFAULT_OUT = ROOT / "app" / "data" / "pro-calls.json"
MIN_N = 300
ALLOWED_KEYS = {"available", "metricLabel", "source", "minN", "situations"}
ROW_KEYS = {"attackers", "defenders", "armed", "n", "winPct"}
DEATHS = {"player-killed-player", "player-teamkilled-player", "player-selfkilled-player"}
REVIVES = {"player-revived-player", "player-selfrevived-player"}
RELEVANT = re.compile('"(?:game-started-round|game-ended-round|series-started-game|team-won-round|'
                      '(?:player|team)-completed-plantBomb|player-(?:killed|teamkilled|selfkilled|revived|selfrevived)-player)"')


def series_counts(lines, valid_games: set[str] | None = None) -> Counter:
    """Count each observed situation once per completed round and winner."""
    counts = Counter()
    team_of = {}
    sides = {}
    dead = {}
    seen = set()
    active = False
    armed = False

    def side_of(entity):
        state = entity.get("state") or {}
        side = state.get("side") or sides.get(team_id(entity, team_of)) or sides.get(str(entity.get("id")))
        if side not in ("attacker", "defender"):
            raise ValueError("Cannot determine a player's or winner's round side")
        return side

    def remember():
        attackers = 5 - sum(side == "attacker" for side in dead.values())
        defenders = 5 - sum(side == "defender" for side in dead.values())
        if 1 <= attackers <= 5 and 1 <= defenders <= 5:
            seen.add((attackers, defenders, armed))

    for line in lines:
        if not RELEVANT.search(line):
            continue
        for ev in json.loads(line).get("events") or []:
            if ev.get("seriesState"):
                learn_teams(ev["seriesState"], team_of)
            typ = ev.get("type")
            if typ in ("series-started-game", "game-ended-round"):
                active = False
            elif typ == "game-started-round":
                game = str((ev.get("actor") or {}).get("id"))
                active = valid_games is None or game in valid_games
                if not active:
                    continue
                teams = (((ev.get("target") or {}).get("state") or {}).get("teams") or [])
                sides = {str(t["id"]): t.get("side") for t in teams if t.get("id") is not None}
                dead = {}
                seen = set()
                armed = False
                remember()
            elif active and typ in DEATHS:
                target = ev.get("target") or {}
                if target.get("id") is None:
                    raise ValueError("Death event is missing its victim")
                player = str(target["id"])
                if player not in dead:
                    dead[player] = side_of(target)
                    remember()
            elif active and typ in REVIVES:
                target = ev.get("target") or {}
                if target.get("id") is None:
                    raise ValueError("Revive event is missing its target")
                player = str(target["id"])
                if player in dead:
                    del dead[player]
                    remember()
            elif active and not armed and typ in ("player-completed-plantBomb", "team-completed-plantBomb"):
                armed = True
                remember()
            elif active and typ == "team-won-round":
                won = side_of(ev.get("actor") or {}) == "attacker"
                counts.update((*situation, won) for situation in seen)
                active = False
    return counts


def build_output(counts: Counter, source: str) -> dict:
    situations = []
    keys = sorted({key[:3] for key in counts})
    for attackers, defenders, armed in keys:
        wins = counts[(attackers, defenders, armed, True)]
        n = wins + counts[(attackers, defenders, armed, False)]
        if n >= MIN_N:
            situations.append({"attackers": attackers, "defenders": defenders, "armed": armed,
                               "n": n, "winPct": round(100 * wins / n)})
    out = {"available": True, "metricLabel": "attacker round win rate", "source": source,
           "minN": MIN_N, "situations": situations}
    check_aggregate_only(out)
    return out


def check_aggregate_only(out: dict) -> None:
    if set(out) != ALLOWED_KEYS or out["available"] is not True or out["minN"] != MIN_N:
        raise SystemExit("Refusing: unexpected aggregate shape or minimum")
    if not isinstance(out["metricLabel"], str) or not isinstance(out["source"], str):
        raise SystemExit("Refusing: invalid labels")
    if not isinstance(out["situations"], list) or not out["situations"]:
        raise SystemExit("Refusing: no qualifying situations")
    seen = set()
    for row in out["situations"]:
        if not isinstance(row, dict) or set(row) != ROW_KEYS:
            raise SystemExit("Refusing: unexpected situation keys")
        a, d, armed, n, pct = (row[k] for k in ("attackers", "defenders", "armed", "n", "winPct"))
        if (type(a) is not int or not 1 <= a <= 5 or type(d) is not int or not 1 <= d <= 5
                or type(armed) is not bool or type(n) is not int or n < MIN_N
                or type(pct) is not int or not 0 <= pct <= 100 or (a, d, armed) in seen):
            raise SystemExit("Refusing: invalid or insufficient situation aggregate")
        seen.add((a, d, armed))


def count_file(args) -> Counter:
    path, valid_games = args
    with open_text(path) as fh:
        return series_counts(fh, valid_games)


def requested_comparisons(counts: Counter) -> list[str]:
    lines = []
    for players in (2, 1):
        for armed in (False, True):
            wins = counts[(players, players, armed, True)]
            n = wins + counts[(players, players, armed, False)]
            result = f"{round(100 * wins / n)}% (n={n})" if n else "no rounds"
            if n < MIN_N:
                result += "; below minimum, omitted from JSON"
            lines.append(f"{players}v{players} {'armed' if armed else 'unarmed'}: {result}")
    return lines


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--data-dir", default=os.environ.get("STL_DATA_DIR"))
    ap.add_argument("--out", default=str(DEFAULT_OUT))
    ap.add_argument("--event-filter", default="VCT|Masters", help="regex on series.csv event")
    ap.add_argument("--workers", type=int, default=min(4, os.cpu_count() or 1))
    args = ap.parse_args(argv)
    if not args.data_dir:
        sys.exit("Set STL_DATA_DIR (or --data-dir) to the GRID starter clone OUTSIDE the project.")
    if args.workers < 1:
        sys.exit("--workers must be at least 1")
    data = Path(args.data_dir).resolve()
    if data == ROOT or ROOT in data.parents:
        sys.exit("Refusing: data dir is inside the project; licence forbids it.")
    val = data / "val"
    with open(val / "series.csv", newline="", encoding="utf-8") as f:
        rows = [r for r in csv.DictReader(f) if re.search(args.event_filter, r.get("event") or "")]
    games_csv = data / "meta" / "games.csv"
    valid_games = None
    if games_csv.exists():
        with open(games_csv, newline="", encoding="utf-8") as f:
            valid_games = {g["game_id"] for g in csv.DictReader(f)
                           if g.get("title") == "val" and g.get("session_valid") == "True"}
    paths = [val / Path(r["file"]).name for r in rows if (val / Path(r["file"]).name).exists()]
    counts = Counter()
    with ProcessPoolExecutor(max_workers=args.workers) as pool:
        for result in pool.map(count_file, ((p, valid_games) for p in paths)):
            counts.update(result)
    years = sorted({(r.get("scheduled_start") or "")[:4] for r in rows} - {""})
    span = f"{years[0]}-{years[-1][2:]}" if len(years) > 1 else (years[0] if years else "")
    source = f"pro tier-1 matches {span} (GRID)".replace("  ", " ")
    out = build_output(counts, source)
    Path(args.out).write_text(json.dumps(out, indent=2) + "\n", encoding="utf-8")
    print(f"wrote {args.out}: {len(out['situations'])} situations from {len(paths)} series", file=sys.stderr)
    for line in requested_comparisons(counts):
        print(line, file=sys.stderr)
    return 0


if __name__ == "__main__":
    sys.exit(main())