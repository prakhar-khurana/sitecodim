// Now-playing API for the portfolio's record player.
// GET /  ->  { isPlaying: boolean, track: { title, artist, album, art, url } | null }
//
// Secrets (set with `npx wrangler secret put NAME`):
//   SPOTIFY_CLIENT_ID, SPOTIFY_CLIENT_SECRET, SPOTIFY_REFRESH_TOKEN
// Vars (wrangler.toml):
//   ALLOWED_ORIGINS  comma-separated list of sites allowed to call this (e.g. https://prakhar.dev,http://localhost:5173)

const TOKEN_URL = 'https://accounts.spotify.com/api/token';
const API = 'https://api.spotify.com/v1/me/player';
const CACHE_SECONDS = 15;

let cachedToken = null; // { value, expiresAt } — lives as long as the worker isolate

async function accessToken(env) {
	if (cachedToken && cachedToken.expiresAt > Date.now() + 30_000) return cachedToken.value;
	const res = await fetch(TOKEN_URL, {
		method: 'POST',
		headers: {
			Authorization: 'Basic ' + btoa(`${env.SPOTIFY_CLIENT_ID}:${env.SPOTIFY_CLIENT_SECRET}`),
			'Content-Type': 'application/x-www-form-urlencoded'
		},
		body: new URLSearchParams({ grant_type: 'refresh_token', refresh_token: env.SPOTIFY_REFRESH_TOKEN })
	});
	if (!res.ok) throw new Error(`token ${res.status}`);
	const data = await res.json();
	cachedToken = { value: data.access_token, expiresAt: Date.now() + data.expires_in * 1000 };
	return cachedToken.value;
}

const toTrack = (item) =>
	item && {
		title: item.name,
		artist: item.artists.map((a) => a.name).join(', '),
		album: item.album?.name,
		art: item.album?.images?.[0]?.url,
		url: item.external_urls?.spotify
	};

async function nowPlaying(env) {
	const token = await accessToken(env);
	const headers = { Authorization: `Bearer ${token}` };

	const cur = await fetch(`${API}/currently-playing`, { headers });
	if (cur.status === 200) {
		const data = await cur.json();
		// a paused track is still the newest thing on the deck: show it as "last spun". Spotify's
		// recently-played list only gains a song after it finishes or is skipped, so it lags behind.
		if (data.currently_playing_type === 'track' && data.item) {
			return { isPlaying: !!data.is_playing, track: toTrack(data.item) };
		}
	}
	const recent = await fetch(`${API}/recently-played?limit=1`, { headers });
	if (recent.ok) {
		const data = await recent.json();
		return { isPlaying: false, track: toTrack(data.items?.[0]?.track) ?? null };
	}
	return { isPlaying: false, track: null };
}

function cors(request, env) {
	const origin = request.headers.get('Origin');
	const allowed = (env.ALLOWED_ORIGINS || '').split(',').map((s) => s.trim()).filter(Boolean);
	return origin && allowed.includes(origin)
		? { 'Access-Control-Allow-Origin': origin, Vary: 'Origin' }
		: { Vary: 'Origin' };
}

export default {
	async fetch(request, env, ctx) {
		if (request.method === 'OPTIONS') {
			return new Response(null, { headers: { ...cors(request, env), 'Access-Control-Allow-Methods': 'GET' } });
		}
		if (request.method !== 'GET') return new Response('method not allowed', { status: 405 });

		// Shared edge cache so a busy page doesn't hammer Spotify.
		const cache = caches.default;
		const key = new Request(new URL('/now-playing', request.url).toString());
		let res = await cache.match(key);
		if (!res) {
			let body;
			try {
				body = await nowPlaying(env);
			} catch (e) {
				return new Response(JSON.stringify({ error: 'upstream' }), {
					status: 502,
					headers: { 'Content-Type': 'application/json', ...cors(request, env) }
				});
			}
			res = new Response(JSON.stringify(body), {
				headers: { 'Content-Type': 'application/json', 'Cache-Control': `public, max-age=${CACHE_SECONDS}` }
			});
			ctx.waitUntil(cache.put(key, res.clone()));
		}
		const out = new Response(res.body, res);
		for (const [k, v] of Object.entries(cors(request, env))) out.headers.set(k, v);
		return out;
	}
};
