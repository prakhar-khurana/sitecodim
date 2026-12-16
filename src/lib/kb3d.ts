// A 3D model of my keyboard, the Redragon K616 Fizz Pro in grey and white: 61 keys in a
// standard ANSI 60% layout (arrows live on Fn + WASD), white alphas, grey modifiers, a grey
// case and per-key RGB under every switch. Keys sink when you press them and an RGB ripple
// runs out from each press, like the board's own "ripple" lighting mode.
//
// Loaded on demand (dynamic import) the first time the typing section comes near the screen,
// so three.js never weighs down the first paint.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

type KeyDef = { code: string; w: number; main: string; sub?: string; mod?: boolean };

const k = (code: string, main: string, sub?: string, w = 1, mod = false): KeyDef => ({ code, w, main, sub, mod });
const m = (code: string, main: string, w: number): KeyDef => k(code, main, undefined, w, true);
const letters = (s: string) => [...s].map((c) => k('Key' + c, c));

const LAYOUT: KeyDef[][] = [
	[
		{ ...m('Escape', 'Esc', 1), sub: '~' },
		...'1234567890'.split('').map((d, i) => k('Digit' + d, d, '!@#$%^&*()'[i])),
		k('Minus', '-', '_'),
		k('Equal', '=', '+'),
		m('Backspace', 'Backspace', 2)
	],
	[m('Tab', 'Tab', 1.5), ...letters('QWERTYUIOP'), k('BracketLeft', '[', '{'), k('BracketRight', ']', '}'), k('Backslash', '\\', '|', 1.5)],
	[m('CapsLock', 'Caps Lock', 1.75), ...letters('ASDFGHJKL'), k('Semicolon', ';', ':'), k('Quote', "'", '"'), m('Enter', 'Enter', 2.25)],
	[m('ShiftLeft', 'Shift', 2.25), ...letters('ZXCVBNM'), k('Comma', ',', '<'), k('Period', '.', '>'), k('Slash', '/', '?'), m('ShiftRight', 'Shift', 2.75)],
	[
		m('ControlLeft', 'Ctrl', 1.25),
		m('MetaLeft', '⊞', 1.25),
		m('AltLeft', 'Alt', 1.25),
		k('Space', '', undefined, 6.25),
		m('AltRight', 'Alt', 1.25),
		m('Fn', 'Fn', 1.25),
		m('ContextMenu', '☰', 1.25),
		m('ControlRight', 'Ctrl', 1.25)
	]
];

// Keys this board doesn't have still light up what you'd press on it.
const ALIAS: Record<string, string[]> = {
	Backquote: ['Escape'],
	ArrowUp: ['Fn', 'KeyW'],
	ArrowLeft: ['Fn', 'KeyA'],
	ArrowDown: ['Fn', 'KeyS'],
	ArrowRight: ['Fn', 'KeyD'],
	MetaRight: ['ContextMenu'],
	OSLeft: ['MetaLeft'],
	F1: ['Fn', 'Digit1'],
	Delete: ['Fn', 'Backspace'],
	PageUp: ['Fn', 'Period'],
	PageDown: ['Fn', 'Slash']
};

// Character typed on a phone's keyboard -> the key it would be on this board.
const SHIFTED = '~!@#$%^&*()_+{}|:"<>?';
const UNSHIFTED = "`1234567890-=[]\\;',./";
const PUNCT: Record<string, string> = {
	'`': 'Backquote', '-': 'Minus', '=': 'Equal', '[': 'BracketLeft', ']': 'BracketRight', '\\': 'Backslash',
	';': 'Semicolon', "'": 'Quote', ',': 'Comma', '.': 'Period', '/': 'Slash', ' ': 'Space'
};
export function charToCodes(ch: string): string[] {
	if (/^[a-z]$/.test(ch)) return ['Key' + ch.toUpperCase()];
	if (/^[A-Z]$/.test(ch)) return ['ShiftLeft', 'Key' + ch];
	if (/^[0-9]$/.test(ch)) return ['Digit' + ch];
	const si = SHIFTED.indexOf(ch);
	if (si >= 0) {
		const base = UNSHIFTED[si];
		return ['ShiftLeft', /[0-9]/.test(base) ? 'Digit' + base : PUNCT[base]];
	}
	return PUNCT[ch] ? [PUNCT[ch]] : [];
}

const COL = {
	case: 0x8f959b, // grey shell
	plate: 0x4a4f54, // the plate under the caps, where the RGB pools
	alpha: 0xeeede8, // white caps
	mod: 0x7a8188, // grey modifiers
	legendOnAlpha: '#33363a',
	legendOnMod: '#f6f6f4'
};

const GAP = 0.07; // space between caps, in key units (1u = 19.05 mm)
const CAP_H = 0.42;
const INSET = 0.1; // how much the cap narrows towards its top (the dish)
const PLATE_Y = 0;
const ROW_TILT = [0.16, 0.08, 0.02, -0.04, -0.08]; // a loose OEM sculpt
const ROW_LIFT = [0.07, 0.035, 0, 0, 0.02];
const PX = 112; // legend atlas pixels per key unit

type Key = {
	def: KeyDef;
	x: number;
	z: number;
	group: THREE.Group;
	mat: THREE.MeshStandardMaterial;
	baseY: number;
	y: number;
	down: number; // count of things holding it (a real press, a tap)
	flash: number;
};

export type Keyboard = ReturnType<typeof createKeyboard>;

export function createKeyboard(canvas: HTMLCanvasElement, opts: { reduced: boolean; mobile: boolean }) {
	const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
	renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, opts.mobile ? 2 : 2));
	renderer.outputColorSpace = THREE.SRGBColorSpace;
	renderer.toneMapping = THREE.ACESFilmicToneMapping;
	renderer.toneMappingExposure = 0.92;
	renderer.shadowMap.enabled = !opts.mobile;
	renderer.shadowMap.type = THREE.PCFSoftShadowMap;

	const scene = new THREE.Scene();
	const pmrem = new THREE.PMREMGenerator(renderer);
	const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
	scene.environment = envTex;
	scene.environmentIntensity = 0.45;

	const camera = new THREE.PerspectiveCamera(28, 2, 0.1, 100);

	scene.add(new THREE.HemisphereLight(0xffffff, 0x445055, 0.35));
	const sun = new THREE.DirectionalLight(0xffffff, 1.35);
	sun.position.set(-4, 10, 6);
	sun.castShadow = !opts.mobile;
	sun.shadow.mapSize.set(2048, 1024);
	Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 4.5, bottom: -4.5, near: 1, far: 30 });
	sun.shadow.bias = -0.0004;
	sun.shadow.radius = 3;
	scene.add(sun);

	const board = new THREE.Group();
	board.rotation.x = 0.05; // the feet lift the back a touch
	scene.add(board);

	// ---- case -------------------------------------------------------------------------------
	const BEZEL = 0.3;
	const CW = 15 + BEZEL * 2;
	const CD = 5 + BEZEL * 2;
	const caseH = 0.78;
	const caseGeo = new RoundedBoxGeometry(CW, caseH, CD, 5, 0.24);
	const caseMat = new THREE.MeshStandardMaterial({ color: COL.case, roughness: 0.62, metalness: 0.02 });
	const shell = new THREE.Mesh(caseGeo, caseMat);
	shell.position.y = PLATE_Y - caseH / 2;
	shell.receiveShadow = true;
	board.add(shell);
	const plate = new THREE.Mesh(
		new THREE.BoxGeometry(15.06, 0.02, 5.06),
		new THREE.MeshStandardMaterial({ color: COL.plate, roughness: 0.45, metalness: 0.35 })
	);
	plate.position.y = PLATE_Y;
	plate.receiveShadow = true;
	board.add(plate);

	// soft contact shadow under the board
	const shadowTex = radialTexture('rgba(0,0,0,0.55)', 'rgba(0,0,0,0)');
	const contact = new THREE.Mesh(
		new THREE.PlaneGeometry(CW * 1.25, CD * 1.9),
		new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false, toneMapped: false })
	);
	contact.rotation.x = -Math.PI / 2;
	contact.position.y = PLATE_Y - caseH - 0.01;
	board.add(contact);

	// ---- legends: one atlas texture for every key -------------------------------------------
	const atlas = document.createElement('canvas');
	atlas.width = 2048;
	atlas.height = 1024;
	const ctx = atlas.getContext('2d')!;
	const cells = new Map<KeyDef, { u0: number; v0: number; u1: number; v1: number }>();
	{
		let ax = 0;
		let ay = 0;
		for (const row of LAYOUT)
			for (const def of row) {
				const tw = def.w - GAP - INSET * 2 - 0.06;
				const td = 1 - GAP - INSET * 2 - 0.06;
				const cw = Math.round(tw * PX);
				const ch = Math.round(td * PX);
				if (ax + cw > atlas.width) {
					ax = 0;
					ay += ch + 4;
				}
				drawLegend(ctx, def, ax, ay, cw, ch);
				cells.set(def, { u0: ax / atlas.width, u1: (ax + cw) / atlas.width, v0: 1 - (ay + ch) / atlas.height, v1: 1 - ay / atlas.height });
				ax += cw + 4;
			}
	}
	const legendTex = new THREE.CanvasTexture(atlas);
	legendTex.colorSpace = THREE.SRGBColorSpace;
	legendTex.anisotropy = renderer.capabilities.getMaxAnisotropy();
	const legendMat = new THREE.MeshStandardMaterial({ map: legendTex, transparent: true, roughness: 0.5, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });

	// ---- caps ------------------------------------------------------------------------------
	const capGeos = new Map<number, THREE.BufferGeometry>();
	function capGeo(w: number) {
		let g = capGeos.get(w);
		if (g) return g;
		const gw = w - GAP;
		const gd = 1 - GAP;
		g = new RoundedBoxGeometry(gw, CAP_H, gd, 3, 0.07);
		const p = g.attributes.position;
		for (let i = 0; i < p.count; i++) {
			const t = (p.getY(i) + CAP_H / 2) / CAP_H; // 0 at the skirt, 1 on top
			p.setX(i, p.getX(i) * (1 - ((2 * INSET) / gw) * t));
			p.setZ(i, p.getZ(i) * (1 - ((2 * INSET) / gd) * t) - 0.035 * t);
		}
		p.needsUpdate = true;
		capGeos.set(w, g);
		return g;
	}
	const alphaMat = new THREE.MeshStandardMaterial({ color: COL.alpha, roughness: 0.55 });
	const modMat = new THREE.MeshStandardMaterial({ color: COL.mod, roughness: 0.55 });
	const stemMat = new THREE.MeshStandardMaterial({ color: 0xd2342c, roughness: 0.4 }); // red switch
	const stemGeo = new THREE.BoxGeometry(0.5, 0.12, 0.5);

	const keys: Key[] = [];
	const byCode = new Map<string, Key>();
	LAYOUT.forEach((row, r) => {
		let x = 0;
		for (const def of row) {
			const cx = x + def.w / 2 - 7.5;
			const cz = r - 2;
			x += def.w;
			const group = new THREE.Group();
			const baseY = PLATE_Y + 0.14 + CAP_H / 2 + ROW_LIFT[r];
			group.position.set(cx, baseY, cz);
			group.rotation.x = ROW_TILT[r];

			const mat = (def.mod ? modMat : alphaMat).clone();
			const cap = new THREE.Mesh(capGeo(def.w), mat);
			cap.castShadow = true;
			cap.receiveShadow = true;
			group.add(cap);

			const c = cells.get(def)!;
			const tw = def.w - GAP - INSET * 2 - 0.06;
			const td = 1 - GAP - INSET * 2 - 0.06;
			if (def.main || def.sub) {
				const pg = new THREE.PlaneGeometry(tw, td);
				pg.setAttribute('uv', new THREE.Float32BufferAttribute([c.u0, c.v1, c.u1, c.v1, c.u0, c.v0, c.u1, c.v0], 2));
				pg.rotateX(-Math.PI / 2);
				const legend = new THREE.Mesh(pg, legendMat);
				legend.position.set(0, CAP_H / 2 + 0.002, -0.035);
				group.add(legend);
			}
			board.add(group);

			// the switch stem peeking out under the cap
			const stem = new THREE.Mesh(stemGeo, stemMat);
			stem.position.set(cx, PLATE_Y + 0.06, cz);
			board.add(stem);

			const key: Key = { def, x: cx, z: cz, group, mat, baseY, y: 0, down: 0, flash: 0 };
			keys.push(key);
			byCode.set(def.code, key);
		}
	});

	// ---- per-key RGB: one instanced, additive glow under every cap ---------------------------
	const glowTex = radialTexture('rgba(255,255,255,1)', 'rgba(255,255,255,0)');
	const glowGeo = new THREE.PlaneGeometry(1, 1);
	glowGeo.rotateX(-Math.PI / 2);
	const glowMat = new THREE.MeshBasicMaterial({ map: glowTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });
	const glow = new THREE.InstancedMesh(glowGeo, glowMat, keys.length);
	const tmp = new THREE.Object3D();
	keys.forEach((key, i) => {
		tmp.position.set(key.x, PLATE_Y + 0.016, key.z);
		tmp.scale.set(key.def.w + 0.7, 1, 1.7);
		tmp.updateMatrix();
		glow.setMatrixAt(i, tmp.matrix);
		glow.setColorAt(i, new THREE.Color(0, 0, 0));
	});
	board.add(glow);

	// ---- state --------------------------------------------------------------------------------
	let mode: 'idle' | 'type' = 'idle';
	const ripples: { x: number; z: number; t: number }[] = [];
	const pointer = { x: 0, y: 0, sx: 0, sy: 0 };
	let raf = 0;
	let running = false;
	let last = performance.now();
	let elapsed = 0;
	const color = new THREE.Color();
	const emissive = new THREE.Color();

	function frameCamera() {
		const w = canvas.clientWidth || 1;
		const h = canvas.clientHeight || 1;
		renderer.setSize(w, h, false);
		camera.aspect = w / h;
		const narrow = w / h < 2.4 || opts.mobile;
		const el = THREE.MathUtils.degToRad(narrow ? 62 : 50);
		const vf = THREE.MathUtils.degToRad(camera.fov);
		const hf = 2 * Math.atan(Math.tan(vf / 2) * camera.aspect);
		const dW = (CW / 2) * 1.04 / Math.tan(hf / 2) + CD / 2;
		const projH = CD * Math.sin(el) + 1.1 * Math.cos(el);
		const dH = (projH / 2) * 1.12 / Math.tan(vf / 2) + 1;
		const d = Math.max(dW, dH);
		camera.position.set(0, Math.sin(el) * d, Math.cos(el) * d);
		camera.lookAt(0, -0.25, 0.15);
		camera.updateProjectionMatrix();
	}

	function step(now: number) {
		const dt = Math.min(0.05, (now - last) / 1000);
		last = now;
		if (!opts.reduced) elapsed += dt;
		const t = elapsed;

		// pointer parallax: the board turns a few degrees towards the cursor
		if (!opts.reduced) {
			pointer.sx += (pointer.x - pointer.sx) * Math.min(1, dt * 4);
			pointer.sy += (pointer.y - pointer.sy) * Math.min(1, dt * 4);
			board.rotation.y = pointer.sx * 0.06;
			board.rotation.x = 0.05 + pointer.sy * 0.04;
		}

		for (let r = ripples.length - 1; r >= 0; r--) if (now - ripples[r].t > 1200) ripples.splice(r, 1);

		keys.forEach((key, i) => {
			const target = key.down > 0 ? -0.15 : 0;
			const rate = key.down > 0 ? 70 : 26;
			key.y += (target - key.y) * (1 - Math.exp(-dt * rate));
			key.group.position.y = key.baseY + key.y;
			key.flash *= Math.exp(-dt * 3);

			let wave = 0;
			if (!opts.reduced)
				for (const rp of ripples) {
					const age = (now - rp.t) / 1000;
					const d = Math.hypot((key.x - rp.x) * 0.9, key.z - rp.z);
					const front = age * 10;
					wave += Math.exp(-((d - front) ** 2) / 0.6) * Math.max(0, 1 - age / 1.2);
				}

			const base = mode === 'idle' ? 0.75 + (opts.reduced ? 0 : 0.4 * Math.sin(t * 1.4 - key.x * 0.32)) : 0.3;
			const inten = base + Math.min(1.2, wave) * 1.4 + key.flash * 1.8 + (key.down > 0 ? 0.8 : 0);
			const hue = (((opts.reduced ? 0.36 : t * 0.07) + key.x * 0.028) % 1 + 1) % 1;
			color.setHSL(hue, 1, 0.5).multiplyScalar(inten);
			glow.setColorAt(i, color);
			emissive.setHSL(hue, 1, 0.5).multiplyScalar(key.flash * 0.18 + Math.min(1, wave) * 0.05 + (key.down > 0 ? 0.08 : 0));
			key.mat.emissive.copy(emissive);
		});
		glow.instanceColor!.needsUpdate = true;
		renderer.render(scene, camera);
		if (running) raf = requestAnimationFrame(step);
	}

	const ro = new ResizeObserver(() => {
		frameCamera();
		if (!running) renderer.render(scene, camera);
	});
	ro.observe(canvas);
	frameCamera();

	function keysFor(code: string) {
		const list = ALIAS[code] ?? [code];
		return list.map((c) => byCode.get(c)).filter((x): x is Key => !!x);
	}

	return {
		press(code: string) {
			for (const key of keysFor(code)) {
				key.down = 1;
				key.flash = 1;
				ripples.push({ x: key.x, z: key.z, t: performance.now() });
				if (ripples.length > 24) ripples.shift();
			}
		},
		release(code: string) {
			for (const key of keysFor(code)) key.down = 0;
		},
		/** a press with no key-up to follow, e.g. a character from a phone's keyboard */
		tap(codes: string[]) {
			for (const c of codes) this.press(c);
			setTimeout(() => codes.forEach((c) => this.release(c)), 90);
		},
		releaseAll() {
			keys.forEach((key) => (key.down = 0));
		},
		setMode(next: 'idle' | 'type') {
			mode = next;
		},
		setPointer(x: number, y: number) {
			pointer.x = x;
			pointer.y = y;
		},
		start() {
			if (running) return;
			running = true;
			last = performance.now();
			raf = requestAnimationFrame(step);
		},
		stop() {
			running = false;
			cancelAnimationFrame(raf);
		},
		dispose() {
			this.stop();
			ro.disconnect();
			scene.traverse((o) => {
				const mesh = o as THREE.Mesh;
				if (mesh.geometry) mesh.geometry.dispose();
				const mm = mesh.material as THREE.Material | THREE.Material[] | undefined;
				if (Array.isArray(mm)) mm.forEach((x) => x.dispose());
				else mm?.dispose();
			});
			[legendTex, glowTex, shadowTex, envTex].forEach((x) => x.dispose());
			pmrem.dispose();
			renderer.dispose();
		}
	};
}

function radialTexture(inner: string, outer: string) {
	const c = document.createElement('canvas');
	c.width = c.height = 128;
	const g = c.getContext('2d')!;
	const grd = g.createRadialGradient(64, 64, 0, 64, 64, 64);
	grd.addColorStop(0, inner);
	grd.addColorStop(1, outer);
	g.fillStyle = grd;
	g.fillRect(0, 0, 128, 128);
	const t = new THREE.CanvasTexture(c);
	t.colorSpace = THREE.SRGBColorSpace;
	return t;
}

function drawLegend(ctx: CanvasRenderingContext2D, def: KeyDef, x: number, y: number, w: number, h: number) {
	ctx.save();
	ctx.beginPath();
	ctx.rect(x, y, w, h);
	ctx.clip();
	ctx.fillStyle = def.mod ? COL.legendOnMod : COL.legendOnAlpha;
	ctx.textBaseline = 'top';
	const pad = h * 0.12;
	const font = (wt: number, s: number) => `${wt} ${Math.round(s)}px "Helvetica Neue", Arial, sans-serif`;
	if (def.main === '⊞') {
		// a plain four-pane window mark
		const s = h * 0.13;
		const ox = x + pad;
		const oy = y + h - pad - s * 2 - 3;
		for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) ctx.fillRect(ox + dx * (s + 3), oy + dy * (s + 3), s, s);
	} else if (def.mod) {
		ctx.font = font(600, h * 0.25);
		ctx.textBaseline = 'bottom';
		ctx.fillText(def.main, x + pad, y + h - pad);
		if (def.sub) {
			ctx.textBaseline = 'top';
			ctx.fillText(def.sub, x + pad, y + pad);
		}
	} else if (def.sub) {
		ctx.font = font(600, h * 0.3);
		ctx.fillText(def.sub, x + pad, y + pad * 0.7);
		ctx.textBaseline = 'bottom';
		ctx.fillText(def.main, x + pad, y + h - pad * 0.7);
	} else if (def.main) {
		ctx.font = font(600, h * 0.4);
		ctx.fillText(def.main, x + pad, y + pad * 0.8);
	}
	ctx.restore();
}
