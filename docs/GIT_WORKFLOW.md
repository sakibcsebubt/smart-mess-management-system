# Git workflow

- `main`: stable. `develop`: ongoing work. `feature/*`: one feature each, merged into `develop` with a merge commit.
- Small commits with prefixes: `feat:`, `fix:`, `test:`, `docs:`, `chore:`, `ci:`.
- Never commit secrets. The API reads them from user secrets or environment variables. See `.env.example`.
