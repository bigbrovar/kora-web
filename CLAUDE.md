# Kora Web: notes for Claude

A web client for Lyrion Music Server (LMS), the web version of the GTK desktop
app Kora (github.com/bigbrovar/Kora). Built for bigbrovar's home network, where it
runs on his k3s homelab. The repository is public (GPL-3.0-or-later) so others
can run it at home too; the app itself is never exposed to the internet and
has **no Cloudflare deployment or preview**.

Its job is to play music on the players LMS already knows about (piCorePlayer,
squeezelite and so on). Playing in the browser is a later nice-to-have. It is
**not** an LMS admin tool: no plugin installs, no server settings, no scans.

## How bigbrovar works (follow these)

- Never push to `main`. Every change goes on a branch with a pull request.
- Small PRs, most important features first. CI must be green before you hand
  over a PR.
- When you hand over a PR: give the optional pre-merge check first (steps to
  try it on his machine), and only then the link to merge.
- Commands for him to run: one at a time, each starting with a `cd` to the
  right folder, and explain what each command does. He treats this as a
  teaching exercise. He works on Fedora.
- Before giving any guide or set of steps, check it against current
  documentation instead of going from memory.
- No em dashes in anything you write for him (PR bodies, messages, docs). Use
  commas, colons or shorter sentences.
- Say plainly what was tested and what wasn't.

## Stack

- Svelte 5 (runes) + Vite + TypeScript, plain CSS with custom properties
  (`src/app.css`). No UI framework. The font is self-hosted (Inter).
- No backend. Caddy serves the built files and reverse-proxies the LMS paths
  (`deploy/Caddyfile`); the LMS address comes from the `LMS_URL` env var.
- Dockerfile: node:22-alpine build, then caddy:2-alpine, runs as user 65534 on
  :8080, works with all capabilities dropped.
- CI (`.github/workflows/ci.yml`): type check, tests, build, bundle size, then
  builds the image and checks it end to end against the mock LMS.
- Publish (`.github/workflows/publish.yml`): on push to main, tests then a
  linux/amd64 + linux/arm64 image to `ghcr.io/bigbrovar/kora-web` (`latest`,
  `sha-<commit>`). Actions pinned to commits, copied from the rana repo.

## Commands

```
npm run mock          # mock LMS on :9000 (mock/mock_lms.py)
npm run dev           # Vite on :5173, proxies LMS paths to LMS_URL, or to the
                      # server LMS discovery finds (dev/discover.ts), else 127.0.0.1:9000
npm run check         # svelte-check, must be 0 errors and 0 warnings
npm test              # vitest; tests/global-setup.ts starts three mocks
npm run build
```

Mock switches: `--no-cometd`, `--auth user:pass`, `--albums N` (use 5000 to
test big libraries), `--many-mixes` (a long Don't Stop The Music list, like
his server's 22), `--long-names` (8 players with long names, and a very long
album, artist and song name, to find clipped text). It has 40 albums and 12 artists by default, a two-disc
album (id 3), composer and track-artist roles, and artist portraits.

## Layout

- `src/lib/lms/`: the LMS client layer, tested against the mock. `rpc.ts`
  (JSON-RPC), `library.ts` (browse and search), `player.ts` (playback and
  queue), `cometd.ts` (Bayeux long-polling), `live.ts` (CometD with polling
  fallback).
- `src/lib/app.svelte.ts`: the app store: routing (hash URLs), player choice,
  status, optimistic commands, toasts. `queue.svelte.ts`, `albums.svelte.ts`,
  `paged.svelte.ts` (paged lists), `virtual.ts` (virtualized grid maths).
- `src/lib/components/`, `src/lib/views/`: UI.

## LMS facts confirmed in the LMS source and docs

- JSON-RPC: POST `/jsonrpc.js`, `{"id":1,"method":"slim.request","params":[playerId,[cmd...]]}`.
- CometD at `/cometd`: handshake, then `/meta/subscribe` to `/<clientId>/**`.
  Subscribe to a query with `/slim/subscribe`, data
  `{request:[player,[cmd...,"subscribe:N"]], response:"/<clientId>/slim/<name>"}`;
  unsubscribe with `subscribe:-`.
- `playlist move <from> <to>` is zero-based. `playlist shuffle` and
  `playlist repeat` take 0, 1 or 2. `playlistcontrol cmd:load|add|insert`.
- `albums` with `album_id` ignores all other filters. Sorts: album, new,
  artistalbum, yearalbum, random, and others.
- Artist portraits: `/contributor/<portraitid>/image_<W>x<H>_o` (tag `4` on
  artists and albums). They only exist with LMS 9's picture scan and images
  in the music folders; his server has none, so an artist without one
  borrows the cover of one of their albums (`src/lib/artistArt.ts`: one
  small `albums artist_id:<id>` request per artist, remembered, six at a
  time), and shows their initial only when they have no album art.
- Discovery (Slim/Networking/Discovery.pm): send `e` plus tags (4 letters and
  a 0 length byte each, `IPAD NAME JSON VERS`) to UDP 3483; the answer is `E`
  plus tag, length byte, value. `JSON` is the web port as text. The reply
  goes to the sender's address and port.
- `genres` takes `genre_id`. `playlists` has no `playlist_id` filter, but
  `playlists tracks playlist_id:N` returns the name as `__playlistTitle`.
- `years` never returns year 0 and always sorts newest first; `hasAlbums:1`
  counts album years rather than track years.
- `albums sort:random` gives a new order on every request and caps the count
  at the itemsPerPage pref (50 by default), so it can't be paged. The Albums
  page doesn't offer it; Random albums asks for 50 at once.
- Sync (Slim/Player/StreamingController.pm): `A sync B` moves B out of any
  group and into A's; `B sync -` takes B out of its group. Every member's
  status has `sync_master` and `sync_slaves` for the whole group.
- Don't Stop The Music (Slim/Plugin/DontStopTheMusic/Plugin.pm) only adds
  music while `playlist repeat` is 0. `dontstopthemusicsetting` lists
  "Disabled" (provider 0) then each provider, `radio:1` on the current one;
  `cmd` is `playerpref plugin.dontstopthemusic:provider <token>`. Changing it
  sends no status event, so the app re-reads it on window focus and when
  the "When the queue ends" list opens.
- Plugin menus (XMLBrowser), checked on his server: `radios`/`apps` give
  `cmd`, `name`, `icon`, `weight` (sort by it) and `type` (`xmlbrowser`, or
  `xmlbrowser_search` for a search root like Search TuneIn). `<cmd> items
  <start> <count> want_url:1 item_id:<id>` lists a level; ids grow per level
  ("7", "7.3", "7.3.0"); most levels have a `title`. `type: search` entries
  take `search:<words>` with their id, and the results' ids carry the words
  (`7_fela%20kuti.3`). Albums in apps are `type: playlist` with `isaudio:1`
  and `hasitems:1`. TuneIn ids start with a session hash, so saved links
  into TuneIn can expire. Play with `<cmd> playlist play|add|insert item_id:<id>`.
  The same command with a level's id plays the songs directly on that
  level (Slim/Control/XMLBrowser.pm: "play all streams of an item"), but
  not what is inside its folders or albums; on his TIDAL an artist has
  Top Tracks (songs: one command) and Albums (`type: playlist` entries:
  the app sends them one by one, 50 at most; see `playAll`). SpotOn's songs are
  `type: audio` with `hasitems` set (each opens a menu of its own), so a
  song is told by its type, not by having no items.
- Streams: `/music/current/cover` can 404 (a SpotOn Spotify Connect item);
  use the queue entry's `artwork_url`, and treat `/html/images/cover.png`
  and `radio.png` as no picture. Untitled streams are named after the app
  (`spoton://` is SpotOn) or the website.
- Volume: status has `use_volume_control` (0 when digital volume control
  is off on a digital output: bit-perfect, volume fixed at 100, the
  amplifier sets the level). One of his squeezelite players is like that; the
  AirPlay/UPnP bridges are 1. The app shows no volume for 0.
- `playlistcontrol` honours `play_index` with `playlist_id`, `genre_id` and
  `year` (load only).
- Credits only cover the roles LMS reports with tag `A` (artist, composer,
  conductor, band, album artist, track artist).

## Design

In the feel of Plexamp (chosen by bigbrovar on 20 Dec 2026, after he
rejected the plain black-and-white "one design" of PRs 23 to 28 as clunky
and inconsistent). He judged it on real screens with his own music, not on
a mockup: do the same for any further change of look.

- **The colour is the theme.** The whole app sits on the colour of what is
  playing, taken from its artwork (`src/lib/ambient.ts` sets `--ambient`
  and `--ambient-deep`; the shell is a gradient of the two). Light text,
  translucent surfaces (`--raised`, `--hover`, `--selected`), tinted solid
  panels for things that float (`--surface`, `--bg`). No light theme.
- **The time bar is a waveform** (`Waveform.svelte`, `waveform.ts`), in Now
  Playing and in the desktop player bar. The shape is make-believe, drawn
  from the song's id (LMS has no loudness data); underneath is a real
  range input. A phone's small bar keeps a thin progress line.
- No lines between rows, rounded covers (8 to 10px), the name in bold with
  a quieter line under it. One typeface (Inter), four sizes (13, 15, 20,
  28px), two weights. Slim, rounded, translucent scrollbars (`app.css`).
- What is playing is white and bold (`--playing`), on a `--selected` row.
  The main action is a white fill (`--accent`); the rest sits behind "...".
- Every control at least 44px and usable from the keyboard. Volume only
  where `use_volume_control` is 1.

Tokens are in `src/app.css`. Pieces: `PlayerBar` (one bar for every size),
`NowPlaying` and `PhoneNowPlaying` (below 52em, the first screen on a
phone), `PhoneMenu`, `PlaybackSheet`, `MusicView` (`#/music`); long lists
are rows on a phone (`phone.svelte.ts`, `Rows`, `ArtistRow`), Radio and
Apps stay tiles.

Shared parts live in `src/app.css` and every screen uses them: `.k-btn`
(with `primary`, `icon`, `small`), `.k-actions` (a page's row of actions),
`.k-heading` (a section's heading) and `.retry`. Don't style a button or a
section heading inside a component: that is how the app became
inconsistent (20 or so files each had their own). Rows are `AlbumRow`,
`ArtistRow`, `LinkRow` and `MenuRow`; page headers are the album page's
shape (`AlbumView`, `CollectionHeader`). Still to do: one shared row and
one shared page header in place of those separate ones.

Quality bar: keyboard and screen reader friendly, no clipped text, controls
that look clickable, works on a phone (390px) as well as desktop, light and
dark.

## Done (merged)

1. Scaffold and LMS client layer.
2. Player shell: player bar, player picker, Now Playing.
3. Restyle to the mockup.
4. Album grid (virtualized, grid/list, sorts) and album page.
5. Artists and the artist page (portraits, appears on, credits).
6. Queue panel (jump, remove, clear, drag and keyboard reorder, live) and
   search as you type, phone bottom tabs.
7. Rest of the library: New music, Random albums, Genres and genre pages,
   Years (by decade) and year pages, Playlists and playlist pages. LMS
   discovery for `npm run dev`.
8. Players and playback modes: sync and unsync in the player menu, a repeat
   button (off, this song, the queue, Don't Stop The Music, each with its
   own icon), and "When the queue ends" under the queue to pick the Don't
   Stop The Music mix per player.
9. Favorites, Radio and Apps: browse any LMS plugin menu, including its
   search entries; each level has its own address. Streams show their own
   artwork and a name when untitled.
10. Accessibility pass: skip link, window title and page-change
    announcement from each page's h1, focus kept on page changes, one Tab
    stop per album or row, contrast of the light amber text, player bar
    button named by what it shows.
11. Keyboard shortcuts (`src/lib/shortcuts.ts`, listed with "?"): Space,
    Shift+arrows for songs and volume, S, R, Q, N, P (plays the focused
    album or row), "/".

Tested against his real LMS on 16 Dec 2026: it plays and the UI looks right.
Not yet tested in Safari or Firefox.

## Still to build, in order

1. **Polish**, as small PRs in this order: installable as a PWA, a short
   artist intro on Now Playing,
   Safari and Firefox checks (Safari needs his Mac or iPhone: give him a
   checklist).
2. **Deploy**:
   - Done 16-17 Dec 2026: image on GHCR (public), kraken-config
     `configs/media-apps/kora-web` (namespace media), DNS in pfSense and
     AdGuard. Releases are pinned: after a kora-web merge, a kraken-config
     PR changes the image to `sha-<commit>` (as fanya does); ArgoCD rolls
     it out. One replica, so a deploy blips for a few seconds.
   - A PR to his `kraken-config` repo (GitOps): Deployment, Service and
     Traefik Ingress for `kora.homelab.org.ng` (wildcard cert). Start with
     requests of 10m CPU and 32Mi memory, limit 128Mi. Ask him for the LMS
     address.
   - A PR to his `infra-ansible` repo adding the name to the AdGuard Home
     split DNS.
   - Done 20 Dec 2026: the README's Install section (Docker, Compose,
     Kubernetes, without Docker). The Caddyfile takes the app folder from
     `KORA_ROOT` (default `/srv`) for running outside the container. The
     service steps were written from Caddy's docs, not run.
3. **Later**: play in this browser, with Media Session controls.

## Testing notes

- Accessibility audit (Dec 2026): axe-core installed in the scratchpad (not
  the repo), loaded into the page with a script tag, run on 22 pages in
  dark and light at 1400px and 390px, plus a check for text whose box hides
  it without an ellipsis and tooltip. Fraunces headings overflow their line
  box by a few pixels; that is not clipping. Then a keyboard walk: Tab
  order, focus rings, Esc returning focus, Enter on a card.
- Browser checks so far were ad-hoc Playwright scripts run against the mock;
  they are not in the repo. Adding a Playwright suite to the repo and CI would
  be worth doing.
- Headless Chrome hangs on the HTTP Basic auth prompt, so the sign-in notice
  can't be tested in a browser.
- His real server has 8 players (bridges for AirPlay and UPnP) and 22 Don't
  Stop The Music mixes; the mock has 3 players and 3 mixes. Check layouts
  with long lists: the first version hid the mixes below 8 players.
- Rows in the queue are keyed by queue position, so a reload rebuilds them;
  `QueuePanel` keeps focus on a moved song by position. Watch for the same
  issue elsewhere.
