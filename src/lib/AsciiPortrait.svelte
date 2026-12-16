<script lang="ts">
	// The hero portrait, drawn as green-phosphor ASCII in JetBrains Mono: a dense grid, one green hue
	// from dim to near-white, and strong edges drawn with glyphs that follow their direction (| / - \)
	// so features read as hatched strokes. A CSS glow and scanlines finish the CRT look.
	// On load each character cycles through random glyphs and "decrypts" into the face.
	// Hover (or tap / focus) and the real photo opens out from that point to fill the frame;
	// leave and it closes back into the ASCII.
	import { onMount } from 'svelte';
	import { isLight, THEME_EVENT } from './theme';

	let {
		src = '/photo.jpg', // shown on reveal
		ascii = '/portrait-cutout.png', // transparent cutout the ASCII is drawn from (background removed)
		alt = 'Prakhar Khurana speaking at a podium'
	}: { src?: string; ascii?: string; alt?: string } = $props();

	// dark -> bright (on a dark background). A long ramp gives far more tonal detail than ' .:-=+*#%@'.
	const RAMP = " .`'^\",:;Il!i~+_-?][}{1)(|/tfjrxnuvczXYUJCLQ0OZmwqpdbkhao*#MW&8%B@$";
	const GLYPHS = '!<>-_/\\[]{}=+*^?#01$&%';

	let canvas = $state<HTMLCanvasElement>();
	let wrap = $state<HTMLDivElement>();
	let photoUrl = $state<string | null>(null);
	// Head-and-shoulders framing inside the square photo (fractions of its side), shared by the ASCII
	// and the revealed photo so they line up. The PK placeholder uses the whole square.
	const TIGHT = { x: 0.4, y: 0, s: 0.46 };
	const WHOLE = { x: 0, y: 0, s: 1 };
	let crop = $state(TIGHT);
	let hasPhoto = $state(true);
	let revealed = $state(false);
	let clip = $state('circle(0% at 50% 50%)');
	let animateClip = $state(false);

	const label = $derived(
		hasPhoto ? `${alt}, drawn in ASCII. Press to reveal the photo.` : 'ASCII monogram. Press to reveal.'
	);

	function fallbackImage(): HTMLCanvasElement {
		const c = document.createElement('canvas');
		c.width = c.height = 512;
		const g = c.getContext('2d')!;
		const grad = g.createLinearGradient(0, 0, 512, 512);
		grad.addColorStop(0, '#040F0F');
		grad.addColorStop(0.4, '#0C1818');
		grad.addColorStop(0.7, '#2D3A3A');
		grad.addColorStop(1, '#248232');
		g.fillStyle = grad;
		g.fillRect(0, 0, 512, 512);
		g.fillStyle = 'rgba(252, 255, 252,0.85)';
		g.font = '700 230px "Fira Code", ui-monospace, monospace';
		g.textAlign = 'center';
		g.textBaseline = 'middle';
		g.fillText('PK', 256, 270);
		return c;
	}

	onMount(() => {
		const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
		const ctx = canvas!.getContext('2d')!;
		let source: CanvasImageSource | null = null;
		let srcW = 1;
		let srcH = 1;
		// the colour photo, when the cutout came with one: richer tones for the person (the cutout is
		// a flattened grey); the cutout then only says where the person and props are
		let tone: HTMLImageElement | null = null;

		// grid state
		let cols = 0;
		let rows = 0;
		let cellW = 0;
		let cellH = 0;
		let chars: string[] = [];
		let shades: string[] = [];
		let glow: Float32Array = new Float32Array(0); // 0..1 per cell: the soft phosphor under each glyph
		let settleAt: Float64Array = new Float64Array(0);
		let raf = 0;
		let flickerTimer: ReturnType<typeof setInterval> | undefined;
		let visible = true;
		let disposed = false;

		// Phosphor ramp from the palette: near-black green -> #248232 -> #2BA84A -> a white-hot tip.
		const STOPS: [number, number, number, number][] = [
			[0, 14, 60, 26],
			[0.25, 36, 130, 50], // #248232
			[0.55, 43, 168, 74], // #2BA84A
			[0.8, 120, 230, 140],
			[1, 214, 255, 220] // toward #FCFFFC
		];
		// Light mode is ink on paper: Mint Cream page, ink from Ash Grey through Grey Olive to Granite.
		// There the picture stays positive by inverting tone: shadows get dense dark glyphs, highlights stay open.
		const INK: [number, number, number, number][] = [
			[0, 150, 164, 156], // between #B3BFB8 and #7E8D85
			[0.4, 126, 141, 133], // #7E8D85
			[0.7, 64, 80, 69],
			[1, 34, 44, 37] // a shade past #3C493F
		];
		let light = isLight();
		const shadeOf = (t: number) => {
			const k = Math.min(1, Math.max(0, t));
			const stops = light ? INK : STOPS;
			let j = 1;
			while (j < stops.length - 1 && k > stops[j][0]) j++;
			const a = stops[j - 1];
			const b = stops[j];
			const u = (k - a[0]) / (b[0] - a[0] || 1);
			const m = (p: number) => Math.round(a[p] + (b[p] - a[p]) * u) & ~3; // quantised: fewer fillStyle switches
			return `rgb(${m(1)},${m(2)},${m(3)})`;
		};
		// edge direction (degrees 0..180, y up) -> the glyph that draws it
		const edgeGlyph = (deg: number) => (deg < 22.5 || deg >= 157.5 ? '-' : deg < 67.5 ? '/' : deg < 112.5 ? '|' : '\\');

		function sample() {
			const S = canvas!.clientWidth;
			const dpr = Math.min(window.devicePixelRatio || 1, 2);
			canvas!.width = Math.round(S * dpr);
			canvas!.height = Math.round(S * dpr);
			ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

			// dense, like a phosphor terminal: ~3.6px cells
			cols = Math.round(Math.min(130, Math.max(92, S / 3.6)));
			cellW = S / cols;
			const fontSize = cellW / 0.6; // JetBrains Mono advance ≈ 0.6em
			rows = Math.max(1, Math.round(S / fontSize));
			cellH = S / rows;
			ctx.font = `600 ${fontSize.toFixed(2)}px "JetBrains Mono", ui-monospace, monospace`;
			ctx.textBaseline = 'middle';
			ctx.textAlign = 'center';

			// Draw an image into a cols x rows grid and read its pixels: a square crop biased upward (faces sit
			// in the top third), then the framing inside it. Must match .photo-frame / .photo sizing.
			// The downscale is done here, as a plain box average, not by drawImage: browsers resample
			// differently (Safari's high-quality filter overshoots at hard edges), and the cutout's alpha
			// decides person / prop / background, so a few units of overshoot turned the thin mic into
			// a band of dense '$' on iPhones. Drawing at ~8 px per cell with bilinear (no ringing) and
			// averaging in JS gives the same grid in every browser and at every size.
			const grid = (img: CanvasImageSource, w: number, h: number) => {
				const side = Math.min(w, h);
				const sw = crop.s * side;
				const D = Math.max(cols, rows, Math.min(Math.round(sw), Math.max(cols, rows) * 8));
				const off = document.createElement('canvas');
				off.width = off.height = D;
				const o = off.getContext('2d', { willReadFrequently: true })!;
				o.imageSmoothingEnabled = true;
				o.imageSmoothingQuality = 'low';
				o.drawImage(img, (w - side) / 2 + crop.x * side, (h - side) * 0.25 + crop.y * side, sw, sw, 0, 0, D, D);
				const src = o.getImageData(0, 0, D, D).data;
				const acc = new Float64Array(cols * rows * 5); // r*a, g*a, b*a, a, count
				for (let py = 0; py < D; py++) {
					const cy = Math.min(rows - 1, ((py * rows) / D) | 0);
					for (let pxl = 0; pxl < D; pxl++) {
						const cx = Math.min(cols - 1, ((pxl * cols) / D) | 0);
						const s = (py * D + pxl) * 4;
						const a = src[s + 3];
						const k = (cy * cols + cx) * 5;
						acc[k] += src[s] * a;
						acc[k + 1] += src[s + 1] * a;
						acc[k + 2] += src[s + 2] * a;
						acc[k + 3] += a;
						acc[k + 4]++;
					}
				}
				const out = new Uint8ClampedArray(cols * rows * 4);
				for (let i = 0; i < cols * rows; i++) {
					const k = i * 5;
					const sa = acc[k + 3];
					if (sa > 0) {
						out[i * 4] = acc[k] / sa; // colour weighted by alpha, as premultiplied filtering would
						out[i * 4 + 1] = acc[k + 1] / sa;
						out[i * 4 + 2] = acc[k + 2] / sa;
					}
					out[i * 4 + 3] = acc[k + 4] ? sa / acc[k + 4] : 0;
				}
				return out;
			};
			const px = grid(source!, srcW, srcH);
			const tp = tone ? grid(tone, tone.naturalWidth, tone.naturalHeight) : px;
			const lum = new Float32Array(cols * rows);
			// Cutout alpha encodes what each cell is: 0 background (blank), ~160 a flat prop drawn at its
			// grey value (podium, mic), 255 the person, shaded from the photo.
			const inside = new Uint8Array(cols * rows); // 0 bg, 1 flat prop, 2 tonal
			for (let i = 0; i < lum.length; i++) {
				const a = px[i * 4 + 3];
				// person edges blend 255 with 0 (stay tonal above ~165); props blend 160 with 0, so keep them down to 60
				inside[i] = a > 165 ? 2 : a > 60 ? 1 : 0;
				const q = inside[i] === 2 ? tp : px;
				lum[i] = (0.2126 * q[i * 4] + 0.7152 * q[i * 4 + 1] + 0.0722 * q[i * 4 + 2]) / 255;
			}
			// Unsharp mask: exaggerate local edges (eyes, jaw, hairline) so features survive the coarse grid.
			const blur = new Float32Array(lum.length);
			for (let y = 0; y < rows; y++) {
				for (let x = 0; x < cols; x++) {
					let sum = 0;
					let n = 0;
					for (let dy = -1; dy <= 1; dy++) {
						for (let dx = -1; dx <= 1; dx++) {
							const xx = x + dx, yy = y + dy;
							if (xx < 0 || yy < 0 || xx >= cols || yy >= rows) continue;
							sum += lum[yy * cols + xx];
							n++;
						}
					}
					blur[y * cols + x] = sum / n;
				}
			}
			// Sobel on the cell grid (before sharpening), per pixel of cell size so angles are true on screen.
			const at = (x: number, y: number) =>
				lum[Math.min(rows - 1, Math.max(0, y)) * cols + Math.min(cols - 1, Math.max(0, x))];
			const mag = new Float32Array(lum.length);
			const ang = new Float32Array(lum.length);
			for (let y = 0; y < rows; y++) {
				for (let x = 0; x < cols; x++) {
					const gx =
						(at(x + 1, y - 1) + 2 * at(x + 1, y) + at(x + 1, y + 1) - at(x - 1, y - 1) - 2 * at(x - 1, y) - at(x - 1, y + 1)) / cellW;
					const gy =
						(at(x - 1, y + 1) + 2 * at(x, y + 1) + at(x + 1, y + 1) - at(x - 1, y - 1) - 2 * at(x, y - 1) - at(x + 1, y - 1)) / cellH;
					const i = y * cols + x;
					mag[i] = Math.hypot(gx, gy);
					// the edge runs perpendicular to the gradient: (-gy, gx) on screen, (-gy, -gx) with y up
					const d = (Math.atan2(-gx, -gy) * 180) / Math.PI;
					ang[i] = ((d % 180) + 180) % 180;
				}
			}
			const mags = Array.from(mag.filter((_, i) => inside[i] === 2)).sort((a, b) => a - b);
			const edgeCut = mags.length ? mags[Math.floor(mags.length * 0.9)] : Infinity; // strongest 10% become strokes
			// Local contrast at a larger radius: a lit face pulls away from the dark hair and jacket around it.
			const R = Math.max(3, Math.round(cols / 18));
			const wide = new Float32Array(lum.length);
			for (let y = 0; y < rows; y++) {
				for (let x = 0; x < cols; x++) {
					let sum = 0;
					let n = 0;
					for (let yy = Math.max(0, y - R); yy <= Math.min(rows - 1, y + R); yy++) {
						for (let xx = Math.max(0, x - R); xx <= Math.min(cols - 1, x + R); xx++) {
							const j = yy * cols + xx;
							if (inside[j] !== 2) continue;
							sum += lum[j];
							n++;
						}
					}
					wide[y * cols + x] = n ? sum / n : lum[y * cols + x];
				}
			}
			for (let i = 0; i < lum.length; i++)
				if (inside[i] === 2) lum[i] = lum[i] + 0.45 * (lum[i] - blur[i]) + 0.7 * (lum[i] - wide[i]);
			// Stretch contrast between the 3rd and 97th percentile so faces read clearly.
			const sorted = Array.from(lum.filter((_, i) => inside[i] === 2)).sort((a, b) => a - b);
			if (!sorted.length) sorted.push(0, 1);
			const lo = sorted[Math.floor(sorted.length * 0.08)];
			const hi = sorted[Math.floor(sorted.length * 0.995)] || 1;
			chars = new Array(lum.length);
			shades = new Array(lum.length);
			glow = new Float32Array(lum.length);
			for (let i = 0; i < lum.length; i++) {
				if (!inside[i]) {
					chars[i] = ' ';
					shades[i] = '';
					continue;
				}
				if (inside[i] === 1) {
					// Coloured prop pixels (the cloud mark on the podium) stand out from the flat props.
					const r = px[i * 4], g = px[i * 4 + 1], b = px[i * 4 + 2];
					const mx = Math.max(r, g, b);
					if (mx > 30 && (mx - Math.min(r, g, b)) / mx > 0.3) {
						// coloured prop pixels (the logo on the podium) stay visible, in phosphor green
						chars[i] = '#';
						shades[i] = shadeOf(light ? 0.6 : 0.25);
						continue;
					}
					// Flat props are drawn as one thin stroke. Thin parts (the mic boom and head) follow their
					// centreline, so the stroke sits on the real boom, joins the head and has no stair-step gaps;
					// thick ones (the podium) keep only their top edge.
					const x = i % cols;
					const y = (i / cols) | 0;
					const prop = (xx: number, yy: number) =>
						xx >= 0 && yy >= 0 && xx < cols && yy < rows && inside[yy * cols + xx] === 1 ? 1 : 0;
					// run of prop cells through (x, y) along one axis: [start, length]
					const run = (vertical: boolean) => {
						let a = 0, b = 0;
						while (vertical ? prop(x, y - a - 1) : prop(x - a - 1, y)) a++;
						while (vertical ? prop(x, y + b + 1) : prop(x + b + 1, y)) b++;
						return { a, len: a + b + 1 };
					};
					const v = run(true);
					const h = run(false);
					const thin = Math.min(v.len, h.len) <= 7;
					if (!thin) {
						// thick prop: top edge only
						if (v.a > 0) {
							chars[i] = ' ';
							shades[i] = '';
							continue;
						}
						chars[i] = '-';
						shades[i] = shadeOf(light ? 0.65 : 0.3);
						continue;
					}
					// thin prop: the cell must be mid-run along its shorter axis (vertical for shallow strokes,
					// horizontal for steep ones), so the stroke is one cell wide at any angle
					const axisV = v.len <= h.len;
					const rn = axisV ? v : h;
					if (rn.a !== Math.floor((rn.len - 1) / 2)) {
						chars[i] = ' ';
						shades[i] = '';
						continue;
					}
					// direction: principal axis of the prop cells around this one (true on-screen units)
					let sxx = 0, syy = 0, sxy = 0, cnt = 0;
					for (let dy = -3; dy <= 3; dy++)
						for (let dx = -3; dx <= 3; dx++)
							if (prop(x + dx, y + dy)) {
								const ux = dx * cellW, uy = -dy * cellH; // y up
								sxx += ux * ux; syy += uy * uy; sxy += ux * uy; cnt++;
							}
					const deg = cnt > 2 ? (0.5 * Math.atan2(2 * sxy, sxx - syy) * 180) / Math.PI : 90;
					chars[i] = edgeGlyph(((deg % 180) + 180) % 180);
					shades[i] = shadeOf(light ? 0.65 : 0.3);
					continue;
				}
				// Dark areas fall to black, like a phosphor screen: the light on the face carries the picture.
				const u = Math.min(1, Math.max(0, (lum[i] - lo) / (hi - lo || 1)));
				const t = u * u * (3 - 2 * u); // S-curve: deep blacks, hot highlights, like the phosphor references
				if (mag[i] >= edgeCut && t > 0.3) {
					// a strong edge: a stroke in its own direction, lit at least mid-bright
					chars[i] = edgeGlyph(ang[i]);
					shades[i] = light ? shadeOf(0.85) : shadeOf(Math.max(t, 0.5));
					glow[i] = t;
					continue;
				}
				// light mode: ink from the raw tone, eased so only the deepest shadows go dense and the
				// face keeps its features instead of filling in
				const v = light ? 0.95 * Math.pow(1 - u, 1.45) : t;
				chars[i] = RAMP[Math.round(v * (RAMP.length - 1))];
				shades[i] = shadeOf(light ? 0.4 + v * 0.6 : v);
				glow[i] = t;
			}
		}

		const rand = (s: string) => s[(Math.random() * s.length) | 0];

		let GLOW = 'rgb(43,168,74)'; // #2BA84A; Celadon in light mode
		let GLOW_MAX = 0.5;
		const applyTheme = () => {
			light = isLight();
			GLOW = light ? 'rgb(162,227,196)' : 'rgb(43,168,74)';
			GLOW_MAX = light ? 0.55 : 0.5;
		};
		applyTheme();
		
		function drawCell(i: number, ch: string, shade: string) {
			const x = (i % cols) * cellW;
			const y = ((i / cols) | 0) * cellH;
			ctx.clearRect(x, y, cellW, cellH);
			if (glow[i] > 0.04) {
				ctx.globalAlpha = glow[i] * GLOW_MAX;
				ctx.fillStyle = GLOW;
				ctx.fillRect(x, y, cellW, cellH);
				ctx.globalAlpha = 1;
			}
			if (ch === ' ') return;
			ctx.fillStyle = shade;
			ctx.fillText(ch, x + cellW / 2, y + cellH / 2);
		}

		function drawAll(now: number) {
			const S = canvas!.clientWidth;
			ctx.clearRect(0, 0, S, S);
			// the soft tone under the glyphs, only where a cell has settled (the scramble stays pure text)
			ctx.fillStyle = GLOW;
			for (let i = 0; i < chars.length; i++) {
				if (glow[i] <= 0.04 || now < settleAt[i]) continue;
				ctx.globalAlpha = glow[i] * GLOW_MAX;
				ctx.fillRect((i % cols) * cellW, ((i / cols) | 0) * cellH, cellW, cellH);
			}
			ctx.globalAlpha = 1;
			let pending = false;
			let last = '';
			for (let i = 0; i < chars.length; i++) {
				let ch = chars[i];
				let shade = shades[i];
				if (now < settleAt[i]) {
					pending = true;
					ch = rand(GLYPHS);
					shade = light ? '#7E8D85' : '#1d6b2c';
				}
				if (ch === ' ') continue;
				if (shade !== last) {
					ctx.fillStyle = shade;
					last = shade;
				}
				ctx.fillText(ch, (i % cols) * cellW + cellW / 2, ((i / cols) | 0) * cellH + cellH / 2);
			}
			return pending;
		}

		let lastFrame = 0;
		function loop(now: number) {
			if (disposed) return;
			if (now - lastFrame < 33) {
				raf = requestAnimationFrame(loop); // ~30 fps is plenty for a scramble
				return;
			}
			lastFrame = now;
			if (drawAll(now)) raf = requestAnimationFrame(loop);
			else startFlicker();
		}

		/** Decrypt: every cell scrambles, then settles top-to-bottom with jitter. */
		function decrypt() {
			cancelAnimationFrame(raf);
			const start = performance.now();
			settleAt = new Float64Array(chars.length);
			if (reduceMotion) {
				drawAll(start);
				return;
			}
			for (let i = 0; i < chars.length; i++) {
				const row = (i / cols) | 0;
				settleAt[i] = start + 200 + (row / rows) * 700 + Math.random() * 600;
			}
			raf = requestAnimationFrame(loop);
		}

		/** A few characters glitch now and then, so the terminal feels alive. Cheap: redraws single cells. */
		function startFlicker() {
			if (reduceMotion || flickerTimer) return;
			flickerTimer = setInterval(() => {
				if (!visible || revealed) return;
				for (let k = 0; k < 3; k++) {
					const i = (Math.random() * chars.length) | 0;
					if (chars[i] === ' ') continue;
					drawCell(i, rand(GLYPHS), light ? '#2A6E4E' : 'rgb(196,255,206)');
					setTimeout(() => !disposed && drawCell(i, chars[i], shades[i]), 140 + Math.random() * 160);
				}
			}, 220);
		}

		function setup(img: CanvasImageSource, w: number, h: number) {
			source = img;
			srcW = w;
			srcH = h;
			sample();
			decrypt();
		}

		const load = (url: string) =>
			new Promise<HTMLImageElement>((resolve, reject) => {
				const im = new Image();
				im.decoding = 'async';
				im.onload = () => resolve(im);
				im.onerror = reject;
				im.src = url;
			});

		// ASCII comes from the background-free cutout; the reveal shows the real photo.
		// If the cutout is missing, draw from the photo; if both are missing, use the PK placeholder.
		async function boot() {
			await document.fonts?.ready; // glyph widths must be right before the first draw
			const [cut, photo] = await Promise.allSettled([load(ascii), load(src)]);
			if (disposed) return;
			if (photo.status === 'fulfilled') photoUrl = src;
			if (cut.status === 'fulfilled' && photo.status === 'fulfilled') tone = photo.value;
			const base = cut.status === 'fulfilled' ? cut.value : photo.status === 'fulfilled' ? photo.value : null;
			if (base) return setup(base, base.naturalWidth, base.naturalHeight);
			hasPhoto = false;
			crop = WHOLE;
			const fb = fallbackImage();
			photoUrl = fb.toDataURL('image/png');
			setup(fb, fb.width, fb.height);
		}
		boot();

		let lastW = 0;
		const ro = new ResizeObserver(() => {
			if (!source) return;
			// only a real width change needs the expensive resample (not a mobile URL-bar height change)
			const w = Math.round(canvas!.clientWidth);
			if (w === lastW) return;
			lastW = w;
			sample();
			drawAll(performance.now());
		});
		ro.observe(canvas!);

		const io = new IntersectionObserver(([e]) => (visible = e.isIntersecting));
		io.observe(canvas!);

		const onTheme = () => {
			applyTheme();
			if (!source) return;
			sample();
			drawAll(performance.now());
		};
		window.addEventListener(THEME_EVENT, onTheme);

		return () => {
			disposed = true;
			cancelAnimationFrame(raf);
			clearInterval(flickerTimer);
			ro.disconnect();
			io.disconnect();
			window.removeEventListener(THEME_EVENT, onTheme);
		};
	});

	// ---- reveal: the photo opens as a circle from the pointer until it fills the frame ----
	function pointAt(e: { clientX: number; clientY: number }) {
		const r = wrap!.getBoundingClientRect();
		const pct = (v: number) => Math.min(100, Math.max(0, v * 100)).toFixed(1);
		return `${pct((e.clientX - r.left) / r.width)}% ${pct((e.clientY - r.top) / r.height)}%`;
	}
	let openRaf = 0;
	function open(at: string) {
		if (!photoUrl) return;
		cancelAnimationFrame(openRaf);
		if (revealed) {
			// re-entering mid-close: keep the transition on and grow from where the clip is now
			animateClip = true;
			clip = `circle(150% at ${at})`;
			return;
		}
		animateClip = false;
		clip = `circle(0% at ${at})`;
		revealed = true;
		// next frame: animate out to cover the whole square (corner distance ≈ 142% of half-size)
		openRaf = requestAnimationFrame(() => {
			openRaf = requestAnimationFrame(() => {
				animateClip = true;
				clip = `circle(150% at ${at})`;
			});
		});
	}
	function close(at: string) {
		cancelAnimationFrame(openRaf); // a pending open must not undo this close
		animateClip = true;
		clip = `circle(0% at ${at})`;
		revealed = false;
	}
	function onEnter(e: PointerEvent) {
		if (e.pointerType === 'mouse') open(pointAt(e));
	}
	function onLeave(e: PointerEvent) {
		if (e.pointerType === 'mouse') close(pointAt(e));
	}
	function onKey(e: KeyboardEvent) {
		if (e.key !== 'Enter' && e.key !== ' ') return;
		e.preventDefault();
		if (revealed) close('50% 50%');
		else open('50% 50%');
	}
	let down = { x: 0, y: 0, t: 0 };
	function onDown(e: PointerEvent) {
		down = { x: e.clientX, y: e.clientY, t: performance.now() };
	}
	function onTap(e: PointerEvent) {
		if (e.pointerType === 'mouse') return;
		// the end of a scroll swipe is not a tap
		if (Math.hypot(e.clientX - down.x, e.clientY - down.y) > 10 || performance.now() - down.t > 500) return;
		if (revealed) close(pointAt(e));
		else open(pointAt(e));
	}
</script>

<div
	class="ascii"
	bind:this={wrap}
	role="button"
	aria-label={label}
	aria-pressed={revealed}
	tabindex="0"
	onpointerenter={onEnter}
	onpointerleave={onLeave}
	onpointerdown={onDown}
	onpointerup={onTap}
	onkeydown={onKey}
	onblur={() => revealed && close('50% 50%')}
>
	<canvas bind:this={canvas} aria-hidden="true"></canvas>
	{#if photoUrl}
		<div class="photo-frame" class:animate={animateClip} style:clip-path={clip} aria-hidden="true">
			<img
				class="photo"
				src={photoUrl}
				alt=""
				draggable="false"
				style:width="{100 / crop.s}%"
				style:left="{(-crop.x / crop.s) * 100}%"
				style:top="{(-crop.y / crop.s) * 100}%"
			/>
		</div>
	{/if}
</div>

<style>
	.ascii {
		position: relative;
		width: 100%;
		height: 100%;
		background: #040F0F;
		overflow: hidden;
		cursor: crosshair;
		outline: none;
		user-select: none;
		-webkit-user-select: none;
		touch-action: manipulation;
	}
	.ascii:focus-visible {
		box-shadow: inset 0 0 0 1px var(--text);
	}
	canvas {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		display: block;
		/* phosphor bloom: a tight halo plus a wide soft one */
		filter: drop-shadow(0 0 1px rgba(43, 168, 74, 0.6)) drop-shadow(0 0 5px rgba(43, 168, 74, 0.16));
	}
	@media (max-width: 800px) {
		canvas {
			filter: drop-shadow(0 0 1.5px rgba(43, 168, 74, 0.55)); /* one blur pass, not two, on phone GPUs */
		}
	}
	/* CRT scanlines and a soft vignette: over the ASCII, under the revealed photo */
	.ascii::after {
		content: '';
		position: absolute;
		inset: 0;
		pointer-events: none;
		background:
			repeating-linear-gradient(to bottom, rgba(4, 15, 15, 0) 0 2px, rgba(4, 15, 15, 0.22) 2px 3px),
			radial-gradient(120% 100% at 50% 45%, transparent 60%, rgba(4, 15, 15, 0.7));
		z-index: 1;
	}
	/* light mode: a mint page, no phosphor bloom, faint granite scanlines and no dark vignette */
	:global(:root[data-theme='light']) .ascii {
		background: #F0F7F4;
	}
	:global(:root[data-theme='light']) canvas {
		filter: none;
	}
	:global(:root[data-theme='light']) .ascii::after {
		background: repeating-linear-gradient(to bottom, transparent 0 2px, rgba(60, 73, 63, 0.05) 2px 3px);
	}
	/* clips the reveal to the frame; the photo inside is scaled and shifted to the same framing */
	.photo-frame {
		position: absolute;
		inset: 0;
		overflow: hidden;
		pointer-events: none;
		z-index: 2;
	}
	.photo {
		position: absolute;
		max-width: none;
		aspect-ratio: 1 / 1;
		height: auto;
		object-fit: cover;
		object-position: 50% 25%;
	}
	.photo-frame {
		will-change: clip-path;
	}
	.photo-frame.animate {
		transition: clip-path 0.75s cubic-bezier(0.65, 0, 0.35, 1);
	}
</style>
