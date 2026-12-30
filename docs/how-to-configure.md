# How to configure `@mbelangerb/riotmodule`

This page covers every environment variable the library reads, where to put
them depending on how you run your project (local dev, Docker, Kubernetes,
CI), and how the `.env` file interacts with "real" environment variables.

- [How the library reads its configuration](#how-the-library-reads-its-configuration)
- [Priority: real environment variable vs `.env` file](#priority-real-environment-variable-vs-env-file)
- [Environment variables reference](#environment-variables-reference)
- [Local development](#local-development)
- [Docker](#docker)
- [Linux / CI / any shell](#linux--ci--any-shell)
- [Kubernetes](#kubernetes)
- [Troubleshooting](#troubleshooting)

## How the library reads its configuration

The library reads configuration **directly from `process.env`** — there is no
config file format of its own (no `appsettings.json`-style file, no custom
loader). On top of that, as soon as you `import`/`require`
`@mbelangerb/riotmodule`, it automatically loads a `.env` file from your
project's current working directory, using
[`dotenv`](https://www.npmjs.com/package/dotenv) — a real runtime dependency
of this package, not something you need to install or wire up yourself.

This means:
- If you already set real environment variables (shell, Docker, Kubernetes,
  CI secrets…), you don't need a `.env` file at all — it's entirely optional.
- If a `.env` file doesn't exist, loading it is a **safe no-op**: no error, no
  crash, nothing logged. This is the normal case in most production/container
  deployments.
- `dotenv` is pure JavaScript with zero native dependencies — this behavior is
  identical on Windows, Linux, macOS, and inside any Docker image. Nothing
  here is platform-specific.

## Priority: real environment variable vs `.env` file

**A real environment variable always wins.** `dotenv` never overrides a
variable that already exists in `process.env` (its default `override: false`
behavior) — it only *fills in* variables that aren't already set.

Concretely:

| Situation | Result |
|---|---|
| Only a `.env` file defines `Riot_LolToken` | value from `.env` is used |
| Only a real env var defines `Riot_LolToken` | value from the env var is used |
| **Both** define `Riot_LolToken` (different values) | **the real env var wins**, `.env`'s value is ignored |
| Neither defines it | empty string (see [Troubleshooting](#troubleshooting)) |

This is exactly the behavior you want for Docker/Kubernetes: you can bake a
`.env` into an image (or not have one at all) and still safely override any
value at deploy time with `-e` / `environment:` / a `ConfigMap`/`Secret` —
the injected value always has the final word.

## Environment variables reference

| Variable | Required | Default | Description |
|---|---|---|---|
| `NODE_ENV` | no | `development` | `development` enables the single `Riot_APIDevKey` for every service (see below). Any other value (e.g. `production`) requires the per-game tokens. |
| `Riot_LolToken` | yes, in production | `''` | League of Legends production API key. |
| `Riot_TftToken` | yes, in production | `''` | Teamfight Tactics production API key. |
| `Riot_APIDevKey` | yes, in development | `''` | Single 24h key (provided by Riot) used for **all** games when `NODE_ENV=development`. |
| `CacheEnabled` | no | `false` | Set to `true` (or `1`) to enable the in-memory cache (`node-cache`). Any other value, including unset, is treated as disabled. |
| `dragonBaseFolder` | no | `/dragon` (resolved as `<cwd>/dragon`) | Folder where Data Dragon / CommunityDragon static assets are downloaded and cached. Created automatically if missing. |

> `Riot_ValoToken` also exists in the configuration schema (reserved for
> future Valorant support) but isn't consumed by any service yet — you don't
> need to set it.

### Dev vs. production token resolution

- `NODE_ENV=development`: each service tries its own token first
  (`Riot_LolToken`/`Riot_TftToken`), and **falls back to `Riot_APIDevKey`**
  if that specific token isn't set. In practice, during development you
  usually only set `Riot_APIDevKey`.
- Any other `NODE_ENV` value: each service uses **only** its own production
  token (`Riot_LolToken`/`Riot_TftToken`) — `Riot_APIDevKey` is ignored.

## Local development

1. Copy the [`.env.example`](../.env.example) shipped with this package to a
   `.env` file at the root of **your** project (the one that depends on
   `@mbelangerb/riotmodule`, not this repo).
2. Fill in the values you need (at minimum `Riot_APIDevKey` if
   `NODE_ENV=development`).
3. Run your project as usual — no extra step, no `dotenv.config()` call to
   add on your side.

## Docker

You don't need a `.env` file in a container at all — pass the variables
directly, the same way you would for any other Node.js app:

```bash
docker run \
  -e NODE_ENV=production \
  -e Riot_LolToken=RGAPI-xxxx \
  -e Riot_TftToken=RGAPI-xxxx \
  your-image
```

Or with `docker-compose.yml`:

```yaml
services:
  app:
    image: your-image
    environment:
      NODE_ENV: production
      Riot_LolToken: RGAPI-xxxx
      Riot_TftToken: RGAPI-xxxx
    # or: env_file: .env.production
```

If your image happens to also ship a `.env` file (e.g. copied in by mistake,
or used for local-only values), the variables you set above still take
priority — see [Priority](#priority-real-environment-variable-vs-env-file).

## Linux / CI / any shell

Exporting variables works exactly like with any other Node.js process — no
`.env` file needed:

```bash
export NODE_ENV=production
export Riot_LolToken=RGAPI-xxxx
export Riot_TftToken=RGAPI-xxxx
node your-app.js
```

In CI (GitHub Actions, etc.), set these as repository/environment secrets and
expose them as `env:` on the job/step — same priority rule applies.

## Kubernetes

Expose the variables via a `ConfigMap` (non-sensitive, e.g. `NODE_ENV`,
`CacheEnabled`, `dragonBaseFolder`) and a `Secret` (tokens), referenced from
your Pod spec's `env`/`envFrom` — no `.env` file involved.

## Troubleshooting

- **A token is empty / API calls fail with 401-ish errors**: `EnvVars`
  defaults every token to `''` when unset — it does not throw at startup.
  Check `NODE_ENV` first (development vs. production changes which variable
  is actually read), then confirm the matching variable is set in your
  environment or `.env`.
- **Cache doesn't seem to do anything**: `CacheEnabled` defaults to
  **disabled** — you must explicitly set it to `true` (or `1`).
- **Values from `.env` don't seem to apply**: check whether a real
  environment variable with the same name is already set somewhere
  (shell profile, Docker Compose, CI) — it always takes priority, by design.
