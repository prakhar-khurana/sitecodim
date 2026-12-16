<script lang="ts">
	// Typing test: race my 110 WPM. Neko sits at a little keyboard above the words and types along
	// with you, a paw per keystroke (a nod to monkeytype's monkey; it can be switched off), a faint
	// "pk" caret shows where I'd be at 110 WPM, and every key you press goes down on a 3D model
	// of my keyboard (kb3d.ts, loaded only when this section comes near the screen).
	//
	// Input goes through one hidden <input>, so the same code works for a desktop keyboard and
	// for a phone's on-screen keyboard (which sends input events rather than usable keydowns).
	import { onMount, tick } from 'svelte';
	import { typeIn } from './typein';
	import { site } from './site';
	import { cat } from './cat';
	import { WORDS } from './words';
	import { typistSVG } from './nekoTypist';
	import type { Keyboard } from './kb3d';

	const PK_WPM = 110;
	const MODES = [15, 30, 60];

	let dur = $state(15);
	let words = $state<string[]>([]);
	let typed = $state<string[]>(['']);
	let cur = $state(0);
	let status = $state<'idle' | 'run' | 'done'>('idle');
	let left = $state(15);
	let live = $state(0);
	let focused = $state(false);
	let result = $state<{ wpm: number; raw: number; acc: number } | null>(null);

	// caret, ghost caret and line scrolling, in px inside .inner
	let caret = $state({ x: 0, y: 0 });
	let ghost = $state<{ x: number; y: number } | null>(null);
	let shift = $state(0);
	let lineH = 0;

	let section: HTMLElement;
	let box = $state<HTMLDivElement | undefined>();
	let arena: HTMLDivElement;
	let inner = $state<HTMLDivElement | undefined>();
	let sink = $state<HTMLInputElement | undefined>();
	let canvas = $state<HTMLCanvasElement | undefined>();
	let kbState = $state<'off' | 'loading' | 'on' | 'failed'>('off');
	let kb: Keyboard | null = null;

	let startT = 0;
	let hits = 0;
	let misses = 0;
	let lastRealKey = 0;

	function pick(n: number, after?: string) {
		const out: string[] = [];
		let prev = after;
		while (out.length < n) {
			const w = WORDS[(Math.random() * WORDS.length) | 0];
			if (w !== prev) out.push((prev = w));
		}
		return out;
	}

	async function reset(keepFocus = true) {
		words = pick(70);
		typed = [''];
		cur = 0;
		status = 'idle';
		left = dur;
		live = 0;
		result = null;
		ghost = null;
		shift = 0;
		hits = misses = 0;
		cat.hide = false;
		kb?.setMode('idle');
		if (sink) sink.value = '';
		await tick();
		measure();
		if (keepFocus) sink?.focus({ preventScroll: true });
	}

	function begin() {
		status = 'run';
		startT = performance.now();
		cat.hide = true;
		kb?.setMode('type');
		requestAnimationFrame(loop);
	}

	function correctChars() {
		let n = 0;
		for (let i = 0; i < cur; i++) if (typed[i] === words[i]) n += words[i].length + 1;
		const t = typed[cur] ?? '';
		const w = words[cur] ?? '';
		for (let j = 0; j < t.length && j < w.length; j++) if (t[j] === w[j]) n++;
		return n;
	}
	function allChars() {
		let n = 0;
		for (let i = 0; i < cur; i++) n += typed[i].length + 1;
		return n + (typed[cur]?.length ?? 0);
	}

	function finish() {
		status = 'done';
		const mins = dur / 60;
		result = {
			wpm: Math.round(correctChars() / 5 / mins),
			raw: Math.round(allChars() / 5 / mins),
			acc: hits + misses ? Math.round((hits / (hits + misses)) * 100) : 100
		};
		verdict = pickVerdict(result.wpm);
		ghost = null;
		cat.hide = false;
		kb?.setMode('idle');
		kb?.releaseAll();
		sink?.blur();
	}

	let lastLive = 0;
	function loop(now: number) {
		if (status !== 'run') return;
		const el = (now - startT) / 1000;
		left = Math.max(0, Math.ceil(dur - el));
		if (now - lastLive > 300 && el > 1) {
			live = Math.round(correctChars() / 5 / (el / 60));
			lastLive = now;
		}
		placeGhost(el);
		if (el >= dur) return finish();
		requestAnimationFrame(loop);
	}

	// ---- input --------------------------------------------------------------------------------
	function account(prev: string, next: string) {
		if (next.length <= prev.length || !next.startsWith(prev)) return;
		const w = words[cur];
		for (let i = prev.length; i < next.length; i++) next[i] === w[i] ? hits++ : misses++;
	}

	function onInput() {
		if (!sink) return;
		if (status === 'done') {
			sink.value = '';
			return;
		}
		const v = sink.value;
		const prev = typed[cur] ?? '';
		if (v.length < prev.length) paw(false);
		else if (v.length > prev.length) paw(v.slice(prev.length).includes(' '));

		// a phone's keyboard: no usable keydown came first, so press the keys from here
		if (kb && performance.now() - lastRealKey > 60) {
			if (v.length < prev.length) kb.tap(['Backspace']);
			else for (const ch of v.slice(prev.length)) kb.tap(codesFor(ch));
		}

		if (status === 'idle' && v.trim().length) begin();
		const sp = v.indexOf(' ');
		if (sp === -1) {
			const capped = v.slice(0, words[cur].length + 8);
			account(prev, capped);
			typed[cur] = capped;
			if (capped !== v) sink.value = capped;
		} else {
			const before = v.slice(0, sp);
			const after = v.slice(sp + 1).replace(/ /g, '');
			if (!before.length) {
				// a space on an empty word does nothing
				typed[cur] = after;
				sink.value = after;
			} else {
				account(prev, before);
				typed[cur] = before;
				before === words[cur] ? hits++ : misses++;
				cur++;
				if (words.length - cur < 30) words.push(...pick(40, words[words.length - 1]));
				typed[cur] = '';
				account('', after);
				typed[cur] = after;
				sink.value = after;
			}
		}
		measure();
	}

	let codesFor: (ch: string) => string[] = () => [];

	function onSinkKey(e: KeyboardEvent) {
		if (e.key === 'Tab') {
			e.preventDefault();
			reset();
		} else if (e.key === 'Escape') {
			sink?.blur();
		}
	}

	// ---- layout: caret, ghost, line scroll ------------------------------------------------------
	function posAt(wi: number, ci: number) {
		const wEl = inner?.querySelector<HTMLElement>(`[data-i="${wi}"]`);
		if (!wEl) return null;
		const chars = wEl.children as HTMLCollectionOf<HTMLElement>;
		const word = words[wi];
		if (ci < word.length && chars[ci] && !(wi === cur && (typed[cur]?.length ?? 0) > word.length)) {
			return { x: chars[ci].offsetLeft, y: wEl.offsetTop };
		}
		const lastEl = chars[chars.length - 1];
		return { x: lastEl.offsetLeft + lastEl.offsetWidth, y: wEl.offsetTop };
	}

	async function measure() {
		await tick();
		if (!inner) return;
		const first = inner.querySelector<HTMLElement>('[data-i]');
		if (first) lineH = first.offsetHeight;
		const p = posAt(cur, typed[cur]?.length ?? 0);
		if (!p) return;
		caret = p;
		const line = Math.round(p.y / (lineH || 1));
		shift = Math.max(0, line - 1) * lineH;
	}

	function placeGhost(el: number) {
		let n = Math.floor((el * PK_WPM * 5) / 60);
		let wi = 0;
		while (wi < words.length && n > words[wi].length) {
			n -= words[wi].length + 1;
			wi++;
		}
		const p = wi < words.length ? posAt(wi, Math.max(0, n)) : null;
		ghost = p && p.y - shift >= 0 && p.y - shift < lineH * 3 ? p : null;
	}

	// ---- Neko at the keyboard ------------------------------------------------------------------
	let nekoOn = $state(true);
	let paws = $state({ l: false, r: false });
	let fast = $state(false);
	let blink = $state(false);
	let napping = $state(true);
	let hand = 0;
	let lastPaw = 0;
	let gap = 400; // smoothed time between keystrokes, ms
	let pawT: ReturnType<typeof setTimeout> | undefined;
	let fastT: ReturnType<typeof setTimeout> | undefined;

	// one paw per keystroke, alternating; space brings both down
	function paw(both: boolean) {
		const now = performance.now();
		gap = gap * 0.7 + Math.min(600, now - lastPaw) * 0.3;
		lastPaw = now;
		napping = false;
		fast = gap < 105; // about 110 WPM and up
		clearTimeout(fastT);
		fastT = setTimeout(() => (fast = false), 350);
		hand ^= 1;
		paws = both ? { l: true, r: true } : hand ? { l: true, r: false } : { l: false, r: true };
		clearTimeout(pawT);
		pawT = setTimeout(() => (paws = { l: false, r: false }), 130);
	}

	function toggleNeko() {
		nekoOn = !nekoOn;
		try {
			localStorage.setItem('neko-typist', nekoOn ? 'on' : 'off');
		} catch {}
	}

	// ---- mount ----------------------------------------------------------------------------------
	onMount(() => {
		const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
		const coarse = window.matchMedia('(pointer: coarse)').matches;
		reset(false);
		try {
			nekoOn = localStorage.getItem('neko-typist') !== 'off';
		} catch {}
		// a blink every few seconds; asleep with its eyes shut after a while without typing
		const blinker = setInterval(() => {
			if (performance.now() - lastPaw < 6000 && Math.random() < 0.5) {
				blink = true;
				setTimeout(() => (blink = false), 140);
			}
			napping = performance.now() - lastPaw > 6000 && status !== 'run';
		}, 1600);

		let visible = false;
		const io = new IntersectionObserver(
			([e]) => {
				visible = e.isIntersecting;
				if (visible) {
					loadBoard();
					kb?.start();
				} else {
					kb?.stop();
				}
			},
			{ rootMargin: '200px 0px' }
		);
		io.observe(section);

		async function loadBoard() {
			if (kbState !== 'off' || !canvas) return;
			kbState = 'loading';
			try {
				const mod = await import('./kb3d');
				codesFor = mod.charToCodes;
				kb = mod.createKeyboard(canvas, { reduced, mobile: coarse || window.innerWidth < 700 });
				kb.setMode(status === 'run' ? 'type' : 'idle');
				if (visible) kb.start();
				kbState = 'on';
			} catch {
				kbState = 'failed';
			}
		}

		// any key, anywhere, while the board is on screen: it goes down on the model
		const onDown = (e: KeyboardEvent) => {
			if (!visible) return;
			const t = e.target as HTMLElement | null;
			const elsewhere = t && t !== sink && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));
			if (elsewhere) return;
			if (e.key !== 'Unidentified' && e.key !== 'Process' && e.keyCode !== 229) lastRealKey = performance.now();
			if (!e.repeat) kb?.press(e.code);
			// start typing without clicking first, once the test is properly in view
			const r = arena.getBoundingClientRect();
			const inView = r.top > -20 && r.bottom < window.innerHeight + 20;
			const printable = e.key.length === 1 && e.key !== ' ' && e.key !== '`' && !e.ctrlKey && !e.metaKey && !e.altKey;
			if (document.activeElement !== sink && inView && status !== 'done' && printable) sink?.focus({ preventScroll: true });
			if (status === 'done' && (e.key === 'Enter' || e.key === 'Tab') && inView && !elsewhere) {
				e.preventDefault();
				reset();
			}
		};
		const onUp = (e: KeyboardEvent) => kb?.release(e.code);
		const onBlurWin = () => kb?.releaseAll();
		const onPointer = (e: PointerEvent) => {
			if (!visible || e.pointerType !== 'mouse') return;
			kb?.setPointer((e.clientX / window.innerWidth) * 2 - 1, (e.clientY / window.innerHeight) * 2 - 1);
		};
		const onResize = () => measure();
		window.addEventListener('keydown', onDown);
		window.addEventListener('keyup', onUp);
		window.addEventListener('blur', onBlurWin);
		window.addEventListener('pointermove', onPointer, { passive: true });
		window.addEventListener('resize', onResize);
		document.fonts?.ready.then(() => measure());

		return () => {
			io.disconnect();
			clearInterval(blinker);
			clearTimeout(pawT);
			window.removeEventListener('keydown', onDown);
			window.removeEventListener('keyup', onUp);
			window.removeEventListener('blur', onBlurWin);
			window.removeEventListener('pointermove', onPointer);
			window.removeEventListener('resize', onResize);
			status = 'idle';
			cat.hide = false;
			kb?.dispose();
		};
	});

	function focusSink() {
		if (status === 'done' || !sink) return;
		sink.focus({ preventScroll: true });
		// on a phone the on-screen keyboard takes half the screen: bring the test up to the top
		if (window.matchMedia('(pointer: coarse)').matches) {
			setTimeout(() => arena.scrollIntoView({ block: 'start', behavior: 'smooth' }), 250);
		}
	}

	function setMode(d: number) {
		dur = d;
		reset();
	}

	// A fresh line for every result: always encouraging, usually about how close the catch-up is.
	const LINES = {
		win: [
			'You beat me. That is rare. I owe you a coffee, so email me and claim it.',
			'Faster than me. Neko has switched sides. Email me, the coffee is on me.',
			'New record holder. I am going back to practising, and you are getting a coffee.'
		],
		close: [
			'{gap} WPM. That is one good run away. Go again and take it.',
			'So close, Neko is nervous. {gap} WPM to go, and you have the rhythm already.',
			'Within {gap}. One cleaner run and I am the one chasing you.',
			'{gap} WPM between us. That is a warm-up for you. Again?'
		],
		mid: [
			'Solid pace. {gap} WPM to catch me, and the second run is always faster.',
			'Good hands. Keep your eyes a word ahead and those {gap} WPM melt away.',
			'{gap} WPM behind, for now. Accuracy first and the speed follows. Run it back.',
			'Nice. Relax your wrists and go again: {gap} WPM is closer than it looks.'
		],
		warm: [
			'Every fast typist started right here. {gap} WPM to go, one run at a time.',
			'Warming up nicely. Stay on the home row and watch that number climb.',
			'Good start. Slow and clean beats fast and messy, and the speed comes on its own.',
			'Neko believes in you. Another round and you will feel the difference.'
		]
	};
	let verdict = $state('');
	function pickVerdict(w: number) {
		const pool = w >= PK_WPM ? LINES.win : w >= 90 ? LINES.close : w >= 60 ? LINES.mid : LINES.warm;
		let line = pool[(Math.random() * pool.length) | 0];
		if (line === verdict && pool.length > 1) line = pool[(pool.indexOf(line) + 1) % pool.length];
		return line.replace('{gap}', String(PK_WPM - w));
	}
</script>

<section id="type" class="section container" aria-labelledby="type-title" bind:this={section}>
	<h2 id="type-title" class="section-marker" use:typeIn>// race me</h2>

	<div class="head">
		<p class="lead">
			I type at <strong>110 WPM</strong> on a Redragon K616 with red switches. The faint <span class="pk">pk</span> caret is me. Beat it.
		</p>
		<div class="modes" role="group" aria-label="Test length">
			{#each MODES as d}
				<button type="button" class:on={dur === d} aria-pressed={dur === d} onclick={() => setMode(d)}>{d}s</button>
			{/each}
			<button type="button" class="neko-tog" aria-pressed={nekoOn} title="Neko types along" onclick={toggleNeko}>neko</button>
			<button type="button" class="restart" aria-label="Restart the test" title="Restart (Tab)" onclick={() => reset()}>
				<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="M13 8a5 5 0 1 1-1.5-3.6M13 2.5v2.8h-2.8" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" /></svg>
			</button>
		</div>
	</div>

	<div class="arena" class:running={status === 'run'} bind:this={arena}>
		<div class="stats mono" class:with-neko={nekoOn} aria-live="off">
			<span class="time" class:hot={status === 'run' && left <= 5}>{left}s</span>
			<span>{status === 'run' ? live : '--'} <small>wpm</small></span>
			{#if nekoOn}
				<span class="typist" aria-hidden="true">
					{@html typistSVG({ l: paws.l, r: paws.r, eyes: blink || napping ? 'shut' : 'open', fast })}
					{#if napping}<i class="zz">z</i>{/if}
				</span>
			{/if}
			<span class="vs">pk {PK_WPM}</span>
		</div>


		{#if status !== 'done'}
			<!-- svelte-ignore a11y_click_events_have_key_events -->
			<!-- svelte-ignore a11y_no_static_element_interactions -->
			<div class="words mono" class:blurred={!focused} bind:this={box} onclick={focusSink}>
				<div class="inner" bind:this={inner} style="transform: translateY({-shift}px)">
					{#each words as w, i (i)}
						{@const t = typed[i]}
						<span class="w" class:err={i < cur && t !== w} data-i={i}>
							{#each w as ch, j}
								<span class="c" class:ok={t !== undefined && i <= cur && t[j] === ch} class:bad={t !== undefined && i <= cur && t[j] !== undefined && t[j] !== ch} class:miss={i < cur && t !== undefined && t[j] === undefined}>{ch}</span>
							{/each}
							{#if t && t.length > w.length}{#each t.slice(w.length) as x}<span class="c extra">{x}</span>{/each}{/if}
						</span>
					{/each}
					{#if ghost && status === 'run'}<span class="ghost" style="transform: translate({ghost.x}px, {ghost.y}px)"><i>pk</i></span>{/if}
					<span class="caret-bar" class:idle={status !== 'run'} style="transform: translate({caret.x}px, {caret.y}px)"></span>
				</div>
				<input
					bind:this={sink}
					class="sink"
					type="text"
					autocomplete="off"
					autocapitalize="off"
					spellcheck="false"
					inputmode="text"
					enterkeyhint="next"
					aria-label="Type the words shown"
					oninput={onInput}
					onkeydown={onSinkKey}
					onfocus={() => (focused = true)}
					onblur={() => (focused = false)}
					{...{ autocorrect: 'off' }}
				/>
				{#if !focused}
					<p class="cue mono" aria-hidden="true"><span class="hide-touch">click here or just start typing</span><span class="show-touch">tap to start typing</span></p>
				{/if}
			</div>
		{:else if result}
			<div class="result" role="status">
				<div class="big">
					<span class="num">{result.wpm}</span><span class="unit mono">wpm</span>
				</div>
				<dl class="mono">
					<div><dt>accuracy</dt><dd>{result.acc}%</dd></div>
					<div><dt>raw</dt><dd>{result.raw}</dd></div>
					<div><dt>me</dt><dd>{PK_WPM}</dd></div>
				</dl>
				<p class="verdict">{verdict}</p>
				<div class="acts">
					<button type="button" class="again mono" onclick={() => reset()}>go again <kbd>enter</kbd></button>
					{#if result.wpm >= PK_WPM}
						<a class="claim mono" href="mailto:{site.email}?subject={encodeURIComponent(`I beat your ${PK_WPM} WPM: ${result.wpm} WPM`)}">claim the coffee</a>
					{/if}
				</div>
			</div>
		{/if}
	</div>

	<figure class="board">
		<canvas bind:this={canvas} aria-hidden="true" class:ready={kbState === 'on'}></canvas>
		{#if kbState === 'failed'}<p class="nogl mono">Your browser has WebGL off, so the keyboard is taking a nap.</p>{/if}
		<figcaption class="mono">Redragon K616 Fizz Pro · Huano red linear · 61 keys. Press anything.</figcaption>
	</figure>
</section>

<style>
	.head {
		display: flex;
		flex-wrap: wrap;
		align-items: flex-end;
		justify-content: space-between;
		gap: 1rem 2rem;
		margin-bottom: 1.25rem;
	}
	.lead {
		margin: 0;
		max-width: 46ch;
		font-size: var(--fs-lead);
		color: var(--text-dim);
		line-height: 1.6;
	}
	.lead strong {
		color: var(--text);
		font-weight: 600;
	}
	.pk {
		color: var(--green);
	}
	.modes {
		display: flex;
		gap: 0.25rem;
		border: 1px solid var(--line);
		padding: 0.2rem;
	}
	.modes button {
		font: inherit;
		font-family: var(--mono);
		font-size: var(--fs-label);
		color: var(--text-faint);
		background: none;
		border: 0;
		padding: 0.4rem 0.7rem;
		cursor: pointer;
		transition: color 0.15s, background-color 0.15s;
	}
	.modes button:hover {
		color: var(--text);
	}
	.modes button.on {
		color: var(--bg);
		background: var(--green);
	}
	.modes .restart {
		display: grid;
		place-items: center;
		border-left: 1px solid var(--line-soft);
	}

	.arena {
		position: relative;
		scroll-margin-top: 4.75rem; /* clears the sticky header */
		border: 1px solid var(--line);
		background: rgba(var(--tint-rgb), 0.015);
		padding: 0.9rem 1.25rem 1.25rem;
		min-height: calc(3 * 2.4em + 6.2rem);
		font-size: clamp(1.05rem, 2.4vw, 1.35rem);
	}
	.stats {
		position: relative;
		display: flex;
		align-items: flex-end;
		gap: 1.25rem;

		font-size: var(--fs-label);
		color: var(--text-faint);
	}
	.stats.with-neko {
		min-height: 60px;
	}
	.stats .time {
		color: var(--green);
		min-width: 3ch;
		transition: color 0.2s;
	}
	.stats .time.hot {
		color: var(--sec);
	}
	.stats .vs {
		margin-left: auto;
	}
	.stats small {
		font-size: inherit;
		opacity: 0.7;
	}

	.typist {
		position: absolute;
		left: 50%;
		bottom: 0;
		translate: -50% 0;
		width: 90px;
		height: 57px;
		image-rendering: pixelated;
		--typist-ink: #7d8b88;
	}
	:global(:root[data-theme='light']) .typist {
		--typist-ink: #111;
	}
	.typist :global(svg) {
		display: block;
	}
	.typist :global(.o) {
		fill: var(--typist-ink);
	}
	.zz {
		position: absolute;
		right: 4px;
		top: 0;
		font: normal 11px/1 var(--mono);
		color: var(--text-faint);
		animation: zz 2s ease-out infinite;
	}
	.modes .neko-tog {
		border-left: 1px solid var(--line-soft);
		text-decoration: line-through;
	}
	.modes .neko-tog[aria-pressed='true'] {
		color: var(--green);
		text-decoration: none;
	}
	@keyframes zz {
		0% {
			opacity: 0;
			translate: 0 4px;
		}
		30% {
			opacity: 1;
		}
		100% {
			opacity: 0;
			translate: 8px -14px;
		}
	}

	.words {
		position: relative;
		height: calc(3 * 2.4em);
		overflow: hidden;
		margin-top: 0.6rem;
		cursor: text;
		line-height: 2.4em;
	}
	.inner {
		position: relative;
		display: flex;
		flex-wrap: wrap;
		column-gap: 0.62em;
		transition: transform 0.18s cubic-bezier(0.2, 0.7, 0.2, 1), filter 0.25s, opacity 0.25s;
	}
	.words.blurred .inner {
		filter: blur(3px);
		opacity: 0.55;
	}
	.w {
		display: inline-block;
		height: 2.4em;
		white-space: nowrap;
	}
	.c {
		color: var(--text-faint);
		opacity: 0.7;
		transition: color 0.08s;
	}
	.c.ok {
		color: var(--text);
		opacity: 1;
	}
	.c.bad {
		color: var(--sec);
		opacity: 1;
	}
	.c.extra {
		color: var(--sec);
		opacity: 0.6;
	}
	.w.err {
		text-decoration: underline wavy rgba(255, 107, 107, 0.6);
		text-underline-offset: 0.35em;
		text-decoration-thickness: 1px;
	}
	.caret-bar,
	.ghost {
		position: absolute;
		left: 0;
		top: 0.5em;
		width: 2px;
		height: 1.4em;
		pointer-events: none;
	}
	.caret-bar {
		background: var(--green);
		border-radius: 1px;
		transition: transform 0.09s ease-out;
	}
	.caret-bar.idle {
		animation: blink 1.05s steps(1) infinite;
	}
	@keyframes blink {
		50% {
			opacity: 0;
		}
	}
	.ghost {
		background: rgba(var(--green-rgb), 0.35);
		transition: transform 0.11s linear;
	}
	.ghost i {
		position: absolute;
		top: -1.1em;
		left: -0.4em;
		font: normal 0.5em/1 var(--mono);
		color: rgba(var(--green-rgb), 0.8);
	}
	.sink {
		position: absolute;
		left: 0;
		top: 0;
		width: 1px;
		height: 1px;
		opacity: 0;
		font-size: 16px; /* stops iOS zooming in on focus */
		border: 0;
		padding: 0;
		caret-color: transparent;
	}
	.cue {
		position: absolute;
		inset: 0;
		display: grid;
		place-items: center;
		margin: 0;
		font-size: var(--fs-label);
		color: var(--text);
		letter-spacing: 0.05em;
		pointer-events: none;
	}
	.show-touch {
		display: none;
	}
	@media (hover: none) {
		.show-touch {
			display: inline;
		}
		.hide-touch {
			display: none;
		}
	}

	.result {
		display: grid;
		grid-template-columns: auto 1fr;
		align-items: center;
		gap: 0.5rem 2rem;
		margin-top: 0.6rem;
		min-height: calc(3 * 2.4em);
		animation: pop 0.4s cubic-bezier(0.2, 0.8, 0.2, 1);
	}
	@keyframes pop {
		from {
			opacity: 0;
			transform: translateY(6px);
		}
	}
	.big {
		display: flex;
		align-items: baseline;
		gap: 0.4rem;
		grid-row: span 2;
	}
	.num {
		font-family: var(--font-heading);
		font-size: clamp(3rem, 9vw, 4.5rem);
		font-weight: 600;
		line-height: 1;
		color: var(--green);
	}
	.unit {
		font-size: var(--fs-label);
		color: var(--text-faint);
	}
	.result dl {
		display: flex;
		gap: 1.5rem;
		margin: 0;
		font-size: var(--fs-label);
	}
	.result dt {
		color: var(--text-faint);
	}
	.result dd {
		margin: 0.2rem 0 0;
		font-size: var(--fs-lead);
		color: var(--text);
	}
	.verdict {
		margin: 0;
		font-size: var(--fs-body);
		color: var(--text-dim);
		max-width: 52ch;
	}
	.acts {
		grid-column: 1 / -1;
		display: flex;
		gap: 0.75rem;
		flex-wrap: wrap;
	}
	.again,
	.claim {
		font-size: var(--fs-label);
		border: 1px solid var(--line);
		background: none;
		color: var(--text);
		padding: 0.55rem 0.9rem;
		cursor: pointer;
		text-decoration: none;
		transition: border-color 0.15s, color 0.15s;
	}
	.again:hover,
	.claim:hover {
		border-color: var(--green);
		color: var(--green);
	}
	.claim {
		border-color: var(--green);
		color: var(--green);
	}
	kbd {
		font: inherit;
		opacity: 0.6;
		margin-left: 0.4rem;
	}

	.board {
		margin: 1.5rem 0 0;
	}
	canvas {
		display: block;
		width: 100%;
		aspect-ratio: 2.7 / 1;
		opacity: 0;
		transform: translateY(10px);
		transition: opacity 0.6s ease, transform 0.8s cubic-bezier(0.2, 0.8, 0.2, 1);
	}
	canvas.ready {
		opacity: 1;
		transform: none;
	}
	figcaption,
	.nogl {
		margin: 0.4rem 0 0;
		font-size: var(--fs-tag);
		color: var(--text-faint);
		text-align: center;
	}

	@media (max-width: 600px) {
		.arena {
			padding: 0.75rem 0.85rem 1rem;
			font-size: 1.05rem;
		}
		.result {
			grid-template-columns: 1fr;
		}
		.big {
			grid-row: auto;
		}
		canvas {
			aspect-ratio: 2.1 / 1;
		}
		.board {
			margin-top: 0.75rem;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.inner,
		.caret-bar,
		.ghost,
		canvas {
			transition: none;
		}
		.zz {
			animation: none;
		}
	}
</style>
