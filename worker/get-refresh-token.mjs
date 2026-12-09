// One-time helper: log in to Spotify and print a refresh token for the worker.
// Usage:
//   SPOTIFY_CLIENT_ID=xxx SPOTIFY_CLIENT_SECRET=yyy node get-refresh-token.mjs
// In your Spotify app settings, add this redirect URI exactly: http://127.0.0.1:8888/callback
import http from 'node:http';
import crypto from 'node:crypto';
import fs from 'node:fs';

const { SPOTIFY_CLIENT_ID: id, SPOTIFY_CLIENT_SECRET: secret } = process.env;
if (!id || !secret) {
	console.error('Set SPOTIFY_CLIENT_ID and SPOTIFY_CLIENT_SECRET first.');
	process.exit(1);
}
const REDIRECT = 'http://127.0.0.1:8888/callback';
const state = crypto.randomBytes(12).toString('hex');
const auth = new URL('https://accounts.spotify.com/authorize');
auth.search = new URLSearchParams({
	client_id: id,
	response_type: 'code',
	redirect_uri: REDIRECT,
	scope: 'user-read-currently-playing user-read-recently-played',
	state
}).toString();

http
	.createServer(async (req, res) => {
		const url = new URL(req.url, REDIRECT);
		if (url.pathname !== '/callback') return res.end();
		if (url.searchParams.get('state') !== state) return res.end('state mismatch');
		const r = await fetch('https://accounts.spotify.com/api/token', {
			method: 'POST',
			headers: {
				Authorization: 'Basic ' + Buffer.from(`${id}:${secret}`).toString('base64'),
				'Content-Type': 'application/x-www-form-urlencoded'
			},
			body: new URLSearchParams({ grant_type: 'authorization_code', code: url.searchParams.get('code'), redirect_uri: REDIRECT })
		});
		const data = await r.json();
		res.end(data.refresh_token ? 'Done. Check your terminal; you can close this tab.' : 'Failed, see terminal.');
		if (data.refresh_token) {
			// saved straight into .dev.vars (read by `npx wrangler dev`), so it never lands in a terminal log
			const file = new URL('./.dev.vars', import.meta.url);
			const old = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '';
			const kept = old.split('\n').filter((l) => l && !l.startsWith('SPOTIFY_REFRESH_TOKEN=')).join('\n');
			fs.writeFileSync(file, (kept ? kept + '\n' : '') + `SPOTIFY_REFRESH_TOKEN=${data.refresh_token}\n`, { mode: 0o600 });
			console.log('\nSaved SPOTIFY_REFRESH_TOKEN to worker/.dev.vars. For production: npx wrangler secret put SPOTIFY_REFRESH_TOKEN\n');
		} else console.error(data.error ?? 'token exchange failed', data.error_description ?? '');
		process.exit(0);
	})
	.listen(8888, '127.0.0.1', () => console.log('Open this URL and approve:\n\n' + auth + '\n'));
