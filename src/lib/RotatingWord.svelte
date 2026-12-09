<script lang="ts">
	// Cycles through a list of words; each change scrambles and resolves left to right,
	// like the ASCII portrait decrypting. Screen readers get the whole list once, not the churn.
	import { onMount } from 'svelte';

	let { words, hold = 2200 }: { words: string[]; hold?: number } = $props();

	const GLYPHS = '!<>-_/\\[]{}=+*^?#01$&%';
	// svelte-ignore state_referenced_locally
	let shown = $state(words[0]); // starting word; the timer drives it from here

	onMount(() => {
		const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
		let index = 0;
		let timer: ReturnType<typeof setTimeout>;
		let raf = 0;

		function scrambleTo(next: string, done: () => void) {
			if (reduceMotion) {
				shown = next;
				return done();
			}
			const from = shown;
			const len = Math.max(from.length, next.length);
			// each position resolves at its own time, roughly left to right
			const settle = Array.from({ length: len }, (_, i) => 120 + i * 55 + Math.random() * 120);
			const start = performance.now();
			let last = 0;
			const frame = (now: number) => {
				const t = now - start;
				if (now - last > 40) {
					last = now;
					let out = '';
					for (let i = 0; i < len; i++) {
						if (t >= settle[i]) out += next[i] ?? '';
						else out += GLYPHS[(Math.random() * GLYPHS.length) | 0];
					}
					shown = out;
				}
				if (t < settle[len - 1]) raf = requestAnimationFrame(frame);
				else {
					shown = next;
					done();
				}
			};
			raf = requestAnimationFrame(frame);
		}

		function tick() {
			if (document.visibilityState !== 'visible') {
				timer = setTimeout(tick, hold);
				return;
			}
			index = (index + 1) % words.length;
			scrambleTo(words[index], () => (timer = setTimeout(tick, hold)));
		}
		timer = setTimeout(tick, hold);

		return () => {
			clearTimeout(timer);
			cancelAnimationFrame(raf);
		};
	});
</script>

<span class="rotator">
	<span class="sr-only">{words.join(', ')}</span>
	<span class="word" aria-hidden="true">{shown}</span>
</span>

<style>
	.word {
		color: var(--text);
		white-space: pre;
	}
</style>
