"""Round-level tests using invented events only."""
import csv
import json
import sys
import tempfile
import unittest
from collections import Counter
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
import calls  # noqa: E402


def env(*events):
    return json.dumps({"events": list(events)})


def start(game="g1", attacker="A", defender="D"):
    return {"type": "game-started-round", "actor": {"id": game}, "target": {"state": {"teams": [
        {"id": attacker, "side": "attacker"}, {"id": defender, "side": "defender"}]}}}


def player_event(kind, player, side):
    return {"type": kind, "target": {"id": player, "state": {"side": side}}}


def winner(side="attacker"):
    return {"type": "team-won-round", "actor": {"state": {"side": side}}}


END = {"type": "game-ended-round"}
PLANT = {"type": "player-completed-plantBomb"}


class RoundCounts(unittest.TestCase):
    def counts(self, *events, valid_games=None):
        return calls.series_counts([env(event) for event in events], valid_games)

    def test_enemy_kill_and_attacking_win(self):
        result = self.counts(start(), player_event("player-killed-player", "d1", "defender"), winner(), END)
        self.assertEqual(result, Counter({(5, 5, False, True): 1, (5, 4, False, True): 1}))

    def test_revive_and_repeated_situation_count_once(self):
        result = self.counts(start(), player_event("player-killed-player", "d1", "defender"),
                             player_event("player-revived-player", "d1", "defender"), winner("defender"), END)
        self.assertEqual(result, Counter({(5, 5, False, False): 1, (5, 4, False, False): 1}))

    def test_teammate_kill_decreases_victims_side(self):
        result = self.counts(start(), player_event("player-teamkilled-player", "a1", "attacker"), winner(), END)
        self.assertEqual(result, Counter({(5, 5, False, True): 1, (4, 5, False, True): 1}))

    def test_self_kill_and_self_revive(self):
        result = self.counts(start(), player_event("player-selfkilled-player", "a1", "attacker"),
                             player_event("player-selfrevived-player", "a1", "attacker"), winner(), END)
        self.assertEqual(result, Counter({(5, 5, False, True): 1, (4, 5, False, True): 1}))

    def test_arming_is_a_new_situation(self):
        result = self.counts(start(), PLANT, player_event("player-killed-player", "d1", "defender"), winner(), END)
        self.assertEqual(result, Counter({(5, 5, False, True): 1, (5, 5, True, True): 1,
                                          (5, 4, True, True): 1}))

    def test_team_only_arming_is_a_new_situation(self):
        team_plant = {"type": "team-completed-plantBomb"}
        result = self.counts(start(), team_plant, player_event("player-killed-player", "d1", "defender"), winner(), END)
        self.assertEqual(result, Counter({(5, 5, False, True): 1, (5, 5, True, True): 1,
                                          (5, 4, True, True): 1}))

    def test_player_and_team_arming_count_once_in_either_order(self):
        team_plant = {"type": "team-completed-plantBomb"}
        for first, second in ((PLANT, team_plant), (team_plant, PLANT)):
            with self.subTest(first=first["type"]):
                result = self.counts(start(), first, player_event("player-killed-player", "d1", "defender"),
                                     second, winner(), END)
                self.assertEqual(result, Counter({(5, 5, False, True): 1, (5, 5, True, True): 1,
                                                  (5, 4, True, True): 1}))

    def test_duplicate_deaths_and_revives_do_not_change_counts(self):
        kill = player_event("player-killed-player", "d1", "defender")
        revive = player_event("player-revived-player", "d1", "defender")
        result = self.counts(start(), revive, kill, kill, revive, revive, winner(), END)
        self.assertEqual(result, Counter({(5, 5, False, True): 1, (5, 4, False, True): 1}))

    def test_zero_alive_and_unfinished_round_are_not_counted(self):
        kills = [player_event("player-killed-player", f"a{i}", "attacker") for i in range(5)]
        result = self.counts(start(), *kills, winner("defender"), END, start(), PLANT, END)
        self.assertEqual(len(result), 5)
        self.assertTrue(all(1 <= row[0] <= 5 and not row[2] for row in result))

    def test_valid_game_filter_and_new_round_reset(self):
        result = self.counts(start("valid"), PLANT, winner(), END, start("invalid"), winner(), END,
                             start("valid"), winner("defender"), END, valid_games={"valid"})
        self.assertEqual(result, Counter({(5, 5, False, True): 1, (5, 5, True, True): 1,
                                          (5, 5, False, False): 1}))

    def test_missing_side_uses_team_id_and_team_switches(self):
        kill = {"type": "player-killed-player", "target": {"id": "p", "state": {"teamId": "A"}}}
        won = {"type": "team-won-round", "actor": {"id": "A"}}
        result = self.counts(start(attacker="D", defender="A"), kill, won, END)
        self.assertEqual(result, Counter({(5, 5, False, False): 1, (5, 4, False, False): 1}))


class Output(unittest.TestCase):
    def test_source_uses_filtered_series_years(self):
        with tempfile.TemporaryDirectory() as d:
            root = Path(d)
            (root / "val").mkdir()
            lines = [env(event) for _ in range(300) for event in (start(), winner(), END)]
            (root / "val" / "invented.jsonl").write_text("\n".join(lines), encoding="utf-8")
            out = root / "out.json"
            for years, expected in ((["2025"], "2025"), (["2025", "2024"], "2024-25")):
                with self.subTest(years=years):
                    with (root / "val" / "series.csv").open("w", newline="") as f:
                        w = csv.writer(f)
                        w.writerow(["event", "file", "scheduled_start"])
                        for year in years:
                            w.writerow(["SYNTHETIC VCT", "val/invented.jsonl", f"{year}-01-01"])
                        w.writerow(["OTHER", "val/invented.jsonl", "2026-01-01"])
                    calls.main(["--data-dir", d, "--out", str(out), "--workers", "1"])
                    result = json.loads(out.read_text(encoding="utf-8"))
                    self.assertEqual(result["source"], f"pro tier-1 matches {expected} (GRID)")

    def test_comparison_reports_below_threshold_without_adding_a_row(self):
        counts = Counter({(2, 2, True, True): 300, (1, 1, False, True): 2,
                          (1, 1, False, False): 3})
        self.assertIn("1v1 unarmed: 40% (n=5); below minimum, omitted from JSON",
                      calls.requested_comparisons(counts))
        self.assertEqual(len(calls.build_output(counts, "synthetic")["situations"]), 1)

    def test_minimum_and_percentage(self):
        counts = Counter({(2, 2, True, True): 121, (2, 2, True, False): 179,
                          (1, 1, False, True): 299})
        out = calls.build_output(counts, "synthetic")
        self.assertEqual(out["situations"], [{"attackers": 2, "defenders": 2, "armed": True,
                                             "n": 300, "winPct": 40}])
        calls.check_aggregate_only(out)

    def test_refuses_small_n_and_extra_keys(self):
        out = calls.build_output(Counter({(2, 2, True, True): 300}), "synthetic")
        for bad in ({**out, "rows": []},
                    {**out, "situations": [{**out["situations"][0], "n": 299}]},
                    {**out, "situations": [{**out["situations"][0], "player": "x"}]},
                    {**out, "minN": 299}):
            with self.subTest(bad=bad), self.assertRaises(SystemExit):
                calls.check_aggregate_only(bad)

    def test_end_to_end_filter_and_write(self):
        with tempfile.TemporaryDirectory() as d:
            root = Path(d)
            (root / "val").mkdir()
            (root / "meta").mkdir()
            lines = []
            for i in range(300):
                lines.extend([env(start()), env(PLANT), env(winner("attacker" if i < 180 else "defender")), env(END)])
            lines.extend([env(start("invalid")), env(winner()), env(END)])
            (root / "val" / "invented.jsonl").write_text("\n".join(lines), encoding="utf-8")
            with (root / "val" / "series.csv").open("w", newline="") as f:
                w = csv.writer(f)
                w.writerow(["event", "file"])
                w.writerow(["SYNTHETIC VCT", "val/invented.jsonl"])
                w.writerow(["OTHER", "val/invented.jsonl"])
            with (root / "meta" / "games.csv").open("w", newline="") as f:
                w = csv.writer(f)
                w.writerow(["title", "game_id", "session_valid"])
                w.writerow(["val", "g1", "True"])
                w.writerow(["val", "invalid", "False"])
            out = root / "out.json"
            calls.main(["--data-dir", d, "--out", str(out), "--event-filter", "VCT|Masters", "--workers", "1"])
            result = json.loads(out.read_text(encoding="utf-8"))
            self.assertEqual([(x["n"], x["winPct"], x["armed"]) for x in result["situations"]],
                             [(300, 60, False), (300, 60, True)])


if __name__ == "__main__":
    unittest.main()