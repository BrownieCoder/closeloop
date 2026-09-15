<div align="center">

# CloseLoop

Documentation / 文档：**English** · [简体中文](./README.zh-CN.md)

### Capture, decide, close, then let it go.

A single-user PWA for unresolved questions and decisions. Capture a question, decide its current state,
and preserve the reasoning when you close or reopen it.

![Node.js 22+](https://img.shields.io/badge/Node.js-22%2B-315c49?style=flat-square&logo=nodedotjs&logoColor=white)
![React 19](https://img.shields.io/badge/React-19-315c49?style=flat-square&logo=react&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5.9-315c49?style=flat-square&logo=typescript&logoColor=white)
![PWA](https://img.shields.io/badge/PWA-installable-315c49?style=flat-square&logo=pwa&logoColor=white)
[![CI](https://github.com/BrownieCoder/closeloop/actions/workflows/ci.yml/badge.svg)](https://github.com/BrownieCoder/closeloop/actions/workflows/ci.yml)

[Run locally](#local-development) · [Engineering highlights](#engineering-highlights) · [Privacy boundaries](#privacy-boundaries) · [Tech stack](#tech-stack)

![CloseLoop social preview](public/og.en.png)

</div>

## Engineering highlights

| Design choice | Why it matters | Explore the implementation |
|---|---|---|
| Explicit decision lifecycle | Closing preserves a decision snapshot; reopening records the reason to revisit it. | [Domain model](lib/domain.ts) · [Persistence](db/loops.ts) |
| Typed API with input validation | Update fields, states, dates, and reopen answers are checked before changing a record. | [Loop API](app/api/loops/route.ts) · [API flow checks](tests/api-flow.mjs) |
| Separate data and asset caching | D1 holds decision records; the Service Worker skips `/api/` and API responses use `private, no-store`. | [Service Worker](public/sw.js) · [Data model](db/schema.ts) |
| Device-level language and appearance | English / Chinese interfaces and light / dark / system themes share the same product flow. | [Translations](lib/i18n/) · [Theme tests](tests/theme.test.ts) |

**Stack:** React 19, TypeScript, Cloudflare Workers, D1, and Drizzle ORM. [CI](.github/workflows/ci.yml) runs domain and UI-preference tests, type checking, linting, and the build.

**Status:** Early version for a single-user deployment. Internet-facing hosting requires authentication and access control at the hosting layer; see [Privacy boundaries](#privacy-boundaries).

## Why CloseLoop

Many things are not urgent, yet they keep returning because they have no explicit conclusion: Should I do this? Do I need to decide now? Is more comparison still worthwhile?

Traditional task managers are good at tracking what needs to be done. They are less suited to questions that have not become tasks. CloseLoop gives those questions a shorter path:

```text
Capture → Decide → Close → Forget
```

“Forget” does not mean deleting the question or pretending it never existed. It means recording the decision and its context, then allowing your attention to move on. If meaningful new information appears later, the question can be reopened with its history intact.

## A Complete Loop

```mermaid
flowchart LR
  A[Quick capture] --> B{Does this need attention now?}
  B -->|Yes| C[Now]
  B -->|Later| D[Later]
  B -->|Depends on something else| E[Waiting]
  C --> F[Record the current decision]
  D --> F
  E --> F
  F --> G[Close and keep a snapshot]
  G --> H{Has something materially changed?}
  H -->|No| I[Keep closed]
  H -->|Yes| J[Reopen]
```

## Understanding Intentional Stopping

CloseLoop is not about using more willpower to suppress a thought. It gives repeated thinking a boundary that can be checked:

- **Capture instead of memorizing.** Put the question somewhere reliable rather than keeping it active in your head.
- **Decide only its current state.** Handle it now, revisit it later, or wait for an external condition; you do not have to solve everything at once.
- **Allow a good-enough answer.** When further analysis produces no new information, record the current conclusion and stop adding effort.
- **Require a reason to reopen.** New facts, meaningful loss, or hard-to-reverse consequences may justify another review. Merely remembering the question may not.
- **Stay cautious with high-impact decisions.** For important health, legal, financial, or other specialist decisions, CloseLoop can preserve your reasoning but cannot replace qualified advice.

Closing is not a permanent commitment. It is a recorded, reviewable decision for the current stage.

CloseLoop is not a medical or mental-health product. It does not diagnose, treat, or promise outcomes, and it is not a substitute for professional support.

## Features

- Capture unresolved questions without classifying them first
- Move items through Inbox, Now, Later, Waiting, and Closed states
- Record impact, notes, who or what you are waiting for, the current decision, and a review date
- Preserve a decision snapshot when closing and a reflection record when reopening
- Use a rule-based review to check whether anything meaningful has changed
- Search titles, notes, and decisions, then filter by status or impact
- Show one low-pressure encouragement on Home each day without repeating within 100 days
- Use light, dark, or system appearance
- Use English by default or switch to Simplified Chinese; the preference stays on the current device
- Install as a PWA with mobile safe-area support

The current version intentionally includes no AI, analytics, advertising, streaks, gamification, collaboration, notifications, attachments, or external data integrations.

## Privacy Boundaries

CloseLoop may contain personal decisions and reasoning, so its deployment boundary matters more than its feature count:

- Product data uses D1 as its authoritative store and is not written to browser storage.
- `localStorage` stores only device-local appearance and language preferences.
- The Service Worker caches only the application shell and static assets, never `/api` data requests.
- API responses use `private, no-store` to reduce the risk of intermediaries retaining personal content.
- The current version sends no data to AI providers, analytics services, advertising services, or other third-party data services.
- The repository does not commit `.env` files, local databases, or hosting identifiers for a specific deployment.

> [!IMPORTANT]
> CloseLoop is designed for a single-user deployment and has no built-in account or authentication system. Before exposing it to the public internet, add reliable authentication and access control at the hosting layer. D1 data is not end-to-end encrypted; the deployer remains responsible for permissions, backups, and deletion policies.

## Local Development

Requires Node.js 22.13 or later.

```bash
git clone https://github.com/BrownieCoder/closeloop.git
cd closeloop
cp .env.example .env.local
npm ci
npm run dev
```

The development runtime creates a project-local D1 database and inserts four entirely fictional demo items on the first run. Once deleted, those demo items are not created again. Production databases start empty.

Common checks:

```bash
npm test
npm run typecheck
npm run lint
npm run build
```

## Self-hosting

CloseLoop targets Cloudflare Workers and D1. A self-hosted deployment needs:

1. A D1 database bound to the Worker as `DB`.
2. `NEXT_PUBLIC_SITE_URL` set to the public site URL so canonical and social-sharing URLs are generated correctly.
3. Your own build and Worker deployment process.
4. HTTPS, authentication, and access restrictions at the public entry point.
5. Backup, recovery, and deletion policies appropriate for the sensitivity of your records.

If you use OpenAI Sites, create a local hosting configuration from `.openai/hosting.example.json`. The real `.openai/hosting.json` contains deployment-specific identifiers and is therefore ignored by Git.

## Tech Stack

| Layer     | Choice                                                    |
| --------- | --------------------------------------------------------- |
| Interface | React 19, TypeScript 5.9, Tailwind CSS 4, Base UI, Lucide |
| Runtime   | vinext, Vite 8, Cloudflare Workers                        |
| Data      | Cloudflare D1, Drizzle ORM                                |
| PWA       | Web App Manifest, Service Worker                          |
| Quality   | Node.js Test Runner, Oxlint, Oxfmt, GitHub Actions        |

## Project Status

CloseLoop is an early version focused on a single-user loop. Reproducible bug reports and clearly scoped suggestions are welcome through GitHub Issues, but do not paste real personal records into public issues, screenshots, or logs.

## License

No open-source license has been declared yet. Until one is added, public visibility does not grant permission to copy, modify, or redistribute the repository contents.
