# Security policy

[简体中文](./SECURITY.zh-CN.md)

CloseLoop may contain personally sensitive decisions and reflections. Treat all loop content as private data when handling security reports or deployment configuration.

## Reporting a vulnerability

Use GitHub Private vulnerability reporting for security issues. Never put credentials, deployment identifiers, database exports, screenshots of real records, or reproduction steps that could expose another person's data in a public issue.

Ordinary bugs may be reported publicly, but every reproduction must use entirely fictional data.

## Deployment boundary

CloseLoop is designed for one user and does not include an application-level account system. Every internet-facing deployment must add authentication and access control at the hosting layer.

Before deployment, confirm that:

- only the intended user can access the site;
- the deployment uses a dedicated D1 database with least-privilege access;
- `.env`, `.dev.vars`, local databases, and `.openai/hosting.json` stay out of Git;
- backup, restore, and deletion procedures have been tested;
- production data is never copied into development environments or public issues;
- the application is served only over HTTPS.

## Data handling

- Product records are stored in D1.
- Browser `localStorage` stores device-local theme and language preferences only.
- `/api` responses use `Cache-Control: private, no-store`.
- The service worker never caches `/api` requests.
- The project includes no AI provider, analytics SDK, or external data integration.
