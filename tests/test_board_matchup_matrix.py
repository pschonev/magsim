"""Board x opponent matrix: planted effects, noise calibration and a smoke run on the bundled data."""

from __future__ import annotations

import random
from collections.abc import Callable
from itertools import combinations
from pathlib import Path

import polars as pl
import pytest

from magsim.analysis.interactions import compute_board_matchup_matrix
from magsim.web.dashboard_api import (
    analyze,
    apply_filter,
    get_metadata,
    load_dataframes,
)
from magsim.web.schemas import AnalysisFilterDTO

REPO_ROOT = Path(__file__).resolve().parent.parent
RACES_PARQUET = REPO_ROOT / "docs" / "results" / "races.parquet"
RESULTS_PARQUET = REPO_ROOT / "docs" / "results" / "racer_results.parquet"
BASE_VP = 10.0
REPEATS = 2
NOISE_RACERS = 20
NOISE_BOARDS = 4
NOISE_RACES = 20000
NOISE_RACE_SIZE = 5

type VpRule = Callable[[str, str, str], float]


def two_player_field(
    racers: list[str],
    boards: list[str],
    vp: VpRule,
) -> tuple[pl.DataFrame, pl.DataFrame]:
    """Every pair of racers meets on every board; `vp(racer, board, opponent)` is the racer's final VP."""
    races: list[dict[str, str]] = []
    results: list[dict[str, str | float]] = []
    for board in boards:
        for first, second in combinations(racers, 2):
            for repeat in range(REPEATS):
                config_hash = f"{board}|{first}|{second}|{repeat}"
                races.append({"config_hash": config_hash, "board": board})
                results.append(
                    {
                        "config_hash": config_hash,
                        "racer_name": first,
                        "final_vp": vp(first, board, second),
                    },
                )
                results.append(
                    {
                        "config_hash": config_hash,
                        "racer_name": second,
                        "final_vp": vp(second, board, first),
                    },
                )
    return pl.DataFrame(results), pl.DataFrame(races)


def test_combination_that_hurts_every_racer_equally_is_adjusted_away() -> None:
    def vp(_racer: str, board: str, opponent: str) -> float:
        return BASE_VP / 2 if (board, opponent) == ("B1", "X") else BASE_VP

    results, races = two_player_field(
        ["R", "X", "Y", "Z", "W"], ["B1", "B2", "B3"], vp,
    )
    matrix = compute_board_matchup_matrix(results, races)

    cell = matrix.filter((pl.col("board") == "B1") & (pl.col("opponent_name") == "X"))
    assert cell.height > 1
    assert max(cell["relative_shift"].to_list()) < -0.1
    assert cell["adjusted_relative_shift"].to_list() == pytest.approx(
        [0.0] * cell.height, abs=1e-9,
    )


def test_combination_that_hurts_one_racer_is_that_racers_worst_adjusted_cell() -> None:
    def vp(racer: str, board: str, opponent: str) -> float:
        return 2.0 if (racer, board, opponent) == ("R", "B1", "X") else BASE_VP

    results, races = two_player_field(
        ["R", "X", "Y", "Z", "W"], ["B1", "B2", "B3"], vp,
    )
    matrix = compute_board_matchup_matrix(results, races)

    own = matrix.filter(pl.col("racer_name") == "R")
    worst = own.sort("adjusted_relative_shift").row(0, named=True)
    assert (worst["board"], worst["opponent_name"]) == ("B1", "X")
    assert worst["adjusted_relative_shift"] < -0.3
    others = matrix.filter(
        (pl.col("board") == "B1")
        & (pl.col("opponent_name") == "X")
        & (pl.col("racer_name") != "R"),
    )
    assert others.height > 0
    assert all(0 < v < 0.3 for v in others["adjusted_relative_shift"].to_list())


def test_std_error_is_calibrated_on_pure_noise() -> None:
    rng = random.Random(0)
    racers = [f"R{i}" for i in range(NOISE_RACERS)]
    boards = [f"B{i}" for i in range(NOISE_BOARDS)]
    races: list[dict[str, str]] = []
    results: list[dict[str, str | float]] = []
    for n in range(NOISE_RACES):
        config_hash = f"race{n}"
        races.append({"config_hash": config_hash, "board": rng.choice(boards)})
        results.extend(
            {
                "config_hash": config_hash,
                "racer_name": racer,
                "final_vp": float(rng.randint(0, 10)),
            }
            for racer in rng.sample(racers, NOISE_RACE_SIZE)
        )

    matrix = compute_board_matchup_matrix(pl.DataFrame(results), pl.DataFrame(races))

    outside = matrix.select(
        (pl.col("adjusted_relative_shift").abs() > 2 * pl.col("std_error")).mean(),
    ).item()
    assert 0.025 < outside < 0.075


def test_board_matchup_matrix_on_bundled_data() -> None:
    races = pl.read_parquet(RACES_PARQUET).head(150)
    results = pl.read_parquet(RESULTS_PARQUET).join(
        races.select("config_hash"), on="config_hash", how="semi",
    )
    dataset = load_dataframes(races, results)
    meta = get_metadata(dataset)
    flt = AnalysisFilterDTO(racers=meta.racers, boards=meta.boards, counts=meta.counts)

    analysis = analyze(apply_filter(dataset, flt))

    assert analysis.board_matchup_matrix
    assert all(cell.games_count > 0 for cell in analysis.board_matchup_matrix)
    assert {cell.board for cell in analysis.board_matchup_matrix} <= set(meta.boards)
