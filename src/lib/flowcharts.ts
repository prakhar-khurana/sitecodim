// The logic of each project as a small flowchart, plus a few example runs through it.
// Every chart sits on the same 3 x 3 grid in a 300 x 160 viewBox (see Flowchart.svelte).

export const COL = [44, 150, 256];
export const ROW = [32, 84, 136];
export const BOX = { w: 80, h: 24 };
export const DIA = { w: 76, h: 36 };

export type Node = { id: string; c: number; r: number; label: string; kind?: 'box' | 'decision' | 'end' };
export type Pt = { x: number; y: number };
export type Edge = { id: string; pts: Pt[]; label?: string; at?: Pt };
/** One step of a run: the node reached, what the data looks like there, and the edge taken. */
export type Step = { n: string; out: string; e?: string };
export type Chart = { nodes: Node[]; edges: Edge[]; runs: Step[][] };

type Side = 'l' | 'r' | 't' | 'b';

function build(nodes: Node[], edges: (Omit<Edge, 'pts'> & { pts: (Pt | [string, Side])[] })[], runs: Step[][]): Chart {
	const byId = new Map(nodes.map((n) => [n.id, n]));
	const anchor = (id: string, side: Side): Pt => {
		const n = byId.get(id)!;
		const x = COL[n.c];
		const y = ROW[n.r];
		const hw = (n.kind === 'decision' ? DIA.w : BOX.w) / 2;
		const hh = (n.kind === 'decision' ? DIA.h : BOX.h) / 2;
		if (side === 'l') return { x: x - hw, y };
		if (side === 'r') return { x: x + hw, y };
		if (side === 't') return { x, y: y - hh };
		return { x, y: y + hh };
	};
	return {
		nodes,
		edges: edges.map((e) => ({ ...e, pts: e.pts.map((p) => (Array.isArray(p) ? anchor(p[0], p[1]) : p)) })),
		runs
	};
}

const MID_12 = (ROW[1] + ROW[2]) / 2 + 2; // a lane between rows 1 and 2

// ---------------------------------------------------------------- RCE-Sentinel
export const rce = build(
	[
		{ id: 'commit', c: 0, r: 0, label: 'git commit' },
		{ id: 'deps', c: 1, r: 0, label: 'deps scan' },
		{ id: 'taint', c: 2, r: 0, label: 'AST / taint' },
		{ id: 'rules', c: 2, r: 1, label: 'rule hit?', kind: 'decision' },
		{ id: 'block', c: 1, r: 1, label: 'block', kind: 'end' },
		{ id: 'judge', c: 2, r: 2, label: 'LLM judge' },
		{ id: 'pass', c: 1, r: 2, label: 'pass', kind: 'end' }
	],
	[
		{ id: 'c-d', pts: [['commit', 'r'], ['deps', 'l']] },
		{ id: 'd-t', pts: [['deps', 'r'], ['taint', 'l']] },
		{ id: 't-r', pts: [['taint', 'b'], ['rules', 't']] },
		{ id: 'r-b', pts: [['rules', 'l'], ['block', 'r']], label: 'yes', at: { x: 193, y: 80 } },
		{ id: 'r-j', pts: [['rules', 'b'], ['judge', 't']], label: 'no', at: { x: 261, y: 113 } },
		{
			id: 'j-b',
			pts: [{ x: COL[2] - 30, y: ROW[2] - 12 }, { x: COL[2] - 30, y: MID_12 }, { x: COL[1] + 24, y: MID_12 }, { x: COL[1] + 24, y: ROW[1] + 12 }],
			label: '≥ .8',
			at: { x: 196, y: MID_12 - 3 }
		},
		{ id: 'j-p', pts: [['judge', 'l'], ['pass', 'r']], label: '< .8', at: { x: 194, y: ROW[2] + 10 } }
	],
	[
		[
			{ n: 'commit', out: '+ eval(req.body)' },
			{ n: 'deps', e: 'c-d', out: '0 advisories' },
			{ n: 'taint', e: 'd-t', out: 'req.body → eval()' },
			{ n: 'rules', e: 't-r', out: 'match RCE-001' },
			{ n: 'block', e: 'r-b', out: '✗ commit blocked' }
		],
		[
			{ n: 'commit', out: '+ os.system(cmd)' },
			{ n: 'deps', e: 'c-d', out: '0 advisories' },
			{ n: 'taint', e: 'd-t', out: 'cmd → os.system()' },
			{ n: 'rules', e: 't-r', out: 'no rule matched' },
			{ n: 'judge', e: 'r-j', out: 'exploitable 0.91' },
			{ n: 'block', e: 'j-b', out: '✗ commit blocked' }
		],
		[
			{ n: 'commit', out: '+ print(user.name)' },
			{ n: 'deps', e: 'c-d', out: '0 advisories' },
			{ n: 'taint', e: 'd-t', out: 'no tainted sink' },
			{ n: 'rules', e: 't-r', out: 'no rule matched' },
			{ n: 'judge', e: 'r-j', out: 'benign 0.04' },
			{ n: 'pass', e: 'j-p', out: '✓ commit ok' }
		]
	]
);

// ---------------------------------------------------------------- Smart Switch Router
export const router = build(
	[
		{ id: 'prompt', c: 0, r: 0, label: 'prompt' },
		{ id: 'cache', c: 0, r: 1, label: 'cached?', kind: 'decision' },
		{ id: 'hit', c: 0, r: 2, label: 'cache hit', kind: 'end' },
		{ id: 'tag', c: 1, r: 1, label: 'tag + filter' },
		{ id: 'score', c: 1, r: 0, label: 'cost score' },
		{ id: 'call', c: 2, r: 0, label: 'route call' },
		{ id: 'ok', c: 2, r: 1, label: 'answer ok?', kind: 'decision' },
		{ id: 'pack', c: 1, r: 2, label: 'pack + ↑tier' },
		{ id: 'reply', c: 2, r: 2, label: 'reply', kind: 'end' }
	],
	[
		{ id: 'p-c', pts: [['prompt', 'b'], ['cache', 't']] },
		{ id: 'c-h', pts: [['cache', 'b'], ['hit', 't']], label: 'yes', at: { x: 49, y: 113 } },
		{ id: 'c-t', pts: [['cache', 'r'], ['tag', 'l']], label: 'no', at: { x: 90, y: ROW[1] - 4 } },
		{ id: 't-s', pts: [['tag', 't'], ['score', 'b']] },
		{ id: 's-r', pts: [['score', 'r'], ['call', 'l']] },
		{ id: 'r-o', pts: [['call', 'b'], ['ok', 't']] },
		{ id: 'o-y', pts: [['ok', 'b'], ['reply', 't']], label: 'yes', at: { x: 261, y: 113 } },
		{
			id: 'o-p',
			pts: [['ok', 'l'], { x: 204, y: ROW[1] }, { x: 204, y: MID_12 }, { x: COL[1], y: MID_12 }, ['pack', 't']],
			label: 'no',
			at: { x: 173, y: MID_12 - 4 }
		},
		{ id: 'p-y', pts: [['pack', 'r'], ['reply', 'l']] }
	],
	[
		[
			{ n: 'prompt', out: 'build 3-target calc' },
			{ n: 'cache', e: 'p-c', out: 'miss' },
			{ n: 'tag', e: 'c-t', out: 'hard build · drop 4k cap' },
			{ n: 'score', e: 't-s', out: 'wait $50/h → haiku+skill' },
			{ n: 'call', e: 's-r', out: 'haiku · caveman -54%' },
			{ n: 'ok', e: 'r-o', out: 'canary broke · conf 0.42' },
			{ n: 'pack', e: 'o-p', out: 'signed pack → sonnet' },
			{ n: 'reply', e: 'p-y', out: '✓ passed · outcome logged' }
		],
		[
			{ n: 'prompt', out: 'explain worker pool' },
			{ n: 'cache', e: 'p-c', out: 'hmac valid' },
			{ n: 'hit', e: 'c-h', out: '✓ 0 tokens · $0.00' }
		],
		[
			{ n: 'prompt', out: 'fix README · mode=watch' },
			{ n: 'cache', e: 'p-c', out: 'miss' },
			{ n: 'tag', e: 'c-t', out: 'chore · trivial · local' },
			{ n: 'score', e: 't-s', out: 'wait $0/h → free local' },
			{ n: 'call', e: 's-r', out: 'qwen2.5:3b · $0.00' },
			{ n: 'ok', e: 'r-o', out: 'verified · outcome saved' },
			{ n: 'reply', e: 'o-y', out: '✓ done · $0.00' }
		]
	]
);

// ---------------------------------------------------------------- Dark web threat intelligence
export const darkweb = build(
	[
		{ id: 'crawl', c: 0, r: 0, label: 'tor crawl' },
		{ id: 'new', c: 1, r: 0, label: 'new page?', kind: 'decision' },
		{ id: 'index', c: 2, r: 0, label: 'index' },
		{ id: 'score', c: 2, r: 1, label: 'score' },
		{ id: 'risk', c: 1, r: 1, label: 'risk ≥ .7?', kind: 'decision' },
		{ id: 'archive', c: 0, r: 1, label: 'archive', kind: 'end' },
		{ id: 'llm', c: 1, r: 2, label: 'local LLM' },
		{ id: 'report', c: 2, r: 2, label: 'report', kind: 'end' }
	],
	[
		{ id: 'c-n', pts: [['crawl', 'r'], ['new', 'l']] },
		{ id: 'n-i', pts: [['new', 'r'], ['index', 'l']], label: 'yes', at: { x: 196, y: ROW[0] - 4 } },
		{
			id: 'n-c',
			pts: [['new', 't'], { x: COL[1], y: 6 }, { x: COL[0], y: 6 }, ['crawl', 't']],
			label: 'no · seen',
			at: { x: 70, y: 3 }
		},
		{ id: 'i-s', pts: [['index', 'b'], ['score', 't']] },
		{ id: 's-r', pts: [['score', 'l'], ['risk', 'r']] },
		{ id: 'r-a', pts: [['risk', 'l'], ['archive', 'r']], label: 'no', at: { x: 90, y: ROW[1] - 4 } },
		{ id: 'r-l', pts: [['risk', 'b'], ['llm', 't']], label: 'yes', at: { x: 155, y: 113 } },
		{ id: 'l-r', pts: [['llm', 'r'], ['report', 'l']] }
	],
	[
		[
			{ n: 'crawl', out: 'x7q…d.onion/forum' },
			{ n: 'new', e: 'c-n', out: 'sha1 not seen' },
			{ n: 'index', e: 'n-i', out: 'doc #4821 · 3.2 kB' },
			{ n: 'score', e: 'i-s', out: 'risk 0.82' },
			{ n: 'risk', e: 's-r', out: 'high' },
			{ n: 'llm', e: 'r-l', out: 'ollama · batch 8' },
			{ n: 'report', e: 'l-r', out: 'report_4821.md' }
		],
		[
			{ n: 'crawl', out: 'k2m…a.onion/market' },
			{ n: 'new', e: 'c-n', out: 'seen 3h ago' },
			{ n: 'crawl', e: 'n-c', out: 'next url in queue' }
		],
		[
			{ n: 'crawl', out: 'p9z…f.onion/paste' },
			{ n: 'new', e: 'c-n', out: 'sha1 not seen' },
			{ n: 'index', e: 'n-i', out: 'doc #4822 · 0.4 kB' },
			{ n: 'score', e: 'i-s', out: 'risk 0.12' },
			{ n: 'risk', e: 's-r', out: 'low' },
			{ n: 'archive', e: 'r-a', out: 'archived' }
		]
	]
);

// ---------------------------------------------------------------- Pokelang
export const pokelang = build(
	[
		{ id: 'src', c: 0, r: 0, label: 'source' },
		{ id: 'lex', c: 1, r: 0, label: 'lexer' },
		{ id: 'parse', c: 2, r: 0, label: 'parser' },
		{ id: 'valid', c: 2, r: 1, label: 'valid AST?', kind: 'decision' },
		{ id: 'err', c: 1, r: 1, label: 'SyntaxError', kind: 'end' },
		{ id: 'eval', c: 2, r: 2, label: 'evaluate' },
		{ id: 'print', c: 1, r: 2, label: 'print' }
	],
	[
		{ id: 's-l', pts: [['src', 'r'], ['lex', 'l']] },
		{ id: 'l-p', pts: [['lex', 'r'], ['parse', 'l']] },
		{ id: 'p-v', pts: [['parse', 'b'], ['valid', 't']] },
		{ id: 'v-x', pts: [['valid', 'l'], ['err', 'r']], label: 'no', at: { x: 196, y: ROW[1] - 4 } },
		{ id: 'v-e', pts: [['valid', 'b'], ['eval', 't']], label: 'yes', at: { x: 261, y: 113 } },
		{ id: 'e-p', pts: [['eval', 'l'], ['print', 'r']] },
		{
			id: 'repl',
			pts: [['print', 'l'], { x: COL[0], y: ROW[2] }, ['src', 'b']],
			label: 'repl',
			at: { x: COL[0] + 5, y: ROW[1] + 3 }
		}
	],
	[
		[
			{ n: 'src', out: 'let x = 2 * 3' },
			{ n: 'lex', e: 's-l', out: 'LET ID = NUM * NUM' },
			{ n: 'parse', e: 'l-p', out: '(let x (* 2 3))' },
			{ n: 'valid', e: 'p-v', out: 'ok' },
			{ n: 'eval', e: 'v-e', out: 'x ← 6' },
			{ n: 'print', e: 'e-p', out: '6' },
			{ n: 'src', e: 'repl', out: '> _' }
		],
		[
			{ n: 'src', out: 'print(pika' },
			{ n: 'lex', e: 's-l', out: 'ID ( ID' },
			{ n: 'parse', e: 'l-p', out: "expected ')'" },
			{ n: 'valid', e: 'p-v', out: 'no' },
			{ n: 'err', e: 'v-x', out: 'line 1, col 11' }
		],
		[
			{ n: 'src', out: '"pika" * 2' },
			{ n: 'lex', e: 's-l', out: 'STR * NUM' },
			{ n: 'parse', e: 'l-p', out: '(* "pika" 2)' },
			{ n: 'valid', e: 'p-v', out: 'ok' },
			{ n: 'eval', e: 'v-e', out: '"pikapika"' },
			{ n: 'print', e: 'e-p', out: 'pikapika' }
		]
	]
);

// ---------------------------------------------------------------- PLC Secure Checker (iwillkms)
export const plc = build(
	[
		{ id: 'src', c: 0, r: 0, label: 'PLC source' },
		{ id: 'ast', c: 1, r: 0, label: 'parse → AST' },
		{ id: 'pol', c: 2, r: 0, label: 'policy.json' },
		{ id: 'rules', c: 2, r: 1, label: 'run rules' },
		{ id: 'hit', c: 1, r: 1, label: 'violation?', kind: 'decision' },
		{ id: 'ok', c: 0, r: 1, label: 'rule OK', kind: 'end' },
		{ id: 'fix', c: 1, r: 2, label: 'line + fix' },
		{ id: 'rep', c: 2, r: 2, label: 'report', kind: 'end' }
	],
	[
		{ id: 's-a', pts: [['src', 'r'], ['ast', 'l']] },
		{ id: 'a-p', pts: [['ast', 'r'], ['pol', 'l']] },
		{ id: 'p-r', pts: [['pol', 'b'], ['rules', 't']] },
		{ id: 'r-h', pts: [['rules', 'l'], ['hit', 'r']] },
		{ id: 'h-o', pts: [['hit', 'l'], ['ok', 'r']], label: 'no', at: { x: 90, y: ROW[1] - 4 } },
		{ id: 'h-f', pts: [['hit', 'b'], ['fix', 't']], label: 'yes', at: { x: 155, y: 113 } },
		{ id: 'f-r', pts: [['fix', 'r'], ['rep', 'l']] }
	],
	[
		[
			{ n: 'src', out: 'pump.scl' },
			{ n: 'ast', e: 's-a', out: 'SCL → 12 blocks' },
			{ n: 'pol', e: 'a-p', out: '1 pair · 1 RO area' },
			{ n: 'rules', e: 'p-r', out: 'rule 4: speed / ratio' },
			{ n: 'hit', e: 'r-h', out: 'no zero-divisor guard' },
			{ n: 'fix', e: 'h-f', out: 'line 192 · wrap in IF' },
			{ n: 'rep', e: 'f-r', out: '✗ 3 rules not followed' }
		],
		[
			{ n: 'src', out: 'conveyor.xml' },
			{ n: 'ast', e: 's-a', out: 'PLCopen FBD → AST' },
			{ n: 'pol', e: 'a-p', out: 'none · skip 7, 10' },
			{ n: 'rules', e: 'p-r', out: 'rule 1: modularity' },
			{ n: 'hit', e: 'r-h', out: 'none' },
			{ n: 'ok', e: 'h-o', out: '✓ rule 1 OK' }
		],
		[
			{ n: 'src', out: 'mixer.il' },
			{ n: 'ast', e: 's-a', out: 'IL → AST' },
			{ n: 'pol', e: 'a-p', out: '%MW100-200 read-only' },
			{ n: 'rules', e: 'p-r', out: 'rule 10: memory areas' },
			{ n: 'hit', e: 'r-h', out: 'write to %MW120' },
			{ n: 'fix', e: 'h-f', out: 'line 41 · move the write' },
			{ n: 'rep', e: 'f-r', out: '✗ 1 rule not followed' }
		]
	]
);

// ---------------------------------------------------------------- Quantum Eyes (qbitvisualiser)
const LANE_01 = (ROW[0] + ROW[1]) / 2; // a lane between rows 0 and 1
export const qubit = build(
	[
		{ id: 'gate', c: 0, r: 0, label: 'press gate' },
		{ id: 'rot', c: 1, r: 0, label: 'rotation?', kind: 'decision' },
		{ id: 'theta', c: 2, r: 0, label: 'pick θ' },
		{ id: 'circ', c: 2, r: 1, label: 'add to circuit' },
		{ id: 'full', c: 1, r: 1, label: '10 gates?', kind: 'decision' },
		{ id: 'lock', c: 0, r: 1, label: 'lock gates', kind: 'end' },
		{ id: 'anim', c: 1, r: 2, label: 'visualise' },
		{ id: 'bloch', c: 2, r: 2, label: 'Bloch sphere', kind: 'end' }
	],
	[
		{ id: 'g-r', pts: [['gate', 'r'], ['rot', 'l']] },
		{ id: 'r-t', pts: [['rot', 'r'], ['theta', 'l']], label: 'yes', at: { x: 196, y: ROW[0] - 4 } },
		{
			id: 'r-c',
			pts: [['rot', 'b'], { x: COL[1], y: LANE_01 }, { x: COL[2] - 28, y: LANE_01 }, { x: COL[2] - 28, y: ROW[1] - BOX.h / 2 }],
			label: 'no',
			at: { x: 158, y: LANE_01 + 9 }
		},
		{ id: 't-c', pts: [['theta', 'b'], ['circ', 't']] },
		{ id: 'c-f', pts: [['circ', 'l'], ['full', 'r']] },
		{ id: 'f-l', pts: [['full', 'l'], ['lock', 'r']], label: 'yes', at: { x: 88, y: ROW[1] - 4 } },
		{ id: 'f-a', pts: [['full', 'b'], ['anim', 't']], label: 'no', at: { x: 155, y: 113 } },
		{ id: 'a-b', pts: [['anim', 'r'], ['bloch', 'l']] }
	],
	[
		[
			{ n: 'gate', out: 'H' },
			{ n: 'rot', e: 'g-r', out: 'no angle needed' },
			{ n: 'circ', e: 'r-c', out: 'circuit.h(0)' },
			{ n: 'full', e: 'c-f', out: '1 / 10' },
			{ n: 'anim', e: 'f-a', out: 'animate H' },
			{ n: 'bloch', e: 'a-b', out: '|0⟩ → |+⟩' }
		],
		[
			{ n: 'gate', out: 'Rx' },
			{ n: 'rot', e: 'g-r', out: 'needs an angle' },
			{ n: 'theta', e: 'r-t', out: 'θ = π' },
			{ n: 'circ', e: 't-c', out: 'circuit.rx(π, 0)' },
			{ n: 'full', e: 'c-f', out: '2 / 10' },
			{ n: 'anim', e: 'f-a', out: 'animate Rx(π)' },
			{ n: 'bloch', e: 'a-b', out: '|0⟩ → |1⟩' }
		],
		[
			{ n: 'gate', out: 'X' },
			{ n: 'rot', e: 'g-r', out: 'no angle needed' },
			{ n: 'circ', e: 'r-c', out: 'circuit.x(0)' },
			{ n: 'full', e: 'c-f', out: '10 / 10' },
			{ n: 'lock', e: 'f-l', out: 'gate buttons disabled' }
		]
	]
);

// ---------------------------------------------------------------- StegoPego
export const stego = build(
	[
		{ id: 'img', c: 0, r: 0, label: 'image' },
		{ id: 'bw', c: 1, r: 0, label: 'binwalk -e' },
		{ id: 'sv', c: 2, r: 0, label: 'stegoveritas' },
		{ id: 'msg', c: 2, r: 1, label: 'message?', kind: 'decision' },
		{ id: 'none', c: 1, r: 1, label: 'nothing', kind: 'end' },
		{ id: 'zlib', c: 2, r: 2, label: 'zlib inflate' },
		{ id: 'out', c: 1, r: 2, label: 'output.txt', kind: 'end' }
	],
	[
		{ id: 'i-b', pts: [['img', 'r'], ['bw', 'l']] },
		{ id: 'b-s', pts: [['bw', 'r'], ['sv', 'l']] },
		{ id: 's-m', pts: [['sv', 'b'], ['msg', 't']] },
		{ id: 'm-n', pts: [['msg', 'l'], ['none', 'r']], label: 'no', at: { x: 196, y: ROW[1] - 4 } },
		{ id: 'm-z', pts: [['msg', 'b'], ['zlib', 't']], label: 'yes', at: { x: 261, y: 113 } },
		{ id: 'z-o', pts: [['zlib', 'l'], ['out', 'r']] }
	],
	[
		[
			{ n: 'img', out: 'steg.png' },
			{ n: 'bw', e: 'i-b', out: 'zlib stream @ 0x24' },
			{ n: 'sv', e: 'b-s', out: 'bit planes · LSB · meta' },
			{ n: 'msg', e: 's-m', out: '"Found message"' },
			{ n: 'zlib', e: 'm-z', out: 'inflated' },
			{ n: 'out', e: 'z-o', out: '✓ message saved' }
		],
		[
			{ n: 'img', out: 'holiday.jpg' },
			{ n: 'bw', e: 'i-b', out: 'no embedded files' },
			{ n: 'sv', e: 'b-s', out: 'bit planes · LSB · meta' },
			{ n: 'msg', e: 's-m', out: 'none' },
			{ n: 'none', e: 'm-n', out: '✗ nothing hidden' }
		],
		[
			{ n: 'img', out: 'notes.png' },
			{ n: 'bw', e: 'i-b', out: '1 file carved' },
			{ n: 'sv', e: 'b-s', out: 'bit planes · LSB · meta' },
			{ n: 'msg', e: 's-m', out: '"Found message"' },
			{ n: 'zlib', e: 'm-z', out: 'not zlib · keep raw' },
			{ n: 'out', e: 'z-o', out: '✓ raw text saved' }
		]
	]
);
