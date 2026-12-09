# now-playing worker

Feeds the record player on the site with what's playing on Spotify (or the last track played).
Free on Cloudflare's Workers plan.

1. **Spotify app.** At https://developer.spotify.com/dashboard create an app (Web API).
   Add the redirect URI `http://127.0.0.1:8888/callback`. Copy the client ID and secret.
2. **Refresh token.** From this folder:
   `SPOTIFY_CLIENT_ID=... SPOTIFY_CLIENT_SECRET=... node get-refresh-token.mjs`
   Open the printed URL, approve, and copy the refresh token it prints.
3. **Deploy.**
   ```sh
   npx wrangler login
   npx wrangler secret put SPOTIFY_CLIENT_ID
   npx wrangler secret put SPOTIFY_CLIENT_SECRET
   npx wrangler secret put SPOTIFY_REFRESH_TOKEN
   npx wrangler deploy
   ```
   Put your site's real origin in `ALLOWED_ORIGINS` in `wrangler.toml` before deploying.
4. **Point the site at it.** The deployed address is the default in `src/lib/music.ts`
   (`DEPLOYED_WORKER`). To use a different one, set `VITE_NOW_PLAYING_URL` in `.env` (local) or in
   the host's environment variables, and rebuild. Never put the Spotify credentials there: `VITE_`
   variables end up in the public JavaScript.

If the worker can't be reached the site shows the `FALLBACK_TRACK` from `src/lib/music.ts` as "last spun".
The 30-second previews don't need any of this: they come from Apple's public iTunes Search API.
