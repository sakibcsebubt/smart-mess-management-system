# Database design

SQL Server. Money is `decimal(18,2)`, quantities `decimal(10,3)`, meals `decimal(4,1)`. Dates are `date`, timestamps are `datetimeoffset` in UTC. A month is stored as an `int`, for example `202612`.

| Table | Purpose | Key constraints |
| --- | --- | --- |
| Users | Login accounts, role, lockout, security stamp | unique username; one user per member |
| Members | Profile, joining and leaving dates | never deleted |
| MealTypes | Breakfast, Lunch, Dinner | unique name |
| Meals | Quantity per member, date and type | unique (member, date, type) |
| ExpenseCategories | Bazar, utility and household categories, "in meal rate" mark | unique (group, name) |
| BazarTransactions, BazarItems | Purchases and their lines | soft delete |
| BazarDeposits | Deposits and withdrawals | soft delete |
| Bills | Rent, Khala salary and utilities | one rent per month; one salary per Khala per month |
| BillShares | Custom shares only | unique (bill, member) |
| BillPayouts | Money paid to landlord, Khala or company | soft delete |
| MemberPayments | Payments, refunds, adjustments, allocations | soft delete |
| MonthlySettlements | Closed months with the full calculation as JSON | one active closing per month |
| ActivityLogs | Who changed what, old and new values, reason | append only |
| Notifications | In-app messages per user | |
| SystemSettings | One row of settings | |
| StoredFiles | Receipt and photo metadata; content is on disk | |

Rent, Khala salary and utilities share one `Bills` table because they have the same sharing, payment and locking rules. They stay separate by `Kind` in the API, the screens and the statements.

Equal and by-days shares are calculated, not stored, so a changed joining date is picked up until the month is closed.
