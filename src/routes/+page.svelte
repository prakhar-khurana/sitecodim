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
	</div>
</header>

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
	.theme-btn:hover,
	.theme-btn:focus-visible {
		color: var(--text);
	}
	.theme-btn:hover {
		transform: rotate(45deg);
	}
	.theme-btn.on:hover {
		transform: rotate(-20deg); /* the moon just tilts */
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
	.noise span:hover {
		color: var(--green);
		text-shadow: 0 0 6px rgba(var(--green-rgb), 0.8);
		transition: none;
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
	@media (max-width: 480px) {
		nav ul {
			gap: 0.55rem;
		}
		nav a {
			font-size: 0.66rem;
		}
		.term-btn {
			padding: 0.2rem 0.35rem;
		}
		.brand {
			display: none;
		}
		.header-inner {
			justify-content: center;
		}
	}
	@media (max-width: 380px) {
		.term-btn .count {
			display: none; /* the flag count is still in the button's label and the terminal */
		}
	}
</style>
