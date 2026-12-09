<script lang="ts">
	import { onMount, tick } from 'svelte';
	import { typeIn } from './typein';
	import { reveal } from './reveal';
	import Flowchart from './Flowchart.svelte';
	import { rce, darkweb, pokelang, plc, qubit, stego, type Chart } from './flowcharts';

	type Project = {
		name: string;
		tagline: string;
		/** the short version, shown at the top of the expanded card */
		description: string;
		/** what each node of the flowchart does, in order */
		steps: { k: string; d: string }[];
		stack: string[];
		github: string;
		chart: Chart;
		note?: string;
	};

	const projects: Project[] = [
		{
			name: 'RCE-Sentinel',
			tagline: 'A pre-commit gate that stops RCE bugs before they ship.',
			description: 'Open-source pre-commit tool that blocks remote code execution vulnerabilities in stages, cheapest check first, so most commits clear quickly and only the unclear ones reach the model. Ships with a 181-item evaluation harness across 23 languages.',
			steps: [
				{ k: 'git commit', d: 'Runs as a pre-commit hook, so it sees a change before it reaches the repo.' },
				{ k: 'deps scan', d: 'Checks the dependencies the change touches against known security advisories.' },
				{ k: 'AST / taint', d: 'Parses the code and follows untrusted input, like a request body, to see whether it reaches a dangerous sink such as eval or a shell call.' },
				{ k: 'rule hit?', d: 'Lint and regex rules catch the well-known patterns cheaply. A match blocks the commit right away.' },
				{ k: 'LLM judge', d: 'Anything that is not an obvious match goes to an LLM that scores how exploitable it is. A high score blocks, a low one lets the commit through.' }
			],
			stack: ['Python', 'AST', 'taint analysis', 'LLMs'],
			github: 'https://github.com/prakhar-khurana/smart-switch-router',
			chart: rce,
			note: 'in development'
		},
		{
			name: 'PLC Secure Checker',
			tagline: 'Static analysis for industrial PLC code, against the Top 20 Secure PLC Coding Practices.',
			description: 'A Rust static analyser for the code that runs factories and plants. It reads PLC programs, builds one shared syntax tree and checks it against the Top 20 Secure PLC Coding Practices. It runs as a CLI for CI pipelines, and the same core compiles to WebAssembly for a browser front end, so the code being checked never leaves the machine.',
			steps: [
				{ k: 'PLC source', d: 'Siemens SCL (.scl, .st), PLCopen XML exports of graphical FBD and ladder logic, and Instruction List (.il, .awl).' },
				{ k: 'parse → AST', d: 'A pest grammar parses each language into one unified AST, so every rule works on every language.' },
				{ k: 'policy.json', d: 'An optional site policy: signal pairs that must never be on together (rule 7) and memory areas that are read-only (rule 10). Without it, those two rules are skipped.' },
				{ k: 'run rules', d: '17 of the 20 practices: modular code, division guards, timer and counter checks, HMI input validation, array index checks, a safe restart state, cycle-time and uptime logging, and more.' },
				{ k: 'violation?', d: 'Each rule either passes and is marked OK, or reports exactly where it failed.' },
				{ k: 'line + fix', d: 'A violation comes with the line, the reason and a concrete fix, e.g. wrap the division in IF divisor <> 0.' },
				{ k: 'report', d: 'Printed in the terminal, or shown in the web UI with a chart of which rules fail most often.' }
			],
			stack: ['Rust', 'pest', 'WebAssembly', 'React'],
			github: 'https://github.com/prakhar-khurana/iwillkms',
			chart: plc
		},
		{
			name: 'Dark Web Threat Intelligence Platform',
			tagline: 'Crawls Tor, scores the threats, and has local LLMs write the reports.',
			description: 'Crawls, indexes and scores unstructured threat data from dark web sources over Tor/SOCKS5, then has batched local LLMs (Ollama, on an AMD GPU) write deep analysis reports, about 5 a minute.',
			steps: [
				{ k: 'tor crawl', d: 'Crawls .onion sources through Tor over a SOCKS5 proxy.' },
				{ k: 'new page?', d: 'Pages already seen are skipped, and the crawler moves on to the next URL in the queue.' },
				{ k: 'index', d: 'New pages are stored and indexed as unstructured documents.' },
				{ k: 'score', d: 'Each document gets a threat score.' },
				{ k: 'risk?', d: 'Low-risk pages are archived. High-risk ones go on to analysis.' },
				{ k: 'local LLM', d: 'High-risk pages are batched to local models, so nothing sensitive leaves the machine.' },
				{ k: 'report', d: 'The result is a written analysis report for each high-risk find.' }
			],
			stack: ['Python', 'FastAPI', 'Tor / SOCKS5', 'Ollama'],
			github: 'https://github.com/prakhar-khurana/goodgame',
			chart: darkweb
		},
		{
			name: 'StegoPego',
			tagline: 'One command to check what an image might be hiding.',
			description: 'A small Python CLI for CTF forensics. Point it at an image and it runs the usual first checks in one go, instead of typing out each tool by hand, then saves whatever it recovers.',
			steps: [
				{ k: 'image', d: 'Any image file. The tool makes sure it exists, then starts.' },
				{ k: 'binwalk -e', d: 'Scans for files and compressed streams tucked inside the image and carves them out.' },
				{ k: 'stegoveritas', d: 'Splits the colour and bit planes, runs image filters and reads the metadata, where hidden messages usually show up. The full output is saved too.' },
				{ k: 'message?', d: 'If the scan reports a found message, it is pulled out of the output.' },
				{ k: 'zlib inflate', d: 'Hidden payloads are often compressed, so it tries zlib first and falls back to the raw text.' },
				{ k: 'output.txt', d: 'Whatever was recovered is written to a file.' }
			],
			stack: ['Python', 'binwalk', 'stegoveritas', 'zlib'],
			github: 'https://github.com/prakhar-khurana/stegopego',
			chart: stego
		},
		{
			name: 'Pokelang Interpreter',
			tagline: 'A programming language, lexer to evaluator, built from scratch.',
			description: 'A custom interpreted language built from scratch in TypeScript: hand-written lexer, recursive descent parser and tree-walking AST evaluator supporting 10+ language constructs.',
			steps: [
				{ k: 'source', d: 'Code comes in from a file or the REPL.' },
				{ k: 'lexer', d: 'A hand-written lexer turns characters into tokens.' },
				{ k: 'parser', d: 'A recursive descent parser builds the syntax tree.' },
				{ k: 'valid AST?', d: 'Malformed input stops here with a syntax error instead of running.' },
				{ k: 'evaluate', d: 'A tree-walking evaluator runs the AST directly, across 10+ language constructs.' },
				{ k: 'print', d: 'The result is printed, and the REPL waits for the next line.' }
			],
			stack: ['TypeScript'],
			github: 'https://github.com/prakhar-khurana/pokelang',
			chart: pokelang
		},
		{
			name: 'Quantum Eyes',
			tagline: 'Watch a single qubit turn on the Bloch sphere, one gate at a time.',
			description: 'A desktop app for building intuition about a single qubit. Press gates and Qiskit animates each one as a rotation of the state on the Bloch sphere.',
			steps: [
				{ k: 'press gate', d: 'Eleven gates: X, Y, Z, H, S, S†, T, T† and the rotations Rx, Ry and Rz.' },
				{ k: 'rotation?', d: 'Fixed gates go straight in. Rotations need an angle first.' },
				{ k: 'pick θ', d: 'Choose θ from preset multiples of π, such as π/4 or π/2, within ±2π.' },
				{ k: 'add to circuit', d: 'Each gate is appended to a one-qubit Qiskit circuit.' },
				{ k: '10 gates?', d: 'Ten operations is the most it can animate, so at ten the gate buttons lock until you clear.' },
				{ k: 'visualise', d: "Qiskit's visualize_transition plays the whole sequence as a moving state vector." },
				{ k: 'Bloch sphere', d: 'You see where the state ends up, e.g. H takes |0⟩ to |+⟩.' }
			],
			stack: ['Python', 'Qiskit', 'Tkinter', 'NumPy'],
			github: 'https://github.com/prakhar-khurana/qbitvisualiser',
			chart: qubit
		}
	];

	const repoPath = (url: string) => url.replace('https://github.com/', '');
	const pad = (n: number) => String(n).padStart(2, '0');

	// ------------------------------------------------------------ carousel
	let track: HTMLUListElement;
	let first = $state(0); // first card in view
	let perView = $state(3);
	let progress = $state(0); // 0..1, how far the track is scrolled
	let atStart = $state(true);
	let atEnd = $state(false);

	function measure() {
		if (!track) return;
		const card = track.firstElementChild as HTMLElement | null;
		const w = card?.getBoundingClientRect().width || 1;
		const max = track.scrollWidth - track.clientWidth;
		perView = Math.max(1, Math.floor((track.clientWidth + 2) / w));
		first = Math.min(projects.length - perView, Math.round(track.scrollLeft / w));
		progress = max > 0 ? track.scrollLeft / max : 1;
		atStart = track.scrollLeft < 4;
		atEnd = track.scrollLeft > max - 4;
	}

	function go(dir: 1 | -1) {
		const card = track.firstElementChild as HTMLElement | null;
		if (!card) return;
		track.scrollBy({ left: dir * card.getBoundingClientRect().width, behavior: reduced() ? 'auto' : 'smooth' });
	}

	onMount(() => {
		measure();
		const ro = new ResizeObserver(measure);
		ro.observe(track);
		return () => ro.disconnect();
	});

	// ------------------------------------------------------------ expanded card
	let dialog: HTMLDialogElement;
	let panel = $state<HTMLElement>();
	let openIdx = $state<number | null>(null);
	let closing = false;
	const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
	const EASE = 'cubic-bezier(0.2, 0.8, 0.2, 1)';
	const CLOSE_MS = 240; // keep in step with the backdrop's fade-out in the CSS
	const cardEl = (i: number) => track.children[i] as HTMLElement | undefined;

	/** the transform that lays the panel exactly over `el` */
	function over(el: HTMLElement) {
		const a = el.getBoundingClientRect();
		const b = panel!.getBoundingClientRect();
		return `translate(${a.left - b.left}px, ${a.top - b.top}px) scale(${a.width / b.width}, ${a.height / b.height})`;
	}

	async function open(i: number) {
		openIdx = i;
		document.documentElement.classList.add('sheet-open');
		dialog.showModal();
		await tick();
		const el = cardEl(i);
		if (reduced() || !panel || !el) return;
		// the card pops out: the panel grows from the card's exact box
		panel.animate([{ transform: over(el), opacity: 0.5 }, { transform: 'none', opacity: 1 }], { duration: 460, easing: EASE });
		panel.querySelector('.sheet-body')?.animate([{ opacity: 0 }, { opacity: 0, offset: 0.4 }, { opacity: 1 }], { duration: 520, easing: 'ease-out' });
	}

	async function close() {
		if (closing || openIdx === null) return;
		closing = true;
		const el = cardEl(openIdx);
		if (!reduced() && panel && el) {
			// and folds back into it: one short, eased move where the content, the frame and the
			// backdrop all finish together. The frame is fully transparent before it reaches the
			// card, so nothing lingers over it, and the dialog closes on the very next frame.
			dialog.classList.add('closing'); // backdrop fade, same duration (see CSS)
			const body = panel.querySelector<HTMLElement>('.sheet-body');
			const top = panel.querySelector<HTMLElement>('.sheet-top');
			for (const n of [body, top]) n?.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 90, easing: 'linear', fill: 'forwards' });
			panel.style.willChange = 'transform, opacity';
			await panel.animate(
				[
					{ transform: 'none', opacity: 1 },
					{ opacity: 0.85, offset: 0.35 },
					{ opacity: 0, offset: 0.85 },
					{ transform: over(el), opacity: 0 }
				],
				{ duration: CLOSE_MS, easing: 'cubic-bezier(0.4, 0, 0.2, 1)', fill: 'forwards' }
			).finished;
		}
		dialog.close();
		dialog.classList.remove('closing');
		document.documentElement.classList.remove('sheet-open');
		openIdx = null;
		closing = false;
	}

	function step(dir: 1 | -1) {
		if (openIdx === null) return;
		openIdx = (openIdx + dir + projects.length) % projects.length;
		// keep the carousel in step, so closing folds into the right card
		const el = cardEl(openIdx);
		if (el) track.scrollTo({ left: el.offsetLeft - track.offsetLeft - 1, behavior: 'auto' });
		panel?.querySelector('.sheet-scroll')?.scrollTo({ top: 0 });
	}

	function onKey(e: KeyboardEvent) {
		if (e.key === 'ArrowRight') step(1);
		else if (e.key === 'ArrowLeft') step(-1);
	}

	const current = $derived(openIdx === null ? null : projects[openIdx]);
</script>

<section id="projects" class="section container" aria-labelledby="projects-title">
	<div class="bar">
		<h2 id="projects-title" class="section-marker" use:typeIn>// projects</h2>
		<div class="controls mono">
			<span class="count">
				{pad(first + 1)}{perView > 1 ? `–${pad(Math.min(first + perView, projects.length))}` : ''}
				<span class="of">/ {pad(projects.length)}</span>
			</span>
			<button class="nav-btn" onclick={() => go(-1)} disabled={atStart} aria-label="Previous projects">←</button>
			<button class="nav-btn" onclick={() => go(1)} disabled={atEnd} aria-label="Next projects">→</button>
		</div>
	</div>

	<ul class="track" bind:this={track} onscroll={measure} aria-label="Projects (scrolls sideways)" use:reveal>
		{#each projects as project, i}
			<li>
				<article class="card">
					<div class="head">
						<h3>
							<button class="toggle" aria-haspopup="dialog" onclick={() => open(i)}
								>{project.name}<span class="sr-only">: open details</span></button
							>
						</h3>
						<svg class="expand" width="11" height="11" viewBox="0 0 12 12" aria-hidden="true">
							<path d="M7 1h4v4M11 1 6.5 5.5M5 11H1V7M1 11l4.5-4.5" fill="none" stroke="currentColor" stroke-width="1.2" />
						</svg>
					</div>
					<p class="tagline font-text">{project.tagline}</p>

					<Flowchart chart={project.chart} delay={(i % 3) * 1400} uid="fc{i}" />

					<p class="foot mono" aria-hidden="true">
						<span class="stack">{project.stack.join(' · ')}</span>
					</p>
				</article>
			</li>
		{/each}
	</ul>
	<div class="rail" aria-hidden="true"><span style="--p: {progress}; --v: {perView / projects.length}"></span></div>
</section>

<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions -->
<dialog
	class="sheet"
	bind:this={dialog}
	aria-labelledby="sheet-title"
	oncancel={(e) => {
		e.preventDefault();
		close();
	}}
	onclick={(e) => {
		if (e.target === dialog) close();
	}}
	onkeydown={onKey}
>
	{#if current && openIdx !== null}
		<div class="panel" bind:this={panel}>
			<div class="sheet-top mono">
				<span class="where">project {pad(openIdx + 1)} / {pad(projects.length)}</span>
				<span class="sheet-nav">
					<button class="nav-btn" onclick={() => step(-1)} aria-label="Previous project">←</button>
					<button class="nav-btn" onclick={() => step(1)} aria-label="Next project">→</button>
					<button class="close" onclick={close} aria-label="Close">esc ✕</button>
				</span>
			</div>

			<div class="sheet-scroll">
				<div class="sheet-body">
					<header class="sheet-head">
						<h3 id="sheet-title">{current.name}</h3>
						{#if current.note}<span class="note mono">{current.note}</span>{/if}
						<p class="sheet-tagline font-text">{current.tagline}</p>
					</header>

					<div class="sheet-grid">
						<figure class="chart">
							{#key openIdx}
								<Flowchart chart={current.chart} uid="fcx{openIdx}" big />
							{/key}
							<figcaption class="mono">each loop is a different input taking its own path through the chart</figcaption>
						</figure>

						<div class="explain">
							<p class="desc">{current.description}</p>
							<h4 class="mono">how it works</h4>
							<ol class="steps">
								{#each current.steps as s}
									<li><span class="k mono">{s.k}</span><span class="d">{s.d}</span></li>
								{/each}
							</ol>
							<ul class="tags" aria-label="Built with">
								{#each current.stack as t}<li class="tag">{t}</li>{/each}
							</ul>
							<a class="repo link-muted mono" href={current.github} target="_blank" rel="noopener noreferrer">
								<svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable="false">
									<path d="M12 0C5.374 0 0 5.373 0 12c0 5.302 3.438 9.8 8.207 11.387.599.111.793-.261.793-.577v-2.234c-3.338.726-4.033-1.416-4.033-1.416-.546-1.387-1.333-1.756-1.333-1.756-1.089-.745.083-.729.083-.729 1.205.084 1.839 1.237 1.839 1.237 1.07 1.834 2.807 1.304 3.492.997.107-.775.418-1.305.762-1.604-2.665-.305-5.467-1.334-5.467-5.931 0-1.311.469-2.381 1.236-3.221-.124-.303-.535-1.524.117-3.176 0 0 1.008-.322 3.301 1.23A11.509 11.509 0 0112 5.803c1.02.005 2.047.138 3.006.404 2.291-1.552 3.297-1.23 3.297-1.23.653 1.653.242 2.874.118 3.176.77.84 1.235 1.911 1.235 3.221 0 4.609-2.807 5.624-5.479 5.921.43.372.823 1.102.823 2.222v3.293c0 .319.192.694.801.576C20.566 21.797 24 17.3 24 12c0-6.627-5.373-12-12-12z"/>
								</svg>
								{repoPath(current.github)}
								<span class="sr-only">(opens in a new tab)</span>
							</a>
						</div>
					</div>
				</div>
			</div>
		</div>
	{/if}
</dialog>

<style>
	/* ---------------------------------------------------------- header + controls */
	.bar {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 1rem;
		margin-bottom: 2rem;
	}
	.bar .section-marker {
		margin: 0;
	}
	.controls {
		display: flex;
		align-items: center;
		gap: 0.4rem;
		font-size: var(--fs-label);
		color: var(--text-faint);
	}
	.count {
		margin-right: 0.6rem;
		font-variant-numeric: tabular-nums;
		color: var(--text-muted);
	}
	.of {
		color: var(--text-faint);
	}
	.nav-btn {
		display: grid;
		place-items: center;
		width: 1.9rem;
		height: 1.9rem;
		padding: 0;
		font: inherit;
		font-size: 0.8rem;
		color: var(--text-muted);
		background: none;
		border: 1px solid var(--line);
		border-radius: 2px;
		cursor: pointer;
		transition: color 0.2s ease, border-color 0.2s ease, opacity 0.2s ease;
	}
	.nav-btn:hover:not(:disabled),
	.nav-btn:focus-visible {
		color: var(--hl-text);
		border-color: var(--hl-stroke);
	}
	.nav-btn:disabled {
		opacity: 0.35;
		cursor: default;
	}

	/* ---------------------------------------------------------- the track: a row of cells sharing borders */
	.track {
		--per: 3;
		display: grid;
		grid-auto-flow: column;
		grid-auto-columns: calc((100% - 1px) / var(--per));
		list-style: none;
		margin: 0;
		padding: 0 0 0 1px;
		overflow-x: auto;
		overscroll-behavior-x: contain;
		scroll-snap-type: x mandatory;
		scrollbar-width: none;
	}
	.track::-webkit-scrollbar {
		display: none;
	}
	.track > li {
		position: relative;
		display: flex;
		margin-left: -1px;
		border: 1px solid var(--line);
		background: var(--bg);
		scroll-snap-align: start;
	}
	.card {
		position: relative;
		display: flex;
		flex-direction: column;
		gap: 1.4rem;
		width: 100%;
		padding: 1.75rem;
		/* drawn inside the cell, so the scroller never clips it */
		outline: 1px solid transparent;
		outline-offset: -1px;
		transition: outline-color 0.2s ease, background 0.2s ease;
	}
	.track > li:hover,
	.track > li:has(:focus-visible) {
		z-index: 1;
	}
	.card:hover,
	.card:has(:focus-visible) {
		outline-color: var(--hl-stroke);
		background: var(--hl-wash);
	}
	.card:has(.toggle:focus-visible) {
		outline-color: var(--text);
	}
	h3 {
		color: var(--text);
		margin: 0;
	}
	/* the whole card is the button: its ::after stretches over it */
	.toggle {
		all: unset;
		cursor: pointer;
	}
	.toggle::after {
		content: '';
		position: absolute;
		inset: 0;
		z-index: 2;
	}
	.head {
		display: flex;
		justify-content: space-between;
		align-items: flex-start;
		gap: 1rem;
	}
	.head h3 {
		min-height: 2.8em; /* two lines, so the cards line up */
	}
	.expand {
		flex: none;
		margin-top: 0.35em;
		color: var(--text-faint);
		transition: color 0.2s ease, transform 0.3s ease;
	}
	.card:hover .expand {
		color: var(--hl-text);
		transform: scale(1.2);
	}
	.tagline {
		font-size: var(--fs-body);
		line-height: 1.6;
		min-height: 3.2em;
		color: var(--text-dim);
		margin: -0.9rem 0 0;
	}
	.foot {
		display: flex;
		justify-content: space-between;
		gap: 1rem;
		margin: auto 0 0;
		padding-top: 1rem;
		border-top: 1px solid var(--line-soft);
		font-size: var(--fs-label);
		color: var(--text-faint);
	}
	.stack {
		overflow: hidden;
		white-space: nowrap;
		text-overflow: ellipsis;
	}
	/* scroll position: a bar the width of the visible share, sliding along a rail */
	.rail {
		position: relative;
		height: 1px;
		margin-top: 1.25rem;
		background: var(--line-soft);
	}
	.rail span {
		position: absolute;
		top: -0.5px;
		height: 2px;
		width: calc(var(--v) * 100%);
		left: calc(var(--p) * (100% - var(--v) * 100%));
		background: var(--hl-stroke);
	}

	@media (max-width: 1000px) {
		.track {
			--per: 2;
		}
	}
	@media (max-width: 640px) {
		.track {
			/* one card and a peek of the next, so it reads as swipeable */
			grid-auto-columns: 86%;
		}
		.card {
			padding: 1.5rem 1.25rem;
		}
		.head h3,
		.tagline {
			min-height: 0;
		}
	}

	/* ---------------------------------------------------------- expanded card */
	:global(html.sheet-open) {
		overflow: hidden;
	}
	.sheet {
		width: min(1080px, calc(100vw - 2 * var(--gutter)));
		max-width: none;
		max-height: none;
		margin: auto; /* the CSS reset zeroes it; a modal dialog centres on auto margins */
		padding: 0;
		border: 0;
		background: none;
		color: var(--text);
		overflow: visible;
	}
	.sheet:focus,
	.sheet:focus-visible {
		outline: none; /* the panel is already framed; focus rings stay on the controls inside */
	}
	.sheet::backdrop {
		background: rgba(var(--bg-rgb), 0.72);
		backdrop-filter: blur(6px);
		-webkit-backdrop-filter: blur(6px);
	}
	.sheet[open]::backdrop {
		animation: fade 0.35s ease;
	}
	.sheet:global(.closing)::backdrop {
		animation: fade-out 0.24s cubic-bezier(0.4, 0, 0.2, 1) forwards; /* = CLOSE_MS */
	}
	@keyframes fade-out {
		to {
			opacity: 0;
		}
	}
	@keyframes fade {
		from {
			opacity: 0;
		}
	}
	.panel {
		display: flex;
		flex-direction: column;
		max-height: min(860px, calc(100svh - 3rem));
		background: var(--bg);
		border: 1px solid var(--hl-stroke);
		box-shadow: var(--hl-glow), 0 30px 80px -30px rgba(0, 0, 0, 0.5);
		transform-origin: top left;
		backface-visibility: hidden; /* its own layer: transforms stay on the compositor */
	}
	.sheet-top {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 1rem;
		padding: 0.75rem 1rem 0.75rem 1.75rem;
		border-bottom: 1px solid var(--line);
		font-size: var(--fs-label);
		color: var(--text-faint);
	}
	.sheet-nav {
		display: flex;
		gap: 0.4rem;
	}
	.close {
		font: inherit;
		color: var(--text-muted);
		background: none;
		border: 1px solid var(--line);
		border-radius: 2px;
		padding: 0 0.6rem;
		margin-left: 0.4rem;
		cursor: pointer;
		transition: color 0.2s ease, border-color 0.2s ease;
	}
	.close:hover,
	.close:focus-visible {
		color: var(--hl-text);
		border-color: var(--hl-stroke);
	}
	.sheet-scroll {
		overflow-y: auto;
		overscroll-behavior: contain;
	}
	.sheet-body {
		padding: 1.75rem;
	}
	.sheet-head {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		gap: 0.25rem 0.9rem;
		margin-bottom: 1.75rem;
	}
	.sheet-head h3 {
		font-size: 1.35rem;
		line-height: 1.3;
	}
	.note {
		font-size: var(--fs-tag);
		color: var(--hl-text);
		border: 1px solid var(--hl-stroke);
		border-radius: 2px;
		padding: 0.05rem 0.4rem;
	}
	.sheet-tagline {
		flex-basis: 100%;
		margin: 0.4rem 0 0;
		font-size: var(--fs-lead);
		line-height: 1.6;
		color: var(--text-dim);
	}
	.sheet-grid {
		display: grid;
		grid-template-columns: minmax(0, 1.25fr) minmax(0, 1fr);
		gap: 2.25rem;
		align-items: start;
	}
	.chart {
		position: sticky;
		top: 0;
		margin: 0;
		padding: 1.5rem 1.5rem 1.1rem;
		background: var(--surface);
		border: 1px solid var(--line);
	}
	.chart figcaption {
		margin-top: 1.1rem;
		padding-top: 0.8rem;
		border-top: 1px solid var(--line-soft);
		font-size: var(--fs-tag);
		color: var(--text-faint);
	}
	.desc {
		margin: 0 0 1.5rem;
		font-size: var(--fs-body);
		line-height: 1.7;
		color: var(--text-dim);
	}
	h4 {
		margin: 0 0 0.75rem;
		font-size: var(--fs-label);
		font-weight: 400;
		letter-spacing: 0.05em;
		color: var(--text-faint);
	}
	h4::before {
		content: '// ';
	}
	.steps {
		list-style: none;
		margin: 0 0 1.5rem;
		padding: 0;
		counter-reset: s;
	}
	.steps li {
		display: grid;
		grid-template-columns: 2ch 1fr;
		column-gap: 0.75rem;
		padding: 0.6rem 0;
		border-top: 1px solid var(--line-soft);
		counter-increment: s;
	}
	.steps li::before {
		content: counter(s, decimal-leading-zero);
		grid-row: span 2;
		font-family: var(--mono);
		font-size: var(--fs-tag);
		line-height: 1.9;
		color: var(--text-faint);
	}
	.k {
		font-size: var(--fs-label);
		color: var(--hl-text);
	}
	.d {
		font-size: var(--fs-body);
		line-height: 1.6;
		color: var(--text-dim);
	}
	.tags {
		display: flex;
		flex-wrap: wrap;
		gap: 0.4rem;
		list-style: none;
		margin: 0 0 1.25rem;
		padding: 0;
	}
	.repo {
		display: inline-flex;
		align-items: center;
		gap: 0.4rem;
		font-size: var(--fs-label);
		word-break: break-all;
	}

	@media (max-width: 860px) {
		.sheet-grid {
			grid-template-columns: 1fr;
		}
		.chart {
			position: static;
		}
	}
	@media (max-width: 640px) {
		.sheet {
			width: 100vw;
			margin: auto 0 0;
		}
		.panel {
			max-height: 92svh;
			border-width: 1px 0 0;
		}
		.sheet-body {
			padding: 1.25rem;
		}
		.sheet-top {
			padding-left: 1.25rem;
		}
		.chart {
			padding: 1rem;
		}
	}
</style>
