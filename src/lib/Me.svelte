<script lang="ts">
	import { typeIn } from './typein';
	import { reveal } from './reveal';
	import { onMount } from 'svelte';

	type Photo = { src: string; alt: string; cap: string; pos: string; w: number; h: number };

	const photos: Photo[] = [
		{
			src: '/me/genai.webp',
			w: 1400,
			h: 933,
			pos: '48% 30%',
			alt: 'Prakhar at a podium, smiling, at the Google Cloud Gen AI Exchange Hackathon',
			cap: 'hackathon host'
		},
		{
			src: '/me/podium.webp',
			w: 474,
			h: 790,
			pos: '50% 45%',
			alt: 'Prakhar speaking at a podium under a single stage light',
			cap: 'podium'
		},
		{
			src: '/me/fest.webp',
			w: 1400,
			h: 1050,
			pos: '40% 62%',
			alt: 'Prakhar on stage with a mic in front of a large teal screen that reads “it’s your show”',
			cap: 'college fest'
		},
		{
			src: '/me/linux.webp',
			w: 750,
			h: 1000,
			pos: '50% 35%',
			alt: 'Prakhar pointing at a projected Linux terminal while teaching a class',
			cap: 'linux session'
		},
		{
			src: '/me/stage.webp',
			w: 750,
			h: 1000,
			pos: '50% 55%',
			alt: 'Prakhar on a large stage presenting club events shown on the screen behind',
			cap: 'club showcase'
		},
		{
			src: '/me/award.webp',
			w: 750,
			h: 1000,
			pos: '45% 40%',
			alt: 'Prakhar receiving a certificate from a Haryana Police officer on stage',
			cap: 'haryana police'
		}
	];

	// The mosaic is a little tiling puzzle: every few seconds the pieces slide, one after another,
	// into a new arrangement where some turn from landscape to portrait and back. Each layout
	// tiles the grid exactly: [col, row, width, height] per photo, in the order of `photos`.
	type Rect = [number, number, number, number];
	const WIDE: Rect[][] = [
		[[0, 0, 2, 1], [2, 0, 1, 2], [0, 1, 2, 1], [0, 2, 1, 1], [1, 2, 1, 1], [2, 2, 1, 1]],
		[[1, 1, 1, 1], [0, 2, 1, 1], [1, 0, 2, 1], [2, 1, 1, 1], [0, 0, 1, 2], [1, 2, 2, 1]],
		[[0, 0, 2, 1], [2, 2, 1, 1], [1, 1, 1, 1], [0, 1, 1, 2], [1, 2, 1, 1], [2, 0, 1, 2]],
		[[0, 2, 1, 1], [0, 0, 1, 2], [1, 2, 1, 1], [1, 0, 1, 2], [2, 0, 1, 2], [2, 2, 1, 1]],
		[[0, 0, 2, 1], [1, 2, 1, 1], [0, 1, 2, 1], [0, 2, 1, 1], [2, 0, 1, 1], [2, 1, 1, 2]]
	];
	const NARROW: Rect[][] = [
		[[0, 0, 2, 1], [0, 2, 1, 1], [0, 1, 2, 1], [1, 2, 1, 1], [0, 3, 1, 1], [1, 3, 1, 1]],
		[[0, 2, 1, 1], [0, 0, 1, 2], [1, 2, 1, 1], [1, 0, 1, 2], [0, 3, 1, 1], [1, 3, 1, 1]],
		[[0, 0, 1, 1], [0, 1, 1, 1], [1, 2, 1, 1], [1, 3, 1, 1], [1, 0, 1, 2], [0, 2, 1, 2]]
	];
	const SHUFFLE_EVERY = 4200;
	// Spotlight: the clicked photo takes a big block, the other five tile around it.
	const SPOT_WIDE: Rect[] = [[0, 0, 2, 2], [2, 0, 1, 1], [2, 1, 1, 1], [0, 2, 1, 1], [1, 2, 1, 1], [2, 2, 1, 1]];
	const SPOT_NARROW: Rect[] = [[0, 0, 3, 2], [0, 2, 1, 1], [1, 2, 1, 1], [2, 2, 1, 1], [0, 3, 1, 1], [1, 3, 2, 1]];
	const STAGGER = 110;

	let narrow = $state(false);
	let step = $state(0);
	let selected = $state<number | null>(null); // touch: the photo being looked at
	function inspect(i: number) {
		selected = selected === i ? null : i;
	}
	function rectFor(i: number): Rect {
		if (selected === null) return layout[i];
		const slots = narrow ? SPOT_NARROW : SPOT_WIDE;
		if (i === selected) return slots[0];
		return slots[1 + (i > selected ? i - 1 : i)];
	}
	const layouts = $derived(narrow ? NARROW : WIDE);
	const layout = $derived(layouts[step % layouts.length]);
	let mosaic: HTMLElement;

	onMount(() => {
		const mq = window.matchMedia('(max-width: 560px)');
		const onMq = () => {
			narrow = mq.matches;
			step = 0;
		};
		onMq();
		mq.addEventListener('change', onMq);
		if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return () => mq.removeEventListener('change', onMq);

		let visible = false;
		let hovered = false;
		let shown = 0; // ms the mosaic has been on screen, still, since the last move
		const io = new IntersectionObserver(([e]) => (visible = e.isIntersecting), { threshold: 0.35 });
		io.observe(mosaic);
		const enter = () => (hovered = true);
		const leave = () => (hovered = false);
		mosaic.addEventListener('pointerenter', enter);
		mosaic.addEventListener('pointerleave', leave);
		// pause while hovered (so a photo holds still to be looked at), off screen, or in a hidden tab
		const tickMs = 200;
		const timer = setInterval(() => {
			if (!visible) selected = null;
			if (!visible || hovered || selected !== null || document.visibilityState !== 'visible') return;
			shown += tickMs;
			if (shown >= SHUFFLE_EVERY) {
				shown = 0;
				step++;
			}
		}, tickMs);
		return () => {
			clearInterval(timer);
			io.disconnect();
			mq.removeEventListener('change', onMq);
			mosaic.removeEventListener('pointerenter', enter);
			mosaic.removeEventListener('pointerleave', leave);
		};
	});

	/** a photo "develops" the first time it scrolls into view */
	function develop(node: HTMLElement) {
		if (typeof IntersectionObserver === 'undefined') return;
		node.classList.add('wait');
		const io = new IntersectionObserver(
			([e]) => {
				if (!e.isIntersecting) return;
				node.classList.add('dev');
				io.disconnect();
			},
			{ threshold: 0.3 }
		);
		io.observe(node);
		return { destroy: () => io.disconnect() };
	}
</script>

<section id="me" class="section container" aria-labelledby="me-title">
	<h2 id="me-title" class="section-marker" use:typeIn>// me.</h2>

	<div class="me">
		<div class="text" use:reveal>
			<p class="lead font-text">
				I got into CTFs and Hack The Box machines early, and college gave it a real push.
			</p>
			<p>
				As president of the college <span class="hl">cyber security club</span>, I ran sessions for students on staying
				safe on the internet, what the dark web actually is, OSINT, a bit of red teaming, and finding their way around
				Linux distros. The aim was to make security feel less like magic and more like something anyone can pick up.
			</p>
			<p>
				I've hosted CTFs, played many more, and won a few along the way, including recognition from
				<span class="hl">Haryana Police</span> at their national CTF.
			</p>
			<p>
				Away from the keyboard, I'm happiest holding a mic. I've hosted a lot of college events, from hackathons to fests,
				and a few underground hip-hop gigs, because indie rap is a big part of what I listen to. Debating has been a
				quiet constant too, through school and college, and it taught me to listen closely before I answer.
			</p>
			<p class="dare font-text">
				Btw my typing speed is 110<br /><a href="#type">Do you want to challenge me :&gt;</a>
			</p>
		</div>

		<ul class="mosaic" class:narrow class:spot={selected !== null} bind:this={mosaic} aria-label="Photos: hosting, teaching and on stage" onkeydown={(e) => e.key === 'Escape' && (selected = null)}>
			{#each photos as p, i}
				{@const r = rectFor(i)}
				<li class:top={selected === i} style="--x: {r[0]}; --y: {r[1]}; --w: {r[2]}; --h: {r[3]}; --d: {i * 110}ms; --s: {i * STAGGER}ms">
					<figure class="ph" class:active={selected === i} use:develop>
						<img src={p.src} alt={p.alt} width={p.w} height={p.h} loading="lazy" decoding="async" style="object-position: {p.pos}" />
						<span class="marks" aria-hidden="true"></span>
						<figcaption class="mono"><span aria-hidden="true">›</span> {p.cap}</figcaption>
						<button class="hit" aria-pressed={selected === i} aria-label="{selected === i ? 'Close spotlight on' : 'Spotlight'} photo: {p.cap}" onclick={() => inspect(i)}></button>
					</figure>
				</li>
			{/each}
		</ul>
	</div>
</section>

<style>
	.me {
		display: grid;
		grid-template-columns: minmax(0, 5fr) minmax(0, 7fr);
		gap: clamp(2rem, 5vw, 4rem);
		align-items: start;
	}

	/* ---------------------------------------------------------- text */
	.text {
		position: sticky;
		top: 5.5rem;
	}
	.text p {
		margin: 0 0 1.1rem;
		font-size: var(--fs-body);
		line-height: 1.75;
		color: var(--text-dim);
	}
	.text .lead {
		font-size: var(--fs-lead);
		line-height: 1.65;
		color: var(--text);
		margin-bottom: 1.4rem;
	}
	.text .dare {
		margin: 1.6rem 0 0;
		font-size: var(--fs-lead);
		line-height: 1.6;
		color: var(--text);
	}
	.dare a {
		color: inherit;
		text-decoration: underline dashed rgba(var(--green-rgb), 0.6);
		text-underline-offset: 0.3em;
		transition: color 0.15s;
	}
	.dare a:hover,
	.dare a:focus-visible {
		color: var(--green);
	}
	.hl {
		color: var(--text);
		background: linear-gradient(var(--hl-stroke), var(--hl-stroke)) 0 100% / 100% 1px no-repeat;
	}
	/* ---------------------------------------------------------- photos */
	/* Pieces are placed absolutely on a cols x rows board and slide between layouts:
	   position and size both transition, one piece after another (--s), like tiles being nudged
	   into place. object-fit keeps each photo uncropped-looking as its slot turns portrait or wide. */
	.mosaic {
		--cols: 3;
		--rows: 3;
		--g: 0.6rem;
		position: relative;
		aspect-ratio: 1 / 1.02;
		list-style: none;
		margin: 0;
		padding: 0;
	}
	.mosaic.narrow {
		--cols: 2;
		--rows: 4;
		aspect-ratio: 1 / 1.75;
	}
	.mosaic li {
		position: absolute;
		left: calc(var(--x) * (100% + var(--g)) / var(--cols));
		top: calc(var(--y) * (100% + var(--g)) / var(--rows));
		width: calc(var(--w) * (100% + var(--g)) / var(--cols) - var(--g));
		height: calc(var(--h) * (100% + var(--g)) / var(--rows) - var(--g));
		transition-property: left, top, width, height;
		transition-duration: 0.85s;
		transition-timing-function: cubic-bezier(0.7, 0, 0.2, 1);
		transition-delay: var(--s);
	}
	.mosaic.narrow.spot {
		--cols: 3;
	}
	.mosaic li.top {
		z-index: 2;
	}
	.hit {
		position: absolute;
		inset: 0;
		z-index: 3;
		padding: 0;
		border: 0;
		background: none;
		cursor: zoom-in;
	}
	.ph.active .hit {
		cursor: zoom-out;
	}
	.ph.active {
		border-color: var(--hl-stroke);
		box-shadow: var(--hl-glow);
	}
	.ph.active figcaption {
		opacity: 1;
		transform: none;
	}
	.mosaic.spot .ph:not(.active) img {
		opacity: 0.5;
	}
	.ph {
		position: relative;
		width: 100%;
		height: 100%;
		margin: 0;
		overflow: hidden;
		background: var(--surface);
		border: 1px solid var(--line);
	}
	.ph img {
		display: block;
		width: 100%;
		height: 100%;
		object-fit: cover;
		/* at rest: quiet and monochrome, so the photos sit inside the site's palette */
		filter: grayscale(0.85) contrast(1.05) brightness(0.92);
		transition: filter 0.6s ease, opacity 0.5s ease, transform 0.9s cubic-bezier(0.2, 0.8, 0.2, 1);
	}
	.ph.active img {
		filter: none;
		transform: scale(1.035);
	}
	@media (hover: hover) {
		.ph:hover img {
			filter: none;
			transform: scale(1.035);
		}
	}

	/* viewfinder corners: close in on hover */
	.marks {
		position: absolute;
		inset: 16px;
		pointer-events: none;
		opacity: 0;
		--c: var(--hl-stroke);
		background:
			linear-gradient(var(--c), var(--c)) top left / 12px 1px,
			linear-gradient(var(--c), var(--c)) top left / 1px 12px,
			linear-gradient(var(--c), var(--c)) top right / 12px 1px,
			linear-gradient(var(--c), var(--c)) top right / 1px 12px,
			linear-gradient(var(--c), var(--c)) bottom left / 12px 1px,
			linear-gradient(var(--c), var(--c)) bottom left / 1px 12px,
			linear-gradient(var(--c), var(--c)) bottom right / 12px 1px,
			linear-gradient(var(--c), var(--c)) bottom right / 1px 12px;
		background-repeat: no-repeat;
		transition: inset 0.4s cubic-bezier(0.2, 0.8, 0.2, 1), opacity 0.3s ease;
	}
	.ph.active .marks {
		inset: 8px;
		opacity: 1;
	}
	@media (hover: hover) {
		.ph:hover .marks {
			inset: 8px;
			opacity: 1;
		}
	}

	figcaption {
		position: absolute;
		left: 8px;
		bottom: 8px;
		max-width: calc(100% - 16px);
		padding: 0.2rem 0.45rem;
		font-size: var(--fs-tag);
		color: var(--text);
		background: rgba(var(--bg-rgb), 0.9);
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
		opacity: 0;
		transform: translateY(6px);
		transition: opacity 0.3s ease, transform 0.3s ease;
	}
	figcaption span {
		color: var(--hl-text);
	}
	@media (hover: hover) {
		.ph:hover figcaption {
			opacity: 1;
			transform: none;
		}
	}
	/* touch screens have no hover: keep the captions up */
	@media (hover: none) {
		figcaption {
			opacity: 1;
			transform: none;
		}
	}

	/* develop on first view: the frame wipes open behind a scan line, top to bottom */
	.ph::after {
		content: '';
		position: absolute;
		left: 0;
		right: 0;
		top: 0;
		height: 1px;
		background: var(--hl-stroke);
		box-shadow: 0 0 10px 1px rgba(var(--green-rgb), 0.6);
		opacity: 0;
		pointer-events: none;
	}
	:global(html.js) .ph:global(.wait) img {
		clip-path: inset(0 0 100% 0);
	}
	:global(html.js) .ph:global(.dev) img {
		animation: wipe 0.9s cubic-bezier(0.65, 0, 0.35, 1) var(--d) both;
	}
	:global(html.js) .ph:global(.dev)::after {
		animation: scan 0.9s cubic-bezier(0.65, 0, 0.35, 1) var(--d) both;
	}
	@keyframes wipe {
		from {
			clip-path: inset(0 0 100% 0);
		}
		to {
			clip-path: inset(0 0 0 0);
		}
	}
	@keyframes scan {
		0% {
			top: 0;
			opacity: 1;
		}
		85% {
			opacity: 1;
		}
		100% {
			top: 100%;
			opacity: 0;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		:global(html.js) .ph:global(.wait) img {
			clip-path: none;
			animation: none;
		}
		.ph::after {
			display: none;
		}
		.mosaic li {
			transition: none;
		}
	}

	/* ---------------------------------------------------------- small screens */
	@media (max-width: 860px) {
		.me {
			grid-template-columns: 1fr;
		}
		.text {
			position: static;
		}
	}
</style>
