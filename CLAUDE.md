# CLAUDE.md

## Calliope fork

- This is Calliope's fork of microbit-foundation/microbit-connection. Work
  happens on `calliope-main`: branch off it and merge back into it. Other
  branches (upstream's and older Calliope ones such as `feature-add-calliope`)
  are not worked on.
- `calliope-main` is upstream's release (currently `v1.0.3`, merged in) plus
  Calliope's changes as commits on top. Each commit is one change, so the ones
  that are not Calliope-specific can go upstream as a pull request on their
  own; once upstream has merged one, the next upstream merge drops it here.
- The fork is not published and has no tags. The consumer is
  `@calliope-edu/mini-connection-widget`, which depends on it by commit:
  `github:calliope-edu/mini-connection#<sha>&path:/packages/microbit-connection`
  (pnpm). The editors get it through the widget and pin or patch nothing
  themselves.
- The library is used as committed: `packages/microbit-connection/build/` is
  checked in and must match `src/` (CI checks it). After changing `src/`, run
  `npm run build:lib` and commit `build/` with the change. The package has no
  lifecycle scripts (`prepack` and friends), so a git install runs nothing.
- Upgrading upstream: `git merge vX.Y.Z` (upstream tag), resolve, rebuild,
  commit `build/`, then move the widget's pin.
- KI-Training (`calliope-edu/ml-trainer`) still pins a commit from before the
  1.0 line (`c8d3eff3`, kept on branch `ki-training`). The workflow that
  bumped its lockfile on every push (`calliope-app-lockfile`) went with the
  move to 1.0.3, which KI-Training's code does not run on yet.
- The plan behind this: calliope-campus `docs/design/2026-editor-channels.md`,
  "Library forks", and the widget's README ("microbit-connection").

@AGENTS.md
