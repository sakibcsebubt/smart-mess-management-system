# Business rules

## Months

- A month is written `2026-12`. It runs from the configured start day (default 1) to the day before the next start day.
- Meals, bazar, deposits and payments belong to a month by their date. Bills (rent, Khala, utilities) name their month.
- The start day cannot change while any month is closed.

## Bazar fund

- `Remaining = opening balance + deposits - withdrawals - bazar expenses`. The opening balance is what was left from earlier months, so unspent money never disappears.
- A deposit is not an expense and not a payment. It does not change what a member owes.
- A withdrawal is unspent deposit money handed back to the member.
- Every bazar purchase reduces the fund. `Purchased by` (who went to the market) and `Paid by` (whose money) are separate. Leave `Paid by` empty for the shared fund.
- If a member buys with pocket money, record that amount as their deposit as well.
- The fund may go below zero. It is then shown as overspent.

## Using a deposit to pay for meals

Nothing is automatic. The owner records a payment of type **Bazar allocation**. It counts as a payment for the member and uses up their deposit credit. It moves no cash, so the fund does not change. It cannot exceed the member's unused deposit or the meal cost still not covered by allocations that month.

When every member's meal cost is fully allocated, the unused deposits add up to the remaining fund.

## Meal rate

- `Meal rate = meal expenses / total meals`
- Meal expenses are bazar items whose category is marked "in meal rate", plus utility categories with the same mark (none by default), plus Khala salary only if the owner turns that on. Rent is never included.
- An expense in the meal rate is not shared a second time.
- Bazar items outside the meal rate (for example cleaning supplies) are shared by days stayed and appear under Other.
- The displayed rate is rounded. Individual costs are split from the exact total so they always add up to it.

## Sharing bills

| Rule | Share |
| --- | --- |
| By days (default) | In proportion to days stayed in the month. Equal when everybody stayed all month. |
| Equal | Same amount for everyone who stayed at least one day. |
| Custom | The owner enters each amount. They must add up to the bill. |

Amounts are split to 0.01 BDT. Leftover paisa go to the largest remainders, so shares always add up to the bill.

## Settlement

- `Payable = meals + rent + Khala + utilities + other + previous balance`
- `Balance = payable - payments`. Positive means the member owes money. Negative means advance.
- A refund is money returned to the member, so it raises the balance. An adjustment may be positive (credit) or negative (charge).
- The previous balance is the balance of the month before. Members who left stay in the list while they have a balance.

## Closing

- Months close in order, on or after their last day. Closing stores the full calculation.
- A closed month, and everything before it, cannot be changed.
- Only the latest closed month can be reopened. A reason is required and logged.
- Paying the landlord, Khala or a utility company is recorded by its own date, so an old unpaid bill can be paid later.

## Records

- Deposits, purchases, bills and payments are soft deleted, with a reason.
- Recording the same deposit, payment or utility bill twice is refused until the owner confirms it.
- Every change is written to the activity log in the same database transaction.
