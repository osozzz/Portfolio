# Changelog

Notable changes to this project. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and versions follow [Semantic Versioning](https://semver.org/spec/v2.0.0.html). `v0.1.0` is tagged when the V0 gate (#95) passes.

## [Unreleased]

### Added

- Persistent shell: Astro's ClientRouter with the appearance control, a music player and a lazy three.js stage kept alive across routes, an ADR-005 music prompt saved as `portfolio.audio.v1`, focus and route announcement after each navigation, synthetic Project Detail and Contact routes, and browser tests in Chromium, Firefox and WebKit (#114).
- Local appearance preferences: theme, transparency and motion saved as a versioned `portfolio.appearance.v1` record, applied before first paint by a CSP-hashable inline script, a minimal header control that follows other tabs and the OS theme, and browser tests for first paint, reload, corrupt data, missing storage and axe in each mode (#106).
- Bilingual routing: `/en` and `/es` pages, root `/` negotiating the locale with a private 307 (cookie, then `Accept-Language`, then English), a bilingual 404 for unsupported locales, canonical and `hreflang` metadata, a language switch that keeps the page, and typed EN/ES interface catalogs validated for missing keys (#89).
- Supported browser floor in DOC-50 (Chrome/Edge 111, Firefox 114, Safari/iOS 16.4); the client bundle now targets it instead of Astro's `esnext`, and the build fails if the effective target drifts from the documented table (#99).
- `docs/STATUS.md`, a one-screen project status that `pnpm docs:validate` keeps fresh (fails after 30 days without an update) (#98).
- Design tokens for color, spacing, radius, type, motion, focus and the four glass materials (with reduced and off transparency), the `Surface`, `Button` and `WidgetShell` components with component tests, and Storybook (with a docs page per component) to preview them in every theme and mode; its build runs in `quality / standard` (#90).
- Bilingual CV pipeline: canonical content projected into RenderCV 2.8, EN/ES parity, one-page PDFs checked the way an ATS reads them, page previews, and the `quality / cv` check that publishes the PDFs as a run artifact (#93).
- Canonical professional content: validated schemas, cross-collection integrity, public-only selectors, the owner's real profile, experience, education, certifications with badges, skills and projects, and the home page reading from it (#92).
- Local database setup: an empty synthetic seed, `pnpm setup` for one-step local setup, and the required `quality / database` check (reset, pgTAP and lint of `public`) (#91).
- Astro app with React islands, strict TypeScript, ESLint, Prettier, Vitest and a server/client import boundary enforced by lint and the Vite build (#117).
- Contact without a form: a forwarded domain address with copy and `mailto:` actions (ADR-009, #118).
- Audio license register validated at build time, and four CC0 music tracks in Opus/WebM and AAC (#120, #121).
- CI quality checks `quality / fast` and `quality / standard` (docs validation, route budgets, Playwright smoke and axe), plus dependency review, CodeQL and Dependabot (#122).
- Postgres 17 baseline: pinned Supabase CLI, deny-by-default privileges, `pg_stat_statements` and `index_advisor`, and a pgTAP exposure guard (ADR-010, #140).
- `CHANGELOG.md` and a label taxonomy by type, area, risk and status (#127).

### Changed

- The CV now ships in four PDFs: English and Spanish, each with and without the photo (`Alejandro-Osorno-CV-{EN,ES}[-Photo].pdf`); before, only the Spanish one had the photo.
- The CV and the canonical profile now present a Full Stack profile: role bullets, three selected projects (Workbench Station added), skills in six lines, languages next to certifications and no visible update date. Project `patent_status` became `copyright_status`.
- Documentation baseline reopened for Astro, with ADR-004 to ADR-008, the SRS index and the Colombian legal baseline (#107 to #113, #116).
- Dependabot groups updates by package family and waits 3 days before proposing a release (#133).
- `main` is protected by a ruleset: pull requests only, four required checks, squash merges and linear history (#144).
- The project domain is `alejosorno.space`; `alejosorno.dev` is dropped (#146).
- Dependencies updated in one batch; `tar` and `css-what` are forced to patched releases through overrides (#150).
- Second dependency batch: Astro 7.5.2, Vite 8.4.4, Supabase CLI 3.7.0, Playwright 1.66.1, lint and type tooling, and CodeQL Action 4.39.7 (GHSA-r4rr-x8p7-qv2x); `domutils` is forced to a patched release.

[Unreleased]: https://github.com/osozzz/Portfolio/commits/main
