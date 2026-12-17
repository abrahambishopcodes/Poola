# Poola backend

The API server for Poola: accounts, expenses, groups, ajo, payments and notifications. See the [root README](../README.md) for how this project fits into the monorepo, and [`PRODUCT.md`](../PRODUCT.md) for what the product does.

## Stack

| Part           | Tool                                                                      |
| -------------- | ------------------------------------------------------------------------- |
| Framework      | [NestJS 12](https://docs.nestjs.com) on Express, ESM only                 |
| Database       | PostgreSQL 18                                                             |
| ORM            | [Prisma 7](https://www.prisma.io/docs) with the `pg` driver adapter       |
| Jobs and cache | PostgreSQL for Ajo timers and notification delivery. Redis 8 for caching and rate limiting. |
| Config         | `@nestjs/config`, reading `.env`                                          |
| Tests          | Vitest (unit and e2e)                                                     |
| Lint / format  | oxlint, Prettier                                                          |

The team shares a **Neon** Postgres database for testing. Redis runs locally in Docker through `docker-compose.yml`.

## Prerequisites

- **Node.js 24 or newer.** Prisma 7 needs at least 20.19, 22.12 or 24.0. Prisma's install step may print a warning about newer Node versions such as 26. You can ignore it, because the package accepts any version from 24 up.
- **pnpm**
- **Docker** with Docker Compose, for Redis
- **Neon URLs** from Abraham

## Getting started

```bash
# 1. Create your local env file, then fill in the Neon URLs
cp .env.example .env

# 2. Install dependencies (this also generates the Prisma client, which needs .env)
pnpm install

# 3. Start Redis and wait until it is healthy
pnpm redis:up

# 4. Run the API in watch mode on http://localhost:5500
pnpm start:dev
```

## Environment variables

`.env` is gitignored. `.env.example` shows the format, without real database values.

| Variable                                                  | Default                      | Used by                           |
| --------------------------------------------------------- | ---------------------------- | --------------------------------- |
| `PORT`                                                    | `5500`                       | The API server                    |
| `SWAGGER_ENABLED`                                         | `false`                       | Enable API docs in production      |
| `DATABASE_URL`                                            | none                         | The API. Neon's **pooled** URL    |
| `DIRECT_URL`                                              | falls back to `DATABASE_URL` | Prisma CLI. Neon's **direct** URL |
| `REDIS_PORT`                                              | `6379`                       | Docker Compose (host port)        |
| `REDIS_URL`                                               | `redis://localhost:6379`     | The API (queues, cache)           |
| `JWT_ACCESS_SECRET`                                       | 32+ characters               | HS256 access tokens               |
| `OTP_HMAC_SECRET`                                         | 32+ characters               | OTP challenge hashes              |
| `SMTP_URL`                                                | unset                        | Optional email OTP delivery       |
| `MAIL_FROM`                                               | `no-reply@poola.app`         | Outgoing email sender             |
| `WHATSAPP_PHONE_NUMBER_ID` / `WHATSAPP_ACCESS_TOKEN`      | unset                        | WhatsApp OTP delivery             |
| `TERMII_API_KEY` / `TERMII_SENDER_ID` / `TERMII_BASE_URL` | unset / Nigeria default      | DND SMS fallback                  |
| `GOOGLE_OAUTH_CLIENT_IDS`                                 | unset (comma-separated)      | Google ID token audiences         |
| `APPLE_OAUTH_CLIENT_IDS`                                  | unset (comma-separated)      | Apple ID token audiences          |

Set the auth secrets to independent randomly generated values. OTP delivery needs WhatsApp credentials, Termii credentials, or both. Google and Apple sign-in need their corresponding client ID lists.

## Redis (Docker)

`docker-compose.yml` runs `redis:8-alpine`. It only listens on `127.0.0.1` and saves its data to disk (AOF) in a named volume, so queued jobs survive a restart. It is set never to evict keys, which BullMQ requires.

```bash
pnpm redis:up                          # start Redis and wait until it is healthy
pnpm redis:down                        # stop it (data is kept)
docker compose logs -f                 # follow its logs
docker compose exec redis redis-cli    # open a Redis shell
```

## Shared test database (Neon)

Ask Abraham for the URLs and put them in your own `.env`. **Never commit them, or paste them in an issue, pull request or chat.**

```bash
DATABASE_URL="postgresql://USER:PASSWORD@HOST-pooler.REGION.aws.neon.tech/DB?sslmode=verify-full&channel_binding=require"
DIRECT_URL="postgresql://USER:PASSWORD@HOST.REGION.aws.neon.tech/DB?sslmode=require&channel_binding=require&connect_timeout=30"
```

The API and e2e tests use `DATABASE_URL`. Every Prisma command uses `DIRECT_URL`.

This is one test database for the whole team:

- **`pnpm db:migrate` changes it for everyone.** Pull `main` first, tell the team, and push the new migration straight away so nobody else falls out of step.
- **Never run `prisma migrate reset` or `prisma db push`.** They can wipe the data for everyone.
- E2E tests must clean up only the rows they created.
- Everyone shares the same data, so don't delete or change rows you didn't create.
- Use made-up people, phone numbers and bank details only.

## Database (Prisma)

| File / folder              | What it is                                                                               |
| -------------------------- | ---------------------------------------------------------------------------------------- |
| `prisma/schema.prisma`     | The data model. Edit this to add or change tables.                                       |
| `prisma/migrations/`       | SQL migrations, created by `pnpm db:migrate`. Commit these.                              |
| `prisma.config.ts`         | Prisma CLI config. In Prisma 7 the database URL lives here, read from `.env`.            |
| `src/generated/prisma/`    | The generated, typed client. Gitignored, so never edit it.                               |
| `src/common/`              | Cross-cutting guards, decorators, pipes and request types.                               |
| `src/common/filters/`      | Standard API exception mapping.                                                          |
| `src/common/interceptors/` | Standard API response envelope.                                                          |
| `src/common/middleware/`   | Request IDs and structured HTTP logs.                                                    |
| `src/modules/`             | Feature and infrastructure modules (`auth`, `otp`, `prisma`, `redis`, `tokens`, `mail`). |
| `src/config/`              | Validated application environment schema.                                                |
| `test/unit/`               | Unit specs grouped by config and module.                                                 |
| `test/e2e/`                | End-to-end specs.                                                                        |

### API response shape

Successful responses use `{ data, status: "success", message, error: null }`. Errors use `{ data: null, status: "error", message, error: { code, details? } }`. The numeric HTTP status code stays in the HTTP response and is not duplicated in the body. The HTTP middleware adds an `X-Request-Id` header and logs the method, route template, HTTP status code and duration without logging request bodies or dynamic path values.

### OpenAPI reference

In development and test environments, the generated Swagger UI is available at `http://localhost:5500/docs`; download the OpenAPI JSON at `/docs-json` (YAML at `/docs-yaml`). The document is generated from Nest route metadata and the Zod request schemas in the controllers. Protected routes declare bearer authentication in the UI. In production, docs are disabled by default; set `SWAGGER_ENABLED=true` to enable them and restrict access at the ingress or API gateway.

### Changing the schema

1. Edit `prisma/schema.prisma`.
2. Run `pnpm db:migrate --name <short-description>`, for example `pnpm db:migrate --name add_groups`. This creates a migration, applies it to the Neon database and regenerates the client.
3. Commit the schema change and the new folder in `prisma/migrations/` together.

Some rules can't be written in `schema.prisma`, such as checks on amounts and "one current bank account per user". They are at the end of the `init` migration. To add another, run `pnpm db:migrate --create-only --name <short-description>`, add the SQL to the new file, then run `pnpm db:migrate`. Never edit a migration that has been applied.

### Using the database in code

`PrismaModule` is global, so any provider can inject `PrismaService` without importing the module:

```ts
import { Injectable } from '@nestjs/common';
import { PrismaService } from '../modules/prisma/prisma.service.js';

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  findById(id: string) {
    return this.prisma.user.findUnique({ where: { id } });
  }
}
```

Types for models and inputs come from the generated client, for example `import type { User } from '../generated/prisma/client.js'`.

### Database scripts

| Script             | What it does                                                                              |
| ------------------ | ----------------------------------------------------------------------------------------- |
| `pnpm redis:up`    | Start Redis in Docker                                                                     |
| `pnpm redis:down`  | Stop it                                                                                   |
| `pnpm db:migrate`  | Create and apply a migration on the Neon database (`prisma migrate dev`)                  |
| `pnpm db:deploy`   | Apply pending migrations without prompts, for CI and production (`prisma migrate deploy`) |
| `pnpm db:generate` | Regenerate the Prisma client (this also runs on `pnpm install`)                           |
| `pnpm db:studio`   | Open Prisma Studio to browse and edit data                                                |

## Development scripts

```bash
pnpm start:dev     # run with watch mode
pnpm start:debug   # run with watch mode and the Node inspector
pnpm build         # compile to dist/
pnpm start:prod    # run the compiled build

pnpm test          # unit tests
pnpm test:watch    # unit tests in watch mode
pnpm test:e2e      # end-to-end tests
pnpm test:cov      # unit tests with coverage

pnpm lint          # oxlint (type-aware)
pnpm format        # Prettier
```

## Conventions

- **ESM only.** Relative imports end in `.js`, even from `.ts` files (`./app.service.js`). `__dirname` doesn't exist, so use `import.meta.dirname`.
- **Vitest, not Jest.** Use `vi.fn()` and `vi.mock()` for mocks.
- **Check Nest's first-party packages first.** Before adding a library, look for an official Nest package, such as `@nestjs/bullmq` for queues or `@nestjs/throttler` for rate limiting. [`AGENTS.md`](./AGENTS.md) lists them.
- **NestJS 12 is newer than most tutorials.** Use the [official docs](https://docs.nestjs.com) for the installed version.

## Troubleshooting

- **`Cannot find module '../generated/prisma/client.js'`**: the client hasn't been generated. Run `pnpm db:generate`.
- **`Can't reach database server`**: check your `.env` URLs and your internet connection. A Neon database that has been idle can take a few seconds to wake.
- **A port is already in use**: another Redis is running on your machine. Stop it, or change `REDIS_PORT` and `REDIS_URL` in `.env`.
- **pnpm says "Ignored build scripts"**: Prisma's install scripts are allowed in `package.json` under `pnpm.onlyBuiltDependencies`. If you still see this warning, run `pnpm rebuild prisma @prisma/engines`.
