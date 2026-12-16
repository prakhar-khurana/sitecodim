<script lang="ts">
	// Neko.js (https://github.com/louisabraham/nekojs, GPL-3.0) by Louis Abraham: a pixel cat that
	// chases the cursor. The unmodified script and its licence are served from /static/neko/.
	// Only loaded on devices with a real mouse and when the visitor hasn't asked for reduced motion.
	//
	// When music plays (live on Spotify or a preview on the page) the cat puts on headphones and,
	// if the record player is on screen, walks over and sits on the sleeve to listen.
	import { onMount } from 'svelte';
	import { listening } from './music';
	import { cat } from './cat';

	type NekoInstance = {
		element: HTMLDivElement;
		mouseX: number;
		mouseY: number;
		hasMouseMoved: boolean;
		logicX: number;
		logicY: number;
		stop(): void;
		destroy(): void;
	};
	type NekoWindow = Window & { createNeko?: (opts?: Record<string, unknown>) => NekoInstance };

	onMount(() => {
		const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
		const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
		if (!finePointer || reduceMotion) return;

		let neko: NekoInstance | undefined;
		let cancelled = false;
		let unsub = () => {};
		let targetTimer: ReturnType<typeof setInterval> | undefined;
		let posRaf = 0;
		const w = window as NekoWindow;

		// Where the cat should go while listening (viewport px), or null to chase the cursor.
		let target: { x: number; y: number } | null = null;

		function updateTarget() {
			const el = document.querySelector('[data-vinyl-anchor]');
			if (!el) return (target = null);
			const r = el.getBoundingClientRect();
			const onScreen = r.bottom > 40 && r.top < window.innerHeight - 10 && r.right > 0 && r.left < window.innerWidth;
			// Neko stops with its feet just above the target point: sit on top of the sleeve.
			target = onScreen ? { x: r.left + r.width * 0.45, y: r.top + 1 } : null;
		}

		function hijackPointer(n: NekoInstance) {
			// Let the library keep writing the real cursor position, but read our target while listening.
			let realX = n.mouseX ?? 0;
			let realY = n.mouseY ?? 0;
			Object.defineProperty(n, 'mouseX', {
				configurable: true,
				get: () => {
					// the footer's goal (laser, yarn, bowl) wins while the footer is on screen
					if (cat.goal) n.hasMouseMoved = true;
					return cat.goal ? cat.goal.x : target ? target.x : realX;
				},
				set: (v: number) => (realX = v)
			});
			Object.defineProperty(n, 'mouseY', {
				configurable: true,
				get: () => (cat.goal ? cat.goal.y : target ? target.y : realY),
				set: (v: number) => (realY = v)
			});
		}

		function setListening(on: boolean) {
			if (!neko) return;
			neko.element.classList.toggle('neko-listening', on);
			clearInterval(targetTimer);
			if (on) {
				neko.hasMouseMoved = true;
				updateTarget();
				targetTimer = setInterval(updateTarget, 400);
			} else {
				target = null;
			}
		}

		const start = () => {
			if (cancelled || !w.createNeko) return;
			neko = w.createNeko({ startX: window.innerWidth - 120, startY: 120 });
			hijackPointer(neko);
			// Headphones + floating notes; shown via the .neko-listening class.
			const gear = document.createElement('div');
			gear.className = 'neko-gear';
			gear.setAttribute('aria-hidden', 'true');
			gear.innerHTML =
				'<svg class="neko-phones" viewBox="0 0 32 32" width="32" height="32" shape-rendering="crispEdges">' +
				'<path d="M8 13h2v-3h2v-2h2v-1h4v1h2v2h2v3h2" fill="none" stroke="#111" stroke-width="2"/>' +
				'<path d="M8 13h2v-3h2v-2h2v-1h4v1h2v2h2v3h2" fill="none" stroke="#e33" stroke-width="1"/>' +
				'<rect x="5" y="12" width="4" height="7" fill="#111"/><rect x="6" y="13" width="2" height="5" fill="#e33"/>' +
				'<rect x="23" y="12" width="4" height="7" fill="#111"/><rect x="24" y="13" width="2" height="5" fill="#e33"/>' +
				'</svg><span class="neko-note n1">♪</span><span class="neko-note n2">♫</span>';
			neko.element.appendChild(gear);
			unsub = listening.subscribe(setListening);
			// tell the footer where the cat is, so it can play with it
			const track = () => {
				if (cancelled || !neko) return;
				cat.on = true;
				cat.x = neko.logicX + 16;
				cat.y = neko.logicY + 28;
				// the typing test has its own cat on stage; this one steps out while you race
				const st = neko.element.style;
				if ((st.opacity === '0') !== cat.hide) {
					st.transition = 'opacity 0.3s';
					st.opacity = cat.hide ? '0' : '';
					st.pointerEvents = cat.hide ? 'none' : '';
				}
				posRaf = requestAnimationFrame(track);
			};
			track();
		};

		let script = document.querySelector<HTMLScriptElement>('script[data-neko]');
		if (w.createNeko) start();
		else {
			if (!script) {
				script = document.createElement('script');
				script.src = '/neko/neko.js';
				script.async = true;
				script.dataset.neko = '';
				document.body.appendChild(script);
			}
			script.addEventListener('load', start, { once: true });
		}

		return () => {
			cancelled = true;
			cancelAnimationFrame(posRaf);
			cat.on = false;
			cat.goal = null;
			unsub();
			clearInterval(targetTimer);
			script?.removeEventListener('load', start);
			neko?.stop();
			neko?.destroy();
		};
	});
</script>

<style>
	:global(.neko .neko-gear) {
		position: absolute;
		inset: 0;
		pointer-events: none;
		display: none;
	}
	:global(.neko.neko-listening .neko-gear) {
		display: block;
	}
	:global(.neko .neko-phones) {
		position: absolute;
		inset: 0;
		image-rendering: pixelated;
	}
	:global(.neko .neko-note) {
		position: absolute;
		top: -6px;
		font: 12px/1 monospace;
		color: var(--green);
		text-shadow: 0 0 4px rgba(0, 0, 0, 0.8);
		opacity: 0;
		animation: neko-note 2.4s ease-out infinite;
	}
	:global(.neko .neko-note.n1) {
		left: 24px;
	}
	:global(.neko .neko-note.n2) {
		left: 2px;
		animation-delay: 1.2s;
	}
	@keyframes -global-neko-note {
		0% {
			opacity: 0;
			transform: translateY(4px);
		}
		20% {
			opacity: 1;
		}
		100% {
			opacity: 0;
			transform: translate(6px, -18px) rotate(12deg);
		}
	}
</style>
