// Shapes the rest of the app works with. The LMS answers are normalised into
// these so screens never need to know LMS field names or tag letters.

export type ItemKind = "artist" | "album" | "track" | "genre" | "year" | "playlist" | "plugin";

/** One browsable or playable thing, whatever it comes from. */
export interface Item {
  kind: ItemKind;
  id: string;
  title: string;
  subtitle: string;
  /** Artwork URL, or "". */
  art: string;
  playable: boolean;
  browsable: boolean;
  extra: Record<string, unknown>;
}

export interface Page<T = Item> {
  items: T[];
  /** Total rows the server has, for virtualised lists. */
  count: number;
}

export interface PlayerInfo {
  id: string;
  name: string;
  model: string;
  connected: boolean;
  power: boolean;
}

export interface ServerStatus {
  version: string;
  albums: number;
  artists: number;
  songs: number;
  scanning: boolean;
  players: PlayerInfo[];
}

/** Track details shown in Now Playing. Any field may be empty. */
export interface TrackDetails {
  genres: string[];
  year: number | "";
  albumId: string;
  artistId: string;
  coverId: string;
  quality: string;
}

export type PlayMode = "play" | "pause" | "stop";

export interface PlayerStatus {
  playerId: string;
  mode: PlayMode;
  /** Position in seconds when the status was read (see receivedAt). */
  time: number;
  duration: number;
  /** Date.now() when this status arrived, so the UI can move the seek bar
   *  on between updates. */
  receivedAt: number;
  volume: number;
  muted: boolean;
  /** 0 off, 1 by song, 2 by album. */
  shuffle: number;
  /** 0 off, 1 song, 2 queue. */
  repeat: number;
  index: number;
  count: number;
  /** Changes whenever the queue changes. */
  stamp: string;
  title: string;
  artist: string;
  album: string;
  trackId: string;
  art: string;
  power: boolean;
  connected: boolean;
  /** Other players in this player's sync group. */
  sync: string[];
  /** Whether LMS controls this player's volume. False for a bit-perfect
   *  player: digital volume control off on a digital output, so volume is
   *  fixed at 100 and the amplifier sets the level (LMS use_volume_control). */
  useVolumeControl: boolean;
  details: TrackDetails | null;
}

export interface DstmOption {
  text: string;
  selected: boolean;
  /** The command to send to select this provider, as the server gives it. */
  cmd: (string | number)[];
}

export type PlayVerb = "load" | "insert" | "add";
