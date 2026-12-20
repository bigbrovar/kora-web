# Kora Web

A web remote for **Lyrion Music Server** (LMS, formerly Logitech Media
Server). Open it in a browser on a laptop or a phone, browse your library,
and play music on the players LMS already knows about: piCorePlayer,
squeezelite, Squeezebox hardware, and AirPlay or UPnP speakers through the
LMS bridges.

It is the web version of [Kora](https://github.com/bigbrovar/Kora), a GTK
desktop app.

> **You need a working Lyrion Music Server first.** Kora Web is only a
> remote: it has no music library and plays nothing by itself. If you do
> not have LMS yet, install it and set up at least one player before you
> install Kora Web. Start at [lyrion.org](https://lyrion.org/) and follow
> [Getting Started with LMS](https://lyrion.org/getting-started/).

![The Albums page on a desktop](docs/screenshots/albums.png)

![Now Playing on a desktop, with the queue](docs/screenshots/now-playing.png)

<p>
  <img src="docs/screenshots/phone.png" alt="Now Playing on a phone" width="300">
  <img src="docs/screenshots/phone-albums.png" alt="The Albums list on a phone" width="300">
</p>

The pictures use a made-up library, not real albums.

## What it does

- **Your library**: albums, artists, new music, random albums, genres,
  years, playlists and favorites, with search as you type. Big libraries
  are fine: lists only draw what is on screen.
- **Radio and apps**: any LMS plugin menu, such as TuneIn, TIDAL or
  Spotify (SpotOn), including their search. "Play all" and "Add all to
  queue" work inside those menus.
- **Now Playing**: the whole app takes its colour from the artwork of the
  song playing. The time bar is drawn as a waveform (the shape is
  decoration: LMS has no loudness data).
- **The queue**: jump to a song, remove, clear, and reorder by dragging or
  from the keyboard.
- **Players**: pick a player, switch it on or off, sync and unsync
  players, set the volume (hidden for players with a fixed output level).
- **Playback modes**: shuffle, repeat, and which Don't Stop The Music mix
  carries on when the queue ends, per player.
- **Phone and desktop**: one app, laid out for both. On a phone it opens
  on Now Playing and long lists are rows.
- **Keyboard and screen readers**: every control works from the keyboard,
  and "?" lists the shortcuts.
- **Live**: changes made elsewhere (another app, a remote control) show up
  at once.

## What it does not do

- It is not an LMS admin page: no plugin installs, server settings or
  rescans. Use the LMS web interface for those.
- It does not play music in the browser. It controls your players.
- There is one dark look, coloured by the artwork. There is no light theme.
- It has been used with Chrome. Firefox and Safari have not been tested
  yet.

## Install

**Before you start**, you need:

1. A working [Lyrion Music Server](https://lyrion.org/) with your music
   scanned and at least one player connected. If you do not have one,
   install it first:
   [Getting Started with LMS](https://lyrion.org/getting-started/). Kora
   Web is used daily with LMS 9.
2. Its web address, the one you open the LMS web interface with, for
   example `http://192.168.1.20:9000`. If that page does not open in your
   browser, fix that first: Kora Web will not work either.

Kora Web is a small web server of its own that sits next to LMS; nothing is installed into LMS.

In every method below, `LMS_URL` is the address of your LMS web port, as
seen from the machine that runs Kora Web.

### Docker

A ready-made image for Intel/AMD and ARM64 (Raspberry Pi 4 and 5, 64-bit)
is published on every change:

```bash
docker run -d --name kora-web --restart unless-stopped \
  -p 8080:8080 -e LMS_URL=http://192.168.1.20:9000 \
  ghcr.io/bigbrovar/kora-web:latest
```

Then open `http://<this machine>:8080`. Podman works the same way: write
`podman` in place of `docker`.

To update, pull the new image and start the container again:

```bash
docker pull ghcr.io/bigbrovar/kora-web:latest
docker rm -f kora-web
```

and then repeat the `docker run` command.

Image tags: `latest` (the newest build), `sha-<commit>` (one exact build,
if you prefer to pin), and a version number for tagged releases.

### Docker Compose

```bash
git clone https://github.com/bigbrovar/kora-web.git
cd kora-web/deploy
LMS_URL=http://192.168.1.20:9000 docker compose up -d
```

To update: `docker compose pull && docker compose up -d` in the same
folder, with `LMS_URL` set as before. To build the image from the source
instead of downloading it, see the comment in
[`deploy/docker-compose.yml`](deploy/docker-compose.yml).

### Kubernetes

There is no chart. One Deployment and one Service are enough:

- image `ghcr.io/bigbrovar/kora-web:sha-<commit>`, container port 8080
- environment variable `LMS_URL`
- health check: HTTP GET `/healthz`
- it runs as a non-root user (65534), with a read-only root filesystem
  and all capabilities dropped; it needs a writable `/tmp` (an `emptyDir`)
- it is small: a request of 10m CPU and 32Mi of memory is plenty

Put your ingress in front of the Service for a name and HTTPS.

### Without Docker

Kora Web is a folder of static files plus a web server that also forwards
the LMS paths. The server used here is [Caddy](https://caddyserver.com).
You need Node 22 to build the files and Caddy 2 to serve them
([how to install Caddy](https://caddyserver.com/docs/install)).

Build the files:

```bash
git clone https://github.com/bigbrovar/kora-web.git
cd kora-web
npm ci
npm run build
```

Try it by hand, from the same folder:

```bash
KORA_ROOT=$PWD/dist LMS_URL=http://192.168.1.20:9000 caddy run --config deploy/Caddyfile
```

Open `http://<this machine>:8080`. Ctrl+C stops it. `KORA_ROOT` is the
folder with the built files.

To keep it running as a service, use the `caddy` service that Caddy's
packages install:

1. Copy the built files somewhere the service can read:
   `sudo mkdir -p /var/www/kora-web && sudo cp -r dist/. /var/www/kora-web/`
2. Use this project's configuration:
   `sudo cp deploy/Caddyfile /etc/caddy/Caddyfile`
3. Give the service the two settings. `sudo systemctl edit caddy` opens an
   empty file; put this in it and save:

   ```ini
   [Service]
   Environment="KORA_ROOT=/var/www/kora-web"
   Environment="LMS_URL=http://192.168.1.20:9000"
   ```
4. Start it now and at every boot: `sudo systemctl enable --now caddy`
5. If it does not come up, `journalctl -u caddy -e` shows why.

This replaces any site the Caddy service was already serving. If you use
Caddy for other sites, copy the `:8080 { ... }` block from
`deploy/Caddyfile` into your own configuration instead. On a system with
SELinux (Fedora, RHEL) the service may need permission to read the folder
and to connect to LMS; these steps have not been tried on one.

### Passwords and HTTPS

If your LMS has password protection on, the browser asks for the username
and password the first time. Letting the browser handle it means artwork
loads too, which a password kept inside the app could not do.

Kora Web itself has no sign-in and speaks plain HTTP on port 8080. It is
meant for a home network. For a name and HTTPS, put a reverse proxy
(Traefik, Caddy, nginx) in front of it. Do not expose it to the internet:
anyone who can open it can control your players.

## How it works

- A static Svelte app, served by a small Caddy container.
- Caddy also forwards the LMS paths (`/jsonrpc.js`, `/cometd`, `/music`,
  `/contributor`, `/imageproxy`, `/plugins`, `/html`) to your server, so
  the browser only talks to one address and CORS never comes into it.
- Commands go over LMS JSON-RPC. Player and server status arrive live over
  CometD; if that fails, the app polls once a second and retries CometD every
  thirty seconds.
- No database and no backend of its own. Settings live in the browser.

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
| `docs/screenshots/` | The pictures in this README, taken against the mock |

## Licence

GPL-3.0-or-later, the same as Kora.
