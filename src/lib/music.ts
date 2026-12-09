// What Prakhar is listening to, plus the 30-second preview player.
//
// Live data comes from a tiny Cloudflare Worker (see /worker) that talks to Spotify. Its public
// address is the default below; VITE_NOW_PLAYING_URL (e.g. in a local .env) overrides it, say to
// point at `wrangler dev`. The address is not a secret: the Spotify credentials live only in the
// worker's own secrets. If the worker is unreachable the player shows
// FALLBACK_TRACK as "last spun". Previews come from Apple's public iTunes Search API, because
// Spotify no longer returns preview clips to new developer apps.
import { writable, derived, get } from 'svelte/store';

export type Track = {
	title: string;
	artist: string;
	album?: string;
	art?: string; // cover image URL
	url?: string; // link to the track on Spotify
};

export type MusicState = {
	status: 'loading' | 'live' | 'last';
	track: Track | null;
};

/** Shown as "last spun" until the Spotify worker is connected. Edit freely. */
export const FALLBACK_TRACK: Track = {
	title: 'Accordion',
	artist: 'Madvillain',
	album: 'Madvillainy'
};

const DEPLOYED_WORKER = 'https://pk-now-playing.pkhurana.workers.dev';
const NOW_PLAYING_URL: string | undefined = import.meta.env.VITE_NOW_PLAYING_URL || DEPLOYED_WORKER;
const POLL_MS = 30_000;

export const music = writable<MusicState>({ status: 'loading', track: null });
export const preview = writable<{ playing: boolean; loading: boolean; progress: number; error: string | null }>({
	playing: false,
	loading: false,
	progress: 0,
	error: null
});

/** True whenever music is playing: live on Spotify, or a preview on this page. */
export const listening = derived([music, preview], ([$m, $p]) => $m.status === 'live' || $p.playing);

// ---------------------------------------------------------------- live polling

let started = false;
async function fetchNowPlaying() {
	if (!NOW_PLAYING_URL) {
		music.set({ status: 'last', track: FALLBACK_TRACK });
		return;
	}
	try {
		const ctrl = new AbortController();
		const t = setTimeout(() => ctrl.abort(), 6000);
		const res = await fetch(NOW_PLAYING_URL, { signal: ctrl.signal });
		clearTimeout(t);
		if (!res.ok) throw new Error(String(res.status));
		const data = (await res.json()) as { isPlaying: boolean; track: Track | null };
		if (data.track) music.set({ status: data.isPlaying ? 'live' : 'last', track: data.track });
		else music.set({ status: 'last', track: FALLBACK_TRACK });
	} catch {
		// Keep whatever we last showed; fall back only if we never had anything.
		if (!get(music).track) music.set({ status: 'last', track: FALLBACK_TRACK });
	}
}

/** Start polling (idempotent). Pauses while the tab is hidden. */
export function startMusic() {
	if (started || typeof window === 'undefined') return;
	started = true;
	fetchNowPlaying();
	if (!NOW_PLAYING_URL) return;
	let timer = setInterval(fetchNowPlaying, POLL_MS);
	document.addEventListener('visibilitychange', () => {
		clearInterval(timer);
		if (document.visibilityState === 'visible') {
			fetchNowPlaying();
			timer = setInterval(fetchNowPlaying, POLL_MS);
		}
	});
}

// ---------------------------------------------------------------- previews

type ItunesHit = { previewUrl?: string; artworkUrl100?: string; artistName?: string; trackName?: string };
const previewCache = new Map<string, { previewUrl: string | null; art: string | null }>();

const norm = (s: string) => s.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, ' ').trim();

/** Look a track up on iTunes for a 30 s preview clip (and cover art if Spotify gave none). */
export async function lookupPreview(track: Track) {
	const key = `${track.artist}|${track.title}`;
	const hit = previewCache.get(key);
	if (hit) return hit;
	const term = encodeURIComponent(`${track.artist} ${track.title}`);
	const res = await fetch(`https://itunes.apple.com/search?term=${term}&entity=song&limit=10`);
	const data = (await res.json()) as { results: ItunesHit[] };
	const a = norm(track.artist.split(',')[0]);
	const t = norm(track.title.replace(/\(.*?\)|- .*$/g, ''));
	const best =
		data.results.find((r) => r.previewUrl && norm(r.artistName ?? '').includes(a) && norm(r.trackName ?? '').includes(t)) ??
		data.results.find((r) => r.previewUrl && norm(r.artistName ?? '').includes(a)) ??
		null;
	const out = {
		previewUrl: best?.previewUrl ?? null,
		art: best?.artworkUrl100?.replace('100x100bb', '600x600bb') ?? null
	};
	previewCache.set(key, out);
	return out;
}

let audio: HTMLAudioElement | null = null;

function getAudio() {
	if (audio) return audio;
	audio = new Audio();
	audio.preload = 'none';
	audio.volume = 0.7;
	audio.addEventListener('timeupdate', () => {
		const a = audio!;
		preview.update((p) => ({ ...p, progress: a.duration ? a.currentTime / a.duration : 0 }));
	});
	audio.addEventListener('playing', () => preview.update((p) => ({ ...p, playing: true, loading: false })));
	const done = () => preview.update((p) => ({ ...p, playing: false, loading: false }));
	audio.addEventListener('pause', done);
	audio.addEventListener('ended', () => preview.set({ playing: false, loading: false, progress: 0, error: null }));
	audio.addEventListener('error', () =>
		preview.set({ playing: false, loading: false, progress: 0, error: 'preview unavailable' })
	);
	return audio;
}

/** Play the current track's 30 s preview. Resolves to an error message, or null on success. */
export async function playPreview(): Promise<string | null> {
	const track = get(music).track;
	if (!track) return 'nothing to play yet';
	const a = getAudio();
	preview.update((p) => ({ ...p, loading: true, error: null }));
	try {
		const { previewUrl } = await lookupPreview(track);
		if (!previewUrl) {
			preview.update((p) => ({ ...p, loading: false, error: 'no preview for this one' }));
			return 'no preview available for this track';
		}
		if (a.src !== previewUrl) a.src = previewUrl;
		await a.play();
		return null;
	} catch {
		preview.update((p) => ({ ...p, loading: false, error: 'preview unavailable' }));
		return 'preview unavailable (blocked or offline)';
	}
}

export function stopPreview() {
	audio?.pause();
}

export async function togglePreview() {
	if (get(preview).playing) {
		stopPreview();
		return null;
	}
	return playPreview();
}
