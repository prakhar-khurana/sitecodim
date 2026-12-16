<script lang="ts">
	import { typeIn } from './typein';
	import { reveal } from './reveal';
	import { onMount, tick } from 'svelte';
	import ClimbWall from './ClimbWall.svelte';

	type Role = {
		period: string;
		company: string;
		/** short name for the label beside the hold */
		label: string;
		/** one line: the most impactful work, shown when the climber reaches the hold */
		highlight: string;
		org?: string;
		role: string;
		location?: string;
		bullets: string[];
		tags?: string[];
	};

	const experiences: Role[] = [
		{
			period: 'Jan 2026 — present',
			company: 'Impact Analytics',
			label: 'Impact Analytics',
			highlight: 'Automated 15+ production data pipelines (2 TB/day) for 10+ retail clients, with alerting that cut incident detection from 2 hours to under 5 minutes.',
			role: 'Software Engineer',
			location: 'Bengaluru, India',
			bullets: [
				'Automated ingestion and validation for 15+ production pipelines serving 10+ enterprise retail clients (2,000 GB/day); event-driven GChat alerts cut incident detection from 2 hours to under 5 minutes.',
				'Architected memory and governance for a retail AI chatbot using GraphDB for entity relationship modelling, and optimised the LLM context window to cut prompt overhead while keeping multi-turn coherence.',
				'Shipped backend features on a multi-tenant retail planning platform: corrected statistical calculation logic, patched Rust-based Excel writers, and managed Liquibase schemas and tenant configs.',
				'Built and benchmarked a skill across 48 controlled runs: ~50% fewer output tokens, ~45% lower cost, 42% faster responses and 90% key-point retention, deployed as a SessionStart hook.'
			],
			tags: ['Python', 'FastAPI', 'PostgreSQL', 'BigQuery', 'Snowflake', 'GraphDB', 'Rust']
		},
		{
			period: 'Aug — Dec 2025',
			company: 'Siemens',
			label: 'Siemens',
			highlight: 'Brought post-quantum key exchange (ML-KEM) to the IEC 60870-5-104 SCADA protocol, and built a Rust analyser for secure PLC code.',
			role: 'Research Intern',
			location: 'Bengaluru, India',
			bullets: [
				'Engineered post-quantum key exchange for SCADA systems, integrating Kyber (ML-KEM) into the IEC 60870-5-104 industrial protocol in C using liboqs, adding 400 ms handshake overhead against the classical baseline.',
				'Built a Rust static analysis compiler enforcing the top 20 PLC secure coding practices across OT codebases.'
			],
			tags: ['C', 'liboqs', 'ML-KEM', 'IEC 60870-5-104', 'Rust']
		},
		{
			period: 'May — Jul 2025',
			company: 'Indian Army',
			label: 'Indian Army',
			highlight: 'Automated surface and dark web OSINT pipelines, halving intelligence retrieval time across 10+ analyst workflows.',
			org: 'Ministry of Defence',
			role: 'Cybersecurity Intern',
			location: 'Delhi, India',
			bullets: [
				'Automated surface and dark web OSINT pipelines in Python and Bash, cutting intelligence retrieval time by 50% across 10+ analyst workflows.',
				'Conducted large-scale threat classification and open-source intelligence analysis supporting national security investigations.'
			],
			tags: ['Python', 'Bash', 'OSINT']
		},
		{
			period: 'Jun — Jul 2024',
			company: 'Gurugram Police',
			label: 'GPCSSI',
			highlight: 'Disrupted scam sites impersonating government portals, and led the team that built the official GPCSSI website.',
			org: 'Cyber Security Summer Internship (GPCSSI)',
			role: 'Cybersecurity Intern',
			location: 'Gurugram, India',
			bullets: [
				'Investigated fraudulent mirror websites impersonating government portals and ran controlled countermeasures (DoS/HTTP floods) to disrupt the scam operations.',
				'Designed a CLI security tool in Python for static file analysis that detects hidden malicious payloads.',
				'Led a team of 5+ developers to build the official GPCSSI website, following OWASP secure coding practices.'
			],
			tags: ['Python', 'Threat investigation', 'OWASP']
		},
		{
			period: 'Jul — Aug 2023',
			company: 'WebMobril Technologies',
			label: 'WebMobril',
			highlight: 'Built a CRM with secure Node.js APIs and a React frontend: 20% more data throughput and 30% faster loads.',
			role: 'Full Stack Developer Intern',
			location: 'Noida, India',
			bullets: [
				'Developed a scalable CRM system, improving data throughput by 20% with secure data handling.',
				'Engineered secure backend APIs in Node.js/Express and migrated the frontend to React.js, improving load times by 30%.'
			],
			tags: ['Node.js', 'Express', 'React.js']
		}
	];

	// The boulder starts at the first internship and tops out at the current role.
	const route = [...experiences].reverse();
	const n = route.length;
	// reverse-chronological role buttons for phones: the latest role first, one tap to any role
	// short names so all five fit one row at 390px; the wall and cards keep the full ones
	const short: Record<string, string> = { 'Impact Analytics': 'Impact', 'Indian Army': 'Army' };
	const switcher = experiences.map((e, k) => ({ label: short[e.label] ?? e.label, full: e.label, i: n - 1 - k }));

	let track: HTMLElement;
	let stage: HTMLElement;
	let progress = $state(0);
	let active = $state(0); // set by the wall when a hand closes on a role's hold
	let expanded = $state<number | null>(null); // a role's full details, opened by a tap
	let cards: HTMLElement;
	let switcherEl: HTMLElement;
	// if the row ever overflows (very narrow phones), keep the active pill in view
	$effect(() => {
		void active;
		const on = switcherEl?.querySelector<HTMLElement>('.pill.on');
		if (!on || switcherEl.scrollWidth <= switcherEl.clientWidth) return;
		switcherEl.scrollTo({ left: on.offsetLeft - (switcherEl.clientWidth - on.offsetWidth) / 2, behavior: 'smooth' });
	});
	// a new role, or opening/closing one, starts the card panel back at its top
	$effect(() => {
		void active;
		void expanded;
		cards?.scrollTo({ top: 0 });
	});
	let openOnArrival: number | null = null;
	let jumping = $state(false);

	let jumpTarget: number | null = null;
	function reach(i: number) {
		// on a jump the card already shows the destination: holds passed on the way don't flash theirs
		if (jumpTarget !== null) {
			if (i !== jumpTarget) return;
			jumpTarget = null;
			jumping = false;
			clearTimeout(lockT);
			lockT = setTimeout(unlock, 140);
		}
		active = i;
		if (stepTarget === i) {
			clearTimeout(lockT);
			lockT = setTimeout(unlock, 140); // a beat on the hold before the next swipe counts
		}
		if (openOnArrival === i) {
			expanded = i;
			openOnArrival = null;
			jumping = false;
		} else if (expanded !== i) expanded = null;
	}

	// Scroll through the track drives the climb. Each role gets a stretch of scroll; the climber
	// rests on its hold for the first part of that stretch, then climbs on during the rest.
	const TAIL = 0.6; // extra stretch to read the last role before the section scrolls away
	let steering = false; // a step is in flight: the wall already has its target, ignore the scroll
	function measure() {
		if (steering) return;
		const scrollable = track.offsetHeight - stage.offsetHeight;
		const p = Math.max(0, Math.min(1, (parseFloat(getComputedStyle(stage).top) - track.getBoundingClientRect().top) / scrollable));
		const raw = p * (n - 1 + TAIL);
		// the climber rounds to the nearest role, so it never parks between two holds
		progress = Math.min(n - 1, raw);
		// a fling that started outside the wall must not carry the climber past a boulder:
		// catch it at the next one (touch devices only, and never while a finger is down)
		if (coarse && !locked && !touching && inSpan()) {
			const idx = Math.round(progress);
			if (Math.abs(idx - active) > 1) window.scrollTo({ top: roleY(active + Math.sign(idx - active)), behavior: 'instant' });
		}
	}

	// tapping a role's hold, label or card: the current role opens or closes its details;
	// another role is jumped to directly (and, from the wall, opens on arrival)
	function pick(i: number, openIt = true) {
		if (i === active) {
			toggleDetails(i);
			return;
		}
		openOnArrival = openIt ? i : null;
		jumpTo(i);
	}
	// On phones an opened role is a sheet over the wall. It rises out of the card itself: the
	// heading starts exactly where it was and glides to the top while the bullets unfold, and on
	// close it sinks back into place before the card folds up, so nothing ever jumps.
	let sheetShift = 0;
	let sheetAnim: Animation | null = null;
	let fadeAnim: Animation | null = null;
	async function toggleDetails(i: number) {
		const opening = expanded !== i;
		const sheet = matchMedia('(max-width: 760px)').matches && !matchMedia('(prefers-reduced-motion: reduce)').matches;
		if (!sheet || !cards?.animate) {
			expanded = opening ? i : null;
			return;
		}
		sheetAnim?.cancel();
		fadeAnim?.cancel();
		const headTop = () => cards.querySelector('.role.shown')?.getBoundingClientRect().top ?? 0;
		if (opening) {
			const before = headTop();
			expanded = i;
			await tick();
			sheetShift = Math.max(0, before - headTop());
			sheetAnim = cards.animate([{ transform: `translateY(${sheetShift}px)` }, { transform: 'none' }], {
				duration: 480,
				easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)'
			});
		} else {
			const inner = cards.querySelector<HTMLElement>('.role.shown .details-inner');
			fadeAnim = inner?.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 180, easing: 'ease-out', fill: 'forwards' }) ?? null;
			cards.scrollTo({ top: 0, behavior: 'smooth' });
			sheetAnim = cards.animate([{ transform: 'none' }, { transform: `translateY(${sheetShift}px)` }], {
				duration: 340,
				easing: 'cubic-bezier(0.4, 0, 0.2, 1)',
				fill: 'forwards'
			});
			const anim = sheetAnim;
			await anim.finished.catch(() => {});
			if (sheetAnim !== anim) return; // reopened mid-close
			expanded = null;
			await tick();
			anim.cancel();
			fadeAnim?.cancel();
		}
	}

	// Straight to a role, however far: the card and pill switch now, the page glides there, and the
	// climber scrambles up (or down) the route at speed without stopping at the holds in between.
	function jumpTo(i: number) {
		clearTimeout(lockT);
		locked = true;
		steering = true;
		stepTarget = i;
		jumpTarget = i;
		jumping = true;
		active = i;
		if (expanded !== null && openOnArrival !== i) expanded = null;
		progress = i;
		lockT = setTimeout(() => {
			jumpTarget = null;
			jumping = false;
			unlock();
		}, 3000);
		scrollToY(roleY(i), 420, () => {
			steering = false;
			measure();
		});
	}

	// the page scroll position at which role i is resting
	function roleY(i: number) {
		const scrollable = track.offsetHeight - stage.offsetHeight;
		const stickyTop = parseFloat(getComputedStyle(stage).top);
		const trackTop = track.getBoundingClientRect().top + window.scrollY;
		// land a little into the role's resting stretch
		const p = (i + 0.15) / (n - 1 + TAIL);
		return trackTop - stickyTop + p * scrollable + 1;
	}
	// the span of page scroll over which the stage is pinned
	function pinSpan() {
		const scrollable = track.offsetHeight - stage.offsetHeight;
		const stickyTop = parseFloat(getComputedStyle(stage).top);
		const start = track.getBoundingClientRect().top + window.scrollY - stickyTop;
		return { start, end: start + scrollable };
	}

	// ---- one swipe, one boulder. While the wall is pinned, a wheel flick, a swipe or a key press moves
	// the climber exactly one role (whatever the device or how hard the flick), then ignores the
	// rest of that gesture. Past the last role it carries on to the next section.
	let locked = false;
	let touching = false;
	const coarse = typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches;
	let stepTarget: number | null = null;
	let lockT: ReturnType<typeof setTimeout> | undefined;
	let tweenRaf = 0;
	function unlock() {
		locked = false;
		stepTarget = null;
	}
	function scrollToY(top: number, ms = 450, done?: () => void) {
		cancelAnimationFrame(tweenRaf);
		const from = window.scrollY, d = top - from;
		if (Math.abs(d) < 2) return done?.();
		const t0 = performance.now();
		const ease = (t: number) => 1 - Math.pow(1 - t, 3); // moves on the first frame, settles softly
		const f = (now: number) => {
			const t = Math.min(1, (now - t0) / ms);
			window.scrollTo({ top: from + d * ease(t), behavior: 'instant' });
			if (t < 1) tweenRaf = requestAnimationFrame(f);
			else done?.();
		};
		tweenRaf = requestAnimationFrame(f);
	}
	function step(d: 1 | -1) {
		if (locked) return;
		const t = active + d;
		locked = true;
		clearTimeout(lockT);
		if (t >= 0 && t <= n - 1) {
			stepTarget = t;
			lockT = setTimeout(unlock, 2400); // safety: never stay locked
			// the climber sets off on this frame; the page scroll follows underneath
			progress = t;
			steering = true;
			scrollToY(roleY(t), 450, () => {
				steering = false;
				measure();
			});
		} else {
			// off either end: leave the wall and let the page carry on
			const { start, end } = pinSpan();
			lockT = setTimeout(unlock, 800);
			scrollToY(d > 0 ? end + 4 : start - 4, 420);
		}
	}
	function inSpan(y = window.scrollY) {
		const { start, end } = pinSpan();
		return y >= start - 1 && y <= end + 1;
	}
	// an opened role can be taller than the panel, and then it scrolls by itself
	function overCard(target: EventTarget | null) {
		const el = (target as HTMLElement | null)?.closest?.('.cards') as HTMLElement | null;
		return !!el && el.scrollHeight > el.clientHeight + 2;
	}

	onMount(() => {
		let raf = 0;
		const onScroll = () => {
			cancelAnimationFrame(raf);
			raf = requestAnimationFrame(measure);
		};
		measure();

		let lastWheel = 0;
		let lastAbs = 0;
		let lastDir = 0;
		let lastStep = 0;
		let armed = true;
		const onWheel = (e: WheelEvent) => {
			if (e.ctrlKey || Math.abs(e.deltaY) < Math.abs(e.deltaX) || !inSpan() || overCard(e.target)) return;
			e.preventDefault();
			const now = performance.now();
			const a = Math.abs(e.deltaY);
			// A new push starts after a pause (a mouse wheel), or when the deltas jump up again on top of
			// a fading stream (a trackpad: its inertia never pauses, so a second swipe lands mid-stream).
			// A swipe's own run-up also rises, so a rise only counts a while after the last step.
			const pause = now - lastWheel > 140;
			const surge = a > 8 && a > lastAbs * 1.6 && now - lastStep > 350;
			if (pause || surge || Math.sign(e.deltaY) !== lastDir) armed = true;
			lastWheel = now;
			lastAbs = a;
			lastDir = Math.sign(e.deltaY);
			// stays armed through a lock, so a swipe made while the climber is still moving isn't lost
			if (armed && a > 2 && !locked) {
				armed = false;
				lastStep = now;
				step(e.deltaY > 0 ? 1 : -1);
			}
		};
		let tStart = 0, tY = 0, tActive = false, tDone = false;
		const onTouchStart = (e: TouchEvent) => {
			touching = true;
			tActive = e.touches.length === 1 && inSpan() && !overCard(e.target);
			tDone = false;
			tY = tStart = e.touches[0].clientY;
		};
		const onTouchMove = (e: TouchEvent) => {
			if (!tActive) return;
			e.preventDefault();
			tY = e.touches[0].clientY;
			if (!tDone && Math.abs(tY - tStart) > 26) {
				tDone = true;
				step(tStart - tY > 0 ? 1 : -1);
			}
		};
		const onTouchEnd = () => {
			tActive = false;
			touching = false;
		};
		const onKey = (e: KeyboardEvent) => {
			if (e.altKey || e.ctrlKey || e.metaKey || !inSpan()) return;
			const el = e.target as HTMLElement;
			if (el?.closest?.('input, textarea, select, button, a, [contenteditable]')) return;
			const down = e.key === 'ArrowDown' || e.key === 'PageDown' || (e.key === ' ' && !e.shiftKey);
			const up = e.key === 'ArrowUp' || e.key === 'PageUp' || (e.key === ' ' && e.shiftKey);
			if (!down && !up) return;
			e.preventDefault();
			step(down ? 1 : -1);
		};
		window.addEventListener('wheel', onWheel, { passive: false });
		window.addEventListener('touchstart', onTouchStart, { passive: true });
		window.addEventListener('touchmove', onTouchMove, { passive: false });
		window.addEventListener('touchend', onTouchEnd, { passive: true });
		window.addEventListener('touchcancel', onTouchEnd, { passive: true });
		window.addEventListener('keydown', onKey);
		window.addEventListener('scroll', onScroll, { passive: true });
		window.addEventListener('resize', onScroll);
		return () => {
			cancelAnimationFrame(raf);
			window.removeEventListener('scroll', onScroll);
			window.removeEventListener('resize', onScroll);
			window.removeEventListener('wheel', onWheel);
			window.removeEventListener('touchstart', onTouchStart);
			window.removeEventListener('touchmove', onTouchMove);
			window.removeEventListener('touchend', onTouchEnd);
			window.removeEventListener('touchcancel', onTouchEnd);
			window.removeEventListener('keydown', onKey);
			cancelAnimationFrame(tweenRaf);
			clearTimeout(lockT);
		};
	});

	const education = [
		{
			period: '2022 — 2026',
			school: 'Manipal Institute of Technology Bengaluru',
			degree: 'B.Tech, Computer Science and Engineering'
		},
		{
			period: '2018 — 2022',
			school: 'Delhi Public School, Vasant Kunj',
			degree: ''
		}
	];
</script>

<section id="experience" class="section container" aria-labelledby="experience-title">
	<h2 id="experience-title" class="section-marker" use:typeIn>// experience</h2>

	<!-- Screen readers and search engines get every role as a plain list. -->
	<ol class="sr-only">
		{#each experiences as exp}
			<li>
				<h3>{exp.company}{#if exp.org}, {exp.org}{/if}</h3>
				<p>{exp.role}, {exp.period}{#if exp.location}, {exp.location}{/if}</p>
				<ul>
					{#each exp.bullets as bullet}<li>{bullet}</li>{/each}
				</ul>
			</li>
		{/each}
	</ol>

	<div class="track" bind:this={track} style="--n: {n}">
		<div class="stage" bind:this={stage}>
			<div class="switcher" role="group" aria-label="Jump to a role" bind:this={switcherEl}>
				{#each switcher as s}
					<button class="pill mono" class:on={s.i === active} aria-pressed={s.i === active} aria-label={s.full} onclick={() => s.i !== active && pick(s.i, false)}>{s.label}</button>
				{/each}
			</div>
			<div class="wallbox" aria-hidden="true">
				<ClimbWall count={n} labels={route.map((r) => r.label)} {progress} quick={jumping} onreach={reach} onpick={pick} />
			</div>

			<div class="cards" class:expanded={expanded === active} bind:this={cards}>
				{#each route as exp, i}
					{@const open = expanded === i}
					<article class="role" class:shown={i === active} class:open inert={i !== active}>
						<p class="period mono">{exp.period}</p>
						<h3>{exp.company}{#if exp.org}<span class="sr">,</span> <span class="org">{exp.org}</span>{/if}</h3>
						<p class="meta">
							{exp.role}{#if exp.location}<span class="sr">,</span> <span class="loc">{exp.location}</span>{/if}
						</p>
						<p class="highlight">{exp.highlight}</p>
						{#if exp.tags?.length && !open}
							<ul class="tags peek" aria-hidden="true">
								{#each exp.tags.slice(0, 4) as tag}<li class="tag">{tag}</li>{/each}
							</ul>
						{/if}
						<button class="more mono" aria-expanded={open} onclick={() => pick(i)}>
							<span class="plus"></span>{open ? 'less' : 'details'}
						</button>
						<div class="details">
							<div class="details-inner">
								<ul class="bullets">
									{#each exp.bullets as bullet, j}
										<li style="--d: {j * 60}ms">{bullet}</li>
									{/each}
								</ul>
								{#if exp.tags?.length}
									<ul class="tags">
										{#each exp.tags as tag}
											<li class="tag">{tag}</li>
										{/each}
									</ul>
								{/if}
							</div>
						</div>
					</article>
				{/each}
			</div>
		</div>
	</div>

	<h2 id="education-title" class="section-marker education-marker" use:typeIn>// education</h2>
	<ul class="edu" use:reveal>
		{#each education as ed (ed.school)}
			<li class="item">
				<p class="period mono">{ed.period}</p>
				<div>
					<h3>{ed.school}</h3>
					{#if ed.degree}<p class="meta">{ed.degree}</p>{/if}
				</div>
			</li>
		{/each}
	</ul>
</section>

<style>
	/* Scroll room for the climb (about two wheel flicks per role); the stage stays pinned while
	   the track scrolls past. */
	.track {
		position: relative;
		height: calc(100svh + (var(--n) - 0.4) * 22svh);
	}
	.stage {
		position: sticky;
		top: 4.5rem;
		height: calc(100svh - 6rem);
		min-height: 460px;
		max-height: 820px;
		border: 1px solid var(--line-soft);
		border-radius: 10px;
		background:
			radial-gradient(90% 70% at 26% 40%, rgba(var(--tint-rgb), 0.03), transparent 70%),
			var(--surface);
		overflow: hidden;
	}

	.wallbox {
		position: absolute;
		inset: 0;
	}

	/* The role card: revealed when the climber's hand closes on that role's hold. */
	/* The text panel takes whatever height the wall has. Its padding scales with the viewport, a
	   short role sits centred, and a tall one (an opened role on a short or wide screen) starts at
	   the top and scrolls inside the panel, faded at the edges, instead of being cut off. */
	.cards {
		--pad-y: clamp(1.25rem, 5vh, 2.75rem);
		position: absolute;
		top: 0;
		bottom: 0;
		left: 50%;
		right: 0;
		display: grid;
		/* one row, at least as tall as the panel; it grows with the content */
		grid-template-rows: minmax(min-content, 1fr);
		padding: var(--pad-y) clamp(1.25rem, 3vw, 2.75rem) var(--pad-y) 1rem;
		overflow-y: auto;
		overscroll-behavior-y: auto; /* at either end the wheel carries on to the page (and the climb) */
		scrollbar-width: thin;
		scrollbar-color: var(--line) transparent;
		-webkit-mask-image: linear-gradient(to bottom, transparent, #000 var(--pad-y), #000 calc(100% - var(--pad-y)), transparent);
		mask-image: linear-gradient(to bottom, transparent, #000 var(--pad-y), #000 calc(100% - var(--pad-y)), transparent);
		pointer-events: none;
	}
	.cards.expanded {
		pointer-events: auto; /* so the panel itself can be scrolled */
	}
	.role {
		grid-area: 1 / 1;
		/* auto margins centre it, and fall to zero (top-aligned) once it is taller than the panel */
		margin-block: auto;
		min-width: 0;
		visibility: hidden;
		opacity: 0;
		transition: opacity 0.25s ease, visibility 0s linear 0.25s;
	}
	.role.shown {
		visibility: visible;
		opacity: 1;
		pointer-events: auto;
		transition: opacity 0.3s ease 0.05s;
	}
	.role:not(.shown) > :not(.details) {
		opacity: 0;
		transform: translateY(8px);
		transition: opacity 0.2s ease, transform 0.2s ease;
	}
	.role.shown > :not(.details) {
		animation: rise 0.5s cubic-bezier(0.2, 0.7, 0.2, 1) var(--d, 0ms) both;
	}
	.role.shown .meta {
		--d: 60ms;
	}
	.role.shown .highlight {
		--d: 120ms;
	}
	.role.shown .more {
		--d: 200ms;
	}
	.highlight {
		font-size: var(--fs-body);
		line-height: 1.6;
		color: var(--text-dim);
		margin: 0.9rem 0 0;
		max-width: 46ch;
		max-height: 12em;
		overflow: hidden;
		transition: max-height 0.35s cubic-bezier(0.3, 0.7, 0.2, 1), margin-top 0.35s ease, visibility 0s;
	}
	/* opened: the one-line summary folds away and the full details take its place
	   (period, company, role and location stay) */
	.role.open .highlight {
		max-height: 0;
		margin-top: 0;
		visibility: hidden;
		transition: max-height 0.35s cubic-bezier(0.3, 0.7, 0.2, 1), margin-top 0.35s ease, visibility 0s linear 0.35s;
	}
	.more {
		all: unset;
		display: inline-flex;
		align-items: center;
		gap: 0.45rem;
		margin-top: 0.9rem;
		position: relative;
		font-size: var(--fs-label);
		color: var(--text-faint);
		cursor: pointer;
		transition: color 0.2s ease;
	}
	.role.open .more {
		color: var(--green);
	}
	@media (hover: hover) {
		.more:hover {
			color: var(--green);
		}
	}
	/* a big invisible tap area, while the focus ring hugs the text */
	.more::after {
		content: '';
		position: absolute;
		inset: -0.8rem -0.6rem;
	}
	.more:focus-visible {
		outline: 1px solid var(--text);
		outline-offset: 4px;
	}
	.tags.peek {
		margin-top: 0.7rem;
	}
	.switcher {
		display: none;
	}
	.pill {
		flex: none;
		font-size: var(--fs-label);
		color: var(--text-muted);
		background: none;
		border: 1px solid var(--line);
		border-radius: 999px;
		padding: 0.5rem 0.8rem;
		cursor: pointer;
		white-space: nowrap;
		transition: color 0.2s ease, border-color 0.2s ease, background 0.2s ease;
	}
	.pill.on {
		color: var(--hl-text);
		border-color: var(--hl-stroke);
		background: var(--hl-wash);
	}
	.plus {
		position: relative;
		width: 8px;
		height: 8px;
	}
	.plus::before,
	.plus::after {
		content: '';
		position: absolute;
		left: 0;
		top: 3.5px;
		width: 8px;
		height: 1px;
		background: currentColor;
		transition: transform 0.3s ease;
	}
	.plus::after {
		transform: rotate(90deg);
	}
	.role.open .plus::after {
		transform: none;
	}
	/* the full role, only after a tap: grid rows 0fr -> 1fr */
	.details {
		display: grid;
		grid-template-rows: 0fr;
		opacity: 0;
		transition: grid-template-rows 0.4s cubic-bezier(0.3, 0.7, 0.2, 1), opacity 0.3s ease;
	}
	.role.open .details {
		grid-template-rows: 1fr;
		opacity: 1;
	}
	.details-inner {
		overflow: hidden;
		min-height: 0;
	}
	.details .bullets li {
		opacity: 0;
		transform: translateY(6px);
		transition: opacity 0.35s ease, transform 0.35s ease;
	}
	.role.open .details .bullets li {
		opacity: 1;
		transform: none;
		transition-delay: calc(80ms + var(--d));
	}
	@keyframes rise {
		to {
			opacity: 1;
			transform: none;
		}
	}

	.period {
		font-size: var(--fs-label);
		color: var(--green);
		margin: 0 0 0.6rem;
	}
	.edu {
		list-style: none;
		margin: 0;
		padding: 0;
		display: flex;
		flex-direction: column;
		gap: 1.1rem;
	}
	.item {
		display: grid;
		grid-template-columns: 8.5rem 1fr;
		gap: 0.2rem 1.5rem;
	}
	.item .period {
		color: var(--text-faint);
		white-space: nowrap;
		margin: 0;
		padding-top: 0.2rem;
	}
	h3 {
		color: var(--text);
		margin: 0 0 0.25rem;
	}
	/* the organisation and the location each get their own line */
	.org {
		display: block;
		font-weight: 400;
		color: var(--text);
	}
	.loc {
		display: block;
	}
	.sr {
		position: absolute;
		width: 1px;
		height: 1px;
		overflow: hidden;
		clip-path: inset(50%);
		white-space: nowrap;
	}
	.meta {
		font-size: var(--fs-meta);
		color: var(--text-muted);
		margin: 0;
	}
	.bullets {
		list-style: disc;
		margin: 0.9rem 0 0;
		padding-left: 1.1rem;
		display: flex;
		flex-direction: column;
		gap: 0.4rem;
	}
	.bullets li {
		font-size: var(--fs-body);
		line-height: 1.6;
		color: var(--text-dim);
	}
	.bullets li::marker {
		color: var(--ghost);
	}
	.tags {
		display: flex;
		flex-wrap: wrap;
		gap: 0.35rem;
		list-style: none;
		margin: 1rem 0 0;
		padding: 0;
	}
	.education-marker {
		margin: 4rem 0 1rem;
	}

	@media (max-width: 760px) {
		.stage {
			height: calc(100svh - 5.5rem);
			max-height: none;
		}
		/* phones: the wall above, the role below. The role panel is exactly as tall as its text and
		   the wall takes all the rest, so a short role leaves no gap; an opened role grows the panel,
		   the wall gives way down to a strip, and past that the panel scrolls. */
		.stage {
			display: flex;
			flex-direction: column;
		}
		.track {
			height: calc(100svh + (var(--n) - 0.4) * 30svh);
		}
		.switcher {
			display: flex;
			gap: 0.3rem;
			flex: none;
			overflow-x: auto;
			padding: 0.6rem 0.7rem;
			scrollbar-width: none;
			-webkit-mask-image: linear-gradient(to right, transparent, #000 0.9rem, #000 calc(100% - 0.9rem), transparent);
			mask-image: linear-gradient(to right, transparent, #000 0.9rem, #000 calc(100% - 0.9rem), transparent);
			border-bottom: 1px solid var(--line-soft);
		}
		/* an opened role becomes a sheet over the wall: the whole stage to read in, not a slot */
		.switcher {
			position: relative;
			z-index: 4;
			background: var(--surface);
		}
		.cards.expanded {
			position: absolute;
			inset: 0;
			z-index: 3;
			padding: 3.9rem 1.25rem 2.5rem;
			-webkit-mask-image: linear-gradient(to bottom, #000 calc(100% - 2rem), transparent);
			mask-image: linear-gradient(to bottom, #000 calc(100% - 2rem), transparent);
		}
		.cards.expanded .role .bullets li {
			font-size: 0.84rem;
			line-height: 1.6;
		}
		/* back in the slot under the wall, a role folds instantly (the sheet has already sunk back),
		   so the wall never resizes mid-transition */
		.cards:not(.expanded) .highlight,
		.cards:not(.expanded) .details,
		.cards:not(.expanded) .details .bullets li {
			transition: none;
		}
		.cards.expanded {
			will-change: transform;
		}
		.switcher::-webkit-scrollbar {
			display: none;
		}
		.switcher .pill {
			flex: 1 1 auto;
			padding: 0.5rem 0.3rem;
			font-size: 0.68rem;
			text-align: center;
		}
		/* the wall takes whatever the card leaves, so there is never a blank gap */
		.wallbox {
			position: relative;
			inset: auto;
			flex: 1 1 auto;
			min-height: 9.5rem;
		}
		.cards {
			position: relative;
			inset: auto;
			flex: 0 1 auto;
			min-height: 0;
			grid-template-rows: auto;
			align-items: start;
			pointer-events: auto;
			padding: 0.5rem 1.1rem 1.5rem;
			background: var(--surface);
			overflow-y: auto;
			-webkit-mask-image: linear-gradient(to bottom, #000 calc(100% - 1.25rem), transparent);
			mask-image: linear-gradient(to bottom, #000 calc(100% - 1.25rem), transparent);
		}
		.role {
			margin-block: 0;
		}
		/* on phones the card area below the wall is already solid */
		.role .bullets {
			margin-top: 0.7rem;
		}
		.role .bullets li {
			font-size: 0.78rem;
			line-height: 1.5;
		}
		.role .tags {
			margin-top: 0.8rem;
		}
		.role h3 {
			font-size: 0.95rem;
		}
		.highlight {
			font-size: 0.84rem;
			margin-top: 0.6rem;
		}
	}
	@media (max-width: 600px) {
		.item {
			grid-template-columns: 1fr;
		}
	}
</style>
