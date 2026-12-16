<script lang="ts">
	// The experience boulder. A flat-shaded climber on the wall: hands and feet sit on holds and one
	// limb at a time moves to the next hold. The body is posed actively, like a person holding
	// themselves: the torso steers toward a balanced pose over its contact points (critically damped,
	// so it eases in without swinging), and arms and legs are solved with two-bone IK every frame.
	// Scrolling drives the route; each role is a big hold, first internship at the bottom, current
	// role at the top. When a hand closes on a role's hold, `onreach` reveals that role.
	import { onMount } from 'svelte';
	import { isLight, THEME_EVENT } from './theme';

	let {
		count,
		labels,
		progress,
		quick = false,
		onreach,
		onpick
	}: {
		count: number;
		/** true while jumping straight to a tapped role: no pause at the roles in between */
		quick?: boolean;
		/** company name drawn next to each role's hold, bottom first */
		labels: string[];
		/** 0 .. count-1 (fractional) from the page's scroll position */
		progress: number;
		onreach: (i: number) => void;
		onpick: (i: number) => void;
	} = $props();

	let wrap: HTMLDivElement;
	let canvas: HTMLCanvasElement;
	let hover = $state(false);

	let target = 0;
	let quickFlag = false;
	$effect(() => {
		quickFlag = quick;
	});
	$effect(() => {
		target = progress;
	});

	// ---------------------------------------------------------------- look
	// one palette per theme; the canvas re-reads it when the theme changes
	const PALETTES = {
		dark: {
			skin: '#c08a5f',
			shirt: '#248232',
			shorts: '#2D3A3A',
			shoe: '#C8CECC',
			shadow: 'rgba(0, 0, 0, 0.42)',
			bolt: 'rgba(0, 0, 0, 0.3)',
			wall: '#0C1818', // matches --surface
			dots: 'rgba(252, 255, 252, 0.045)',
			route: ['#2BA84A', '#248232', '#C8CECC', '#4C5857'],
			label: { on: '#2BA84A', done: '#9FA6A5', next: '#7B8785' }
		},
		// Granite #3C493F · Grey Olive #7E8D85 · Ash Grey #B3BFB8 · Mint Cream #F0F7F4 · Celadon #A2E3C4
		light: {
			skin: '#c08a5f',
			shirt: '#A2E3C4',
			shorts: '#3C493F',
			shoe: '#F0F7F4',
			shadow: 'rgba(60, 73, 63, 0.22)',
			bolt: 'rgba(60, 73, 63, 0.35)',
			wall: '#E6EFEA', // matches --surface
			dots: 'rgba(60, 73, 63, 0.09)',
			route: ['#A2E3C4', '#3C493F', '#7E8D85', '#5FB58C'],
			label: { on: '#2A6E4E', done: '#56645B', next: '#5F6D65' }
		}
	};
	let pal = PALETTES.dark;

	// ---------------------------------------------------------------- body (world units)
	const SHOULDER_W = 30;
	const HIP_W = 26;
	const TORSO = 62;
	const UPPER_ARM = 44;
	const FOREARM = 44;
	const THIGH = 48;
	const SHIN = 48;
	const HEAD_R = 21;
	const LIMB_W = 11;

	// ---------------------------------------------------------------- route
	// Vertical spacing between consecutive holds. Hands and feet share one zig-zag line, so the low
	// foot to the high hand is always one gap longer than either side of the body: a small gap with
	// the body spanning six of them keeps both sides and that diagonal inside a relaxed reach.
	const D = 32;
	const HAND_OFFSET = 6; // hands sit this many holds above the low foot
	const STEPS_PER_ROLE = 2;

	function rng(seed: number) {
		return () => {
			seed = (seed * 1664525 + 1013904223) % 4294967296;
			return seed / 4294967296;
		};
	}

	onMount(() => {
		const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
		const ctx = canvas.getContext('2d')!;
		const rand = rng(42);

		// ---- holds: a zig-zag line of route holds; every STEPS_PER_ROLE-th hand hold is a role
		type Hold = { x: number; y: number; r: number; color: number; shape: number[]; rot: number; role: number; bolts: number };
		const blob = (n: number) => Array.from({ length: n }, () => 0.75 + rand() * 0.38);
		const roleHold = (i: number) => HAND_OFFSET + 1 + i * STEPS_PER_ROLE; // the upper hand's hold at a stop
		const totalHolds = roleHold(count - 1) + 3;
		const roleAt = new Map<number, number>();
		for (let i = 0; i < count; i++) roleAt.set(roleHold(i), i);

		const holds: Hold[] = [];
		for (let h = 0; h < totalHolds; h++) {
			const sd = h % 2 === 0 ? 1 : -1; // odd holds (the role holds) on the left
			const role = roleAt.get(h) ?? -1;
			holds.push({
				x: sd * (role >= 0 ? 46 : 42) + (rand() - 0.5) * 12,
				y: -h * D + (rand() - 0.5) * 8,
				r: role >= 0 ? 20 : 10 + rand() * 4,
				color: (((h * 7 + 3) % 4) + 4) % 4, // index into the palette's route colours (h can be negative)
				shape: blob(role >= 0 ? 11 : 8),
				rot: rand() * Math.PI * 2,
				role,
				bolts: role >= 0 ? 2 : 1
			});
		}
		// a few loose holds off the route, so it reads as a wall rather than a ladder
		const decor: Hold[] = [];
		for (let h = -4; h < totalHolds + 6; h += 3) {
			const sd = rand() < 0.5 ? -1 : 1;
			decor.push({
				x: sd * (110 + rand() * 150),
				y: -h * D + (rand() - 0.5) * 60,
				r: 9 + rand() * 12,
				color: (((h * 5 + 9) % 4) + 4) % 4,
				shape: blob(8),
				rot: rand() * Math.PI * 2,
				role: -1,
				bolts: 1
			});
		}

		// contact point of a hand / foot on a hold
		const handAt = (h: number) => ({ x: holds[h].x, y: holds[h].y - holds[h].r * 0.15 });
		const footAt = (h: number) => ({ x: holds[h].x, y: holds[h].y - holds[h].r * 0.35 });
		const side = (h: number) => (h % 2 === 0 ? 'r' : 'l');

		// Pose at route position T (fractional). At step s the feet are on holds s, s+1 and the hands
		// on s+6, s+7. Moving to s+1: the low foot steps from s to s+2, the body stands up on it, then
		// the hand on the same side reaches from s+6 to s+8.
		const ease = (u: number) => (u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u));
		type V = { x: number; y: number };
		type Ends = { fl: V; fr: V; hl: V; hr: V; mv: 'fl' | 'fr' | 'hl' | 'hr' | null };
		function swing(a: V, c: V, u: number, out: number, lift: number): V {
			const e = ease(u);
			const s = Math.sin(Math.PI * e);
			return { x: a.x + (c.x - a.x) * e + out * s, y: a.y + (c.y - a.y) * e - lift * s };
		}
		const maxT = (count - 1) * STEPS_PER_ROLE;
		function limbs(T: number): Ends {
			T = Math.max(0, Math.min(maxT, T));
			const s = Math.max(0, Math.min(Math.floor(T), maxT - 1));
			const u = T - s;
			const ends = { mv: null } as Ends;
			const put = (key: string, v: V) => ((ends as unknown as Record<string, V>)[key] = v);
			const fu = u / 0.42;
			const hu = (u - 0.55) / 0.45;
			put('f' + side(s), swing(footAt(s), footAt(s + 2), fu, side(s) === 'l' ? -10 : 10, 6));
			put('f' + side(s + 1), footAt(s + 1));
			const lo = s + HAND_OFFSET;
			put('h' + side(lo), swing(handAt(lo), handAt(lo + 2), hu, side(lo) === 'l' ? -12 : 12, 10));
			put('h' + side(lo + 1), handAt(lo + 1));
			// the limb in the air (if any) carries no weight
			if (fu > 0 && fu < 1) ends.mv = ('f' + side(s)) as Ends['mv'];
			else if (hu > 0 && hu < 1) ends.mv = ('h' + side(lo)) as Ends['mv'];
			return ends;
		}

		// ---- body
		// The torso is one rigid piece: a centre, a lean angle (0 = upright, + = top leans right) and
		// their velocities. Joints are recomputed from it every frame, so nothing dangles or drifts.
		const b = {
			head: { x: 0, y: 0 }, sl: { x: 0, y: 0 }, sr: { x: 0, y: 0 }, hl: { x: 0, y: 0 }, hr: { x: 0, y: 0 },
			el: { x: 0, y: 0 }, er: { x: 0, y: 0 }, al: { x: 0, y: 0 }, ar: { x: 0, y: 0 },
			kl: { x: 0, y: 0 }, kr: { x: 0, y: 0 }, fl: { x: 0, y: 0 }, fr: { x: 0, y: 0 }
		};
		const tor = { x: 0, y: 0, a: 0, vx: 0, vy: 0, va: 0 };
		const ARM = UPPER_ARM + FOREARM;
		const LEG = THIGH + SHIN;
		const OMEGA = 7.5; // spring rate: the torso settles in ~0.5s, critically damped (no overshoot)
		const MAX_LEAN = 0.38; // radians, ~22 degrees

		function frameOf(x: number, y: number, a: number) {
			const ux = Math.sin(a); // torso axis, pointing up the body
			const uy = -Math.cos(a);
			const rx = Math.cos(a); // across the body, to the climber's right
			const ry = Math.sin(a);
			const sc = { x: x + (ux * TORSO) / 2, y: y + (uy * TORSO) / 2 };
			const hc = { x: x - (ux * TORSO) / 2, y: y - (uy * TORSO) / 2 };
			return {
				ux, uy, sc,
				sl: { x: sc.x - (rx * SHOULDER_W) / 2, y: sc.y - (ry * SHOULDER_W) / 2 },
				sr: { x: sc.x + (rx * SHOULDER_W) / 2, y: sc.y + (ry * SHOULDER_W) / 2 },
				hl: { x: hc.x - (rx * HIP_W) / 2, y: hc.y - (ry * HIP_W) / 2 },
				hr: { x: hc.x + (rx * HIP_W) / 2, y: hc.y + (ry * HIP_W) / 2 }
			};
		}

		// Arms and legs are never stretched past ~97% of their length: if a contact is out of reach,
		// the torso moves toward it (a few relaxation passes over all four limbs).
		function keepInReach(t: { x: number; y: number; a: number }, e: Ends) {
			for (let it = 0; it < 6; it++) {
				const f = frameOf(t.x, t.y, t.a);
				for (const [root, end, max] of [
					[f.sl, e.hl, ARM * 0.97], [f.sr, e.hr, ARM * 0.97],
					[f.hl, e.fl, LEG * 0.97], [f.hr, e.fr, LEG * 0.97]
				] as const) {
					const dx = end.x - root.x;
					const dy = end.y - root.y;
					const d = Math.hypot(dx, dy);
					if (d > max) {
						t.x += (dx / d) * (d - max) * 0.6;
						t.y += (dy / d) * (d - max) * 0.6;
					}
				}
			}
		}

		// Where a balanced climber would put their torso for these contacts: hips over the weighted
		// feet, leaning toward the hands, with the weight off the moving limb.
		function goal(e: Ends) {
			const w = (key: Ends['mv']) => (e.mv === key ? 0.15 : 1);
			const wfl = w('fl'), wfr = w('fr'), whl = w('hl'), whr = w('hr');
			const feet = { x: (e.fl.x * wfl + e.fr.x * wfr) / (wfl + wfr), y: (e.fl.y * wfl + e.fr.y * wfr) / (wfl + wfr) };
			const hands = { x: (e.hl.x * whl + e.hr.x * whr) / (whl + whr), y: (e.hl.y * whl + e.hr.y * whr) / (whl + whr) };
			// good technique: knees bent, arms long. The hips set the pose; the torso points toward the
			// hands and the arms take up the rest (keepInReach lifts the body if a hand is too far).
			const hip = { x: feet.x + (hands.x - feet.x) * 0.3, y: feet.y - LEG * 0.66 };
			const sh = { x: hands.x + (feet.x - hands.x) * 0.15, y: hands.y + ARM * 0.8 };
			const a = Math.max(-MAX_LEAN, Math.min(MAX_LEAN, Math.atan2(sh.x - hip.x, hip.y - sh.y)));
			const t = { x: hip.x + (Math.sin(a) * TORSO) / 2, y: hip.y - (Math.cos(a) * TORSO) / 2, a };
			keepInReach(t, e);
			return t;
		}

		// two-bone IK: place the middle joint (elbow / knee) so both segments keep their length,
		// bending to the outside (out = -1 left, +1 right) and a little downward
		function ik(root: V, end: V, l1: number, l2: number, out: number, j: V) {
			const dx = end.x - root.x;
			const dy = end.y - root.y;
			const d0 = Math.hypot(dx, dy) || 0.0001;
			const d = Math.max(Math.abs(l1 - l2) + 0.5, Math.min(l1 + l2 - 0.01, d0));
			const ux = dx / d0;
			const uy = dy / d0;
			const A = Math.acos(Math.max(-1, Math.min(1, (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d))));
			const mx = (root.x + end.x) / 2;
			const my = (root.y + end.y) / 2;
			let best = -Infinity;
			for (const sgn of [1, -1]) {
				const c = Math.cos(A * sgn);
				const s2 = Math.sin(A * sgn);
				const x = root.x + (ux * c - uy * s2) * l1;
				const y = root.y + (ux * s2 + uy * c) * l1;
				const score = (x - mx) * out + 0.35 * (y - my);
				if (score > best) {
					best = score;
					j.x = x;
					j.y = y;
				}
			}
		}

		let clock = 0;
		function pose(e: Ends) {
			const f = frameOf(tor.x, tor.y, tor.a);
			Object.assign(b.sl, f.sl);
			Object.assign(b.sr, f.sr);
			Object.assign(b.hl, f.hl);
			Object.assign(b.hr, f.hr);
			Object.assign(b.al, e.hl);
			Object.assign(b.ar, e.hr);
			Object.assign(b.fl, e.fl);
			Object.assign(b.fr, e.fr);
			ik(b.sl, b.al, UPPER_ARM, FOREARM, -1, b.el);
			ik(b.sr, b.ar, UPPER_ARM, FOREARM, 1, b.er);
			ik(b.hl, b.fl, THIGH, SHIN, -1, b.kl);
			ik(b.hr, b.fr, THIGH, SHIN, 1, b.kr);
			// head up the torso axis, turned slightly toward a reaching hand
			const look = e.mv === 'hl' ? -3 : e.mv === 'hr' ? 3 : 0;
			b.head.x = f.sc.x + f.ux * 27 + look;
			b.head.y = f.sc.y + f.uy * 27;
		}

		function step(dt: number, e: Ends) {
			clock += dt;
			const g = goal(e);
			g.y += Math.sin(clock * 2.1) * 0.7; // breathing
			// critically damped spring toward the goal: x'' = w^2 (goal - x) - 2 w x'
			const k2 = OMEGA * OMEGA;
			const c = 2 * OMEGA;
			tor.vx += (k2 * (g.x - tor.x) - c * tor.vx) * dt;
			tor.vy += (k2 * (g.y - tor.y) - c * tor.vy) * dt;
			tor.va += (k2 * (g.a - tor.a) - c * tor.va) * dt;
			tor.x += tor.vx * dt;
			tor.y += tor.vy * dt;
			tor.a += tor.va * dt;
			keepInReach(tor, e);
			pose(e);
		}

		function placeBody(T: number) {
			const e = limbs(T);
			const g = goal(e);
			Object.assign(tor, { x: g.x, y: g.y, a: g.a, vx: 0, vy: 0, va: 0 });
			pose(e);
		}

		// ---------------------------------------------------------------- view
		let W = 0;
		let H = 0;
		let k = 1;
		let focus = { x: 0, y: 0, w: 0, h: 0 };
		let camY = 0;

		function layout() {
			const r = wrap.getBoundingClientRect();
			W = r.width;
			H = r.height;
			const dpr = Math.min(window.devicePixelRatio || 1, 2);
			canvas.width = Math.round(W * dpr);
			canvas.height = Math.round(H * dpr);
			const mobile = W < 760;
			// desktop: the climb fills the left ~52% and the role card sits on the right;
			// mobile: the wall gets its own box above the role card, and the climb fills all of it
			// on phones the climber sits right of centre so left-hand role labels never clip
			focus = mobile ? { x: W * 0.2, y: 0, w: W * 0.8, h: H } : { x: 0, y: 0, w: W * 0.52, h: H };
			// the climber stands about 40% of the climbing area's height
			k = Math.max(0.42, Math.min(1.35, (focus.h * 0.42) / 230, focus.w / 380));
		}

		const toScreen = (x: number, y: number) => ({
			x: focus.x + focus.w / 2 + x * k,
			y: focus.y + focus.h * 0.55 + (y - camY) * k
		});

		function blobPath(cx: number, cy: number, r: number, shape: number[], rot: number) {
			const n = shape.length;
			const pts = shape.map((m, i) => {
				const a = rot + (i / n) * Math.PI * 2;
				return { x: cx + Math.cos(a) * r * m, y: cy + Math.sin(a) * r * m * 0.88 };
			});
			ctx.beginPath();
			for (let i = 0; i <= n; i++) {
				const p0 = pts[i % n];
				const p1 = pts[(i + 1) % n];
				const mx = (p0.x + p1.x) / 2;
				const my = (p0.y + p1.y) / 2;
				if (i === 0) ctx.moveTo(mx, my);
				else ctx.quadraticCurveTo(p0.x, p0.y, mx, my);
			}
			ctx.closePath();
		}

		// the company name beside each role's hold, on the side away from the route
		let mono = 'monospace';
		const labelBoxes: { role: number; x: number; y: number; w: number; h: number }[] = [];
		function drawLabel(h: Hold) {
			const c = toScreen(h.x, h.y);
			if (c.y < -40 || c.y > H + 40) return;
			const dir = h.x < 0 ? -1 : 1;
			const size = Math.round(Math.max(10, Math.min(12.5, 11 * k)));
			const gap = h.r * k + 10;
			const x0 = c.x + dir * gap;
			const x1 = x0 + dir * 14;
			const state = h.role === reached ? 'on' : h.role < reached ? 'done' : 'next';
			const col = pal.label[state];
			ctx.strokeStyle = col;
			ctx.globalAlpha = 0.6;
			ctx.lineWidth = 1;
			ctx.beginPath();
			ctx.moveTo(x0, c.y);
			ctx.lineTo(x1, c.y);
			ctx.stroke();
			ctx.globalAlpha = 1;
			ctx.font = `${state === "on" ? 500 : 400} ${size}px ${mono}`;
			ctx.textAlign = dir < 0 ? 'right' : 'left';
			ctx.textBaseline = 'middle';
			ctx.fillStyle = col;
			const text = labels[h.role] ?? '';
			const tx = x1 + dir * 6;
			ctx.fillText(text, tx, c.y);
			const w = ctx.measureText(text).width;
			labelBoxes.push({ role: h.role, x: dir < 0 ? tx - w : tx, y: c.y - size, w, h: size * 2 });
		}

		// a over b at opacity t, as an opaque colour (both #rrggbb)
		function blend(a: string, b: string, t: number) {
			const ch = (hex: string, i: number) => parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16);
			const m = (i: number) => Math.round(ch(a, i) * t + ch(b, i) * (1 - t));
			return `rgb(${m(0)},${m(1)},${m(2)})`;
		}

		function drawHold(h: Hold, alpha: number) {
			const c = toScreen(h.x, h.y);
			const r = h.r * k;
			if (c.y < -r * 2 || c.y > H + r * 2) return;
			// A faded hold is drawn opaque in a colour pre-blended with the wall: drawing it
			// translucent let its own shadow show through and read as a skewed double.
			ctx.globalAlpha = alpha;
			ctx.fillStyle = pal.shadow;
			blobPath(c.x + 3 * k, c.y + 4 * k, r, h.shape, h.rot);
			ctx.fill();
			ctx.globalAlpha = 1;
			ctx.fillStyle = alpha < 1 ? blend(pal.route[h.color], pal.wall, alpha) : pal.route[h.color];
			blobPath(c.x, c.y, r, h.shape, h.rot);
			ctx.fill();
			ctx.globalAlpha = alpha;
			ctx.fillStyle = pal.bolt;
			const bolts = h.bolts === 2 ? [[-0.32, 0.3], [0.28, -0.25]] : [[0, 0]];
			for (const [bx, by] of bolts) {
				ctx.beginPath();
				ctx.arc(c.x + bx * r, c.y + by * r, Math.max(1.5, 2.6 * k), 0, Math.PI * 2);
				ctx.fill();
			}
			ctx.globalAlpha = 1;
		}

		function line(a: V, c: V, w: number, col: string, ox: number, oy: number) {
			const p = toScreen(a.x, a.y);
			const q = toScreen(c.x, c.y);
			ctx.strokeStyle = col;
			ctx.lineWidth = w * k;
			ctx.beginPath();
			ctx.moveTo(p.x + ox, p.y + oy);
			ctx.lineTo(q.x + ox, q.y + oy);
			ctx.stroke();
		}
		const lerp = (a: V, c: V, t: number): V => ({ x: a.x + (c.x - a.x) * t, y: a.y + (c.y - a.y) * t });

		function drawClimber(shadow: boolean) {
			const ox = shadow ? 4 * k : 0;
			const oy = shadow ? 5 * k : 0;
			const c = (col: string) => (shadow ? pal.shadow : col);
			ctx.lineCap = 'round';
			ctx.lineJoin = 'round';

			// legs: shorts over the upper thigh, then skin, then a shoe across the foot
			for (const [hip, knee, foot, dir] of [
				[b.hl, b.kl, b.fl, -1],
				[b.hr, b.kr, b.fr, 1]
			] as const) {
				line(hip, knee, LIMB_W, c(pal.skin), ox, oy);
				line(knee, foot, LIMB_W, c(pal.skin), ox, oy);
				line(hip, lerp(hip, knee, 0.5), LIMB_W + 3, c(pal.shorts), ox, oy);
				const dx = foot.x - knee.x;
				const dy = foot.y - knee.y;
				const d = Math.hypot(dx, dy) || 1;
				const ux = dx / d;
				const uy = dy / d;
				const ang = 1.2 * dir;
				const sx = ux * Math.cos(ang) - uy * Math.sin(ang);
				const sy = ux * Math.sin(ang) + uy * Math.cos(ang);
				line(
					{ x: foot.x - sx * 7, y: foot.y - sy * 7 },
					{ x: foot.x + sx * 9, y: foot.y + sy * 9 },
					LIMB_W + 3,
					c(pal.shoe),
					ox,
					oy
				);
			}

			// torso: shirt quad with the shorts' waistband across the bottom
			const quad = (pts: V[], col: string) => {
				ctx.fillStyle = col;
				ctx.strokeStyle = col;
				ctx.lineWidth = 6 * k;
				ctx.beginPath();
				pts.forEach((p, i) => {
					const s = toScreen(p.x, p.y);
					if (i === 0) ctx.moveTo(s.x + ox, s.y + oy);
					else ctx.lineTo(s.x + ox, s.y + oy);
				});
				ctx.closePath();
				ctx.fill();
				ctx.stroke();
			};
			quad([b.sl, b.sr, b.hr, b.hl], c(pal.shirt));
			quad([lerp(b.sl, b.hl, 0.74), lerp(b.sr, b.hr, 0.74), lerp(b.sr, b.hr, 1.05), lerp(b.sl, b.hl, 1.05)], c(pal.shorts));

			// arms: short sleeve, skin, round hands
			for (const [sh, el, hand] of [
				[b.sl, b.el, b.al],
				[b.sr, b.er, b.ar]
			] as const) {
				line(sh, el, LIMB_W, c(pal.skin), ox, oy);
				line(el, hand, LIMB_W, c(pal.skin), ox, oy);
				line(sh, lerp(sh, el, 0.34), LIMB_W + 4, c(pal.shirt), ox, oy);
				const h = toScreen(hand.x, hand.y);
				ctx.fillStyle = c(pal.skin);
				ctx.beginPath();
				ctx.arc(h.x + ox, h.y + oy, 9 * k, 0, Math.PI * 2);
				ctx.fill();
			}

			const hd = toScreen(b.head.x, b.head.y);
			ctx.fillStyle = c(pal.skin);
			ctx.beginPath();
			ctx.arc(hd.x + ox, hd.y + oy, HEAD_R * k, 0, Math.PI * 2);
			ctx.fill();
		}

		let dustDt = 0;
		function draw() {
			ctx.setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0);
			ctx.clearRect(0, 0, W, H);

			// faint t-nut grid that scrolls with the camera
			const step = 34 * k;
			const off = (((-camY * k) % step) + step) % step;
			ctx.fillStyle = pal.dots;
			for (let y = off - step; y < H + step; y += step)
				for (let x = ((focus.x + focus.w / 2) % step) - step; x < W; x += step) {
					ctx.beginPath();
					ctx.arc(x, y, 1.1, 0, Math.PI * 2);
					ctx.fill();
				}

			// desktop: the role card sits on the right half of the wall; keep the loose holds out
			// from under its text (on phones the card has its own solid area below the wall)
			const textLeft = W >= 760 ? W * 0.5 : Infinity;
			for (const h of decor) {
				if (toScreen(h.x, h.y).x + h.r * k > textLeft) continue;
				drawHold(h, 0.45);
			}
			for (const h of holds) drawHold(h, 1);
			labelBoxes.length = 0;
			for (const h of holds) if (h.role >= 0) drawLabel(h);
			drawClimber(true);
			drawClimber(false);
			drawDust(dustDt);
		}

		// ---------------------------------------------------------------- loop
		let T = 0;
		let pace = 2.4; // steps per second
		let reached = -1;
		let raf = 0;
		let running = false;
		let last = 0;

		// chalk: a small puff off the hand when it closes on a role's hold
		type Dust = { x: number; y: number; vx: number; vy: number; life: number; r: number };
		const dust: Dust[] = [];
		function puff(i: number) {
			if (reduce) return;
			const h = holds[roleHold(i)];
			for (let n = 0; n < 14; n++) {
				const a = Math.random() * Math.PI * 2, sp = 14 + Math.random() * 38;
				dust.push({ x: h.x, y: h.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 12, life: 1, r: 1.2 + Math.random() * 2.2 });
			}
		}
		function drawDust(dt: number) {
			for (let n = dust.length - 1; n >= 0; n--) {
				const d = dust[n];
				d.life -= dt * 1.6;
				if (d.life <= 0) { dust.splice(n, 1); continue; }
				d.x += d.vx * dt; d.y += d.vy * dt;
				d.vx *= 1 - dt * 3; d.vy = d.vy * (1 - dt * 3) + 30 * dt; // drag, then it drifts down
				const p = toScreen(d.x, d.y);
				ctx.fillStyle = `rgba(236, 240, 238, ${0.55 * d.life})`;
				ctx.beginPath();
				ctx.arc(p.x, p.y, d.r * k * (1.4 - d.life * 0.4), 0, Math.PI * 2);
				ctx.fill();
			}
		}

		function report() {
			let r = 0;
			for (let i = 0; i < count; i++) if (T >= i * STEPS_PER_ROLE - 0.001) r = i;
			if (r !== reached) {
				if (reached >= 0 && Math.abs(T - r * STEPS_PER_ROLE) < 0.001) puff(r);
				reached = r;
				onreach(r);
			}
		}
		const followCam = (rate: number) => {
			const goal = (b.sl.y + b.hl.y) / 2;
			camY += (goal - camY) * rate;
		};

		let dwellUntil = 0;
		function frame(now: number) {
			const dt = Math.min(1 / 30, (now - last) / 1000 || 1 / 60);
			last = now;
			const goal = target * STEPS_PER_ROLE;
			if (reduce) {
				const snapped = Math.round(goal / STEPS_PER_ROLE) * STEPS_PER_ROLE;
				if (snapped !== T) {
					T = snapped;
					placeBody(T);
					followCam(1);
				}
			} else {
				// Climb at a human pace: a steady speed, so every limb move gets its own smooth
				// ease (foot up, a beat, then the hand reaches). The climber only stops with all four
				// limbs on holds, never mid-reach. Far behind (a fast scroll), it hurries a little.
				// Passing through a role on a hard scroll, it rests a beat there, so none is skipped.
				const S = STEPS_PER_ROLE;
				const stop = Math.round(target) * S;
				const d = stop - T;
				const nearest = Math.round(T / S);
				const atRole = Math.abs(T / S - nearest) < 0.001;
				// rest only when passing THROUGH a role on the way somewhere further (a hard free
				// scroll), never before setting off: a new target starts the climb on the same frame
				const holding = atRole && !quickFlag && d !== 0 && now < dwellUntil;
				// a jump (a tapped role) scrambles there fast; a swipe climbs at a human pace
				const want = quickFlag ? 11 : Math.min(3.6, 2.4 + Math.max(0, Math.abs(d) - S) * 0.35);
				pace += (want - pace) * Math.min(1, dt * 6);
				if (!holding && d !== 0) {
					const v = Math.sign(d) * pace * dt;
					if (Math.abs(v) >= Math.abs(d)) T = stop;
					else {
						// never step over a role's hold: land on it exactly, so a hard scroll still stops
						// at every role on the way
						const next = v > 0 ? (atRole ? nearest + 1 : Math.ceil(T / S)) * S : (atRole ? nearest - 1 : Math.floor(T / S)) * S;
						if (Math.abs(v) >= Math.abs(next - T)) {
							T = next;
							if (next !== stop) dwellUntil = now + 900; // passing through: a beat on this role
						} else T = T + v;
					}
				}
			}
			const e = limbs(T);
			step(dt / 2, e);
			step(dt / 2, e);
			followCam(Math.min(1, dt * 3));
			report();
			dustDt = dt;
			draw();
			dustDt = 0;
			if (running) raf = requestAnimationFrame(frame);
		}

		function start() {
			if (running) return;
			running = true;
			last = performance.now();
			raf = requestAnimationFrame(frame);
		}
		function stop() {
			running = false;
			cancelAnimationFrame(raf);
		}

		mono = getComputedStyle(document.documentElement).getPropertyValue('--mono').trim() || 'monospace';
		pal = isLight() ? PALETTES.light : PALETTES.dark;
		const onTheme = () => {
			pal = isLight() ? PALETTES.light : PALETTES.dark;
			draw();
		};
		window.addEventListener(THEME_EVENT, onTheme);
		layout();
		T = Math.max(0, target * STEPS_PER_ROLE);
		if (reduce) T = Math.round(T / STEPS_PER_ROLE) * STEPS_PER_ROLE;
		placeBody(T);
		followCam(1);
		report();
		draw();

		// clicking a role's hold climbs there
		const pickAt = (ev: MouseEvent) => {
			const r = wrap.getBoundingClientRect();
			const mx = ev.clientX - r.left;
			const my = ev.clientY - r.top;
			for (const l of labelBoxes)
				if (mx >= l.x - 6 && mx <= l.x + l.w + 6 && my >= l.y - 8 && my <= l.y + l.h + 8) return l.role;
			for (const h of holds) {
				if (h.role < 0) continue;
				const c = toScreen(h.x, h.y);
				if (Math.hypot(mx - c.x, my - c.y) < h.r * k + 10) return h.role;
			}
			return -1;
		};
		const onClick = (ev: MouseEvent) => {
			const i = pickAt(ev);
			if (i >= 0) onpick(i);
		};
		const onMove = (ev: MouseEvent) => (hover = pickAt(ev) >= 0);
		canvas.addEventListener('click', onClick);
		canvas.addEventListener('pointermove', onMove);

		let resizeTimer: ReturnType<typeof setTimeout> | undefined;
		// debounced: while a card animates its height the canvas must not reallocate every frame
		const ro = new ResizeObserver(() => {
			clearTimeout(resizeTimer);
			resizeTimer = setTimeout(() => {
				layout();
				draw();
			}, 80);
		});
		ro.observe(wrap);
		const io = new IntersectionObserver(([en]) => (en.isIntersecting ? start() : stop()));
		io.observe(wrap);

		return () => {
			stop();
			ro.disconnect();
			io.disconnect();
			canvas.removeEventListener('click', onClick);
			canvas.removeEventListener('pointermove', onMove);
			window.removeEventListener(THEME_EVENT, onTheme);
		};
	});
</script>

<div class="wall" bind:this={wrap} class:hover>
	<canvas bind:this={canvas} aria-hidden="true"></canvas>
</div>

<style>
	.wall {
		position: absolute;
		inset: 0;
	}
	canvas {
		display: block;
		width: 100%;
		height: 100%;
	}
	.wall.hover canvas {
		cursor: pointer;
	}
</style>
