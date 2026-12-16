// Neko at a keyboard, in the same black-outline, white-body pixel style as the Neko.js sprites.
// Inspired by the "monkey" toggle on monkeytype: each keystroke brings a paw down, alternating,
// space brings both down, and fast typing adds speed lines.
//
// The art is drawn on a 30x19 grid as text and turned into one crisp SVG per frame.

const INK = '#111';
const WHITE = '#fff';
const SHADE = '#c9d3cf';
const PINK = '#e33';
const KEY = '#9aa0a6'; // keycaps: grey, so a white paw on them stands out
const KEYD = '#4a4f54'; // the gaps between them

const PAL: Record<string, string> = { O: INK, I: INK, W: WHITE, S: SHADE, P: PINK, k: KEY, K: KEYD };

// left half of the cat (cols 0-14); the right half is its mirror
const HEAD = [
	'.......OO......',
	'.......OWO.....',
	'.......OPWO....',
	'.......OPPWOOOO',
	'......OWWWWWWWW',
	'......OWWWWWWWW',
	'.....OWWWEEWWWW', // E: eye, top half
	'.....OWWWEEWWWW', // E: eye, bottom half (stays as the closed-eye line)
	'..OOOOWWWWWWWWP',
	'.....OWWWWWWWWO',
	'......OWWWWWWWW',
	'.......OOWWWWWW',
	'.......OWWWWWWW',
	'......OWWWWWWWW',
	'.....OSWWWWWWWW'
];
const BOARD = ['..OOOOOOOOOOOOO', '..OkkKkkKkkKkkK', '..OKkkKkkKkkKkk', '..OOOOOOOOOOOOO'];
const PAW = ['.OO.', 'OWWO', 'OWWO', '.OO.'];

export const W = 30;
export const H = 19;

export type TypistState = { l: boolean; r: boolean; eyes: 'open' | 'shut'; fast: boolean };

const cache = new Map<string, string>();

export function typistSVG(s: TypistState) {
	const key = `${+s.l}${+s.r}${s.eyes}${+s.fast}`;
	const hit = cache.get(key);
	if (hit) return hit;

	const grid: string[][] = Array.from({ length: H }, () => Array(W).fill('.'));
	const put = (x: number, y: number, c: string) => {
		if (c !== '.' && x >= 0 && x < W && y >= 0 && y < H) grid[y][x] = c;
	};
	const half = (rows: string[], y0: number) =>
		rows.forEach((row, y) =>
			[...row].forEach((c, x) => {
				put(x, y0 + y, c);
				put(W - 1 - x, y0 + y, c === 'S' ? 'W' : c);
			})
		);

	half(HEAD, 0);
	half(BOARD, 15);
	// eyes: two pixels tall when open; a closed eye keeps only the lower line
	for (let y = 0; y < H; y++)
		for (let x = 0; x < W; x++)
			if (grid[y][x] === 'E') grid[y][x] = s.eyes === 'open' || y === 7 ? 'I' : 'W'; // I: always black, on the white face

	// up: raised beside the body; down: on the keys
	const paw = (x0: number, y0: number) => PAW.forEach((row, y) => [...row].forEach((c, x) => put(x0 + x, y0 + y, c)));
	paw(s.l ? 3 : 1, s.l ? 14 : 9);
	paw(s.r ? W - 7 : W - 5, s.r ? 14 : 9);

	// speed lines over the paws
	if (s.fast) {
		for (const [x, y] of [[0, 8], [1, 6], [3, 7]]) {
			put(x, y, 'S');
			put(W - 1 - x, y, 'S');
		}
	}

	let rects = '';
	for (let y = 0; y < H; y++)
		for (let x = 0; x < W; x++) {
			const c = grid[y][x];
			// the outline takes its colour from CSS (--typist-ink), so it shows on the dark theme too
			if (c === 'O') rects += `<rect class="o" x="${x}" y="${y}" width="1" height="1"/>`;
			else if (c !== '.') rects += `<rect x="${x}" y="${y}" width="1" height="1" fill="${PAL[c]}"/>`;
		}
	const svg = `<svg viewBox="0 0 ${W} ${H}" width="${W * 3}" height="${H * 3}" shape-rendering="crispEdges" aria-hidden="true">${rects}</svg>`;
	cache.set(key, svg);
	return svg;
}
