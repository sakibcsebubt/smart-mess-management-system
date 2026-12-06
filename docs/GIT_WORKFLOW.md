# Git workflow

- All work is on `main` for now. Feature branches can start from `main` later.
- Small commits with prefixes: `feat:`, `fix:`, `test:`, `docs:`, `chore:`, `ci:`.
- Never commit secrets. The API reads them from user secrets or environment variables. See `.env.example`.
