<script lang="ts">
	import '../app.css';
	import Hero from '$lib/Hero.svelte';
	import Neko from '$lib/Neko.svelte';
	import Terminal from '$lib/Terminal.svelte';
	import { FLAGS, BF_PROGRAM, found, terminalOpen } from '$lib/ctf';
	import Experience from '$lib/Experience.svelte';
	import Projects from '$lib/Projects.svelte';
	import Me from '$lib/Me.svelte';
	import SkillsContact from '$lib/SkillsContact.svelte';
	import { site } from '$lib/site';
	import { theme, setTheme } from '$lib/theme';

	const nav = [
		{ href: '#experience', label: 'experience' },
		{ href: '#projects', label: 'projects' },
		{ href: '#me', label: 'me.' },
		{ href: '#skills', label: 'skills' },
		{ href: '#contact', label: 'contact' }
	];

	// ---- phone menu: a record. The sections are its tracks; the groove under each shows how far
	// through that section you are, like a needle on a record.
	const tracks = [
		{ id: 'experience', no: 'A1', label: 'experience' },
		{ id: 'projects', no: 'A2', label: 'projects' },
		{ id: 'me', no: 'A3', label: 'me.' },
		{ id: 'skills', no: 'B1', label: 'skills' },
		{ id: 'contact', no: 'B2', label: 'contact' }
	];
	let menuOpen = $state(false);
	let played = $state<number[]>(tracks.map(() => 0));
	let nowPlaying = $state(-1);
	let menuBtn = $state<HTMLButtonElement | undefined>();

	function readNeedle() {
		const anchor = window.innerHeight * 0.35;
		played = tracks.map((t) => {
			const r = document.getElementById(t.id)?.getBoundingClientRect();
			return r ? Math.min(1, Math.max(0, (anchor - r.top) / r.height)) : 0;
		});
		nowPlaying = played.findLastIndex((v) => v > 0);
	}
	function setMenu(open: boolean, focusFirst = false) {
		if (open === menuOpen) return;
		if (open) readNeedle();
		menuOpen = open;
		document.documentElement.classList.toggle('menu-open', open);
		if (open && focusFirst) setTimeout(() => document.querySelector<HTMLElement>('#menu a')?.focus({ preventScroll: true }), 60);
		else if (document.activeElement?.closest('#menu')) menuBtn?.focus({ preventScroll: true });
	}
	function onKey(e: KeyboardEvent) {
		if (e.key === 'Escape' && menuOpen) setMenu(false);
	}
	function openTerminal() {
		setMenu(false);
		setTimeout(() => terminalOpen.set(true), 180);
	}

	const jsonLd = JSON.stringify({
		'@context': 'https://schema.org',
		'@type': 'Person',
		name: site.name,
		jobTitle: 'Software Engineer',
		worksFor: { '@type': 'Organization', name: 'Impact Analytics' },
		address: { '@type': 'PostalAddress', addressLocality: 'Bengaluru', addressCountry: 'IN' },
		alumniOf: {
			'@type': 'CollegeOrUniversity',
			name: 'Manipal Institute of Technology Bengaluru'
		},
		email: `mailto:${site.email}`,
		sameAs: [site.github, site.linkedin]
	});
	const jsonLdTag = `<script type="application/ld+json">${jsonLd}</` + `script>`;
</script>

<svelte:window onkeydown={onKey} onresize={() => window.innerWidth > 600 && setMenu(false)} />

<svelte:head>
	<title>{site.title}</title>
	<meta name="description" content={site.description} />
	<meta name="author" content={site.name} />
	<meta name="robots" content="index, follow" />

	<meta property="og:type" content="profile" />
	<meta property="og:site_name" content={site.name} />
	<meta property="og:title" content={site.title} />
	<meta property="og:description" content={site.description} />
	<meta property="og:locale" content="en_US" />
	<meta property="profile:first_name" content="Prakhar" />
	<meta property="profile:last_name" content="Khurana" />

	<meta name="twitter:card" content="summary" />
	<meta name="twitter:title" content={site.title} />
	<meta name="twitter:description" content={site.description} />

	{@html jsonLdTag}
</svelte:head>

<a class="skip-link" href="#main">Skip to content</a>

<header class="site-header">
	<div class="container header-inner">
		<a href="#top" class="brand mono" aria-label="Prakhar Khurana, back to top">pk</a>
		<nav aria-label="Primary">
			<ul>
				{#each nav as item}
					<li><a class="link-muted mono" href={item.href}>{item.label}</a></li>
				{/each}
				<li>
					<!-- dark mode shows a sun (lights on), light mode a moon (lights off) -->
					<button
						class="theme-btn"
						class:on={$theme === 'light'}
						onclick={() => setTheme($theme === 'light' ? 'dark' : 'light')}
						aria-label={$theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}
						aria-pressed={$theme === 'light'}
						title={$theme === 'light' ? 'dark mode (or type `dark` in the terminal)' : 'light mode (or type `light` in the terminal)'}
					>
						{#if $theme === 'light'}
							<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">
								<path d="M20.5 14.2A8.5 8.5 0 1 1 9.8 3.5a6.8 6.8 0 0 0 10.7 10.7z" />
							</svg>
						{:else}
							<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true" focusable="false">
								<circle cx="12" cy="12" r="4.2" />
								<path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M5.3 18.7l1.6-1.6M17.1 6.9l1.6-1.6" />
							</svg>
						{/if}
					</button>
				</li>
				<li>
					<button class="term-btn mono" onclick={() => terminalOpen.set(true)} aria-label="Open terminal ({$found.length} of {FLAGS.length} flags found)" title="open terminal (or press `)">
						<span aria-hidden="true">&gt;_</span> <span class="count" aria-hidden="true">{$found.length}/{FLAGS.length}</span>
					</button>
				</li>
			</ul>
		</nav>
		<button
			bind:this={menuBtn}
			class="menu-btn"
			class:open={menuOpen}
			aria-expanded={menuOpen}
			aria-controls="menu"
			aria-label={menuOpen ? 'Close menu' : 'Open menu'}
			onclick={(e) => setMenu(!menuOpen, e.detail === 0)}
		>
			<!-- a record: it spins while the menu is open -->
			<svg class="disc" width="28" height="28" viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="1.3" aria-hidden="true" focusable="false">
				<circle cx="14" cy="14" r="12" />
				<circle cx="14" cy="14" r="8.6" stroke-opacity="0.45" />
				<circle cx="14" cy="14" r="5.4" stroke-opacity="0.3" />
				<circle cx="14" cy="14" r="3.2" class="label" />
				<circle cx="14" cy="14" r="0.9" fill="currentColor" stroke="none" />
				<path d="M14 2.6a11.4 11.4 0 0 1 8 3.3" stroke-width="2" stroke-linecap="round" stroke-opacity="0.9" />
			</svg>
		</button>
	</div>
</header>

<div class="menu-scrim" class:open={menuOpen} onclick={() => setMenu(false)} aria-hidden="true"></div>
<div id="menu" class="menu mono" class:open={menuOpen} inert={!menuOpen} role="dialog" aria-label="Site menu">
	<p class="side" aria-hidden="true">side A</p>
	<ol class="tracklist">
		{#each tracks as t, i}
			<li style="--i: {i}" class:now={i === nowPlaying}>
				<a href="#{t.id}" onclick={() => setMenu(false)}>
					<span class="no">{t.no}</span>
					<span class="name">{t.label}</span>
					<span class="groove" aria-hidden="true" style="--p: {played[i]}"><i></i></span>
					<span class="sr-only">{i === nowPlaying ? ', you are here' : ''}</span>
				</a>
			</li>
		{/each}
	</ol>
	<div class="flip" style="--i: {tracks.length}">
		<button class="flip-btn" onclick={() => setTheme($theme === 'light' ? 'dark' : 'light')} aria-pressed={$theme === 'light'}>
			<span aria-hidden="true">⇄</span> flip to {$theme === 'light' ? 'dark' : 'light'}
		</button>
		<button class="flip-btn bonus" onclick={openTerminal} aria-label="Hidden track: open terminal ({$found.length} of {FLAGS.length} flags found)">
			<span aria-hidden="true">&gt;_</span> hidden track <span class="n" aria-hidden="true">{$found.length}/{FLAGS.length}</span>
		</button>
	</div>
</div>

<main id="main" tabindex="-1">
	<Hero />
	<hr class="divider" />
	<Experience />
	<hr class="divider" />
	<Projects />
	<hr class="divider" />
	<Me />
	<hr class="divider" />
	<SkillsContact />
</main>

<Neko />
<Terminal />

<footer class="site-footer">
	<div class="container footer-inner mono">
		<span>© {new Date().getFullYear()} {site.name}</span>
		<img class="badge" src="/badge-88x31.png" width="88" height="31" alt="PK 88x31 web badge: curious? look :)" />
		<span>Built with SvelteKit · press <kbd>`</kbd></span>
	</div>
	<p class="container noise mono" aria-hidden="true">{#each BF_PROGRAM as ch}<span>{ch}</span>{/each}</p>
</footer>

<style>
	.site-header {
		position: fixed;
		inset: 0 0 auto 0;
		z-index: 50;
		background: rgba(var(--bg-rgb), 0.75);
		backdrop-filter: blur(10px);
		-webkit-backdrop-filter: blur(10px);
		border-bottom: 1px solid var(--line-soft);
	}
	.header-inner {
		display: flex;
		align-items: center;
		justify-content: space-between;
		height: 3.5rem;
	}
	.brand {
		color: var(--text);
		text-decoration: none;
		font-size: 0.85rem;
		font-weight: 500;
		letter-spacing: 0.05em;
	}
	nav ul {
		display: flex;
		gap: clamp(0.9rem, 3vw, 1.75rem);
		list-style: none;
		margin: 0;
		padding: 0;
	}
	nav a {
		font-size: 0.75rem;
		letter-spacing: 0.03em;
	}
	main {
		min-height: 100vh;
		outline: none;
	}
	.site-footer {
		border-top: 1px solid var(--line);
	}
	.footer-inner {
		align-items: center;
		display: flex;
		flex-wrap: wrap;
		justify-content: space-between;
		gap: 0.5rem 1.5rem;
		padding-top: 1.75rem;
		padding-bottom: 1.75rem;
		font-size: 0.7rem;
		color: var(--text-faint);
	}
	nav ul {
		align-items: center;
	}
	.term-btn {
		font-size: 0.72rem;
		color: var(--text-muted);
		background: rgba(var(--tint-rgb), 0.04);
		border: 1px solid var(--line);
		border-radius: 2px;
		padding: 0.2rem 0.5rem;
		cursor: pointer;
		transition: color 0.2s ease, border-color 0.2s ease;
	}
	.term-btn:hover,
	.term-btn:focus-visible {
		color: var(--text);
		border-color: rgba(var(--tint-rgb), 0.2);
	}
	.term-btn {
		white-space: nowrap;
	}
	.term-btn .count {
		color: var(--green);
	}
	.theme-btn {
		display: grid;
		place-items: center;
		width: 1.6rem;
		height: 1.6rem;
		padding: 0;
		border: 0;
		background: none;
		color: var(--text-muted);
		cursor: pointer;
		transition: color 0.2s ease, transform 0.4s ease;
	}
	.theme-btn:focus-visible {
		color: var(--text);
	}
	@media (hover: hover) {
		.theme-btn:hover {
			color: var(--text);
			transform: rotate(45deg);
		}
		.theme-btn.on:hover {
			transform: rotate(-20deg); /* the moon just tilts */
		}
	}
	.theme-btn:active {
		transform: scale(0.9);
	}
	.badge {
		image-rendering: pixelated;
		display: block;
	}
	kbd {
		font: inherit;
		border: 1px solid var(--line);
		border-radius: 2px;
		padding: 0 0.3rem;
	}
	/* CRT phosphor: a character lights up under the cursor and slowly fades back. */
	.noise span {
		transition: color 1.4s ease-out, text-shadow 1.4s ease-out;
	}
	@media (hover: hover) {
		.noise span:hover {
			color: var(--green);
			text-shadow: 0 0 6px rgba(var(--green-rgb), 0.8);
			transition: none;
		}
	}
	/* The "noise" is a program. It is meant to be faint, not hidden. */
	.noise {
		margin-top: 0;
		padding-bottom: 1.25rem;
		font-size: 0.55rem;
		line-height: 1.4;
		color: var(--ghost-2);
		word-break: break-all;
		user-select: all;
		/* JetBrains Mono turns "<-" into an arrow; the program must render character for character. */
		font-variant-ligatures: none;
		font-feature-settings: 'liga' 0, 'calt' 0;
	}
	.menu-btn,
	.menu,
	.menu-scrim {
		display: none;
	}
	/* ---- phones: the nav folds into a record. Sections are tracks, the groove is a scroll needle. */
	@media (max-width: 600px) {
		nav {
			display: none;
		}
		.brand {
			font-size: 0.95rem;
			padding: 0.8rem 0.4rem 0.8rem 0;
		}
		.menu-btn {
			display: grid;
			place-items: center;
			width: 2.75rem;
			height: 2.75rem;
			margin-right: -0.5rem;
			padding: 0;
			background: none;
			border: 0;
			color: var(--text-muted);
			cursor: pointer;
			transition: color 0.2s ease;
			-webkit-tap-highlight-color: transparent;
		}
		.menu-btn.open {
			color: var(--green);
		}
		.disc {
			transition: transform 0.6s cubic-bezier(0.2, 0.8, 0.2, 1);
		}
		.disc .label {
			fill: rgba(var(--green-rgb), 0.18);
			stroke: none;
		}
		.menu-btn.open .disc {
			animation: spin 3.2s linear infinite;
		}
		.menu-btn:active .disc {
			transform: scale(0.88);
		}
		.menu-scrim {
			display: block;
			position: fixed;
			inset: 0;
			z-index: 48;
			background: rgba(0, 0, 0, 0.45);
			opacity: 0;
			pointer-events: none;
			transition: opacity 0.25s ease;
		}
		.menu-scrim.open {
			opacity: 1;
			pointer-events: auto;
		}
		.menu {
			display: block;
			position: fixed;
			z-index: 49;
			top: 3.5rem;
			left: 0;
			right: 0;
			padding: 1rem 1.25rem 1.25rem;
			background: var(--bg);
			border-bottom: 1px solid var(--line);
			/* the grooves radiate from the button, like the record is the menu */
			background-image: repeating-radial-gradient(
				circle at calc(100% - 1.9rem) -1.75rem,
				transparent 0 9px,
				rgba(var(--tint-rgb), 0.045) 9px 10px
			);
			visibility: hidden;
			clip-path: circle(0 at calc(100% - 1.9rem) -1.75rem);
			transition: clip-path 0.42s cubic-bezier(0.2, 0.8, 0.2, 1), visibility 0s linear 0.42s;
			max-height: calc(100svh - 3.5rem);
			overflow-y: auto;
		}
		.menu.open {
			visibility: visible;
			clip-path: circle(160% at calc(100% - 1.9rem) -1.75rem);
			transition: clip-path 0.55s cubic-bezier(0.2, 0.8, 0.2, 1), visibility 0s;
		}
		.side {
			margin: 0 0 0.4rem;
			font-size: 0.62rem;
			letter-spacing: 0.18em;
			text-transform: uppercase;
			color: var(--text-faint);
		}
		.tracklist {
			list-style: none;
			margin: 0;
			padding: 0;
		}
		.tracklist li,
		.flip {
			opacity: 0;
			transform: translateY(10px);
			transition: opacity 0.2s ease, transform 0.2s ease;
		}
		.menu.open .tracklist li,
		.menu.open .flip {
			opacity: 1;
			transform: none;
			transition: opacity 0.35s ease calc(120ms + var(--i) * 50ms), transform 0.45s cubic-bezier(0.2, 0.8, 0.2, 1) calc(120ms + var(--i) * 50ms);
		}
		.tracklist a {
			display: grid;
			grid-template-columns: 2rem 1fr 5.5rem;
			align-items: center;
			gap: 0.5rem;
			min-height: 3.4rem;
			border-bottom: 1px solid var(--line-soft);
			color: var(--text-muted);
			text-decoration: none;
			-webkit-tap-highlight-color: transparent;
		}
		.tracklist .no {
			font-size: 0.66rem;
			color: var(--text-faint);
		}
		.tracklist .name {
			font-size: 1.15rem;
			letter-spacing: 0.01em;
			transition: color 0.2s ease, transform 0.25s ease;
		}
		.tracklist a:active .name {
			transform: translateX(4px);
		}
		.tracklist li.now a {
			color: var(--text);
		}
		.tracklist li.now .name::before {
			content: '▶ ';
			font-size: 0.7em;
			color: var(--green);
			vertical-align: 0.08em;
		}
		.tracklist li.now .no {
			color: var(--green);
		}
		/* the groove: a thin line with a needle at how far through the section you are */
		.groove {
			position: relative;
			height: 1px;
			background: var(--line);
		}
		.groove i {
			position: absolute;
			left: 0;
			top: 50%;
			width: 100%;
			height: 1px;
			background: var(--green);
			transform-origin: left;
			transform: translateY(-50%) scaleX(0);
			transition: transform 0.7s cubic-bezier(0.2, 0.8, 0.2, 1) 0.25s;
		}
		.menu.open .groove i {
			transform: translateY(-50%) scaleX(var(--p));
		}
		.groove i::after {
			content: '';
			position: absolute;
			right: -3px;
			top: -2.5px;
			width: 6px;
			height: 6px;
			border-radius: 50%;
			background: var(--green);
			box-shadow: 0 0 8px rgba(var(--green-rgb), 0.7);
			opacity: 0;
		}
		.tracklist li.now .groove i::after {
			opacity: 1;
		}
		.flip {
			display: flex;
			gap: 0.6rem;
			margin-top: 1rem;
		}
		.flip-btn {
			flex: 1;
			min-height: 2.75rem;
			display: flex;
			align-items: center;
			justify-content: center;
			gap: 0.45rem;
			font: inherit;
			font-size: 0.74rem;
			color: var(--text-muted);
			background: rgba(var(--tint-rgb), 0.04);
			border: 1px solid var(--line);
			border-radius: 2px;
			cursor: pointer;
			transition: color 0.2s ease, border-color 0.2s ease, transform 0.15s ease;
		}
		.flip-btn:active {
			transform: scale(0.97);
			color: var(--text);
		}
		.flip-btn.bonus .n {
			color: var(--green);
		}
		.menu-btn:focus-visible,
		.tracklist a:focus-visible,
		.flip-btn:focus-visible {
			outline: 1px solid var(--text);
			outline-offset: 2px;
		}
		:global(html.menu-open) {
			overflow: hidden;
		}
	}
	@media (max-width: 600px) and (prefers-reduced-motion: reduce) {
		.menu,
		.menu.open {
			clip-path: none;
			opacity: 0;
			transition: opacity 0.15s ease, visibility 0s linear 0.15s;
		}
		.menu.open {
			opacity: 1;
			transition: opacity 0.15s ease;
		}
		.menu-btn.open .disc {
			animation: none;
		}
		.tracklist li,
		.flip,
		.groove i {
			transition: none !important;
		}
	}
	@keyframes spin {
		to {
			transform: rotate(360deg);
		}
	}
</style>
