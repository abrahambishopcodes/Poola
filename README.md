# Poola

> Shared money, managed together.

Poola is a shared money management platform, for whenever money involves more than one person. It starts with four features: **expenses** (log a shared cost, with one balance per person), **expense groups** (keep logging costs and settle up together), **contribution groups** (raise a pool, with a fixed target or a fixed amount each) and **ajo/esusu** (everyone pays each cycle and members take turns collecting). For expenses and groups, only the person keeping track needs the app; everyone else gets a link to view what they owe, and in an expense group, add expenses. For ajo, every member needs the app.

> **Note:** "Poola" is a working name. The final name depends on naming tests and trademark checks, so keep the name easy to swap in code and copy.

---

## Repository layout

This is a **monorepo**. It holds every part of the Poola platform in one Git repository, with each part in its own top-level folder:

```
poola/
├── web/       # Marketing / landing site (Next.js + Tailwind CSS)
├── mobile/    # Mobile app (Expo / React Native)
└── backend/   # API server (NestJS)
```

| Project    | Stack                                   | Purpose                                                                 |
| ---------- | --------------------------------------- | ----------------------------------------------------------------------- |
| `web/`     | Next.js 16, React 19, Tailwind CSS 4    | Public landing page: pre-launch interest and pricing tests. Will later host the link view. |
| `mobile/`  | Expo SDK 58, React Native, Expo Router  | The main app for expenses, groups and ajo.                              |
| `backend/` | NestJS 12, Prisma 7, PostgreSQL, Redis, Vitest | API for accounts, expenses, groups, ajo, payments and notifications. |

**Each project is self-contained.** It has its own `package.json`, lockfile, `node_modules`, tooling config and `README.md`. There is no root-level workspace or shared build step. You install, run and test each project from inside its own folder.

➡️ **For installation and setup, see the `README.md` in each project folder.**

---

## Prerequisites

Each project's README lists its exact requirements. You will generally need:

- **Node.js**: a current LTS release
- **pnpm**: the package manager used by every project (each folder has a `pnpm-lock.yaml`)
- **Git**
- For `backend/`: Docker with Docker Compose for Redis, and the Neon Postgres URLs (ask Abraham)
- For `mobile/`: the Expo tooling, plus an iOS simulator, an Android emulator or the Expo Go app on a real device

Use **pnpm** for all projects so the lockfiles stay consistent. Don't commit `package-lock.json` or `yarn.lock` files. In `mobile/`, add dependencies with `npx expo install <package>` so you get versions that work with the current Expo SDK.

---

## Getting started

```bash
git clone <repo-url> poola
cd poola

# Then go into the project you want to work on and follow its README
cd web        # or: cd mobile, cd backend
```

Typical commands (check each project's `package.json` for the full list):

| Project    | Install        | Run in development   | Other                              |
| ---------- | -------------- | -------------------- | ---------------------------------- |
| `web/`     | `pnpm install` | `pnpm dev`           | `pnpm build`, `pnpm lint`          |
| `mobile/`  | `pnpm install` | `pnpm start`         | `pnpm ios`, `pnpm android`, `pnpm lint` |
| `backend/` | `pnpm install` | `pnpm redis:up`, then `pnpm start:dev` | `pnpm db:migrate`, `pnpm test`, `pnpm lint` |

---

## Key documents

| File                | What it covers                                                                 |
| ------------------- | ------------------------------------------------------------------------------ |
| `PRODUCT.md`        | Shared product truth: users, positioning, plan, constraints and principles. **Read this first.** |
| `docs/`             | Technical specifications and architecture docs for auth, expenses, groups and ajo. |
| `web/DESIGN.md`     | Design system: colours, typography and component rules for the Poola brand.    |
| `*/README.md`       | Setup and development guide for each project.                                  |
| `*/AGENTS.md`       | Notes for AI coding assistants working in that project.                        |

For the backend API contract, run the Nest server in development and open [Swagger UI](http://localhost:5500/docs); the generated OpenAPI JSON is available at `/docs-json`.

### Framework versions are very new

All three projects use recent major versions (Next.js 16, Expo SDK 58, NestJS 12). Their APIs and conventions may be different from older tutorials, Stack Overflow answers and AI-generated code. Use the official docs for the installed version:

- Next.js: the docs bundled in `web/node_modules/next/dist/docs/`
- Expo: `https://docs.expo.dev/versions/v58.0.0/`
- NestJS: `https://docs.nestjs.com`. The backend is **ESM-only**, so relative imports end in `.js` and tests use Vitest (`vi.fn()`, not `jest.fn()`).

---

## Product ground rules

These constraints apply to every part of the codebase and to all public-facing copy:

- **Poola is not a bank.** It holds no customer funds until a licensed partner does. Money goes straight from the payer to the recipient, including ajo.
- **No lending, no interest on IOUs, no reading bank SMS, no storing subscription credentials, no public trust scores, no budgeting.**
- **Respect people.** Cap how often reminders are sent, send no messages at night, never shame anyone publicly, and make it easy to dispute or opt out.
- **Logging is free and unlimited, forever.**
- **Don't make anything up.** There are no users, testimonials, partner logos or app-store listings yet, so don't invent any.

---

## Contributing

- `main` is the default branch. Do your work on a feature branch and open a pull request into `main`.
- Keep each change inside the project it belongs to. If one change touches more than one project (for example, a backend API change and the mobile screen that uses it), say so in the PR description.
- Commit messages follow [Conventional Commits](https://www.conventionalcommits.org/) (`feat:`, `fix:`, `chore:` …).
- Run lint, and tests where a project has them, before you push.
