# Contributing

This repository currently has a single human project owner and maintainer: **Alejandro Osorno (`@osozzz`)**.

## Source of truth

Before changing product behavior, architecture, interface rules, security boundaries, data ownership, or release scope, read the relevant documents in `/docs` and applicable ADRs in `/docs/decisions`.

Authority order:

1. approved ADRs;
2. canonical domain specification;
3. dependent approved specifications;
4. implementation notes;
5. existing code.

Existing code does not override an approved specification.

## Workflow

1. Start from an assigned GitHub Issue.
2. Confirm acceptance criteria and dependencies.
3. Branch from the latest `main` using a short-lived branch.
4. Keep the change scoped to the Issue.
5. Add or update tests required by the affected contract.
6. Update canonical documentation when behavior or architecture changes.
7. Open a Pull Request and complete its checklist.
8. Resolve review findings and required checks.
9. Squash merge after the PR is ready.

Do not create permanent `develop`, `staging`, or release branches.

## Protected `main`

A repository ruleset named `main` protects the default branch (DOC-51 §18):

- changes reach `main` only through a pull request; every review conversation must be resolved;
- required checks, bound to GitHub Actions: `fast`, `standard`, `database`, `cv`, `dependency-review` and `codeql`. They are shown as `quality / fast`, `quality / standard`, `quality / database`, `quality / cv`, `security / dependency-review` and `security / codeql`;
- the branch must be up to date with `main` before merging (use "Update branch");
- squash merge only; history stays linear; force pushes and deleting `main` are blocked;
- merged branches are deleted automatically.

The project has a single maintainer, so no approving review is required (GitHub does not allow approving your own pull request). The maintainer reviews the pull request diff, its checks and its evidence before merging.

Renaming a required check is a governance change: update the ruleset in the same change (DOC-51 §19).

### Emergency bypass

Nobody bypasses the ruleset, including the owner. If a fix cannot wait for CI (for example, GitHub Actions is down), the owner:

1. sets the `main` ruleset to "Disabled" in Settings → Rules;
2. merges the smallest possible fix through a pull request;
3. sets the ruleset back to "Active" right away;
4. records the date, the reason, the pull request and the checks skipped in that pull request.

GitHub's audit log also records the ruleset changes.

## Branch naming

Use a concise intent prefix, for example:

- `feat/...`
- `fix/...`
- `chore/...`
- `docs/...`
- `test/...`
- `refactor/...`
- `security/...`

## Labels

Every issue carries one `type:` label and at least one `area:` label.

| Family | Labels |
|---|---|
| `type:` | `feature`, `bug`, `docs`, `spike`, `chore`, `security` |
| `area:` | `governance`, `infra`, `data`, `ci`, `content`, `i18n`, `design-system`, `automation` |
| `risk:` | `security`: the change touches authentication, privileges, secrets or personal data |
| `status:` | `blocked`, `needs-decision` |

`dependencies`, `javascript` and `github_actions` belong to Dependabot.

## Commit and authorship policy

Commit messages should describe the actual change clearly. The human project owner remains the author responsible for project work.

Automated tools must not add authorship or co-authorship trailers, credit notices, generated-by notices, promotional attribution, badges, or equivalent provenance metadata unless the project owner explicitly requests it for a specific external dependency or legal requirement.

## Pull Requests

A PR should include:

- linked Issue;
- concise summary;
- tests/verification performed;
- screenshots or recordings when visual behavior changes;
- documentation/ADR impact, including [docs/STATUS.md](docs/STATUS.md) when a gate, the active work or a decision changes (`pnpm docs:validate` fails when its `last_updated` is more than 30 days old);
- migration impact;
- security/privacy impact;
- known limitations.

## Dependencies

- Versions are exact. pnpm refuses releases younger than its `minimumReleaseAge` (1 day by default since pnpm 11), and Dependabot waits 3 days (`cooldown`).
- When a Dependabot PR fails with `ERR_PNPM_MINIMUM_RELEASE_AGE_VIOLATION`, a transitive dependency is still too new. Wait and re-run the checks. Never add a `minimumReleaseAgeExclude` to get around it.
- Deliberately held versions are tracked in #128 with the reason and a review date.
- Major updates go in their own PR (DOC-51 §71).

## Architecture changes

Do not silently change an approved architecture decision. If an implementation uncovers a genuine conflict, stop and raise a decision proposal or ADR before changing the contract.

## Security

Do not commit secrets, credentials, private tokens, production data, or sensitive user content. Follow `SECURITY.md` and the security architecture in `/docs`.
