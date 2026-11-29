"""Pure-Polars filtering and racer presets for simulation datasets."""

from __future__ import annotations

from dataclasses import dataclass
from functools import cache
from typing import Literal

import polars as pl

from magsim.core.agent import BooleanInteractive, SelectionInteractive
from magsim.core.registry import RACER_ABILITIES
from magsim.racers import get_ability_classes

type ComboMode = Literal["include", "exclude"]


@dataclass(frozen=True, slots=True)
class ComboFilter:
    """Inclusion or exclusion rule over a set of racers appearing together."""

    mode: ComboMode
    racers: tuple[str, ...]


@dataclass(frozen=True, slots=True)
class AnalysisFilter:
    """Filter criteria for selecting races and racer results."""

    racers: tuple[str, ...]
    boards: tuple[str, ...]
    counts: tuple[int, ...]
    combos: tuple[ComboFilter, ...] = ()
    forced_twists: tuple[str, ...] = ()
    excluded_twists: tuple[str, ...] = ()


@dataclass(frozen=True, slots=True)
class FilteredDataset:
    """Result of applying an AnalysisFilter to the raw simulation tables."""

    races: pl.DataFrame
    racer_results: pl.DataFrame
    error: str | None = None


def clean_races_df(df_races: pl.DataFrame) -> pl.DataFrame:
    """Normalize races DataFrame columns for browser and native Polars workflows."""
    if "racer_names" not in df_races.columns:
        return df_races
    if df_races.schema["racer_names"] == pl.List(pl.Utf8):
        return df_races
    return df_races.with_columns(
        pl.col("racer_names").cast(pl.List(pl.Utf8)).alias("racer_names"),
    )


def analysable_race() -> pl.Expr:
    """Races the analysis can use: finished without an error and lasting more than one turn."""
    return pl.col("error_code").is_null() & pl.col("total_turns").gt(1)


def analysable_results(df_races: pl.DataFrame, df_racer_results: pl.DataFrame) -> pl.DataFrame:
    """Racer results of analysable races only, so a filter that keeps every such race needs no copy.

    Returns the input itself when it holds no rows of other races (the shipped web data is pruned at build time).
    """
    invalid = df_races.filter(~analysable_race()).select("config_hash")
    if df_racer_results.join(invalid, on="config_hash", how="semi").is_empty():
        return df_racer_results
    return df_racer_results.join(invalid, on="config_hash", how="anti")


@cache
def get_automatic_racers() -> tuple[str, ...]:
    """Return sorted racer names whose abilities require no interactive player choices."""
    ability_classes = get_ability_classes()
    interactive_bases = (BooleanInteractive, SelectionInteractive)
    automatic: list[str] = []
    for racer_name, ability_names in RACER_ABILITIES.items():
        is_interactive = any(
            (cls := ability_classes.get(ability_name)) is not None
            and issubclass(cls, interactive_bases)
            for ability_name in ability_names
        )
        if not is_interactive:
            automatic.append(racer_name)
    return tuple(sorted(automatic))


@cache
def racers_with_decisions() -> tuple[str, ...]:
    """Return sorted racer names with at least one own ability that asks the player for a choice."""
    automatic = set(get_automatic_racers())
    return tuple(sorted(name for name in RACER_ABILITIES if name not in automatic))


def filter_dataset(
    df_races: pl.DataFrame,
    df_racer_results: pl.DataFrame,
    flt: AnalysisFilter,
) -> FilteredDataset:
    """Filter races and racer_results by boards, player counts, combos, and racer pool."""
    empty_races = df_races.head(0)
    empty_results = df_racer_results.head(0)

    if not flt.boards:
        return FilteredDataset(
            races=empty_races,
            racer_results=empty_results,
            error="Select at least one board.",
        )
    if not flt.counts:
        return FilteredDataset(
            races=empty_races,
            racer_results=empty_results,
            error="Select at least one racer count.",
        )

    min_required = max(flt.counts)
    if len(flt.racers) < min_required:
        return FilteredDataset(
            races=empty_races,
            racer_results=empty_results,
            error=(
                f"Need at least {min_required} racers selected, "
                f"but only {len(flt.racers)} selected."
            ),
        )

    if (flt.forced_twists or flt.excluded_twists) and "twists" not in df_races.columns:
        return FilteredDataset(
            races=empty_races,
            racer_results=empty_results,
            error="This dataset has no twist card information.",
        )

    races_clean = clean_races_df(df_races)
    mask: pl.Expr = (
        pl.col("board").is_in(list(flt.boards))
        & pl.col("racer_count").is_in(list(flt.counts))
        & analysable_race()
    )

    for combo in flt.combos:
        if not combo.racers:
            continue
        has_all = pl.all_horizontal(
            [pl.col("racer_names").list.contains(racer) for racer in combo.racers],
        )
        mask = mask & has_all if combo.mode == "include" else mask & (~has_all)

    for twist in flt.forced_twists:
        mask = mask & pl.col("twists").list.contains(twist).fill_null(value=False)
    for twist in flt.excluded_twists:
        mask = mask & ~pl.col("twists").list.contains(twist).fill_null(value=False)

    races_bc = races_clean.filter(mask)
    if races_bc.height == 0:
        return FilteredDataset(
            races=empty_races,
            racer_results=empty_results,
            error="No data matches filters.",
        )

    roster_ok = (
        df_racer_results.select("config_hash", "racer_name")
        .join(
            races_bc.select("config_hash", "racer_count"),
            on="config_hash",
            how="inner",
        )
        .group_by(["config_hash", "racer_count"])
        .agg(
            pl.col("racer_name").n_unique().alias("n_present"),
            pl.col("racer_name")
            .is_in(list(flt.racers))
            .all()
            .alias("all_in_pool"),
        )
        .filter(
            pl.col("all_in_pool") & (pl.col("n_present") == pl.col("racer_count")),
        )
        .select("config_hash")
    )

    eligible_hashes = roster_ok.unique()
    races_f = races_clean.join(eligible_hashes, on="config_hash", how="semi")
    all_eligible = eligible_hashes.height == df_racer_results["config_hash"].n_unique()
    results_f = (
        df_racer_results
        if all_eligible
        else df_racer_results.join(eligible_hashes, on="config_hash", how="semi")
    )

    if races_f.height == 0:
        return FilteredDataset(
            races=empty_races,
            racer_results=empty_results,
            error="No data matches filters.",
        )

    return FilteredDataset(races=races_f, racer_results=results_f)


def balance_boards(
    races: pl.DataFrame,
    results: pl.DataFrame,
) -> tuple[pl.DataFrame, pl.DataFrame]:
    """Keep as many races on every present board as the smallest board has: its races with the smallest config_hash.

    Config hashes are unique SHA-256 strings, so the choice is the same on every run and platform.
    Racer results follow their races; the inputs come back unchanged when no board is over-represented.
    """
    if races.is_empty():
        return races, results
    per_board = races.group_by("board").len()
    smallest = per_board["len"].min()
    if per_board["len"].max() == smallest:
        return races, results
    kept = (
        races.select("config_hash", "board")
        .sort("config_hash")
        .filter(pl.int_range(pl.len()).over("board") < smallest)
        .select("config_hash")
    )
    return (
        races.join(kept, on="config_hash", how="semi"),
        results.join(kept, on="config_hash", how="semi"),
    )
