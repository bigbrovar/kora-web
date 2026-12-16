# Kora Web

A lightweight web client for **Lyrion Music Server** (LMS, formerly Logitech
Media Server). It's the web version of [Kora](https://github.com/bigbrovar/Kora):
browse your library and control the players LMS already knows about, from a
Mac, a phone or a Linux laptop.

It's a remote for your players, not an LMS admin page: there are no plugin,
settings or rescan screens.

> Work in progress. So far: the LMS client layer, the app layout, the player
> picker (with power), the now-playing bar and the Now Playing sheet. The
> library screens arrive in the next pull requests.

If your LMS has password protection on, your browser asks for the username
and password the first time. Letting the browser handle it means artwork
loads too, which a password kept inside the app couldn't do.

## How it works

- A static Svelte app, served by a small Caddy container.
- Caddy also forwards the LMS paths (`/jsonrpc.js`, `/cometd`, `/music`,
  `/imageproxy`, `/plugins`, `/html`) to your server, so the browser only talks
  to one address and CORS never comes into it.
- Commands go over LMS JSON-RPC. Player and server status arrive live over
  CometD; if that fails, the app polls once a second and retries CometD every
  thirty seconds.
- No database and no backend of its own. Settings live in the browser.

## Run it with Docker

```bash
cd deploy && LMS_URL=http://192.168.1.20:9000 docker compose up -d --build
```

Then open `http://<this host>:8080`. `LMS_URL` is the address of your LMS web
port.

A ready-made image for Intel/AMD and ARM64 (Raspberry Pi) is published on every
push to `main`, by `.github/workflows/publish.yml`:

```bash
docker run -p 8080:8080 -e LMS_URL=http://192.168.1.20:9000 ghcr.io/bigbrovar/kora-web:latest
```

Tags: `latest` (main), `sha-<commit>` (each build), and a version for tags like
`v1.2.0`.

## Develop

You need Node 22 and Python 3.

```bash
npm ci
npm run mock          # a fake LMS on port 9000, in one terminal
npm run dev           # the app on http://localhost:5173, in another
```

`npm run dev` looks for a music server when it starts, the way players do:
it sends a discovery packet to UDP port 3483 and waits a second and a half.
It prints which server it found and uses it. A server on this machine (the
mock, say) wins over one elsewhere on the network. If nothing answers, it
uses the mock's address, `http://127.0.0.1:9000`.

To choose a server yourself, set `LMS_URL`. Then nothing is looked up:

```bash
LMS_URL=http://192.168.1.20:9000 npm run dev
```

If your server isn't found, a firewall may be dropping the answer: it comes
back from the server's address, not one this machine wrote to. Setting
`LMS_URL` always works.

| Command | What it does |
| --- | --- |
| `npm test` | Runs the client-layer tests against three mock servers (with CometD, without it, and with a password) |
| `npm run check` | Type-checks the TypeScript and Svelte code |
| `npm run build` | Builds the static app into `dist/` |

## Layout

| Path | What's there |
| --- | --- |
| `src/lib/lms/` | The LMS client: JSON-RPC, CometD, library, player control, live status. No DOM or Svelte, so it's tested on its own. |
| `src/` | The Svelte app |
| `mock/mock_lms.py` | Fake LMS for development and tests, from Kora's, with CometD added |
| `dev/discover.ts` | LMS discovery for `npm run dev` |
| `deploy/` | Caddyfile and docker-compose example |

## Licence

GPL-3.0-or-later, the same as Kora.
