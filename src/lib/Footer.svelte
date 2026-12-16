<script lang="ts">
	// The footer: PRAKHAR as a dot-matrix display. Light comes from the cursor, a click ripple and an
	// idle sweep; a cell only ever gets brighter and cools, it never changes shape. On a real mouse
	// the cursor is also a laser for the cat (Neko), which has a food bowl on the baseline and will
	// play with a ball of yarn you throw. The Brainf*** program and the 88x31 badge stay.
	import { onMount } from 'svelte';
	import { BF_PROGRAM, FLAGS, found, terminalOpen } from './ctf';
	import { site } from './site';
	import { theme, setTheme } from './theme';
	import { cat } from './cat';

	const year = new Date().getFullYear();
	const WORD = 'PRAKHAR';

	let footer: HTMLElement;
	let stage: HTMLElement;
	let wm: HTMLCanvasElement;
	let fx: HTMLCanvasElement;
	let laser: HTMLElement;
	let bowl: HTMLElement;

	// ------------------------------------------------------------ pixel art, in the cat's palette
	const INK = '#111', RED = '#e33', WHITE = '#fff', SHADE = '#c9d3cf', KIB = '#a8713a', KIBD = '#6b4423';
	const px = (x: number, y: number, c: string) => `<rect x="${x}" y="${y}" width="1" height="1" fill="${c}"/>`;
	function bowlSVG() {
		const Ht = 12;
		const span = (y: number) => (y < 9 ? [0, 21] : y === 9 ? [1, 20] : y === 10 ? [2, 19] : [3, 18]);
		const font: Record<string, string[]> = {
			n: ['111', '101', '101', '101', '101'],
			e: ['111', '100', '111', '100', '111'],
			k: ['101', '101', '110', '101', '101'],
			o: ['111', '101', '101', '101', '111']
		};
		const text = new Set<string>();
		let tx = 4;
		for (const ch of 'neko') {
			font[ch].forEach((row, ry) => [...row].forEach((v, rx) => v === '1' && text.add(`${tx + rx},${4 + ry}`)));
			tx += 4;
		}
		const heap = [[6, 1], [9, 0], [12, 1], [15, 0], [8, 1], [11, 0], [14, 1], [17, 1], [7, 0], [13, 0]];
		const kib = heap.map(([x, y]) => px(x, y, (x + y) % 2 ? KIB : KIBD)).join('');
		let body = '';
		for (let y = 2; y < Ht; y++) {
			const [x0, x1] = span(y);
			for (let x = x0; x <= x1; x++) {
				const edge = x === x0 || x === x1 || y === 2 || y === Ht - 1;
				let c = edge ? INK : y >= 4 && y <= 8 ? (text.has(`${x},${y}`) ? WHITE : RED) : WHITE;
				if (!edge && c === WHITE && x >= x1 - 2) c = SHADE;
				body += px(x, y, c);
			}
		}
		return `<svg viewBox="0 0 22 ${Ht}" width="40" height="22"><g class="kib">${kib}</g>${body}</svg>`;
	}
	function yarnSVG(f: number) {
		let g = '';
		for (let y = 0; y < 12; y++)
			for (let x = 0; x < 12; x++) {
				const d = Math.hypot(x - 5.5, y - 5.5);
				if (d > 5.6) continue;
				g += px(x, y, d > 4.6 ? INK : (x + y + f) % 5 === 0 || (x - y + f * 2 + 12) % 7 === 0 ? '#ffd0d0' : RED);
			}
		return `<svg viewBox="0 0 12 12" width="26" height="26">${g}</svg>`;
	}

	// ------------------------------------------------------------ Brainf*** on touch
	// There is no hover on a phone, so a finger lights the characters it passes over (and a tap no
	// longer selects the whole program). Holding still for a moment copies it instead.
	function noiseTouch(node: HTMLElement) {
		if (!matchMedia('(hover: none)').matches) return;
		let hold: ReturnType<typeof setTimeout> | undefined;
		let sx = 0, sy = 0;
		const spark = (x: number, y: number) => {
			for (const [dx, dy] of [[0, 0], [-9, 0], [9, 0], [0, -8], [0, 8]]) {
				const el = document.elementFromPoint(x + dx, y + dy) as HTMLElement | null;
				if (el?.tagName === 'SPAN' && el.parentElement === node) {
					el.classList.add('lit');
					setTimeout(() => el.classList.remove('lit'), 900);
				}
			}
		};
		const down = (e: PointerEvent) => {
			sx = e.clientX;
			sy = e.clientY;
			spark(sx, sy);
			hold = setTimeout(async () => {
				try {
					await navigator.clipboard.writeText(BF_PROGRAM);
				} catch {}
				const all = [...node.children] as HTMLElement[];
				all.forEach((c) => c.classList.add('lit'));
				setTimeout(() => all.forEach((c) => c.classList.remove('lit')), 500);
			}, 700);
		};
		const move = (e: PointerEvent) => {
			if (Math.hypot(e.clientX - sx, e.clientY - sy) > 8) clearTimeout(hold);
			spark(e.clientX, e.clientY);
		};
		const end = () => clearTimeout(hold);
		node.addEventListener('pointerdown', down);
		node.addEventListener('pointermove', move);
		node.addEventListener('pointerup', end);
		node.addEventListener('pointercancel', end);
		return {
			destroy() {
				end();
				node.removeEventListener('pointerdown', down);
				node.removeEventListener('pointermove', move);
				node.removeEventListener('pointerup', end);
				node.removeEventListener('pointercancel', end);
			}
		};
	}

	onMount(() => {
		const ctx = wm.getContext('2d')!;
		const fxc = fx.getContext('2d')!;
		const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
		const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
		const cssv = (n: string) => getComputedStyle(document.documentElement).getPropertyValue(n).trim();

		bowl.innerHTML = bowlSVG();
		const yarnFrames = [0, 1, 2, 3].map(yarnSVG);

		// ------------------------------------------------------------ the dot matrix
		const LV = 16;
		let W = 0, H = 0, dpr = 1, pitch = 6, cols = 0, rows = 0, ready = false;
		let on = new Uint8Array(0), energy = new Float32Array(0), cellIdx: number[] = [];
		let colors: string[] = [], greenRgb = '43, 168, 74';
		let caret = { x: 0, y: 0, n: 9 };

		function palette() {
			const light = document.documentElement.dataset.theme === 'light';
			const tint = cssv('--tint-rgb').split(',').map(Number);
			const g = cssv('--green-rgb').split(',').map(Number);
			greenRgb = cssv('--green-rgb');
			const hi = light ? [14, 60, 40] : [214, 255, 222];
			const mix = (a: number[], b: number[], t: number) => a.map((v, i) => Math.round(v + (b[i] - v) * t));
			colors = [];
			for (let i = 0; i < LV; i++) {
				const t = i / (LV - 1);
				if (i === 0) {
					colors.push(`rgba(${tint}, ${light ? 0.12 : 0.09})`);
					continue;
				}
				const c = t < 0.55 ? mix(tint, g, t / 0.55) : mix(g, hi, (t - 0.55) / 0.45);
				colors.push(`rgb(${c})`);
			}
		}

		function build() {
			dpr = Math.min(devicePixelRatio || 1, 2);
			W = Math.round(stage.clientWidth);
			if (W < 40) return;
			pitch = Math.max(4, Math.round(W / 200));
			// rasterise the word at full size, then read it down to one sample per cell
			const probe = document.createElement('canvas').getContext('2d')!;
			const font = (p: number) => `900 ${p}px "Arial Black","Helvetica Neue",Arial,sans-serif`;
			const gap = Math.round(W * 0.012), capW = pitch * 10; // room for the caret block
			const letters = [...WORD], track = 0.055; // letter-spacing, in em
			probe.font = font(100);
			const adv = letters.map((c) => probe.measureText(c).width / 100); // advance per px of font size
			const fs = (W - capW - gap * 1.5) / (adv.reduce((a, v) => a + v, 0) + track * (letters.length - 1));
			probe.font = font(fs);
			const capH = probe.measureText('P').actualBoundingBoxAscent;
			const sy = W < 600 ? 2.6 : 1.3;
			H = Math.round(capH * sy + pitch * 4);
			stage.style.height = H + 'px';
			cols = Math.floor(W / pitch);
			rows = Math.floor(H / pitch);
			const big = document.createElement('canvas');
			big.width = cols * pitch;
			big.height = rows * pitch;
			const b = big.getContext('2d')!;
			b.font = font(fs);
			b.textBaseline = 'alphabetic';
			b.textAlign = 'left';
			b.fillStyle = '#fff';
			b.save();
			b.translate(0, rows * pitch - pitch * 2);
			b.scale(1, sy);
			let lx = 0;
			letters.forEach((c, i) => {
				b.fillText(c, lx, 0);
				lx += (adv[i] + track) * fs;
			});
			b.restore();
			const small = document.createElement('canvas');
			small.width = cols;
			small.height = rows;
			const s = small.getContext('2d', { willReadFrequently: true })!;
			s.imageSmoothingQuality = 'high';
			s.drawImage(big, 0, 0, cols, rows);
			const data = s.getImageData(0, 0, cols, rows).data;
			on = new Uint8Array(cols * rows);
			energy = new Float32Array(cols * rows);
			cellIdx = [];
			for (let i = 0; i < cols * rows; i++) if (data[i * 4 + 3] > 120) { on[i] = 1; cellIdx.push(i); }
			caret = { x: cols - 9, y: rows - 2 - 9, n: 9 };
			wm.width = Math.round(cols * pitch * dpr);
			wm.height = Math.round(rows * pitch * dpr);
			wm.style.width = cols * pitch + 'px';
			wm.style.height = rows * pitch + 'px';
			fx.width = Math.round(innerWidth * dpr);
			fx.height = Math.round(innerHeight * dpr);
			palette();
			ready = true;
		}

		// raise the energy of cells near (x, y), in stage px: light only, never a change of shape
		function light(x: number, y: number, rad: number, amp: number) {
			const c0 = Math.max(0, Math.floor((x - rad) / pitch)), c1 = Math.min(cols - 1, Math.ceil((x + rad) / pitch));
			const r0 = Math.max(0, Math.floor((y - rad) / pitch)), r1 = Math.min(rows - 1, Math.ceil((y + rad) / pitch));
			for (let r = r0; r <= r1; r++)
				for (let c = c0; c <= c1; c++) {
					const i = r * cols + c;
					if (!on[i]) continue;
					const dx = (c + 0.5) * pitch - x, dy = (r + 0.5) * pitch - y;
					const d2 = (dx * dx + dy * dy) / (rad * rad);
					if (d2 >= 1) continue;
					const f = amp * Math.exp(-d2 * 3.2);
					if (f > energy[i]) energy[i] += (f - energy[i]) * 0.5;
				}
		}
		const ripples: { x: number; y: number; r: number }[] = [];

		// ------------------------------------------------------------ pointer
		const P = { x: 0, y: 0, inside: false, last: -1e9, leftAt: -1e9 };
		const inFooter = (x: number, y: number) => {
			const r = footer.getBoundingClientRect();
			return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
		};
		// on the window, not the footer: the cat can walk under the cursor without "stealing" it
		const onMove = (e: PointerEvent) => {
			if (e.pointerType === 'touch' && !inFooter(e.clientX, e.clientY)) return;
			if (inFooter(e.clientX, e.clientY)) {
				P.x = e.clientX;
				P.y = e.clientY;
				P.inside = true;
				P.last = performance.now();
			} else if (P.inside) {
				P.inside = false;
				P.leftAt = performance.now();
			}
		};
		const onUp = (e: PointerEvent) => {
			if (e.pointerType === 'touch') {
				P.inside = false;
				P.leftAt = performance.now() - 1500;
			}
			release(e);
		};
		const onLeaveDoc = () => {
			if (P.inside) {
				P.inside = false;
				P.leftAt = performance.now();
			}
		};

		// ------------------------------------------------------------ throwing yarn (real mouse only)
		// Press to pick up a ball of yarn, flick, let go: it flies across the whole screen and the cat
		// plays with it for a while, ignoring the laser, then loses interest.
		const PLAY_MS = 10000;
		type Yarn = {
			x: number; y: number; vx: number; vy: number; frame: number; dist: number; cool: number;
			el: HTMLElement; trail: { x: number; y: number }[]; held: boolean; dying: boolean;
			thrownAt: number; dieAt?: number;
		};
		let yarn: Yarn | null = null;
		let hold: { samples: { t: number; x: number; y: number }[] } | null = null;
		const onDown = (e: PointerEvent) => {
			if (!inFooter(e.clientX, e.clientY)) return;
			const t = e.target as HTMLElement;
			if (t.closest('a,button,.noise,.badge,.neko')) return;
			const r = stage.getBoundingClientRect();
			ripples.push({ x: e.clientX - r.left, y: e.clientY - r.top, r: 0 });
			if (!fine || reduce || !cat.on) return;
			yarn?.el.remove();
			const el = document.createElement('div');
			el.className = 'yarn';
			el.innerHTML = yarnFrames[0];
			document.body.appendChild(el);
			yarn = { x: e.clientX, y: e.clientY, vx: 0, vy: 0, frame: 0, dist: 0, cool: 0, el, trail: [], held: true, dying: false, thrownAt: 0 };
			hold = { samples: [{ t: performance.now(), x: e.clientX, y: e.clientY }] };
		};
		const onHoldMove = (e: PointerEvent) => {
			if (!hold || !yarn) return;
			yarn.x = e.clientX;
			yarn.y = e.clientY;
			const t = performance.now();
			hold.samples.push({ t, x: e.clientX, y: e.clientY });
			while (hold.samples.length > 2 && t - hold.samples[0].t > 110) hold.samples.shift();
		};
		function release(e: PointerEvent) {
			if (!hold || !yarn) return;
			const t = performance.now(), a = hold.samples[0];
			const dtm = Math.max(16, t - a.t);
			let vx = ((e.clientX - a.x) / dtm) * 16.67, vy = ((e.clientY - a.y) / dtm) * 16.67;
			const sp = Math.hypot(vx, vy), cap = 38;
			if (sp > cap) { vx *= cap / sp; vy *= cap / sp; }
			if (sp < 4) { vx = (Math.random() - 0.5) * 8; vy = (Math.random() - 0.5) * 4; } // a plop: still gets played with
			Object.assign(yarn, { vx, vy, held: false, thrownAt: t, cool: 20 });
			hold = null;
		}

		// ------------------------------------------------------------ the loop
		const T = { x: 0, y: 0, p: 0 };
		let last = performance.now();
		let raf = 0;
		const bx: number[][] = Array.from({ length: LV }, () => []);
		function frame(now: number) {
			raf = requestAnimationFrame(frame);
			const dt = Math.min(50, now - last) / 16.67;
			last = now;
			if (!ready) return;
			const r = stage.getBoundingClientRect();
			const fr = footer.getBoundingClientRect();
			const Rg = Math.max(42, W * 0.036);

			const cool = Math.pow(0.95, dt);
			for (let k = 0; k < cellIdx.length; k++) energy[cellIdx[k]] *= cool;

			const mode = P.inside ? 'pointer' : reduce ? 'off' : now - P.leftAt > 2000 ? 'attract' : 'off';
			T.p += ((mode === 'pointer' ? 1 : 0) - T.p) * (1 - Math.pow(0.8, dt));
			if (mode === 'pointer') {
				const tx = P.x - r.left, ty = P.y - r.top;
				if (T.p < 0.05) { T.x = tx; T.y = ty; }
				const k = 1 - Math.pow(0.55, dt);
				T.x += (tx - T.x) * k;
				T.y += (ty - T.y) * k;
			}
			if (T.p > 0.02) light(T.x, T.y, Rg, T.p * 0.9);
			if (mode === 'attract') {
				// an idle sweep: a soft band of light crosses the word, then rests
				const period = 7000, ph = (now % period) / period;
				const sx = -Rg + ph * 1.35 * (W + 2 * Rg), amp = Math.sin(Math.min(1, ph * 1.35) * Math.PI);
				if (ph < 0.74) light(sx, H * 0.5 + Math.sin(now / 900) * H * 0.12, Rg * 1.2, 0.65 * amp);
			}
			for (let i = ripples.length - 1; i >= 0; i--) {
				const q = ripples[i];
				q.r += 12 * dt;
				const amp = Math.max(0, 0.7 * (1 - q.r / (W * 0.55)));
				if (amp <= 0) { ripples.splice(i, 1); continue; }
				const steps = Math.min(110, Math.ceil(q.r / 6) + 12);
				for (let s = 0; s < steps; s++) {
					const a = (s / steps) * Math.PI * 2;
					light(q.x + Math.cos(a) * q.r, q.y + Math.sin(a) * q.r, 24, amp);
				}
			}
			if (yarn && !yarn.dying) light(yarn.x - r.left, yarn.y - r.top, 30, 0.7); // the yarn glows the letters it rolls over

			ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
			ctx.clearRect(0, 0, cols * pitch, rows * pitch);
			for (let l = 0; l < LV; l++) bx[l].length = 0;
			for (let k = 0; k < cellIdx.length; k++) {
				const i = cellIdx[k], e = energy[i];
				bx[e < 0.02 ? 0 : Math.min(LV - 1, 1 + Math.floor(e * (LV - 1)))].push(i);
			}
			const sz = pitch - 1;
			for (let l = 0; l < LV; l++) {
				const cells = bx[l];
				if (!cells.length) continue;
				ctx.fillStyle = colors[l];
				ctx.beginPath();
				for (let k = 0; k < cells.length; k++) {
					const i = cells[k];
					ctx.rect((i % cols) * pitch, ((i / cols) | 0) * pitch, sz, sz);
				}
				ctx.fill();
			}
			// the caret: a green block that breathes
			const blink = reduce ? 1 : 0.55 + 0.45 * Math.sin(now / 380);
			ctx.fillStyle = `rgba(${greenRgb}, ${0.45 + 0.55 * blink})`;
			for (let cy = 0; cy < caret.n; cy++)
				for (let cx = 0; cx < caret.n; cx++) ctx.fillRect((caret.x + cx) * pitch, (caret.y + cy) * pitch, sz, sz);

			// ---- the cat (real mouse only)
			if (!fine || reduce) return;
			// the laser: the raw pointer, wobbling a little when the hand is still so the cat keeps chasing
			const still = now - P.last > 450;
			const lx = P.x + (still ? Math.cos(now / 170) * 20 : 0), ly = P.y + (still ? Math.sin(now / 130) * 12 : 0);
			const playing = !!yarn && !yarn.dying && !yarn.held && now - yarn.thrownAt < PLAY_MS;
			laser.classList.toggle('on', P.inside && !playing);
			laser.style.transform = `translate(${lx}px, ${ly}px)`;

			const br = bowl.getBoundingClientRect();
			const home = { x: br.left + 64, y: Math.min(br.bottom, innerHeight - 2) };
			if (yarn && !yarn.dying && !yarn.held) cat.goal = { x: yarn.x, y: yarn.y + 10 };
			else if (P.inside) cat.goal = { x: Math.min(Math.max(lx, 24), innerWidth - 24), y: Math.min(Math.max(ly, fr.top + 30), r.bottom + 20) };
			else cat.goal = home;
			if (cat.on) bowl.classList.toggle('nom', Math.hypot(cat.x - (br.left + br.width / 2), cat.y + 2 - br.bottom) < 60);

			fxc.setTransform(dpr, 0, 0, dpr, 0, 0);
			fxc.clearRect(0, 0, innerWidth, innerHeight);
			if (!yarn) return;
			const y = yarn;
			if (!y.held) {
				y.x += y.vx * dt;
				y.y += y.vy * dt;
				const fric = Math.pow(0.982, dt);
				y.vx *= fric;
				y.vy *= fric;
				const m = 16;
				if (y.x < m || y.x > innerWidth - m) { y.x = Math.min(innerWidth - m, Math.max(m, y.x)); y.vx *= -0.78; }
				if (y.y < m || y.y > innerHeight - m) { y.y = Math.min(innerHeight - m, Math.max(m, y.y)); y.vy *= -0.78; }
				y.cool -= dt;
				if (cat.on && !y.dying && Math.hypot(cat.x - y.x, cat.y - y.y) < 32 && Math.hypot(y.vx, y.vy) < 3 && y.cool <= 0) {
					// a bat: mostly sideways, a little up, never straight back at the cat
					const dir = y.x >= cat.x ? 1 : -1;
					const a = (Math.random() - 0.5) * 1.5 - 0.15;
					const mag = 11 + Math.random() * 7;
					y.vx = Math.cos(a) * mag * dir;
					y.vy = Math.sin(a) * mag * 0.8;
					y.cool = 22;
				}
				if (!y.dying && now - y.thrownAt > PLAY_MS) {
					y.dying = true;
					y.el.classList.add('gone');
					setTimeout(() => {
						y.el.remove();
						if (yarn === y) yarn = null;
					}, 1000);
				}
			}
			const l = y.trail[y.trail.length - 1];
			if (!l || Math.hypot(y.x - l.x, y.y - l.y) > 7) {
				if (l) y.dist += Math.hypot(y.x - l.x, y.y - l.y);
				y.trail.push({ x: y.x, y: y.y });
				if (y.trail.length > 60) y.trail.shift();
			}
			const f = Math.floor(y.dist / 6) % 4;
			if (f !== y.frame) { y.frame = f; y.el.innerHTML = yarnFrames[f]; }
			y.el.style.transform = `translate(${Math.round(y.x)}px, ${Math.round(y.y)}px)`;
			// the thread it leaves behind: square pixels, not a smooth line
			fxc.globalAlpha = y.dying ? Math.max(0, 1 - (now - (y.dieAt ??= now)) / 900) : 1;
			fxc.fillStyle = RED;
			for (const p of y.trail) fxc.fillRect(Math.round(p.x) - 1, Math.round(p.y) - 1, 2, 2);
			fxc.globalAlpha = 1;
		}

		// only run while the footer is on screen
		const io = new IntersectionObserver(
			([e]) => {
				if (e.isIntersecting) {
					if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame); }
				} else {
					cancelAnimationFrame(raf);
					raf = 0;
					cat.goal = null; // the cat goes back to chasing the cursor
					laser.classList.remove('on');
					if (yarn) { yarn.el.remove(); yarn = null; hold = null; fxc.clearRect(0, 0, innerWidth, innerHeight); }
				}
			},
			{ rootMargin: '120px' }
		);

		let rz: ReturnType<typeof setTimeout> | undefined;
		const onResize = () => {
			clearTimeout(rz);
			rz = setTimeout(build, 120);
		};
		const unsubTheme = theme.subscribe(() => requestAnimationFrame(() => ready && palette()));

		addEventListener('pointermove', onMove, { passive: true });
		addEventListener('pointermove', onHoldMove, { passive: true });
		addEventListener('pointerdown', onDown);
		addEventListener('pointerup', onUp);
		addEventListener('pointercancel', onUp);
		document.documentElement.addEventListener('pointerleave', onLeaveDoc);
		addEventListener('resize', onResize);
		document.fonts.ready.then(() => {
			build();
			io.observe(footer);
		});

		return () => {
			cancelAnimationFrame(raf);
			io.disconnect();
			unsubTheme();
			clearTimeout(rz);
			removeEventListener('pointermove', onMove);
			removeEventListener('pointermove', onHoldMove);
			removeEventListener('pointerdown', onDown);
			removeEventListener('pointerup', onUp);
			removeEventListener('pointercancel', onUp);
			document.documentElement.removeEventListener('pointerleave', onLeaveDoc);
			removeEventListener('resize', onResize);
			cat.goal = null;
			yarn?.el.remove();
		};
	});
</script>

<footer id="contact" class="site-footer" bind:this={footer}>
	<div class="container wrap">
		<div class="foot-top">
			<div class="lead">
				<p class="type">Btw my typing speed is 110<br />Do you want to challenge me :&gt;</p>
				<p class="lede">Hiring, building something hard, or just curious about the work? My inbox is open.</p>
				<a class="cta mono" href="mailto:{site.email}">
					<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">
						<path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z" />
						<polyline points="22,6 12,13 2,6" />
					</svg>
					{site.email}
				</a>
			</div>
			<div>
				<h2 class="mono">Work</h2>
				<ul>
					<li><a href="#experience">Experience</a></li>
					<li><a href="#projects">Projects</a></li>
					<li><a href="#me">me.</a></li>
				</ul>
			</div>
			<div>
				<h2 class="mono">Elsewhere</h2>
				<ul>
					<li><a href={site.github} target="_blank" rel="noopener noreferrer">GitHub ↗<span class="sr-only"> (opens in a new tab)</span></a></li>
					<li><a href={site.linkedin} target="_blank" rel="noopener noreferrer">LinkedIn ↗<span class="sr-only"> (opens in a new tab)</span></a></li>
					<li><a href={site.resume} target="_blank" rel="noopener noreferrer">Resume ↗<span class="sr-only"> (PDF, opens in a new tab)</span></a></li>
				</ul>
			</div>
			<div>
				<h2 class="mono">Hidden</h2>
				<ul>
					<li>
						<button onclick={() => terminalOpen.set(true)} aria-label="Open terminal ({$found.length} of {FLAGS.length} flags found)">
							Terminal <kbd>`</kbd>
						</button>
					</li>
					<li><button onclick={() => setTheme($theme === 'light' ? 'dark' : 'light')}>Flip theme</button></li>
				</ul>
			</div>
		</div>

		<div class="stage" bind:this={stage} role="img" aria-label="PRAKHAR, in a dot-matrix display">
			<canvas bind:this={wm} aria-hidden="true"></canvas>
		</div>

		<div class="ground">
			<div class="bowl" bind:this={bowl} aria-hidden="true"></div>
		</div>
		<div class="meta mono">
			<span>© {year} {site.name}</span>
			<img class="badge" src="/badge-88x31.png" width="88" height="31" alt="PK 88x31 web badge: curious? look :)" />
			<span>Built with SvelteKit · press <kbd>`</kbd></span>
		</div>
		<p class="noise mono" aria-hidden="true" use:noiseTouch>{#each BF_PROGRAM as ch}<span>{ch}</span>{/each}</p>
	</div>
</footer>

<div class="laser" bind:this={laser} aria-hidden="true"></div>
<canvas class="fx" bind:this={fx} aria-hidden="true"></canvas>

<style>
	.site-footer {
		position: relative;
		border-top: 1px solid var(--line);
		overflow: hidden;
		touch-action: pan-y;
	}
	@media (hover: hover) and (pointer: fine) {
		.site-footer {
			cursor: none; /* the laser dot is the cursor */
		}
		.site-footer :global(a),
		.site-footer button {
			cursor: pointer;
		}
	}
	.wrap {
		position: relative;
	}
	.foot-top {
		display: grid;
		grid-template-columns: 1.7fr 0.8fr 0.8fr 0.8fr;
		gap: 2rem;
		padding: 3rem 0 2.5rem;
		border-bottom: 1px solid var(--line);
		font-size: 0.8rem;
	}
	.foot-top h2 {
		margin: 0 0 1rem;
		font-size: 0.62rem;
		font-weight: 400;
		letter-spacing: 0.14em;
		text-transform: uppercase;
		color: var(--text-faint);
	}
	.foot-top ul {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		gap: 0.3rem;
	}
	.foot-top a,
	.foot-top button {
		color: var(--text-muted);
		text-decoration: none;
		background: none;
		border: 0;
		font: inherit;
		padding: 0.35rem 0;
		cursor: pointer;
		transition: color 0.2s ease;
	}
	.foot-top a:hover,
	.foot-top button:hover,
	.foot-top a:focus-visible,
	.foot-top button:focus-visible {
		color: var(--text);
	}
	.lead .type {
		margin: 0 0 1.1rem;
		font-size: 1rem;
		line-height: 1.5;
		color: var(--text);
	}
	.lead .lede {
		margin: 0 0 1.1rem;
		max-width: 20rem;
		font-size: 0.78rem;
		line-height: 1.7;
		color: var(--text-muted);
	}
	.lead .cta {
		display: inline-flex;
		align-items: center;
		gap: 0.6rem;
		padding: 0.7rem 0.9rem;
		border: 1px solid var(--line);
		border-radius: 2px;
		font-size: 0.72rem;
		color: var(--text);
		background: rgba(var(--tint-rgb), 0.03);
		word-break: break-all;
		transition: border-color 0.2s ease, background 0.2s ease;
	}
	.lead .cta:hover,
	.lead .cta:focus-visible {
		color: var(--text);
		border-color: rgba(var(--tint-rgb), 0.25);
		background: rgba(var(--tint-rgb), 0.06);
	}
	kbd {
		font: inherit;
		border: 1px solid var(--line);
		border-radius: 2px;
		padding: 0 0.3rem;
	}
	.stage {
		position: relative;
		width: 100%;
		height: 280px;
		margin: 2.5rem 0 0;
	}
	canvas {
		display: block;
	}
	/* the baseline: the bowl sits on this line */
	.ground {
		position: relative;
		height: 2.6rem;
		border-bottom: 1px solid var(--line);
	}
	.bowl {
		position: absolute;
		left: 0.6rem;
		bottom: 0;
		width: 40px;
		height: 22px;
		image-rendering: pixelated;
	}
	.bowl :global(svg) {
		display: block;
		shape-rendering: crispEdges;
	}
	.bowl:global(.nom) :global(.kib) {
		animation: nom 0.3s steps(2) infinite;
	}
	@keyframes nom {
		50% {
			transform: translateY(-2px);
		}
	}
	@media (hover: none), (pointer: coarse), (prefers-reduced-motion: reduce) {
		.ground {
			height: 1.2rem;
		}
		.bowl {
			display: none; /* the cat only lives on devices with a real mouse */
		}
	}
	.meta {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 0.5rem 1.5rem;
		padding: 1.4rem 0 1.1rem;
		font-size: 0.7rem;
		color: var(--text-faint);
	}
	.badge {
		image-rendering: pixelated;
		display: block;
	}
	/* CRT phosphor: a character lights up under the cursor and slowly fades back. */
	.noise span {
		transition: color 1.4s ease-out, text-shadow 1.4s ease-out;
	}
	@media (hover: hover) {
		.noise span:hover {
			color: var(--green);
			text-shadow: 0 0 6px rgba(var(--green-rgb), 0.8);
			transition: none;
		}
	}
	.noise span:global(.lit) {
		color: var(--green);
		text-shadow: 0 0 6px rgba(var(--green-rgb), 0.8);
		transition: none;
	}
	@media (hover: hover) {
		.noise {
			user-select: all; /* one click selects the whole program, so it can be copied */
		}
	}
	@media (hover: none) {
		.noise {
			user-select: none;
			-webkit-user-select: none;
			-webkit-touch-callout: none;
			touch-action: pan-y;
		}
	}
	/* The "noise" is a program. It is meant to be faint, not hidden. */
	.noise {
		margin: 0;
		padding-bottom: 1.25rem;
		font-size: 0.55rem;
		line-height: 1.4;
		color: var(--ghost-2);
		word-break: break-all;
		/* JetBrains Mono turns "<-" into an arrow; the program must render character for character. */
		font-variant-ligatures: none;
		font-feature-settings: 'liga' 0, 'calt' 0;
	}
	@media (max-width: 760px) {
		.foot-top {
			grid-template-columns: 1fr 1fr;
			padding-top: 2rem;
		}
		.lead {
			grid-column: 1 / -1;
		}
	}

	/* the laser, and everything the cat plays with */
	.laser {
		position: fixed;
		left: 0;
		top: 0;
		width: 10px;
		height: 10px;
		margin: -5px 0 0 -5px;
		border-radius: 50%;
		background: #ff4d4d;
		box-shadow: 0 0 6px 2px rgba(255, 70, 70, 0.75), 0 0 22px 6px rgba(255, 70, 70, 0.35);
		pointer-events: none;
		z-index: 70;
		opacity: 0;
		transition: opacity 0.2s ease;
	}
	.laser:global(.on) {
		opacity: 1;
	}
	.fx {
		position: fixed;
		inset: 0;
		width: 100vw;
		height: 100vh;
		pointer-events: none;
		z-index: 60;
	}
	:global(.yarn) {
		position: fixed;
		left: 0;
		top: 0;
		width: 26px;
		height: 26px;
		margin: -13px 0 0 -13px;
		pointer-events: none;
		z-index: 65;
		transition: opacity 0.9s steps(6);
		image-rendering: pixelated;
	}
	:global(.yarn svg) {
		display: block;
		shape-rendering: crispEdges;
	}
	:global(.yarn.gone) {
		opacity: 0;
	}
</style>
