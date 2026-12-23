#!/usr/bin/env python3
"""Aggregate a pro "return-fire time" benchmark from the GRID VALORANT starter feeds.

Reads raw feeds from $STL_DATA_DIR (outside the repo) and writes ONLY aggregates
(n + 101 quantiles) to app/data/pro-benchmarks.json. See METRIC.md for the definition.

Python 3.12 stdlib only. .zst files are decompressed with compression.zstd (3.14+),
the `zstandard` package if installed, or the `zstd` CLI.
"""
from __future__ import annotations

import argparse
import csv
import io
import json
import os
import re
import shutil
import subprocess
import sys
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
DEFAULT_OUT = ROOT / "app" / "data" / "pro-benchmarks.json"
MIN_MS = 100    # below human reaction floor: the victim was already firing, not reacting
MAX_MS = 1500   # beyond this it is a new engagement, not a response to the hit
MIN_PLAYER_N = 100  # duels needed before one player's median is shown next to their name
MIN_N = 1000    # with fewer samples the 101 quantiles would be close to raw rows
ALLOWED_KEYS = {"available", "metricLabel", "source", "n", "quantilesMs", "generatedAt"}
METRIC_LABEL = "return-fire time (hit taken -> first hit back)"
# Guns only: utility/ultimate damage (molly ticks, ults) is not a duel the victim can react to.
GUNS = {"classic", "shorty", "frenzy", "ghost", "sheriff", "stinger", "spectre", "bucky", "judge",
        "bulldog", "guardian", "phantom", "vandal", "marshal", "outlaw", "operator", "ares", "odin"}


def open_text(path: Path) -> io.TextIOBase:
    if path.suffix != ".zst":
        return open(path, encoding="utf-8")
    try:
        from compression import zstd  # type: ignore  # Python 3.14+
        return io.TextIOWrapper(zstd.open(path, "rb"), encoding="utf-8")
    except ImportError:
        pass
    try:
        import zstandard  # type: ignore
        return io.TextIOWrapper(zstandard.ZstdDecompressor().stream_reader(open(path, "rb")), encoding="utf-8")
    except ImportError:
        pass
    if not shutil.which("zstd"):
        sys.exit("Need zstd: brew install zstd, or pip install zstandard, or Python 3.14+")
    out = subprocess.run(["zstd", "-dc", str(path)], check=True, capture_output=True).stdout
    return io.StringIO(out.decode("utf-8"))


def parse_ms(ts: str) -> float:
    return datetime.fromisoformat(ts.replace("Z", "+00:00")).timestamp() * 1000.0


def learn_teams(state: dict, team_of: dict[str, str]) -> None:
    """Player id -> team id from seriesState.games[].teams[].players[] (full or partial states)."""
    for game in state.get("games") or []:
        for team in game.get("teams") or []:
            for p in team.get("players") or []:
                if p.get("id") is not None and team.get("id") is not None:
                    team_of[str(p["id"])] = str(team["id"])


def team_id(side: dict, team_of: dict[str, str]) -> str | None:
    # Real feed: actor/target.state.teamId; roster fallback kept for partial states.
    t = (side.get("state") or {}).get("teamId")
    return str(t) if t is not None else team_of.get(str(side.get("id")))


def weapon(ev: dict) -> str | None:
    """Real feed: actor.stateDelta.round.damageDealtSources[0].source.name (one source per hit)."""
    srcs = ((ev.get("actor") or {}).get("stateDelta") or {}).get("round", {}).get("damageDealtSources") or []
    return (srcs[0].get("source") or {}).get("name") if len(srcs) == 1 else None


RELEVANT = ('"player-damaged-player"', '"player-killed-player"', '"game-started-round"',
            '"game-ended-round"', '"series-started-game"')


def series_samples(lines, min_ms: float = MIN_MS, max_ms: float = MAX_MS,
                   valid_games: set[str] | None = None, guns_only: bool = True,
                   who: list[str] | None = None) -> list[float]:
    """Return-fire times (ms) for one series feed. Each sample: A hits B first (B had not hit A
    in the last max_ms), then B's first hit back on A within [min_ms, max_ms], both still alive.
    `who`, when given, collects the id of the player (B) behind each sample."""
    team_of: dict[str, str] = {}
    last_hit: dict[tuple[str, str], float] = {}  # (attacker, victim) -> last damage time
    pending: dict[tuple[str, str], float] = {}   # (initiator, victim) -> time of opening hit
    out: list[float] = []
    game: str | None = None  # current map's GRID game id (actor.state.game.id is per-player, not the map)
    for line in lines:
        if not any(k in line for k in RELEVANT):
            continue  # speed: most envelopes (positions, abilities, items) are irrelevant
        env = json.loads(line)
        t = parse_ms(env["occurredAt"])
        for ev in env.get("events") or []:
            if ev.get("seriesState"):
                learn_teams(ev["seriesState"], team_of)
            typ = ev.get("type")
            if typ in ("game-started-round", "game-ended-round", "series-started-game"):
                last_hit.clear(); pending.clear()
                side = ev.get("actor") if typ.startswith("game-") else ev.get("target")
                game = str((side or {}).get("id"))
            elif typ == "player-killed-player":
                dead = str((ev.get("target") or {}).get("id"))
                for k in [k for k in pending if dead in k]:
                    del pending[k]
            elif typ == "player-damaged-player":
                a, v = ev.get("actor") or {}, ev.get("target") or {}
                aid, vid = str(a.get("id")), str(v.get("id"))
                ta, tv = team_id(a, team_of), team_id(v, team_of)
                if aid == vid or ta is None or tv is None or ta == tv:
                    continue  # self/team damage or unknown teams
                if guns_only and weapon(ev) not in GUNS:
                    continue
                if valid_games is not None and game not in valid_games:
                    continue
                # Does this hit answer an open engagement started by the victim?
                start = pending.pop((vid, aid), None)
                if start is not None and min_ms <= t - start <= max_ms:
                    out.append(t - start)
                    if who is not None:
                        who.append(aid)
                # Open an engagement only if the victim had not recently hit the attacker.
                prev = last_hit.get((vid, aid))
                if (aid, vid) not in pending and start is None and (prev is None or t - prev > max_ms):
                    pending[(aid, vid)] = t
                last_hit[(aid, vid)] = t
        for k in [k for k, s in pending.items() if t - s > max_ms]:
            del pending[k]
    return out


def quantiles101(values: list[float]) -> list[int]:
    s = sorted(values)
    res = []
    for k in range(101):
        pos = k / 100 * (len(s) - 1)
        lo = int(pos)
        hi = min(lo + 1, len(s) - 1)
        res.append(round(s[lo] + (s[hi] - s[lo]) * (pos - lo)))
    return res


def build_output(samples: list[float], source: str, min_n: int = MIN_N) -> dict:
    n = len(samples)
    if n < min_n:
        raise SystemExit(f"Refusing: n={n} < {min_n}; quantiles would expose near-raw rows.")
    out = {
        "available": True,
        "metricLabel": METRIC_LABEL,
        "source": source,
        "n": n,
        "quantilesMs": quantiles101(samples),
        "generatedAt": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
    }
    check_aggregate_only(out)
    return out


def check_aggregate_only(out: dict) -> None:
    """Licence guard: the output must be the fixed aggregate shape, nothing row-like."""
    if set(out) != ALLOWED_KEYS:
        raise SystemExit(f"Refusing: unexpected keys {set(out) ^ ALLOWED_KEYS}")
    q = out["quantilesMs"]
    if len(q) != 101 or not all(isinstance(x, int) for x in q) or q != sorted(q):
        raise SystemExit("Refusing: quantilesMs must be 101 sorted integers")
    if not isinstance(out["n"], int) or out["n"] < 101:
        raise SystemExit("Refusing: n too small for an aggregate")


def lineup(samples: list[float], who: list[str], names: dict[str, str], min_n: int = MIN_PLAYER_N) -> list[dict]:
    """One median per named player, alphabetical: the gaps are inside the sampling error, so this is no ranking."""
    out = []
    for pid, name in names.items():
        own = sorted(t for t, w in zip(samples, who) if w == pid)
        if len(own) < min_n:
            raise SystemExit(f"Refusing: {name} has n={len(own)} < {min_n}; too few duels for a fair median.")
        out.append({"name": name, "n": len(own), "medianMs": quantiles101(own)[50]})
    return sorted(out, key=lambda x: x["name"].lower())


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--data-dir", default=os.environ.get("STL_DATA_DIR"), help="GRID starter clone (default $STL_DATA_DIR)")
    ap.add_argument("--out", default=str(DEFAULT_OUT))
    ap.add_argument("--event-filter", default="", help="regex on series.csv 'event', e.g. 'VCT|Masters' (tier-1)")
    ap.add_argument("--min-n", type=int, default=MIN_N)
    ap.add_argument("--team", help="write one median per player of this team (exact name) instead of the benchmark")
    ap.add_argument("--label", default="pro tier-1 matches", help="source wording; avoid trademarks")
    args = ap.parse_args(argv)
    if args.team and args.out == str(DEFAULT_OUT):
        sys.exit("--team needs its own --out, or it would replace the benchmark.")
    if not args.data_dir:
        sys.exit("Set STL_DATA_DIR (or --data-dir) to the GRID starter clone OUTSIDE the project.")
    data = Path(args.data_dir).resolve()
    if data == ROOT or ROOT in data.parents:
        sys.exit("Refusing: data dir is inside the project; licence forbids it.")
    val = data / "val"
    with open(val / "series.csv", newline="", encoding="utf-8") as f:
        rows = [r for r in csv.DictReader(f) if re.search(args.event_filter, r.get("event") or "")
                and (not args.team or args.team in re.split(r" vs ", r.get("teams") or ""))]
    games_csv = data / "meta" / "games.csv"
    valid_games = None
    if games_csv.exists():
        with open(games_csv, newline="", encoding="utf-8") as f:
            valid_games = {g["game_id"] for g in csv.DictReader(f) if g.get("title") == "val" and g.get("session_valid") == "True"}
    samples: list[float] = []
    who: list[str] = []
    used = 0
    for r in rows:
        p = val / Path(r["file"]).name
        if not p.exists():
            continue
        with open_text(p) as fh:
            s = series_samples(fh, valid_games=valid_games, who=who)
        samples += s
        used += 1 if s else 0
        print(f"{p.name}: {len(s)}", file=sys.stderr)
    years = sorted({(r.get("scheduled_start") or "")[:4] for r in rows} - {""})
    span = f"{years[0]}-{years[-1][2:]}" if len(years) > 1 else (years[0] if years else "")
    source = f"{args.label} {span} (GRID)".replace("  ", " ")
    if args.team:
        with open(data / "meta" / "rosters.csv", newline="", encoding="utf-8") as f:
            names = {p["player_id"]: p["player_name"] for p in csv.DictReader(f)
                     if p["title"] == "val" and p["team_name"] == args.team}
        team = {"team": args.team, "metricLabel": METRIC_LABEL, "source": source, "players": lineup(samples, who, names)}
        Path(args.out).write_text(json.dumps(team, indent=2) + "\n", encoding="utf-8")
        print(f"wrote {args.out}: {len(team['players'])} players from {used} series", file=sys.stderr)
        return 0
    out = build_output(samples, source, args.min_n)
    Path(args.out).write_text(json.dumps(out, indent=2) + "\n", encoding="utf-8")
    print(f"wrote {args.out}: n={out['n']} from {used} series, p50={out['quantilesMs'][50]}ms", file=sys.stderr)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
