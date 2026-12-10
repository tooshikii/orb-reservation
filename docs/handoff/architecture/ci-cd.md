# CI/CD

All checks run in GitHub Actions, not the host's build system, so the pipeline stays the same if the host changes.

## On every pull request

1. `pnpm install --frozen-lockfile`.
2. Lint and format check.
3. Type check.
4. Unit tests (Vitest), above all slot rules.
5. Migrations apply cleanly to an empty Postgres (service container).
6. Integration tests (Postgres service container, MSW, recording email).
7. Build, deploy a preview, run Playwright smoke tests on it: book, change, cancel.

## On merge to `main`

1. Apply DB migrations to production as their own step, before the new app goes live.
2. Deploy.
3. Smoke test on the live site: a booking page loads, free slots show.

## Environments

- Preview (one per PR): test DB, test Google account, Resend test addresses.
- Production.
- Add staging only at rollout to 5 to 6 stylists.

Secrets in GitHub environments and the host. Renovate or Dependabot for package updates.
