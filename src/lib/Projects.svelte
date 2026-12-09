<script lang="ts">
	import { typeIn } from './typein';
	import { reveal } from './reveal';
	import Flowchart from './Flowchart.svelte';
	import { rce, darkweb, pokelang, type Chart } from './flowcharts';

	type Project = {
		name: string;
		tagline: string;
		description: string;
		github: string;
		chart: Chart;
	};

	const projects: Project[] = [
		{
			name: 'RCE-Sentinel',
			tagline: 'A pre-commit gate that stops RCE bugs before they ship.',
			description: 'Open-source pre-commit tool that blocks remote code execution vulnerabilities in stages: dependency advisories, AST/taint analysis, lint/regex rules, then an LLM judge. Ships with a 181-item evaluation harness across 23 languages. In development.',
			github: 'https://github.com/prakhar-khurana/smart-switch-router',
			chart: rce
		},
		{
			name: 'Dark Web Threat Intelligence Platform',
			tagline: 'Crawls Tor, scores the threats, and has local LLMs write the reports.',
			description: 'Crawls, indexes and scores unstructured threat data from dark web sources over Tor/SOCKS5, with batched local LLMs (Ollama, AMD GPU) producing 5 deep analysis reports per minute.',
			github: 'https://github.com/prakhar-khurana/goodgame',
			chart: darkweb
		},
		{
			name: 'Pokelang Interpreter',
			tagline: 'A programming language, lexer to evaluator, built from scratch.',
			description: 'A custom interpreted language built from scratch in TypeScript: hand-written lexer, recursive descent parser and tree-walking AST evaluator supporting 10+ language constructs.',
			github: 'https://github.com/prakhar-khurana/pokelang',
			chart: pokelang
		}
	];

	// one card open at a time; tapping the open card again closes it
	let openIdx = $state<number | null>(null);
	const toggle = (i: number) => (openIdx = openIdx === i ? null : i);

	const repoPath = (url: string) => url.replace('https://github.com/', '');
</script>

<section id="projects" class="section container" aria-labelledby="projects-title">
	<h2 id="projects-title" class="section-marker" use:typeIn>// projects</h2>

	<ul class="grid">
		{#each projects as project, i}
			<li use:reveal={i * 100}>
				<article class="card" class:open={openIdx === i}>
					<div class="head">
						<h3>
							<button
								class="toggle"
								aria-expanded={openIdx === i}
								aria-controls="project-more-{i}"
								onclick={() => toggle(i)}>{project.name}</button
							>
						</h3>
						<span class="plus" aria-hidden="true"></span>
					</div>
					<p class="tagline font-text">{project.tagline}</p>

					<Flowchart chart={project.chart} delay={i * 1400} uid="fc{i}" />

					<div class="more" id="project-more-{i}" inert={openIdx !== i}>
						<div class="more-inner"><div class="more-body">
							<p class="desc">{project.description}</p>
							<a class="repo link-muted mono" href={project.github} target="_blank" rel="noopener noreferrer">
								<svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable="false">
									<path d="M12 0C5.374 0 0 5.373 0 12c0 5.302 3.438 9.8 8.207 11.387.599.111.793-.261.793-.577v-2.234c-3.338.726-4.033-1.416-4.033-1.416-.546-1.387-1.333-1.756-1.333-1.756-1.089-.745.083-.729.083-.729 1.205.084 1.839 1.237 1.839 1.237 1.07 1.834 2.807 1.304 3.492.997.107-.775.418-1.305.762-1.604-2.665-.305-5.467-1.334-5.467-5.931 0-1.311.469-2.381 1.236-3.221-.124-.303-.535-1.524.117-3.176 0 0 1.008-.322 3.301 1.23A11.509 11.509 0 0112 5.803c1.02.005 2.047.138 3.006.404 2.291-1.552 3.297-1.23 3.297-1.23.653 1.653.242 2.874.118 3.176.77.84 1.235 1.911 1.235 3.221 0 4.609-2.807 5.624-5.479 5.921.43.372.823 1.102.823 2.222v3.293c0 .319.192.694.801.576C20.566 21.797 24 17.3 24 12c0-6.627-5.373-12-12-12z"/>
								</svg>
								<span class="path" style="--n: {repoPath(project.github).length}">{repoPath(project.github)}</span>
								<span class="sr-only">: {project.name} on GitHub (opens in a new tab)</span>
							</a>
						</div></div>
					</div>
				</article>
			</li>
		{/each}
	</ul>
</section>

<style>
	/* Each card keeps its own height: opening one grows only that card, not its row. */
	.grid {
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		align-items: start;
		list-style: none;
		margin: 0;
		padding: 0 0 0 1px;
	}
	.grid > li {
		position: relative;
		display: flex;
		margin-left: -1px;
		border: 1px solid var(--line);
		background: var(--bg);
	}
	.card {
		display: flex;
		flex-direction: column;
		width: 100%;
		padding: 1.75rem;
		/* the hover outline is drawn exactly over the cell's own border (no lift), so no stray edges */
		outline: 1px solid transparent;
		outline-offset: 0;
		transition: outline-color 0.2s ease, background 0.2s ease, box-shadow 0.3s ease;
	}
	.grid > li:hover,
	.grid > li:has(:focus-visible) {
		z-index: 1; /* above the neighbouring cells' borders */
	}
	.card:hover,
	.card:has(:focus-visible) {
		outline: 1px solid var(--hl-stroke);
		outline-offset: 0; /* just outside the card: on top of the cell border */
		background: var(--hl-wash);
		box-shadow: var(--hl-glow);
	}
	/* The repo path re-types itself on hover, like a command being entered. */
	.path {
		display: inline-block;
		white-space: nowrap;
		overflow: hidden;
		vertical-align: bottom;
		max-width: 100%;
	}
	.card.open .path {
		color: var(--text);
		animation: path-type calc(var(--n) * 22ms) steps(var(--n), end) both;
	}
	@keyframes path-type {
		from {
			width: 0;
		}
		to {
			width: calc(var(--n) * 1ch + 0.1em);
		}
	}
	h3 {
		color: var(--text);
		margin: 0;
	}
	/* The whole card is the toggle: the button's ::after stretches over it. */
	.card {
		position: relative;
		gap: 1.4rem;
	}
	.toggle {
		all: unset;
		cursor: pointer;
	}
	.toggle::after {
		content: '';
		position: absolute;
		inset: 0;
	}
	.toggle:focus-visible {
		outline: none;
	}
	.card:has(.toggle:focus-visible) {
		outline-color: var(--text);
	}
	.head {
		display: flex;
		justify-content: space-between;
		align-items: flex-start;
		gap: 1rem;
	}
	.head h3 {
		/* titles in Fira Code can wrap; reserving two lines keeps the closed cards level */
		min-height: 2.8em;
	}
	.plus {
		position: relative;
		width: 9px;
		height: 9px;
		margin-top: 0.45em; /* centred on the title's first line */
		flex: none;
		color: var(--text-faint);
	}
	.plus::before,
	.plus::after {
		content: '';
		position: absolute;
		left: 0;
		top: 4px;
		width: 9px;
		height: 1px;
		background: currentColor;
		transition: transform 0.3s ease;
	}
	.plus::after {
		transform: rotate(90deg);
	}
	.card.open .plus::after {
		transform: rotate(0deg);
	}
	.card:hover .plus,
	.card.open .plus {
		color: var(--hl-text);
	}
	.tagline {
		font-size: var(--fs-body);
		line-height: 1.6;
		/* two lines, so the closed cards line up */
		min-height: 3.2em;
		color: var(--text-dim);
		margin: -0.9rem 0 0;
	}
	/* expands smoothly: grid rows 0fr -> 1fr */
	.more {
		display: grid;
		grid-template-rows: 0fr;
		margin-top: -1.4rem;
		transition: grid-template-rows 0.4s cubic-bezier(0.3, 0.7, 0.2, 1), margin-top 0.4s ease, opacity 0.3s ease;
		opacity: 0;
	}
	.card.open .more {
		grid-template-rows: 1fr;
		margin-top: 0;
		opacity: 1;
	}
	.more-inner {
		overflow: hidden;
		min-height: 0;
	}
	.more-body {
		display: flex;
		flex-direction: column;
		gap: 1rem;
		padding-top: 1.1rem;
		border-top: 1px solid var(--line-soft);
	}
	.desc {
		font-size: var(--fs-body);
		line-height: 1.6;
		color: var(--text-dim);
		margin: 0;
	}
	.repo {
		position: relative;
		z-index: 1;
		align-self: flex-start;
		display: inline-flex;
		align-items: center;
		gap: 0.4rem;
		font-size: var(--fs-label);
		padding: 0.2rem 0;
		word-break: break-all;
	}

	@media (max-width: 800px) {
		.grid {
			grid-template-columns: 1fr;
			padding: 1px 0 0;
		}
		.grid > li {
			margin: -1px 0 0;
		}
		.tagline,
		.head h3 {
			min-height: 0;
		}
		.card {
			padding: 1.5rem 1.25rem;
		}
	}
</style>
