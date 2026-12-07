# Smart Mess Management System

Meals, bazar fund, house rent, Khala salary, utility bills and monthly settlement for bachelor messes and shared households. One owner runs the mess from the web or a phone. Every member can check their own meals, deposits, bills and balance.

**Development continues in three separate repositories:**

- Backend: [smart-mess-backend](https://github.com/sakibcsebubt/smart-mess-backend)
- Frontend: [smart-mess-frontend](https://github.com/sakibcsebubt/smart-mess-frontend)
- Mobile: [smart-mess-mobile](https://github.com/sakibcsebubt/smart-mess-mobile)

This repository keeps the combined version with the Docker setup for the whole system. Changes in the three repositories do not appear here automatically.

| Folder | What |
| --- | --- |
| `backend/` | ASP.NET Core 10 API, EF Core, SQL Server |
| `web/` | Next.js web app |
| `mobile/` | Expo (React Native) app for Android and iOS |
| `docs/` | [Business rules](docs/BUSINESS_RULES.md), [database](docs/DATABASE_DESIGN.md), [API](docs/API_DESIGN.md), [plan](docs/PROJECT_PLAN.md) |
| `scripts/` | Demo data, app icons, shared types |

Web and mobile use the same API and database. All money is calculated in the API.

## Run it on your computer

You need the .NET 10 SDK, Node.js 24 and SQL Server.

**1. API**, on http://localhost:5260 (API documentation: http://localhost:5260/scalar)

```
cd backend/src/SmartMess.Api
dotnet user-secrets set "Jwt:Secret" "<at least 32 random characters>"
dotnet user-secrets set "Owner:Password" "<your owner password>"
dotnet run
```

The database is created on the first start, together with the account `owner`. The development settings use `localhost\SQLEXPRESS` with Windows sign-in. For another server, set `ConnectionStrings:Default` the same way.

**2. Web**, on http://localhost:3000

```
cd web
npm install
npm run dev
```

If the API has another address, copy `web/.env.example` to `web/.env.local` and change it.

**3. Mobile**

```
cd mobile
npm install
npx expo start
```

Copy `mobile/.env.example` to `mobile/.env` and enter your computer's network address, because a phone cannot reach `localhost` on your computer. You can also type the server address on the sign-in screen.

**Demo data (optional, only for an empty mess)**

```
OWNER_PASSWORD=... DEMO_PASSWORD=... node scripts/seed-demo.mjs
```

### Windows Smart App Control

If `dotnet run` stops with "An Application Control policy has blocked this file", Windows Smart App Control is blocking programs you compile yourself. Run the system with Docker, or on another machine, or decide for yourself whether to turn that protection off in Windows Security.

## Deploy

On a server with Docker:

```
cp .env.example .env    # fill in every value
docker compose up -d --build
```

This starts SQL Server, the API (port 5260) and the web app (port 3000). Put a reverse proxy with HTTPS in front of both, for example `mess.example.com` for the web app and `api.mess.example.com` for the API. Do not open the ports to the internet without HTTPS. Back up the `db` and `files` volumes.

## Mobile builds

**Test APK:** the *Android APK* workflow on GitHub builds `smart-mess.apk` on every mobile change. Download it from the run's artifacts. It is signed with a debug key, so it is for testing only.

**Store builds** use your own Expo, Google and Apple accounts:

```
cd mobile
npx eas-cli login
npx eas-cli build --platform android --profile production
npx eas-cli build --platform ios --profile production
```

Set `EXPO_PUBLIC_API_URL` to your HTTPS API address and leave `ALLOW_HTTP` unset. Change `com.smartmess.app` in `mobile/app.config.ts` to an identifier you own before the first store upload. iOS builds need a paid Apple Developer account.

## Tests

| What | How |
| --- | --- |
| Calculations and API rules on a real SQL Server | `cd backend && dotnet test` |
| Web and mobile screens against the real API | *System* workflow |
| APK starts on Android | *Android APK* workflow |
| Docker setup | *Docker* workflow |

After changing `web/src/lib/types.ts` or `format.ts`, run `npm run sync-types` in `mobile/`. After changing an entity, add a migration with `dotnet ef migrations add <Name> --project src/SmartMess.Data --startup-project src/SmartMess.Api` in `backend/`.

## Security

- Members are read-only. The API allows only the owner unless an endpoint says otherwise.
- The web app keeps the session in an httpOnly cookie. The mobile app keeps it in the phone's secure storage.
- Five wrong passwords lock an account for five minutes. Resetting a password ends its sessions.
- Secrets come from user secrets or environment variables and are never committed.
