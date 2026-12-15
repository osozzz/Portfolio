---
title: "Project status"
last_updated: 2026-12-15
---

# Project status

One-screen summary of where the project stands. It links to the canonical documents instead of repeating them. Update it, and `last_updated`, whenever a gate, the active work or a decision changes; `pnpm docs:validate` fails when it is more than 30 days old.

## Gates

| Gate | State | Source |
|---|---|---|
| Documentation baseline | Passed: DOC-00 to DOC-52 and ADR-001 to ADR-010 approved | [docs/README.md](README.md) |
| V0 repository bootstrap | Cleared; foundations in progress | [DOC-51](04-technical-architecture/DOC-51-repository-cicd-developer-experience-implementation.md), [#88](https://github.com/osozzz/Portfolio/issues/88) |
| V0 architecture prototypes | Open: the nine prototypes must pass before V1.0 feature code | [#95](https://github.com/osozzz/Portfolio/issues/95) |
| First release `v0.1.0` | Waiting for the V0 gate | [#127](https://github.com/osozzz/Portfolio/issues/127) |

## Done in V0

- Astro with React islands, quality checks and a protected `main` with six required checks: `fast`, `standard`, `database`, `cv`, `dependency-review`, `codeql`.
- Local database (Postgres 17, one-step `pnpm setup`), canonical professional content, the bilingual CV pipeline, design tokens with core components and Storybook.
- See [CHANGELOG.md](../CHANGELOG.md) for the full list.

## Active work

| Issue | What |
|---|---|
| [#98](https://github.com/osozzz/Portfolio/issues/98) | Repository governance; waits on the Wiki ([#87](https://github.com/osozzz/Portfolio/issues/87)) |
| [#99](https://github.com/osozzz/Portfolio/issues/99) | Development and validation foundation; waits on [#87](https://github.com/osozzz/Portfolio/issues/87), [#89](https://github.com/osozzz/Portfolio/issues/89) and [#95](https://github.com/osozzz/Portfolio/issues/95) |
| [#89](https://github.com/osozzz/Portfolio/issues/89) | ES/EN routing and locale switching (in review) |
| [#95](https://github.com/osozzz/Portfolio/issues/95) | The nine architecture prototypes ([#100](https://github.com/osozzz/Portfolio/issues/100)–[#106](https://github.com/osozzz/Portfolio/issues/106), [#114](https://github.com/osozzz/Portfolio/issues/114), [#115](https://github.com/osozzz/Portfolio/issues/115)) |
| [#128](https://github.com/osozzz/Portfolio/issues/128) | Held dependency versions |

## Recent decisions

| Date | Decision | Record |
|---|---|---|
| 15/12/2026 | `/en` and `/es` only; root `/` negotiates with a 307; unsupported locales are a 404; client bundle targets the DOC-50 browser floor | [DOC-10 §3A](01-product/DOC-10-localization-i18n.md), [DOC-50 §31](04-technical-architecture/DOC-50-testing-quality-engineering-strategy.md) |
| 15/12/2026 | Design tokens in one CSS file; Storybook 11 for component review; visual regression documented, not yet active | [DOC-50 §44](04-technical-architecture/DOC-50-testing-quality-engineering-strategy.md), [#90](https://github.com/osozzz/Portfolio/issues/90) |
| 15/12/2026 | CV generated from canonical content with RenderCV; PDFs are build outputs | [DOC-37](03-visual-design/DOC-37-rendercv-pipeline.md) |
| 11/12/2026 | Domain is `alejosorno.space` | [DOC-48](04-technical-architecture/DOC-48-infrastructure-environments-dns-deployment-architecture.md) |
| 11/12/2026 | Postgres 17 baseline with deny-by-default privileges | [ADR-010](decisions/ADR-010-postgres-baseline.md) |
