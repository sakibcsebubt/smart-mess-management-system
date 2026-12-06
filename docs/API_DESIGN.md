# API design

Base path `/api`. JSON, `Authorization: Bearer <token>`. Interactive documentation is at `/scalar` in development.

| Area | Endpoints | Member access |
| --- | --- | --- |
| Auth | `POST auth/login`, `GET auth/me`, `POST auth/change-password` | yes |
| Members | `GET/POST members`, `GET/PUT members/{id}`, `POST members/{id}/activate`, `deactivate`, `reset-password` | no |
| Meals | `GET/PUT meals/day`, `GET meals/month` | read |
| Bazar | `GET/POST bazar`, `GET/PUT/DELETE bazar/{id}` (the list includes totals by category and payer) | read |
| Deposits | `GET/POST deposits`, `PUT/DELETE deposits/{id}`, `GET deposits/fund` | own deposits, fund totals |
| Bills | `GET/POST bills`, `PUT/DELETE bills/{id}`, `POST bills/{id}/payouts`, `DELETE bills/payouts/{id}` | no (shares are in the statement) |
| Payments | `GET/POST payments`, `PUT/DELETE payments/{id}` | own |
| Settlements | `GET settlements`, `GET settlements/{month}`, `POST settlements/{month}/allocate-deposits`, `close`, `reopen` | no |
| Statement | `GET settlements/{month}/members/{id}` | own |
| Dashboard | `GET dashboard`, `GET dashboard/me` | `me` only |
| Reports | `GET reports`, `GET reports/{key}?format=json,pdf,xlsx` | no |
| Activity | `GET activity` | no |
| Notifications | `GET notifications`, `POST notifications/read` | own |
| Settings | `GET/PUT settings`, categories and meal types | read |
| Files | `POST files`, `GET files/{id}` | read |

Errors use `application/problem+json` with a stable `code`. `409 possible_duplicate` can be repeated with `confirmDuplicate: true`. Deletes take `?reason=`.
