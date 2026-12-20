#!/usr/bin/env python3
"""A small fake Lyrion Music Server for developing and testing Kora Web
without a real one. Speaks enough of the JSON-RPC API and of CometD
(long-polling, /slim/subscribe), serves generated artwork and short WAV
tones, and answers UDP discovery.

Copied from Kora's tests/mock_lms.py (github.com/bigbrovar/Kora), with
CometD and "playlist move" added.

    python3 mock/mock_lms.py [port]     (default 9000)
"""

import io
import json
import math
import random
import socket
import struct
import sys
import threading
import time
import wave
import zlib
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

rng = random.Random(7)
ARTISTS = ["Fela Kuti", "Miles Davis", "Nina Simone", "Burna Boy", "Radiohead", "Asa",
           "Kraftwerk", "Sade", "King Sunny Ade", "Massive Attack", "Tems", "Daft Punk"]
WORDS = ["Night", "River", "Golden", "Echo", "Lagos", "Blue", "Signal", "Harmattan", "Paper",
         "Velvet", "Orbit", "Sunday", "Glass", "Ember", "Quiet", "Motion", "Salt", "Neon"]
GENRES = ["Afrobeat", "Jazz", "Soul", "Electronic", "Rock", "Highlife"]

artists = [{"id": i + 1, "artist": n} for i, n in enumerate(ARTISTS)]
# Half the artists have a portrait, as LMS finds one while scanning
# (hex ids, served at /contributor/<portraitid>/image_<spec>).
for a in artists:
    if a["id"] % 2:
        a["portraitid"] = "a%x" % a["id"]
genres = [{"id": i + 1, "genre": g} for i, g in enumerate(GENRES)]
albums, tracks = [], []
PLAYERS = ["Chidi Obi", "Bayo Adeleke", "Ines Moreau", "Kofi Mensah", "Lea Varga"]


def add_album(a, r):
    album = {"id": len(albums) + 1, "album": " ".join(r.sample(WORDS, 2)),
             "artist": a["artist"], "artist_id": a["id"],
             "year": r.randint(1969, 2025), "genre_id": r.randint(1, len(GENRES)),
             "added": r.random()}
    albums.append(album)
    # The third album is a two-disc set, to show disc grouping.
    discs = 2 if album["id"] == 3 else 1
    first = len(tracks) + 1
    for d in range(discs):
        for n in range(r.randint(6, 11)):
            t = {"id": len(tracks) + 1, "title": " ".join(r.sample(WORDS, r.randint(1, 3))),
                 "artist": a["artist"], "artist_id": a["id"], "album": album["album"],
                 "album_id": album["id"], "tracknum": n + 1, "disc": d + 1, "year": album["year"],
                 "genre_id": album["genre_id"], "duration": float(r.randint(140, 420)),
                 "genre": GENRES[album["genre_id"] - 1], "type": "flc",
                 "bitrate": "923kbps VBR", "samplerate": 44100, "samplesize": 16,
                 "composer": a["artist"]}
            # Some songs have a guest, as LMS reports it: the trackartist role.
            if r.random() < 0.25:
                t["trackartist"] = r.choice(PLAYERS)
            tracks.append(t)
    album["disccount"] = discs
    album["artwork_track_id"] = first
    for t in tracks[first - 1:]:
        t["coverid"] = str(first)


for a in artists:
    for _ in range(rng.randint(2, 5)):
        add_album(a, rng)
playlists = [{"id": 9001, "playlist": "Friday Evening", "tracks": rng.sample(tracks, 14)},
             {"id": 9002, "playlist": "Focus", "tracks": rng.sample(tracks, 22)}]
DSTM = [("PLUGIN_RANDOM_TITLES", "Random Mix: Songs"), ("PLUGIN_RANDOM_ALBUM", "Random Mix: Albums"),
        ("PLUGIN_LASTMIX_DSTM", "LastMix: similar artists")]
# A real server with a few plugins offers many more, some with spaces and
# quotes in the token: --many-mixes adds a list like that.
MANY_DSTM = DSTM + [(n, n) for n in ("BBC Sounds Continue Listening", "BBC Sounds Recommendations",
                                     "BBC Sounds Recommendations Music Mixes only", "Holocene")] + [
    ("PLUGIN_LASTMIX_DSTM_MYMUSIC_ONLY", 'LastMix ("My Music" only)'),
    ("PLUGIN_LASTMIX_DSTM_ITEM", "LastMix - Don't Stop The Music support using Last.fm."),
    ("PLUGIN_RANDOM_ALBUM_MIX_KEEP_GENRES", "Random Album (keep genre selection)"),
    ("PLUGIN_RANDOM_CONTRIBUTOR_ITEM", "Random Artist"), ("PLUGIN_RANDOM_YEAR_ITEM", "Random Year"),
    ("Shotgun", "Shotgun"), ("PLUGIN_RANDOM_TRACK", "Song Mix"),
    ("PLUGIN_RANDOM_TITLEMIX_WITH_GENRES", "Song Mix (limited to current genres)"),
    ("PLUGIN_SPOTON_RECOMMENDATIONS", "SpotOn Recommendations"),
    ("PLUGIN_TIDAL_DSTM", "TIDAL radio (based on recent tracks)"), ("Thunder", "Thunder")]
STATIONS = [("NTS 1", "https://stream-relay-geo.ntslive.net/stream"),
            ("FIP", "https://icecast.radiofrance.fr/fip-midfi.mp3"),
            ("SomaFM Groove Salad", "https://ice1.somafm.com/groovesalad-128-mp3")]


# ------------------------------------------------------- plugin menus
#
# Radio, apps and Favorites are XMLBrowser menus, as in LMS: "<cmd> items
# <start> <count> item_id:<id>" lists one level. Ids grow with each level
# ("1", "1.0", "1.0.2"); an entry of type "search" takes search:<words>,
# and its results' ids carry the words ("2_fela.0"). Shaped like a real
# server's answers (TuneIn, TIDAL, Favorites).


def audio(name, url, image=None):
    return {"name": name, "type": "audio", "url": url, "image": image}


def folder(name, children, kind="link", image=None):
    return {"name": name, "type": kind, "children": children, "image": image}


STATION_NODES = [audio(n, u, f"/imageproxy/station{i}/image.png") for i, (n, u) in enumerate(STATIONS)]
LIBRARY_PICKS = tracks[:3]


def album_node(a):
    songs = [t for t in tracks if t["album_id"] == a["id"]]
    return folder(a["album"], [audio(t["title"], f"stream://track/{t['id']}", f"music/{a['artwork_track_id']}/cover.png")
                               for t in songs], kind="playlist", image=f"music/{a['artwork_track_id']}/cover.png")


def stream_box_search(term):
    hits = [a for a in albums if term.lower() in a["album"].lower() or term.lower() in a["artist"].lower()]
    return [folder("Albums", [album_node(a) for a in hits]),
            folder("Songs", [audio(t["title"], f"stream://track/{t['id']}") for t in tracks
                             if term.lower() in t["title"].lower()][:50])]


MENUS = {
    "favorites": {"title": "Favorites", "items": [
        audio(t["title"], f"file:///music/{t['id']}.flac", f"music/{t['coverid']}/cover.png") for t in LIBRARY_PICKS
    ] + [STATION_NODES[0], folder("Evening", STATION_NODES[1:])]},
    "local": {"title": "Local Radio", "items": [folder("Stations", STATION_NODES)]},
    "search": {"title": "Search Radio", "search": lambda term: [n for n in STATION_NODES if term.lower() in n["name"].lower()]},
    "streambox": {"items": [
        folder("Home", [album_node(a) for a in albums[:6]]),
        folder("My Mix", [audio(t["title"], f"stream://track/{t['id']}") for t in tracks[10:20]], kind="playlist"),
        {"name": "Search", "type": "search", "search": stream_box_search},
        {"name": "Sign in on the server to see your playlists.", "type": "text"},
    ]},
}
RADIOS = [{"cmd": "local", "name": "Local Radio", "icon": "/plugins/TuneIn/html/images/radiolocal.png", "weight": 20},
          {"cmd": "search", "name": "Search Radio", "icon": "/plugins/TuneIn/html/images/radiosearch.png",
           "weight": 110, "type": "xmlbrowser_search"}]
APPS = [{"cmd": "streambox", "name": "Stream Box", "icon": "plugins/StreamBox/html/icon.png", "weight": 10}]


def level(menu, item_id):
    """The node an item id names, and the id of each child, or (None, None)."""
    if not item_id:
        if "search" in menu:
            return None, None
        return {"children": menu["items"], "title": menu.get("title")}, ""
    head, _, rest = item_id.partition(".")
    nodes = menu["items"] if "items" in menu else []
    node = None
    if "_" in head:                     # a search result: "<index>_<words>"
        idx, words = head.split("_", 1)
        from urllib.parse import unquote
        words = unquote(words)
        source = menu.get("search") if idx == "" else nodes[int(idx)].get("search")
        node = {"children": source(words) if source else [], "title": "Search Results: " + words}
    elif head.isdigit() and int(head) < len(nodes):
        node = nodes[int(head)]
    for part in [x for x in rest.split(".") if x] if node else []:
        kids = node.get("children") or []
        node = kids[int(part)] if part.isdigit() and int(part) < len(kids) else None
        if node is None:
            break
    return node, item_id


def find_node(cmd, item_id):
    node, _ = level(MENUS[cmd], item_id)
    return node


def audio_leaves(node):
    """What "<cmd> playlist play item_id:<id>" plays, as LMS's XMLBrowser
    does: a song itself, or the songs directly on a level. It does not go
    down into the level's folders or albums."""
    if node.get("type") == "audio":
        return [node]
    return [child for child in node.get("children") or [] if child.get("type") == "audio"]


def stream_entry(node):
    return {"id": -abs(hash(node["url"])) % 10 ** 9, "title": node["name"], "artist": "", "album": "",
            "duration": 0.0 if node["url"].startswith("http") else 240.0, "remote": 1, "url": node["url"],
            "coverid": "5", "artwork_url": node.get("image") or "/html/images/radio.png"}


def menu_items(cmd, p, args):
    menu = MENUS[cmd]
    item_id, term = p.get("item_id", ""), p.get("search")
    if term is not None:
        from urllib.parse import quote
        # Search: the results' parent id carries the words, as TIDAL's do.
        item_id = (item_id or "") + "_" + quote(term)
    node, base = level(menu, item_id)
    if node is None:
        return {"count": 0, "loop_loop": []}
    loop = []
    for i, child in enumerate(node.get("children") or []):
        kind = child.get("type", "link")
        entry = {"id": f"{base}.{i}" if base else str(i), "name": child["name"], "type": kind,
                 "isaudio": 1 if kind in ("audio", "playlist") else 0,
                 "hasitems": 1 if child.get("children") is not None or kind == "search" else 0}
        if child.get("image"):
            entry["image"] = child["image"]
        if child.get("url"):
            entry["url"] = child["url"]
        loop.append(entry)
    out = {"count": len(loop), "loop_loop": page(loop, args)}
    title = node.get("title") or (node.get("name") if base else menu.get("title"))
    if title:
        out["title"] = title
    return out


class Player:
    def __init__(self, pid, name, model):
        self.id, self.name, self.model = pid, name, model
        self.queue, self.index, self.mode = [], 0, "stop"
        self.volume, self.shuffle, self.repeat, self.power = 55, 0, 0, 1
        # Like a bit-perfect squeezelite: digital volume control off, so LMS
        # reports use_volume_control 0 and the volume stays at 100.
        self.fixed_volume = False
        self.stamp, self._pos, self._since = time.time(), 0.0, time.time()

    def pos(self):
        if self.mode == "play" and self.queue:
            p = self._pos + time.time() - self._since
            dur = self.queue[self.index]["duration"]
            # A duration of 0 is a live stream: it never ends by itself.
            while self.queue and 0 < dur <= p:
                p -= dur
                if self.index + 1 < len(self.queue):
                    self.index += 1
                elif self.repeat:
                    self.index = 0
                else:
                    self.mode, p = "stop", 0.0
                    break
                dur = self.queue[self.index]["duration"]
            self._pos, self._since = p, time.time()
            return p
        return self._pos

    def seek(self, p):
        self._pos, self._since = p, time.time()

    def start(self, index=0):
        self.index, self.mode = max(0, min(index, len(self.queue) - 1)), "play"
        self.seek(0.0)


players = {p.id: p for p in (Player("aa:bb:cc:00:00:01", "Living Room", "Squeezebox Touch"),
                             Player("aa:bb:cc:00:00:02", "Kitchen", "piCorePlayer"),
                             Player("aa:bb:cc:00:00:03", "Study", "SqueezeLite"))}
# Study is the bit-perfect one: its amplifier sets the volume.
players["aa:bb:cc:00:00:03"].fixed_volume = True


# Sync groups, master first. As in Slim/Player/StreamingController.pm:
# "A sync B" moves B out of any group it's in and into A's; "B sync -"
# takes B out of its group; every member's status names the whole group.
groups = []


def group_of(pid):
    return next((g for g in groups if pid in g), None)


def leave_group(pid):
    g = group_of(pid)
    if g:
        g.remove(pid)
        if len(g) < 2:
            groups.remove(g)


def join_group(master, other):
    if other == master or other not in players:
        return
    leave_group(other)
    g = group_of(master)
    if g is None:
        groups.append([master, other])
    else:
        g.append(other)


def params_of(args):
    out = {}
    for a in args:
        if isinstance(a, str) and ":" in a:
            key, value = a.split(":", 1)
            out[key] = value
    return out


def page(items, args):
    start = int(args[0]) if args and str(args[0]).lstrip("-").isdigit() else 0
    count = int(args[1]) if len(args) > 1 and str(args[1]).isdigit() else len(items)
    return items[start:start + count]


def match(text, term):
    return term is None or term.lower() in text.lower()


def select_tracks(p):
    out = tracks
    for key in ("album_id", "artist_id", "genre_id", "track_id"):
        if key in p:
            field = "id" if key == "track_id" else key
            out = [t for t in out if str(t[field]) == p[key]]
    if "year" in p:
        out = [t for t in out if str(t["year"]) == p["year"]]
    if "playlist_id" in p:
        out = next((pl["tracks"] for pl in playlists if str(pl["id"]) == p["playlist_id"]), [])
    return sorted(out, key=lambda t: (t["album_id"], t.get("disc", 1), t["tracknum"])) if "playlist_id" not in p else out


def handle(pid, cmd):
    name, args = cmd[0], [str(c) for c in cmd[1:]]
    p = params_of(args)
    pl = players.get(pid)
    if name == "serverstatus":
        return {"version": "9.1.0-mock", "info total albums": len(albums),
                "info total artists": len(artists), "info total songs": len(tracks),
                "player count": len(players),
                "players_loop": [{"playerid": x.id, "name": x.name, "modelname": x.model,
                                  "connected": 1, "power": x.power} for x in players.values()]}
    if name == "artists":
        if "artist_id" in p:  # "If specified, all other filters are ignored."
            res = [a for a in artists if str(a["id"]) == p["artist_id"]]
            return {"count": len(res), "artists_loop": page(res, args)}
        res = [a for a in artists if match(a["artist"], p.get("search"))]
        if "genre_id" in p:
            ids = {t["artist_id"] for t in tracks if str(t["genre_id"]) == p["genre_id"]}
            res = [a for a in res if a["id"] in ids]
        return {"count": len(res), "artists_loop": page(res, args)}
    if name == "albums":
        if "album_id" in p:  # "If specified, all other filters are ignored."
            ids = p["album_id"].split(",")
            res = [a for a in albums if str(a["id"]) in ids]
            return {"count": len(res), "albums_loop": page(res, args)}
        res = [a for a in albums if match(a["album"], p.get("search"))]
        for key in ("artist_id", "genre_id", "year"):
            if key in p:
                res = [a for a in res if str(a[key]) == p[key]]
        sort = p.get("sort", "album")
        if sort == "new":
            res = sorted(res, key=lambda a: a["added"])
        elif sort == "random":
            # A new order on every request, at most itemsPerPage (50) albums,
            # as in albumsQuery.
            res = random.sample(res, len(res))
            if len(args) > 1 and str(args[1]).isdigit() and int(args[1]) > 50:
                args = [args[0], "50"] + args[2:]
        elif sort == "yearalbum":
            res = sorted(res, key=lambda a: (a["year"], a["album"]))
        elif sort == "artistalbum":
            res = sorted(res, key=lambda a: (a["artist"], a["album"]))
        else:
            res = sorted(res, key=lambda a: a["album"])
        return {"count": len(res), "albums_loop": page(res, args)}
    if name == "titles":
        res = [t for t in select_tracks(p) if match(t["title"], p.get("search"))]
        if p.get("sort") == "title":
            res = sorted(res, key=lambda t: t["title"])
        return {"count": len(res), "titles_loop": page(res, args)}
    if name == "songinfo":
        track = next((t for t in tracks if str(t["id"]) == p.get("track_id")), None)
        loop = [{k: v} for k, v in (track or {}).items()]
        return {"count": len(loop), "songinfo_loop": loop}
    if name == "genres":
        res = [g for g in genres if "genre_id" not in p or str(g["id"]) in p["genre_id"].split(",")]
        return {"count": len(res), "genres_loop": page(res, args)}
    if name == "years":
        # Like LMS: newest first, never year 0 (yearsQuery in Queries.pm).
        source = albums if p.get("hasAlbums") else tracks
        ys = [{"year": y} for y in sorted({x["year"] for x in source if x["year"]}, reverse=True)]
        return {"count": len(ys), "years_loop": page(ys, args)}
    if name == "playlists":
        if args and args[0] == "tracks":
            res = select_tracks(p)
            out = {"count": len(res), "playlisttracks_loop": page(res, args[1:])}
            title = next((x["playlist"] for x in playlists if str(x["id"]) == p.get("playlist_id")), "")
            if title:
                out["__playlistTitle"] = title
            return out
        res = [{"id": x["id"], "playlist": x["playlist"]} for x in playlists]
        return {"count": len(res), "playlists_loop": page(res, args)}
    if name == "radios":
        loop = [dict(r, type=r.get("type", "xmlbrowser")) for r in RADIOS]
        return {"count": len(loop), "radioss_loop": page(loop, args)}
    if name == "apps":
        loop = [dict(a, type="xmlbrowser") for a in APPS]
        return {"count": len(loop), "appss_loop": page(loop, args)}
    if name in MENUS:
        if args and args[0] == "items":
            return menu_items(name, p, args[1:])
        if args and args[0] == "playlist" and pl:
            node = find_node(name, p.get("item_id", ""))
            entries = [stream_entry(n) for n in audio_leaves(node)] if node else []
            if args[1] == "play":
                pl.queue = entries
                pl.start(0)
            elif args[1] == "insert":
                pl.queue[pl.index + 1:pl.index + 1] = entries
            else:
                pl.queue.extend(entries)
            pl.stamp = time.time()
        return {}
    if name == "rescan":
        return {}
    if pl is None:
        return {}
    if name == "status":
        pos = pl.pos()
        res = {"player_name": pl.name, "player_connected": 1, "power": pl.power, "mode": pl.mode,
               "time": pos, "mixer volume": 100 if pl.fixed_volume else pl.volume, "playlist shuffle": pl.shuffle,
               "playlist repeat": pl.repeat, "playlist_cur_index": pl.index,
               "digital_volume_control": 0 if pl.fixed_volume else 1,
               "use_volume_control": 0 if pl.fixed_volume else 1,
               "playlist_timestamp": pl.stamp, "playlist_tracks": len(pl.queue)}
        g = group_of(pl.id)
        if g:
            res["sync_master"] = g[0]
            res["sync_slaves"] = ",".join(g[1:])
        if pl.queue:
            res["duration"] = pl.queue[pl.index]["duration"]
            if args and args[0] == "-":
                rows = [(pl.index, pl.queue[pl.index])]
            else:
                rows = list(enumerate(pl.queue))[int(args[0]):int(args[0]) + int(args[1])]
            res["playlist_loop"] = [dict(t, **{"playlist index": i}) for i, t in rows]
        return res
    if name == "mode":
        return {"_mode": pl.mode}
    if name == "dontstopthemusicsetting":
        current = getattr(pl, "dstm", "")
        loop = [{"text": "Disabled", "radio": 0 if current else 1, "actions": {"do": {
            "player": 0, "cmd": ["playerpref", "plugin.dontstopthemusic:provider", 0]}}}]
        for token, text in DSTM:
            loop.append({"text": text, "radio": 1 if token == current else 0, "actions": {"do": {
                "player": 0, "cmd": ["playerpref", "plugin.dontstopthemusic:provider", token]}}})
        return {"offset": 0, "count": len(loop), "item_loop": loop}
    if name == "material-skin-client":      # the two calls Material Skin adds for DSTM
        if args[0] == "save-dstm":
            pl.dstm_saved = getattr(pl, "dstm", "")
            return {}
        if args[0] == "get-dstm":
            return {"provider": getattr(pl, "dstm_saved", "") or 0}
        return {}
    if name == "playerpref":
        if args[0] == "plugin.dontstopthemusic:provider":
            pl.dstm = "" if args[1] == "0" else args[1]
        return {}
    if name == "play":
        if pl.queue:
            pl.mode, pl._since = "play", time.time()
    elif name == "pause":
        want_pause = args[0] == "1" if args else pl.mode == "play"
        pos = pl.pos()
        pl.mode = "pause" if want_pause else "play"
        pl.seek(pos)
    elif name == "stop":
        pl.mode = "stop"
        pl.seek(0.0)
    elif name == "time":
        pl.seek(float(args[0]))
    elif name == "mixer":
        pl.volume = int(float(args[1]))
    elif name == "power":
        pl.power = int(args[0])
    elif name == "sync":
        if args[0] == "-":
            leave_group(pl.id)
        else:
            join_group(pl.id, args[0])
    elif name == "randomplay":
        pl.queue = random.sample(tracks, 25)
        pl.stamp = time.time()
        pl.start(0)
    elif name == "playlistcontrol":
        chosen = select_tracks(p)
        mode = p.get("cmd", "load")
        if mode == "load":
            pl.queue = list(chosen)
            if pl.shuffle and "play_index" not in p:
                random.shuffle(pl.queue)
            pl.start(int(p.get("play_index", 0)))
        elif mode == "insert":
            pl.queue[pl.index + 1:pl.index + 1] = chosen
        else:
            pl.queue.extend(chosen)
            if pl.mode == "stop" and len(pl.queue) == len(chosen):
                pl.start(0)
        pl.stamp = time.time()
    elif name == "playlist":
        sub = args[0]
        if sub == "index" and pl.queue:
            target = pl.index + int(args[1]) if args[1][0] in "+-" else int(args[1])
            pl.start(target % len(pl.queue) if pl.repeat else target)
        elif sub == "shuffle":
            pl.shuffle = int(args[1])
        elif sub == "repeat":
            pl.repeat = int(args[1])
        elif sub == "clear":
            pl.queue, pl.index, pl.mode = [], 0, "stop"
            pl.stamp = time.time()
        elif sub == "move":
            src, dst = int(args[1]), int(args[2])
            if 0 <= src < len(pl.queue) and 0 <= dst < len(pl.queue):
                current = pl.queue[pl.index] if pl.queue else None
                pl.queue.insert(dst, pl.queue.pop(src))
                if current is not None:
                    pl.index = next(i for i, t in enumerate(pl.queue) if t is current)
                pl.stamp = time.time()
        elif sub == "delete":
            i = int(args[1])
            if 0 <= i < len(pl.queue):
                del pl.queue[i]
                if i < pl.index:
                    pl.index -= 1
                pl.index = max(0, min(pl.index, len(pl.queue) - 1))
                pl.stamp = time.time()
    return {}


# ------------------------------------------------------------------- CometD
#
# Follows Slim/Web/Cometd.pm in the LMS source: handshake gives an 8 hex
# digit clientId, connect is long-polling (held until an event or the
# timeout), and /slim/subscribe re-runs its query and sends the result to
# the response channel whenever state changes. "subscribe:-" stops it.

MUTATING = {"play", "pause", "stop", "time", "mixer", "power", "sync", "randomplay",
            "playlistcontrol", "playlist", "playerpref"}


class CometClient:
    def __init__(self, clid):
        self.id = clid
        self.events = []
        self.subs = {}           # response channel -> (player id, command)
        self.cond = threading.Condition()
        self.seen = time.time()

    def push(self, event):
        with self.cond:
            self.events.append(event)
            self.cond.notify_all()


COMETD = True
AUTH = ""                # "user:pass" with --auth
comet_clients = {}
comet_lock = threading.Lock()


def strip_subscribe(cmd):
    return [c for c in cmd if not (isinstance(c, str) and c.startswith("subscribe:"))]


def notify(_pid=None):
    """State changed: re-run every subscription and send the results. A real
    server is choosier; sending all of them is simpler and harmless here."""
    with comet_lock:
        clients = list(comet_clients.values())
    for c in clients:
        for response, (spid, scmd) in list(c.subs.items()):
            try:
                c.push({"channel": response, "id": "", "data": handle(spid, strip_subscribe(scmd))})
            except Exception:  # noqa: BLE001
                pass


def comet(messages):
    out = []
    for m in messages:
        channel = m.get("channel", "")
        mid = m.get("id")
        client = comet_clients.get(m.get("clientId", ""))
        if channel == "/meta/handshake":
            clid = "%08x" % random.getrandbits(32)
            with comet_lock:
                comet_clients[clid] = CometClient(clid)
            out.append({"channel": channel, "version": "1.0", "supportedConnectionTypes": ["long-polling", "streaming"],
                        "clientId": clid, "successful": True, "id": mid,
                        "advice": {"reconnect": "retry", "interval": 0, "timeout": 60000}})
            continue
        if client is None:
            out.append({"channel": channel, "successful": False, "id": mid, "error": "invalid clientId",
                        "advice": {"reconnect": "handshake"}})
            continue
        client.seen = time.time()
        if channel in ("/meta/subscribe", "/meta/unsubscribe"):
            out.append({"channel": channel, "clientId": client.id, "successful": True,
                        "subscription": m.get("subscription"), "id": mid})
        elif channel == "/meta/connect":
            wait = min(float((m.get("advice") or {}).get("timeout", 60000)) / 1000.0, 60.0)
            with client.cond:
                if not client.events:
                    client.cond.wait(timeout=wait)
                events, client.events = client.events, []
            out.extend(events)
            out.append({"channel": channel, "clientId": client.id, "successful": True, "id": mid,
                        "advice": {"reconnect": "retry", "interval": 0, "timeout": 60000}})
        elif channel == "/meta/disconnect":
            with comet_lock:
                comet_clients.pop(client.id, None)
            out.append({"channel": channel, "clientId": client.id, "successful": True, "id": mid})
        elif channel in ("/slim/subscribe", "/slim/request"):
            data = m.get("data") or {}
            pid, cmd = data.get("request", ["", []])
            response = data.get("response", "")
            if channel == "/slim/subscribe" and "subscribe:-" in cmd:
                client.subs.pop(response, None)
            else:
                if channel == "/slim/subscribe":
                    client.subs[response] = (pid, cmd)
                client.push({"channel": response, "id": mid, "data": handle(pid, strip_subscribe(cmd))})
            out.append({"channel": channel, "clientId": client.id, "successful": True, "id": mid})
        else:
            out.append({"channel": channel, "successful": False, "id": mid, "error": "unknown channel"})
    return out


def png(seed, size=96):
    r = random.Random(seed)
    a = [r.randint(40, 230) for _ in range(3)]
    b = [r.randint(20, 200) for _ in range(3)]
    cx, cy, rad = r.uniform(.2, .8) * size, r.uniform(.2, .8) * size, r.uniform(.2, .5) * size
    rows = bytearray()
    for y in range(size):
        rows.append(0)
        for x in range(size):
            mix = y / size
            inside = (x - cx) ** 2 + (y - cy) ** 2 < rad ** 2
            for ch in range(3):
                v = a[ch] * (1 - mix) + b[ch] * mix
                rows.append(int(min(255, v + 45)) if inside else int(v))

    def chunk(tag, data):
        raw = tag + data
        return struct.pack(">I", len(data)) + raw + struct.pack(">I", zlib.crc32(raw) & 0xffffffff)
    return (b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">IIBBBBB", size, size, 8, 2, 0, 0, 0))
            + chunk(b"IDAT", zlib.compress(bytes(rows))) + chunk(b"IEND", b""))


def tone(seed, seconds=6, rate=22050):
    freq = 220 + (seed % 12) * 30
    buf = io.BytesIO()
    with wave.open(buf, "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(rate)
        w.writeframes(b"".join(struct.pack("<h", int(6000 * math.sin(2 * math.pi * freq * i / rate)))
                               for i in range(seconds * rate)))
    return buf.getvalue()


class Handler(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"

    def log_message(self, *_a):
        pass

    def _send(self, body, ctype):
        rng_header = self.headers.get("Range", "")
        if rng_header.startswith("bytes=") and ctype.startswith("audio"):
            first, _, last = rng_header[6:].partition("-")
            start = int(first or 0)
            end = int(last) if last else len(body) - 1
            total, body = len(body), body[start:end + 1]
            self.send_response(206)
            self.send_header("Content-Range", f"bytes {start}-{end}/{total}")
        else:
            self.send_response(200)
        self.send_header("Accept-Ranges", "bytes")
        self.send_header("Content-Type", ctype)
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def _authorised(self):
        """With --auth user:pass, everything needs HTTP Basic auth, like LMS
        with password protection on. Answers 401 and returns False if not."""
        if not AUTH:
            return True
        import base64
        expected = "Basic " + base64.b64encode(AUTH.encode()).decode()
        if self.headers.get("Authorization") == expected:
            return True
        self.rfile.read(int(self.headers.get("Content-Length", 0) or 0))
        body = b"Authorization required"
        self.send_response(401)
        self.send_header("WWW-Authenticate", 'Basic realm="Lyrion Music Server"')
        self.send_header("Content-Type", "text/plain")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)
        return False

    def do_POST(self):
        if not self._authorised():
            return
        req = json.loads(self.rfile.read(int(self.headers.get("Content-Length", 0))))
        if self.path.split("?")[0].rstrip("/") == "/cometd":
            if not COMETD:
                self.send_error(404)
                return
            messages = req if isinstance(req, list) else [req]
            self._send(json.dumps(comet(messages)).encode(), "application/json")
            return
        pid, cmd = req["params"]
        try:
            result = handle(pid, cmd)
        except Exception as exc:  # report like a server fault
            self._send(json.dumps({"id": req.get("id"), "error": str(exc)}).encode(), "application/json")
            return
        self._send(json.dumps({"id": req.get("id"), "result": result}).encode(), "application/json")
        name = str(cmd[0]) if cmd else ""
        if name in MUTATING or (len(cmd) > 1 and str(cmd[1]) == "playlist"):
            notify(pid)

    def do_GET(self):
        if not self._authorised():
            return
        parts = self.path.split("?")[0].strip("/").split("/")
        if len(parts) >= 3 and parts[0] == "contributor":
            seed = int(parts[1][1:], 16) * 97 if parts[1][1:] else 0
            self._send(png(seed), "image/png")
            return
        if parts[0] in ("imageproxy", "plugins") or self.path.startswith("/html/images/"):
            # Station logos and app icons: any picture will do.
            self._send(png(zlib.crc32(self.path.encode()) % 997), "image/png")
            return
        if len(parts) >= 3 and parts[0] == "music":
            ident = parts[1]
            if ident == "current":
                pid = self.path.split("player=")[-1].split("&")[0].replace("%3A", ":")
                pl = players.get(pid)
                ident = pl.queue[pl.index]["coverid"] if pl and pl.queue else "0"
            seed = int(ident) if ident.lstrip("-").isdigit() else 0
            if parts[2].startswith("cover"):
                self._send(png(seed), "image/png")
            else:
                self._send(tone(seed), "audio/wav")
            return
        self.send_error(404)


def discovery(port):
    try:
        sock = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        sock.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
        sock.bind(("", 3483))
    except OSError:
        return
    while True:
        data, addr = sock.recvfrom(1024)
        if data.startswith(b"e"):
            name, js, vers = b"Mock LMS", str(port).encode(), b"9.1.0-mock"
            sock.sendto(b"ENAME" + bytes([len(name)]) + name + b"JSON" + bytes([len(js)]) + js
                        + b"VERS" + bytes([len(vers)]) + vers, addr)


def serve(port=9000):
    threading.Thread(target=discovery, args=(port,), daemon=True).start()
    server = ThreadingHTTPServer(("", port), Handler)
    server.handle_error = lambda *_a: None   # clients dropping connections is normal
    server.daemon_threads = True
    return server


if __name__ == "__main__":
    # --no-cometd answers /cometd with 404, to test the polling fallback.
    # --auth user:pass asks for a username and password, like LMS with
    # password protection on.
    argv = sys.argv[1:]
    # --albums N adds made-up albums until there are N, to test big libraries.
    if "--albums" in argv:
        want = int(argv[argv.index("--albums") + 1])
        del argv[argv.index("--albums"):argv.index("--albums") + 2]
        big = random.Random(11)
        while len(albums) < want:
            add_album(big.choice(artists), big)
    # --long-names: names as long as a real setup's, to find clipped text.
    if "--long-names" in argv:
        for pid, name, model in [("02:00:00:00:00:a1", "bedroom", "RaopBridge"),
                                 ("02:00:00:00:00:a2", "Living-Room-AVR-X1000", "RaopBridge"),
                                 ("02:00:00:00:00:b1", "Living Room AVR-X1000", "UPnPBridge"),
                                 ("02:00:00:00:00:a3", "someones-MacBook-Pro-104", "RaopBridge"),
                                 ("02:00:00:00:00:b2", "[TV] Living Room OLED77 Example", "UPnPBridge")]:
            players[pid] = Player(pid, name, model)
        longest = {"id": len(artists) + 1,
                   "artist": "The Royal Philharmonic Orchestra and Chorus of the Academy of St Martin in the Fields"}
        artists.append(longest)
        lr = random.Random(5)
        add_album(longest, lr)
        albums[-1]["album"] = ("Symphony No. 9 in D minor, Op. 125 'Choral': Ode to Joy (Live at the Royal "
                               "Albert Hall, Remastered 2024 Deluxe Edition)")
        for t in tracks:
            if t["album_id"] == albums[-1]["id"]:
                t["album"] = albums[-1]["album"]
        tracks[-1]["title"] = "IV. Presto - Allegro assai - Allegro assai vivace (alla marcia) - Andante maestoso"
    if "--many-mixes" in argv:
        DSTM = MANY_DSTM
    if "--auth" in argv:
        AUTH = argv[argv.index("--auth") + 1]
        del argv[argv.index("--auth"):argv.index("--auth") + 2]
    args = [a for a in argv if not a.startswith("--")]
    COMETD = "--no-cometd" not in sys.argv
    port = int(args[0]) if args else 9000
    print(f"Mock LMS on http://localhost:{port} ({len(albums)} albums, {len(tracks)} tracks)"
          + ("" if COMETD else ", CometD off") + (", password on" if AUTH else ""), flush=True)
    serve(port).serve_forever()
