# Project plan

One backend and one database serve the web app and the mobile app. All money is calculated in the backend.

| Part | Stack |
| --- | --- |
| API | ASP.NET Core 10, EF Core 10, SQL Server, JWT, FluentValidation, Serilog |
| Web | Next.js, TypeScript, Tailwind CSS, TanStack Query, Recharts |
| Mobile | Expo (React Native), TypeScript, Expo Router, SecureStore |
| Reports | QuestPDF (PDF), ClosedXML (Excel) |

## Backend layers

- `SmartMess.Data`: entities, `DbContext`, migrations.
- `SmartMess.Business`: services, DTOs, validators, calculations. `Calculation/` is pure code with no database access.
- `SmartMess.Api`: controllers, authentication, error handling. Controllers never touch the database.

## Order of work

1. Data model, calculations and authentication
2. Members, meals, bazar, deposits
3. Rent, Khala, utilities, payments, settlement, closing
4. Dashboard, notifications, reports, settings
5. Web app
6. Mobile app
7. End-to-end checks, CI, Android APK
