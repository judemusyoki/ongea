---
paths: ['**']
---

# GitHub workflow

How work reaches `main`: on a branch, through a pull request, after the checks pass.

## Branches

- Never commit to `main` directly. Cut a branch from an up-to-date `main`, one per pull request, and delete it after merging.
- Name: `<type>/<short-description>` — lowercase, words joined with hyphens.

| Type       | For                      | Example                             |
| ---------- | ------------------------ | ----------------------------------- |
| `feature/` | new functionality        | `feature/web-client`                |
| `fix/`     | a bug fix                | `fix/floor-not-released-on-timeout` |
| `chore/`   | tooling, config, deploys | `chore/render-deploy-config`        |
| `docs/`    | documentation only       | `docs/architecture-update`          |

- If the work has a GitHub issue, put its number first: `feature/12-web-client`.

## Pull requests

- Target `main`. Title in the imperative, like a commit subject: "Add the web client".
- The body says what changed and how it was checked. End it with `Closes #<issue>` when there is one.
- Draft the title and body, show them, and open the PR only on a yes. Never merge a PR — the developer merges.

## Checks a PR must pass

`main` requires these status checks before a PR can merge:

| Check        | Runs                                                      | Defined in                 |
| ------------ | --------------------------------------------------------- | -------------------------- |
| `Checks`     | Prettier, ESLint, typecheck, Vitest, the web client build | `.github/workflows/ci.yml` |
| `Playwright` | the E2E specs: the server, and the web client in Chromium | `.github/workflows/ci.yml` |
| `Vercel`     | a preview deployment of the web client (`vercel.json`)    | Vercel's GitHub app        |

- The check names are the job names in `ci.yml`. Renaming a job means updating the required checks in the repo settings.
- A new kind of check (a build, a new test suite) goes in `ci.yml` as a step of an existing job where it fits, so the required list stays short.
- The `Vercel` check only exists once the repository is imported in Vercel's dashboard. Add it to the required checks after its first run.
- Run `sh .husky/pre-commit` and `npm run test:e2e` locally before pushing: they are the same checks CI runs.

## Don't

- Don't push to `main`, and don't bypass or weaken a required check to get a PR through. Fix the failure.
- Don't put secrets in a workflow file. Use repository secrets (Settings → Secrets and variables → Actions).
- Don't commit unless asked.
