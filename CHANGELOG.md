# Changelog

All notable changes to this project are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.5.0] - 2026-12-28

### Added

- `sessionTreeToMermaid(nodes)` renders session trees as Mermaid flowcharts, with status colours and branch and fix events ([#3](https://github.com/jose-compu/cpa-agents/issues/3)).
- The Pi `cpa:tree` command returns the Mermaid diagram in a new `mermaid` field.

## [0.4.1] - 2026-10-10

### Changed

- OpenClaw `cpa:fan-out` requires a non-empty `models` array.

## [0.4.0] - 2026-07-21

### Added

- `mapPar(items, fn, { concurrency, failFast })` for bounded concurrent fan-out.
