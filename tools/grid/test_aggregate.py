"""Tests with SYNTHETIC fixtures only (made up in a tempdir). No GRID data is used or stored."""
import csv
import json
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
import aggregate as ag  # noqa: E402

T0 = 1_700_000_000_000  # synthetic epoch ms


def env(ms, *events):
    from datetime import datetime, timezone
    ts = datetime.fromtimestamp((T0 + ms) / 1000, timezone.utc).isoformat(timespec="milliseconds").replace("+00:00", "Z")
    return json.dumps({"occurredAt": ts, "events": list(events)})


ROSTER = {"type": "series-started-game", "seriesState": {"games": [{"teams": [
    {"id": "T1", "players": [{"id": "a"}, {"id": "a2"}]},
    {"id": "T2", "players": [{"id": "b"}]}]}]}}


def dmg(x, y, src="vandal"):
    return {"type": "player-damaged-player", "target": {"id": y},
            "actor": {"id": x, "stateDelta": {"round": {"damageDealtSources": [{"source": {"name": src}}]}}}}


def kill(x, y):
    return {"type": "player-killed-player", "actor": {"id": x}, "target": {"id": y}}


class SeriesSamples(unittest.TestCase):
    def run_lines(self, *lines):
        return ag.series_samples([env(0, ROSTER), *lines])

    def test_return_fire_measured(self):
        self.assertEqual(self.run_lines(env(1000, dmg("a", "b")), env(1250, dmg("b", "a"))), [250.0])

    def test_who_names_the_player_who_hit_back(self):
        who = []
        lines = [env(0, ROSTER), env(1000, dmg("a", "b")), env(1250, dmg("b", "a"))]
        self.assertEqual((ag.series_samples(lines, who=who), who), ([250.0], ["b"]))

    def test_lineup_is_alphabetical_and_refuses_small_samples(self):
        samples, who = [300.0] * 100 + [200.0] * 100, ["1"] * 100 + ["2"] * 100
        self.assertEqual(ag.lineup(samples, who, {"2": "Zed", "1": "amy"}),
                         [{"name": "amy", "n": 100, "medianMs": 300}, {"name": "Zed", "n": 100, "medianMs": 200}])
        with self.assertRaises(SystemExit):
            ag.lineup(samples[:150], who[:150], {"1": "amy", "2": "Zed"})

    def test_same_moment_and_too_slow_excluded(self):
        self.assertEqual(self.run_lines(env(1000, dmg("a", "b"), dmg("b", "a"))), [])
        self.assertEqual(self.run_lines(env(1000, dmg("a", "b")), env(3000, dmg("b", "a"))), [])

    def test_teammate_and_dead_victim_excluded(self):
        self.assertEqual(self.run_lines(env(1000, dmg("a", "a2")), env(1300, dmg("a2", "a"))), [])
        self.assertEqual(self.run_lines(env(1000, dmg("a", "b")), env(1100, kill("a", "b")), env(1300, dmg("b", "a"))), [])

    def test_only_first_hit_back_counts_and_initiator_not_counted(self):
        s = self.run_lines(env(1000, dmg("a", "b")), env(1200, dmg("a", "b")), env(1300, dmg("b", "a")),
                           env(1400, dmg("b", "a")), env(1500, dmg("a", "b")))
        self.assertEqual(s, [300.0])

    def test_round_reset(self):
        self.assertEqual(self.run_lines(env(1000, dmg("a", "b")), env(1100, {"type": "game-started-round"}),
                                        env(1300, dmg("b", "a"))), [])

    def test_team_from_actor_state_and_game_filter(self):
        def d(x, tx, y, ty):
            e = dmg(x, y); e["actor"]["state"] = {"teamId": tx}; e["target"]["state"] = {"teamId": ty}
            return e
        start = {"type": "game-started-round", "actor": {"type": "game", "id": "g1"}}
        lines = [env(0, start), env(10, d("x", 1, "y", 2)), env(410, d("y", 2, "x", 1))]
        self.assertEqual(ag.series_samples(lines), [400.0])
        self.assertEqual(ag.series_samples(lines, valid_games={"g1"}), [400.0])
        self.assertEqual(ag.series_samples(lines, valid_games={"other"}), [])

    def test_utility_damage_ignored(self):
        self.assertEqual(self.run_lines(env(1000, dmg("a", "b", "incendiary")), env(1250, dmg("b", "a"))), [])


class Output(unittest.TestCase):
    def test_quantiles(self):
        q = ag.quantiles101([float(i) for i in range(1001)])
        self.assertEqual((len(q), q[0], q[50], q[100]), (101, 0, 500, 1000))

    def test_refuses_small_n(self):
        with self.assertRaises(SystemExit):
            ag.build_output([200.0] * 50, "synthetic")

    def test_refuses_row_like_output(self):
        out = ag.build_output([200.0 + i % 300 for i in range(2000)], "synthetic")
        self.assertEqual(set(out), ag.ALLOWED_KEYS)
        with self.assertRaises(SystemExit):
            ag.check_aggregate_only({**out, "rows": [1, 2]})
        with self.assertRaises(SystemExit):
            ag.check_aggregate_only({**out, "quantilesMs": [1] * 500})

    def test_main_end_to_end_synthetic(self):
        with tempfile.TemporaryDirectory() as d:
            val = Path(d, "val"); val.mkdir()
            lines = [env(0, ROSTER)]
            for i in range(300):  # 300 synthetic engagements, return fire 200..499 ms
                base = 10_000 * (i + 1)
                lines += [env(base, dmg("a", "b")), env(base + 200 + i, dmg("b", "a")), env(base + 5000, {"type": "game-started-round"})]
            Path(val, "events_1_grid.jsonl").write_text("\n".join(lines))
            with open(val / "series.csv", "w", newline="") as f:
                w = csv.writer(f); w.writerow(["series_id", "event", "scheduled_start", "file"])
                w.writerow(["1", "SYNTHETIC VCT", "2025-01-01T00:00:00Z", "val/events_1_grid.jsonl"])
            out = Path(d, "out.json")
            ag.main(["--data-dir", d, "--out", str(out), "--min-n", "200"])
            res = json.loads(out.read_text())
            self.assertEqual((res["n"], res["quantilesMs"][0], res["quantilesMs"][100]), (300, 200, 499))

    def test_refuses_data_inside_project(self):
        with self.assertRaises(SystemExit):
            ag.main(["--data-dir", str(ag.ROOT / "tools")])


if __name__ == "__main__":
    unittest.main()
