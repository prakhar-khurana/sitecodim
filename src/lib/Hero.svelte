<script lang="ts">
	import AsciiPortrait from './AsciiPortrait.svelte';
	import VinylPlayer from './VinylPlayer.svelte';
	import { typeIn } from './typein';
	import RotatingWord from './RotatingWord.svelte';
	import { site } from './site';
</script>

<section id="top" class="hero container" aria-labelledby="hero-title">
	<div class="hero-text">
		<p class="eyebrow mono" aria-hidden="true"><span use:typeIn={{ delay: 250 }} style="--ls: 0.1em">// hello world</span><span class="caret"></span></p>

		<h1 id="hero-title">Prakhar<br />Khurana</h1>

		<p class="title-line font-text">Software Engineer at Impact Analytics</p>
		<p class="pedigree mono">AI, Systems, Security · prev. Indian Army, Siemens</p>

		<p class="role font-text"><span class="now mono">off the keyboard:</span> <RotatingWord words={['Hacking','Running', 'Climbing', 'Building', 'Sleeping', 'Listening to music']} /></p>

		<p class="intro font-text">
			I like puzzles. Breaking things is a puzzle. Making things is a puzzle. I love <span class="sec">breaking</span> software. I love <span class="swe">making</span> software.
		</p>

		<ul class="socials" aria-label="Profiles and contact">
			<li>
				<a class="link-muted" href={site.resume} target="_blank" rel="noopener noreferrer">
					<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">
						<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="8" y1="13" x2="16" y2="13"/><line x1="8" y1="17" x2="14" y2="17"/>
					</svg>
					Resume<span class="sr-only"> (PDF, opens in a new tab)</span>
				</a>
			</li>
			<li>
				<a class="link-muted" href={site.github} target="_blank" rel="noopener noreferrer">
					<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable="false">
						<path d="M12 0C5.374 0 0 5.373 0 12c0 5.302 3.438 9.8 8.207 11.387.599.111.793-.261.793-.577v-2.234c-3.338.726-4.033-1.416-4.033-1.416-.546-1.387-1.333-1.756-1.333-1.756-1.089-.745.083-.729.083-.729 1.205.084 1.839 1.237 1.839 1.237 1.07 1.834 2.807 1.304 3.492.997.107-.775.418-1.305.762-1.604-2.665-.305-5.467-1.334-5.467-5.931 0-1.311.469-2.381 1.236-3.221-.124-.303-.535-1.524.117-3.176 0 0 1.008-.322 3.301 1.23A11.509 11.509 0 0112 5.803c1.02.005 2.047.138 3.006.404 2.291-1.552 3.297-1.23 3.297-1.23.653 1.653.242 2.874.118 3.176.77.84 1.235 1.911 1.235 3.221 0 4.609-2.807 5.624-5.479 5.921.43.372.823 1.102.823 2.222v3.293c0 .319.192.694.801.576C20.566 21.797 24 17.3 24 12c0-6.627-5.373-12-12-12z"/>
					</svg>
					GitHub<span class="sr-only"> (opens in a new tab)</span>
				</a>
			</li>
			<li>
				<a class="link-muted" href={site.linkedin} target="_blank" rel="noopener noreferrer">
					<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable="false">
						<path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433a2.062 2.062 0 01-2.063-2.065 2.064 2.064 0 112.063 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z"/>
					</svg>
					LinkedIn<span class="sr-only"> (opens in a new tab)</span>
				</a>
			</li>
			<li>
				<a class="link-muted" href="mailto:{site.email}">
					<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">
						<path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/>
						<polyline points="22,6 12,13 2,6"/>
					</svg>
					Email
				</a>
			</li>
		</ul>

		<VinylPlayer />
	</div>

	<div class="photo">
		<AsciiPortrait />
	</div>

	<a class="scroll-hint link-muted mono" href="#experience">
		scroll <span aria-hidden="true">↓</span>
	</a>
</section>

<style>
	/* "breaking" red, "making" blue; both pass WCAG AA (> 6:1) in either theme: see --swe / --sec in app.css */
	.swe,
	.sec {
		white-space: nowrap; /* each phrase stays on one line */
	}
	.swe {
		color: var(--swe); /* blue: builds things that hold */
	}
	.sec {
		color: var(--sec); /* red: breaks things on purpose */
	}
	.hero {
		position: relative;
		min-height: 100vh;
		min-height: 100svh;
		display: flex;
		align-items: center;
		gap: 4rem;
		padding-top: 6rem;
		padding-bottom: 5rem;
	}
	.hero-text {
		flex: 1;
		min-width: 0;
	}
	.eyebrow {
		font-size: var(--fs-label);
		color: var(--text-faint);
		letter-spacing: 0.1em;
		margin: 0 0 1.5rem;
	}
	h1 {
		font-size: clamp(3rem, 8vw, 7rem);
		font-weight: 700;
		line-height: 0.95;
		letter-spacing: -0.03em;
		margin: 0 0 1.5rem;
		color: var(--text);
	}
	.title-line {
		font-size: 1.05rem;
		color: var(--text);
		margin: 0 0 0.4rem;
	}
	.pedigree {
		font-size: var(--fs-label);
		color: var(--text-faint);
		margin: 0 0 1.25rem;
	}
	.now {
		font-size: var(--fs-label);
		color: var(--text-faint);
	}
	.role {
		font-size: 1.1rem;
		color: var(--text-muted);
		letter-spacing: 0.02em;
		margin: 0 0 1.5rem;
	}
	.intro {
		font-size: var(--fs-lead);
		line-height: 1.7;
		color: var(--text-dim);
		max-width: 440px;
		margin: 0 0 2.5rem;
	}
	.socials {
		display: flex;
		flex-wrap: wrap;
		gap: 0 1.5rem;
		align-items: center;
		list-style: none;
		margin: 0;
		padding: 0;
	}
	.socials a {
		display: inline-flex;
		align-items: center;
		gap: 0.4rem;
		font-size: 0.85rem;
		padding: 0.7rem 0.1rem;
	}
	@media (max-width: 480px) {
		.socials { gap: 0 0.9rem; }
		.socials a { gap: 0.3rem; font-size: 0.8rem; }
	}
	.photo {
		flex-shrink: 0;
		width: clamp(260px, 30vw, 380px);
		aspect-ratio: 1 / 1;
		border-radius: 4px;
		overflow: hidden;
		border: 1px solid var(--line);
		background: var(--bg);
	}
	.scroll-hint {
		position: absolute;
		left: 50%;
		bottom: 1.5rem;
		transform: translateX(-50%);
		font-size: var(--fs-label);
		letter-spacing: 0.1em;
		color: var(--text-faint);
	}

	@media (max-width: 800px) {
		.hero {
			flex-direction: column;
			/* stretch, not flex-start: the text column must be the screen's width, or a long track
			   title in the player sizes it past the screen and widens the whole page */
			align-items: stretch;
			gap: 2.5rem;
			min-height: auto;
			padding-top: 5.5rem;
			padding-bottom: 4rem;
		}
		.photo {
			width: min(100%, 340px);
			align-self: center; /* the text stays left-aligned; the portrait sits in the middle */
		}
		.scroll-hint {
			display: none;
		}
	}
</style>
