<script lang="ts">
	// A project's logic as a small flowchart that is always running: a piece of data enters at the
	// top, each node it reaches lights up and rewrites it, and decisions send it down one branch or
	// the other. Every loop takes a different path through the chart. Purely visual (aria-hidden):
	// the card carries the real description. Pauses off screen; static under reduced motion.
	import { onMount } from 'svelte';
	import { COL, ROW, BOX, DIA, type Chart, type Node, type Pt } from './flowcharts';

	let { chart, delay = 0, uid, big = false }: { chart: Chart; delay?: number; uid: string; big?: boolean } = $props();

	const GLYPHS = '!<>-_/\\[]{}=+*^?#01$&%';
	const STEP = 1100;
	const END_HOLD = 2400;

	// svelte-ignore state_referenced_locally
	const firstRun = chart.runs[0];
	// SSR / reduced motion: the first run, finished
	let visited = $state(new Set<string>(firstRun.flatMap((s) => (s.e ? [s.n, s.e] : [s.n]))));
	let current = $state(firstRun[firstRun.length - 1].n);
	let finished = $state(true);
	let text = $state(firstRun[firstRun.length - 1].out);
	let fading = $state(false);

	let root: HTMLElement;

	const path = (pts: Pt[]) => pts.map((p, i) => `${i ? 'L' : 'M'}${p.x},${p.y}`).join(' ');
	const diamond = (n: Node) => {
		const x = COL[n.c];
		const y = ROW[n.r];
		return `${x},${y - DIA.h / 2} ${x + DIA.w / 2},${y} ${x},${y + DIA.h / 2} ${x - DIA.w / 2},${y}`;
	};

	onMount(() => {
		if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

		let visible = false;
		let alive = true;
		let timer: ReturnType<typeof setTimeout> | undefined;
		let raf = 0;

		const wait = (ms: number) =>
			new Promise<void>((res) => {
				const go = () => {
					if (!alive) return;
							const paused = !big && document.documentElement.classList.contains('sheet-open'); // hidden behind the open sheet
					if (!visible || paused || document.visibilityState !== 'visible') timer = setTimeout(go, 400);
					else res();
				};
				timer = setTimeout(go, ms);
			});

		const morph = (next: string) =>
			new Promise<void>((res) => {
				const from = text;
				const len = Math.max(from.length, next.length);
				const settle = Array.from({ length: len }, (_, i) => 50 + i * 14 + Math.random() * 80);
				const end = Math.max(...settle);
				const t0 = performance.now();
				let last = 0;
				const frame = (now: number) => {
					if (!alive) return;
					const t = now - t0;
					if (now - last > 45) {
						last = now;
						let s = '';
						for (let i = 0; i < len; i++) {
							if (t >= settle[i]) s += next[i] ?? '';
							else if (next[i] === ' ') s += ' ';
							else s += GLYPHS[(Math.random() * GLYPHS.length) | 0];
						}
						text = s;
					}
					if (t < end) raf = requestAnimationFrame(frame);
					else {
						text = next;
						res();
					}
				};
				raf = requestAnimationFrame(frame);
			});

		async function loop() {
			await wait(0); // first time on screen
			await wait(delay + 400);
			let run = 0;
			while (alive) {
				const steps = chart.runs[run % chart.runs.length];
				visited = new Set([steps[0].n]);
				current = steps[0].n;
				finished = false;
				text = steps[0].out;
				fading = false;
				for (let i = 1; i < steps.length && alive; i++) {
					await wait(STEP);
					const s = steps[i];
					if (s.e) {
						visited = new Set([...visited, s.e]); // the edge draws itself...
						await wait(380);
					}
					visited = new Set([...visited, s.n]); // ...then the node lights and rewrites the data
					current = s.n;
					if (i === steps.length - 1) finished = true;
					await morph(s.out);
				}
				await wait(END_HOLD);
				fading = true;
				await wait(500);
				run++;
			}
		}

		const io = new IntersectionObserver(([e]) => (visible = e.isIntersecting), { threshold: 0.25 });
		io.observe(root);
		fading = true;
		loop();

		return () => {
			alive = false;
			clearTimeout(timer);
			cancelAnimationFrame(raf);
			io.disconnect();
		};
	});
</script>

<span class="flow" class:fading class:big bind:this={root} aria-hidden="true">
	<svg viewBox="0 0 300 160" preserveAspectRatio="xMidYMid meet">
		<defs>
			<marker id="{uid}-a" viewBox="0 0 6 6" refX="5" refY="3" markerWidth="6" markerHeight="6" orient="auto">
				<path class="arrow" d="M0,0.5 L5,3 L0,5.5" />
			</marker>
			<marker id="{uid}-b" viewBox="0 0 6 6" refX="5" refY="3" markerWidth="6" markerHeight="6" orient="auto">
				<path class="arrow lit" d="M0,0.5 L5,3 L0,5.5" />
			</marker>
		</defs>

		{#each chart.edges as e}
			{@const on = visited.has(e.id)}
			<path class="edge" d={path(e.pts)} marker-end="url(#{uid}-{on ? 'b' : 'a'})" />
			<path class="edge-lit" class:on d={path(e.pts)} pathLength="1" />
			{#if e.label && e.at}
				<text class="elabel" class:on x={e.at.x} y={e.at.y}>{e.label}</text>
			{/if}
		{/each}

		{#each chart.nodes as n}
			{@const cls = [
				'node',
				n.kind ?? 'box',
				visited.has(n.id) ? 'seen' : '',
				current === n.id ? 'now' : '',
				current === n.id && finished ? 'final' : ''
			].join(' ')}
			<g class={cls}>
				{#if n.kind === 'decision'}
					<polygon points={diamond(n)} />
				{:else}
					<rect
						x={COL[n.c] - BOX.w / 2}
						y={ROW[n.r] - BOX.h / 2}
						width={BOX.w}
						height={BOX.h}
						rx={n.kind === 'end' ? 12 : 2}
					/>
				{/if}
				<text x={COL[n.c]} y={ROW[n.r] + 3}>{n.label}</text>
			</g>
		{/each}
	</svg>
	<span class="data"><span class="prompt">›</span> <span class="payload" class:final={finished}>{text}</span></span>
</span>

<style>
	.arrow {
		fill: none;
		stroke: var(--grey);
		stroke-width: 1;
	}
	.arrow.lit {
		stroke: var(--text-muted);
	}
	.flow {
		display: block;
		font-family: var(--mono);
		font-variant-ligatures: none;
		user-select: none;
	}
	svg {
		display: block;
		width: 100%;
		height: auto;
		overflow: visible;
	}
	.edge {
		fill: none;
		stroke: var(--grey);
		stroke-width: 1;
	}
	/* a visited edge draws itself from its start to its end */
	.edge-lit {
		fill: none;
		stroke: var(--text-muted);
		stroke-width: 1;
		stroke-dasharray: 1;
		stroke-dashoffset: 1;
		transition: stroke-dashoffset 0.38s ease-in-out;
	}
	.edge-lit.on {
		stroke-dashoffset: 0;
	}
	.elabel {
		font-size: 7.5px;
		fill: var(--node-dim);
		transition: fill 0.3s ease;
	}
	.elabel.on {
		fill: var(--text-muted);
	}
	.node rect,
	.node polygon {
		fill: var(--surface);
		stroke: var(--grey);
		stroke-width: 1;
		transition: stroke 0.3s ease, fill 0.3s ease;
	}
	.node text {
		font-size: 9px;
		text-anchor: middle;
		fill: var(--node-dim);
		transition: fill 0.3s ease;
	}
	.node.seen rect,
	.node.seen polygon {
		stroke: var(--node-mid);
	}
	.node.seen text {
		fill: var(--text-muted);
	}
	.node.now rect,
	.node.now polygon {
		stroke: var(--text);
		fill: var(--hl-now-fill);
	}
	.node.now text {
		fill: var(--text);
	}
	.node.final rect,
	.node.final polygon {
		stroke: var(--hl-stroke);
		fill: var(--hl-fill);
		filter: var(--hl-node-glow);
	}
	.node.final text {
		fill: var(--hl-text);
	}
	.data {
		display: block;
		margin-top: 0.5rem;
		font-size: var(--fs-label);
		/* a fixed line box: symbols like ✓ ✗ ⟩ fall back to fonts with taller metrics, and must not
		   nudge the card's height (and with it the whole row) each time they appear */
		height: 1.6em;
		line-height: 1.6em;
		white-space: pre;
		overflow: hidden;
		color: var(--text);
	}
	.big .data {
		margin-top: 1rem;
		font-size: var(--fs-body);
	}
	.prompt {
		color: var(--node-dim);
	}
	.payload.final {
		color: var(--hl-text);
	}
	.data {
		transition: opacity 0.4s ease;
	}
	.flow.fading .data {
		opacity: 0;
		transition: opacity 0.4s ease;
	}
</style>
