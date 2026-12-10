# 0001 Auth library: Better Auth

Date: 2026-12-10 · Status: accepted

## Context

Handoff leaves it open: Better Auth or Auth.js, Google sign-in for stylists and admin, users in the app DB
(Drizzle, Postgres). Sign-in must also get offline calendar access (refresh token) in the same consent.
No self sign-up: admin invites. A test-only email login is needed for Playwright.

## Decision

Better Auth (1.7).

## Why

- Drizzle adapter is first-party; auth tables live in our schema and migrations.
- Google provider takes `accessType: "offline"`, `prompt` and extra scopes directly, so one consent covers
  sign-in and calendar.
- `account.encryptOAuthTokens` encrypts stored access and refresh tokens.
- Hooks on user create let us refuse anyone the admin did not invite.
- Auth.js maintenance moved under the Better Auth team in 2025; new projects are pointed to Better Auth.
- Plugins exist for the test-only login (email/password or a custom endpoint, behind `E2E_LOGIN`).

## Consequences

- Tables `user`, `session`, `account`, `verification` follow Better Auth's shape. App `user` adds `role`.
- Data model lists `stylist.google_refresh_token` (encrypted). Better Auth also stores the token on `account`.
  The column stays (handoff wins); which copy the calendar adapter reads is settled in build step 4.
- `AUTH_SECRET` maps to `BETTER_AUTH_SECRET` in the auth config.
