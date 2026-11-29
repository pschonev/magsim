"""Pooled dashboard statistics weigh every board equally; per-board and per-twist-card statistics keep all races."""

from pathlib import Path

import msgspec
import polars as pl
import pytest

from magsim.analysis.filters import FilteredDataset, balance_boards
from magsim.web import (
    Dataset,
    analyze,
    apply_filter,
    default_filter,
    get_metadata,
    load_dataframes,
)
from magsim.web.schemas import AnalysisFilterDTO

REPO_ROOT = Path(__file__).resolve().parents[1]
RESULTS_DIR = REPO_ROOT / "docs" / "results"
TWISTY_BOARD = "TwistyTwirl"
TWISTY_SAMPLE = 2000
OTHER_SAMPLE = 500


@pytest.fixture(scope="module")
def dataset() -> Dataset:
    """A sample of the committed snapshot that oversamples Twisty Twirl, like the real batch."""
    races = pl.read_parquet(RESULTS_DIR / "races.parquet")
    sample_size = pl.when(pl.col("board") == TWISTY_BOARD).then(TWISTY_SAMPLE).otherwise(OTHER_SAMPLE)
    races = races.filter(pl.int_range(pl.len()).over("board") < sample_size)
    results = pl.read_parquet(RESULTS_DIR / "racer_results.parquet").join(
        races.select("config_hash"),
        on="config_hash",
        how="semi",
    )
    return load_dataframes(races, results)


@pytest.fixture(scope="module")
def default_view(dataset: Dataset) -> AnalysisFilterDTO:
    return default_filter(get_metadata(dataset))


@pytest.fixture(scope="module")
def filtered(dataset: Dataset, default_view: AnalysisFilterDTO) -> FilteredDataset:
    selected = apply_filter(dataset, default_view)
    assert selected.races["board"].n_unique() > 1
    return selected


def board_counts(races: pl.DataFrame) -> dict[str, int]:
    return dict(races.group_by("board").len().iter_rows())


def test_every_present_board_keeps_the_smallest_boards_race_count(filtered: FilteredDataset) -> None:
    before = board_counts(filtered.races)
    races, _ = balance_boards(filtered.races, filtered.racer_results)

    assert board_counts(races) == dict.fromkeys(before, min(before.values()))


def test_balancing_is_deterministic_and_independent_of_row_order(filtered: FilteredDataset) -> None:
    first, _ = balance_boards(filtered.races, filtered.racer_results)
    again, _ = balance_boards(filtered.races, filtered.racer_results)
    shuffled, _ = balance_boards(filtered.races.reverse(), filtered.racer_results.reverse())

    assert first.equals(again)
    assert set(first["config_hash"]) == set(shuffled["config_hash"])


def test_results_follow_their_races(filtered: FilteredDataset) -> None:
    races, results = balance_boards(filtered.races, filtered.racer_results)

    assert set(results["config_hash"]) == set(races["config_hash"])
    rows_before = filtered.racer_results.group_by("config_hash").len()
    rows_after = results.group_by("config_hash").len()
    changed = rows_after.join(rows_before, on="config_hash", suffix="_before").filter(
        pl.col("len") != pl.col("len_before"),
    )
    assert changed.is_empty()


def test_a_single_board_keeps_all_its_races(dataset: Dataset, default_view: AnalysisFilterDTO) -> None:
    twisty_only = apply_filter(dataset, msgspec.structs.replace(default_view, boards=[TWISTY_BOARD]))
    races, results = balance_boards(twisty_only.races, twisty_only.racer_results)

    assert races.height == twisty_only.races.height
    assert results.height == twisty_only.racer_results.height
    analysis = analyze(twisty_only)
    assert analysis.filtered_race_count == analysis.unbalanced_race_count == twisty_only.races.height


def test_analysis_pools_balanced_boards_but_keeps_every_race_per_cell(filtered: FilteredDataset) -> None:
    analysis = analyze(filtered)
    boards = board_counts(filtered.races)
    balanced_races, balanced_results = balance_boards(filtered.races, filtered.racer_results)

    assert analysis.error is None
    assert analysis.unbalanced_race_count == filtered.races.height
    assert analysis.filtered_race_count == balanced_races.height == min(boards.values()) * len(boards)
    assert analysis.filtered_race_count < analysis.unbalanced_race_count
    assert analysis.filtered_result_count == balanced_results.height

    grand_total = [
        cell.games_count
        for cell in analysis.environment_matrix
        if cell.board is None and cell.racer_count is None
    ]
    assert sum(grand_total) == balanced_results.height
    assert sum(row.races_run for row in analysis.racer_stats) == balanced_results.height

    full_rows = filtered.racer_results.join(filtered.races.select("config_hash", "board"), on="config_hash")
    for board, rows in dict(full_rows.group_by("board").len().iter_rows()).items():
        per_board = [
            cell.games_count
            for cell in analysis.environment_matrix
            if cell.board == board and cell.racer_count is not None and cell.twist is None
        ]
        assert sum(per_board) == rows
        assert sum(row.race_count for row in analysis.global_dynamics if row.board == board) == boards[board]


def test_twist_combo_stats_count_every_filtered_race(filtered: FilteredDataset) -> None:
    analysis = analyze(filtered)
    combos = pl.col("board").eq(TWISTY_BOARD) & (pl.col("twists").list.len() > 1)
    full = filtered.races.filter(combos).height
    balanced = balance_boards(filtered.races, filtered.racer_results)[0].filter(combos).height

    assert full > balanced
    for ordered in (True, False):
        assert sum(c.races for c in analysis.twist_combo_stats if c.ordered == ordered) == full
