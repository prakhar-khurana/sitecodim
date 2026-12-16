<script lang="ts">
	import { onMount } from 'svelte';
	import { music, preview, listening, startMusic, togglePreview, lookupPreview, type Track } from './music';
	import { BACKSPIN_FLAG_X, unxor } from './ctf';

	let art = $state<string | null>(null);
	let recordEl = $state<HTMLDivElement>();

	// Manual rotation from dragging (deg). The idle spin is a CSS animation on an inner layer.
	let angle = $state(0);
	let dragging = $state(false);
	let revealed = $state(false);
	let secret = $state('');

	const live = $derived($music.status === 'live');
	const spinning = $derived($listening && !dragging);
	const track = $derived<Track | null>($music.track);

	// Entrance: the record starts tucked inside the sleeve and slides out once after load.
	let entered = $state(false);

	onMount(() => {
		startMusic();
		const t = setTimeout(() => (entered = true), 900);
		return () => clearTimeout(t);
	});

	// Cover art: Spotify gives it; for the fallback track borrow it from the iTunes lookup.
	$effect(() => {
		const t = track;
		if (!t) return;
		if (t.art) {
			art = t.art;
			// warm the preview now: iOS rejects play() if a network fetch eats the tap's gesture
			lookupPreview(t).catch(() => {});
			return;
		}
		art = null;
		lookupPreview(t)
			.then((r) => {
				if (track === t) art = r.art;
			})
			.catch(() => {});
	});

	// ---- scratching / backspin easter egg ------------------------------------------------
	// Counter-clockwise turns accumulate; two full ones (4π) reveal the backmasked message.
	const REVEAL_AT = -4 * Math.PI;
	let lastA = 0;
	let reverse = 0;
	let travelled = 0;
	let hideTimer: ReturnType<typeof setTimeout> | undefined;

	function pointerAngle(e: PointerEvent) {
		const r = recordEl!.getBoundingClientRect();
		return Math.atan2(e.clientY - (r.top + r.height / 2), e.clientX - (r.left + r.width / 2));
	}

	function turn(d: number) {
		angle += (d * 180) / Math.PI;
		// Screen y points down, so a negative delta is counter-clockwise.
		reverse = d < 0 ? reverse + d : Math.min(0, reverse + d * 0.5);
		if (reverse <= REVEAL_AT) {
			reverse = 0;
			reveal();
		}
	}

	function reveal() {
		secret = unxor(BACKSPIN_FLAG_X, '33rpm');
		revealed = true;
		clearTimeout(hideTimer);
		hideTimer = setTimeout(() => (revealed = false), 12_000);
	}

	let startX = 0;
	let startY = 0;
	function onPointerDown(e: PointerEvent) {
		if (e.button !== 0) return;
		startX = e.clientX;
		startY = e.clientY;
		dragging = true;
		travelled = 0;
		reverse = 0;
		lastA = pointerAngle(e);
		recordEl!.setPointerCapture(e.pointerId);
	}
	function onPointerMove(e: PointerEvent) {
		if (!dragging) return;
		const a = pointerAngle(e);
		let d = a - lastA;
		if (d > Math.PI) d -= 2 * Math.PI;
		if (d < -Math.PI) d += 2 * Math.PI;
		lastA = a;
		travelled += Math.abs(d);
		turn(d);
	}
	function onPointerUp(e: PointerEvent) {
		if (!dragging) return;
		dragging = false;
		// a tap: barely turned AND barely moved across the screen
		if (travelled < 0.15 && Math.hypot(e.clientX - startX, e.clientY - startY) < 8) togglePreview();
	}
	// an OS-cancelled touch (scroll takeover, notification) is never a tap
	function onPointerCancel() {
		dragging = false;
	}
	function onKeyDown(e: KeyboardEvent) {
		if (e.key === 'Enter' || e.key === ' ') {
			e.preventDefault();
			togglePreview();
		} else if (e.key === 'ArrowLeft') {
			e.preventDefault();
			turn(-Math.PI / 4);
		} else if (e.key === 'ArrowRight') {
			e.preventDefault();
			turn(Math.PI / 4);
		}
	}

</script>

<div class="vinyl" class:is-entered={entered} class:is-playing={$listening} class:is-revealed={revealed} aria-live="polite">
	<div class="deck">
		<!-- The record: drag it to scratch; spin it backwards for a surprise. -->
		<div
			class="record"
			bind:this={recordEl}
			role="button"
			tabindex="0"
			aria-label={track
				? `${$preview.playing ? 'Pause' : 'Play'} ${track.title} by ${track.artist}`
				: 'Record player'}
			onpointerdown={onPointerDown}
			onpointermove={onPointerMove}
			onpointerup={onPointerUp}
			onpointercancel={onPointerCancel}
			onkeydown={onKeyDown}
		>
			<div class="disc" style:rotate="{angle}deg">
				<div class="spin" class:on={spinning}>
					<div class="grooves"></div>
					<div class="label" style:background-image={art ? `url("${art}")` : undefined}>
						{#if revealed}
							<svg class="etched" viewBox="0 0 100 100" aria-hidden="true">
								<defs>
									<path id="etch-path" d="M50,50 m-38,0 a38,38 0 1,1 76,0 a38,38 0 1,1 -76,0" />
								</defs>
								<circle cx="50" cy="50" r="49" fill="rgba(4, 15, 15,0.82)" />
								<text><textPath href="#etch-path">{secret}</textPath></text>
							</svg>
						{/if}
					</div>
					<div class="hole"></div>
				</div>
			</div>
			<div class="sheen" aria-hidden="true"></div>
		</div>

		<!-- The sleeve sits in front, record sliding half out of it. The cat sits on top while listening. -->
		<div class="sleeve" data-vinyl-anchor style:background-image={art ? `url("${art}")` : undefined}>
			{#if !art}<span aria-hidden="true">PK</span>{/if}
		</div>
	</div>

	<div class="meta">
		<p class="kicker mono">
			{#if $music.status === 'loading'}
				tuning in…
			{:else if live}
				<span class="dot" aria-hidden="true"></span> now playing on spotify
			{:else if $preview.playing}
				<span class="dot" aria-hidden="true"></span> previewing · last spun
			{:else}
				last spun
			{/if}
		</p>
		{#if track}
			<p class="title" title={track.title}>{track.title}</p>
			<p class="artist">{track.artist}</p>
			<div class="controls">
				<button class="pv mono" onclick={() => togglePreview()} disabled={$preview.loading}>
					{#if $preview.loading}
						loading…
					{:else if $preview.playing}
						❚❚ pause
					{:else}
						▶ play
					{/if}
				</button>
				{#if track.url}
					<a class="link-muted mono small" href={track.url} target="_blank" rel="noopener noreferrer">
						spotify ↗<span class="sr-only"> (opens in a new tab)</span>
					</a>
				{/if}
			</div>
			{#if $preview.error}<p class="err mono">{$preview.error}</p>{/if}
		{/if}
		{#if revealed}
			<p class="sr-only">A message was etched into the record label: {secret}</p>
		{/if}
	</div>
</div>

<style>
	.vinyl {
		display: flex;
		align-items: center;
		gap: 1.25rem;
		margin-top: 2.5rem;
	}
	.deck {
		position: relative;
		width: 190px;
		height: 120px;
		flex-shrink: 0;
		transition: width 0.7s cubic-bezier(0.2, 0.8, 0.2, 1);
	}
	/* Backmasked message found: pull the record all the way out so the label is readable. */
	.vinyl.is-revealed .deck {
		width: 252px;
	}
	.vinyl.is-revealed .record {
		transform: translateX(132px);
	}
	.vinyl.is-revealed .label {
		inset: 6%;
	}
	.sleeve {
		position: absolute;
		inset: 0 auto auto 0;
		width: 120px;
		height: 120px;
		z-index: 2;
		display: grid;
		place-items: center;
		background: linear-gradient(135deg, #040F0F 0%, #0C1818 40%, #2D3A3A 70%, #248232 100%) center / cover;
		border: 1px solid var(--line);
		border-radius: 2px;
		/* cast downward only: a sideways shadow fell across the record as a hard straight band */
		box-shadow: 0 10px 18px -8px var(--sleeve-shadow, rgba(0, 0, 0, 0.6));
		color: rgba(252, 255, 252, 0.18);
		font-weight: 700;
		font-size: 2rem;
	}
	:global(:root[data-theme='light']) .vinyl {
		--vinyl-shadow: rgba(60, 73, 63, 0.35);
		--sleeve-shadow: rgba(60, 73, 63, 0.35);
	}
	.record {
		position: absolute;
		left: 4px;
		top: 4px;
		width: 112px;
		height: 112px;
		z-index: 1;
		border-radius: 50%;
		/* on the sliding (not spinning) element, so the light stays put as the disc turns */
		box-shadow: 0 6px 16px var(--vinyl-shadow, rgba(0, 0, 0, 0.55));
		transform: translateX(0); /* tucked in until the entrance */
		transition: transform 0.7s cubic-bezier(0.2, 0.8, 0.2, 1);
		cursor: grab;
		touch-action: none;
	}
	.record:active {
		cursor: grabbing;
	}
	/* touch: a vertical swipe over the record still scrolls the page */
	@media (pointer: coarse) {
		.record {
			touch-action: pan-y;
		}
	}
	.is-entered .record { /* lower specificity: playing / revealed states win */
		transform: translateX(56px); /* half out of the sleeve */
		transition-duration: 1.1s;
	}
	.vinyl.is-playing .record {
		transform: translateX(68px);
	}
	.record:focus-visible {
		outline-offset: 4px;
		border-radius: 50%;
	}
	.disc,
	.spin {
		position: absolute;
		inset: 0;
		border-radius: 50%;
	}
	.spin.on {
		animation: spin 1.8s linear infinite; /* 33⅓ rpm */
	}
	@keyframes spin {
		to {
			transform: rotate(360deg);
		}
	}
	.grooves {
		position: absolute;
		inset: 0;
		border-radius: 50%;
		background:
			repeating-radial-gradient(circle, #0C1818 0 1px, #142020 1px 2.5px),
			#0C1818;
		box-shadow: 0 0 0 1px #000; /* the rim only: the drop shadow lives on .record, which never rotates */
	}
	.label {
		position: absolute;
		inset: 32%;
		border-radius: 50%;
		background: #248232 center / cover;
		box-shadow: 0 0 0 2px #040F0F;
		overflow: hidden;
		transition: inset 0.7s cubic-bezier(0.2, 0.8, 0.2, 1);
	}
	.etched {
		width: 100%;
		height: 100%;
		display: block;
	}
	.etched text {
		font-family: var(--mono);
		font-size: 10.5px;
		font-weight: 500;
		fill: #FCFFFC;
		letter-spacing: 0.5px;
	}
	.hole {
		position: absolute;
		left: 50%;
		top: 50%;
		width: 5px;
		height: 5px;
		margin: -2.5px 0 0 -2.5px;
		border-radius: 50%;
		background: var(--bg);
	}
	/* Static light reflection: stays put while the record turns underneath it. */
	.sheen {
		position: absolute;
		inset: 0;
		border-radius: 50%;
		pointer-events: none;
		background: conic-gradient(
			from 30deg,
			transparent 0 10%,
			rgba(252, 255, 252, 0.07) 14%,
			transparent 20% 60%,
			rgba(252, 255, 252, 0.05) 64%,
			transparent 70%
		);
	}
	.meta {
		min-width: 0;
		max-width: 240px;
	}
	.kicker {
		display: flex;
		align-items: center;
		gap: 0.4rem;
		font-size: var(--fs-label);
		letter-spacing: 0.05em;
		color: var(--text-faint);
		margin: 0 0 0.4rem;
	}
	.dot {
		flex-shrink: 0;
		width: 6px;
		height: 6px;
		border-radius: 50%;
		background: var(--green);
		box-shadow: 0 0 8px var(--green);
		animation: pulse 1.6s ease-in-out infinite;
	}
	@keyframes pulse {
		50% {
			opacity: 0.35;
		}
	}
	.title {
		font-family: var(--font-heading);
		margin: 0;
		font-size: var(--fs-title);
		font-weight: 600;
		color: var(--text);
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}
	.artist {
		margin: 0.1rem 0 0.6rem;
		font-size: var(--fs-meta);
		color: var(--text-muted);
	}
	.controls {
		display: flex;
		align-items: center;
		gap: 0.9rem;
	}
	.pv {
		font-size: 0.7rem;
		color: var(--text);
		background: rgba(var(--tint-rgb), 0.05);
		border: 1px solid var(--line);
		border-radius: 2px;
		padding: 0.3rem 0.6rem;
		cursor: pointer;
		transition: background 0.2s ease, border-color 0.2s ease;
	}
	.pv:hover:not(:disabled) {
		background: rgba(var(--tint-rgb), 0.1);
		border-color: rgba(var(--tint-rgb), 0.2);
	}
	.pv:disabled {
		cursor: progress;
		opacity: 0.7;
	}
	.small {
		font-size: 0.7rem;
		white-space: nowrap;
	}
	.pv {
		white-space: nowrap;
	}
	@media (hover: none) {
		.pv:hover:not(:disabled) {
			background: rgba(var(--tint-rgb), 0.05);
			border-color: var(--line);
		}
	}
	/* phones: the controls sit to the right of the record, the text runs full width below */
	@media (max-width: 480px) {
		.vinyl {
			display: grid;
			grid-template-columns: auto minmax(0, 1fr);
			align-items: center;
			column-gap: 1rem;
			row-gap: 0;
		}
		.meta {
			display: contents;
		}
		.meta > :not(.controls) {
			grid-column: 1 / -1;
		}
		.kicker {
			margin-top: 1rem;
		}
		.controls {
			grid-column: 2;
			grid-row: 1;
			flex-direction: column;
			align-items: flex-start;
			gap: 0.7rem;
		}
		/* once the record is pulled all the way out there is no room beside it */
		.vinyl.is-revealed .controls {
			grid-column: 1 / -1;
			grid-row: 2;
			flex-direction: row;
			align-items: center;
			margin-top: 0.9rem;
		}
		.vinyl.is-revealed .kicker {
			margin-top: 0.9rem;
		}
		.pv {
			padding: 0.6rem 0.9rem;
		}
		.small {
			padding: 0.3rem 0;
		}
	}
	.err {
		font-size: 0.65rem;
		color: var(--text-faint);
		margin: 0.4rem 0 0;
	}
</style>
