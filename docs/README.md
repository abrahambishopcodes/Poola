# Poola Documentation

Technical specifications and architecture decisions shared across `backend/`, `mobile/`, and `web/`.

## Specifications

| Document | Scope | Status |
| :--- | :--- | :--- |
| [Authentication & Authorization](./auth-spec.md) | Sign-in (WhatsApp/SMS OTP, Google, Apple), onboarding, sessions, RBAC/ownership, capability links | v4 — Core decisions locked |
| [Expenses and Groups](./bills-spec.md) | Expenses and balances between people, expense groups, contribution groups, onboarding bank details, links | v2 — A few choices to confirm (section 3) |
| [Ajo/Esusu](./ajo-spec.md) | Set up, numbers, paying the organizer, payouts, push notifications | [Draft participant terms](ajo-terms.md) pending review |

## API reference

The NestJS backend generates an OpenAPI document from its route metadata and Zod request schemas. During development, open Swagger UI at `http://localhost:5500/docs`; the JSON document is at `http://localhost:5500/docs-json`. See the [backend README](../backend/README.md#openapi-reference) for setup and production exposure.

## Operations

[Ajo support runbook, case queries and metrics](operations/ajo-support.md)
