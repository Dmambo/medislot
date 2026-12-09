# 11 – Git workflow

## Branches
| Branch | Role |
|--------|------|
| `main` | Final, stable version. Only receives the finished project from `dev`. This is what the evaluators see. |
| `dev` | Integration branch. Every feature branch is merged here. |
| `feature/...` | One branch per build step, created from `dev`, merged back into `dev`. |

## Feature branches (one per build step, see 08)
| Step | Branch |
|------|--------|
| 1 | `feature/database` |
| 2 | `feature/backend-core` |
| 3 | `feature/auth` |
| 4 | `feature/frontend-booking` |
| 5 | `feature/doctor-space` |
| 6 | `feature/admin` |
| 7 | `feature/tests` |
| 8 | `chore/deploy-readme` |

## Commit messages
Short, in English, with a prefix:
- `feat:` new feature – `feat: add free-slot calculation`
- `fix:` bug fix – `fix: block booking during doctor absence`
- `docs:` documentation – `docs: add git workflow`
- `chore:` setup, config – `chore: initial project structure`
- `test:` tests – `test: double booking returns 409`

## Flow
1. `git checkout dev` → `git pull`
2. `git checkout -b feature/<name>`
3. Work, commit, `git push -u origin feature/<name>`
4. On GitHub: Pull Request `feature/<name>` → `dev`, then merge
5. When everything is built: Pull Request `dev` → `main`, merge, tag `v1.0.0`

The developer pushes and merges; Claude writes the code on the right branch.

## History
- 2026-12-09 – Workflow agreed: main + dev + one feature branch per step.
