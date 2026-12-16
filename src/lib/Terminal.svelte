<script lang="ts">
	import { onMount, tick } from 'svelte';
	import { get } from 'svelte/store';
	import { site } from './site';
	import {
		FLAGS,
		FLAG_FORMAT,
		found,
		terminalOpen,
		initCtf,
		submitFlag,
		unxor,
		sha256,
		SUDO_FLAG_X,
		SUDO_PASS_HASH
	} from './ctf';
	import { music, listening, playPreview, stopPreview } from './music';
	import { setTheme, isLight } from './theme';

	type Line = { id: number; kind: 'in' | 'out' | 'err' | 'ok' | 'eq' | 'dim' | 'art'; text: string };

	let lines = $state<Line[]>([]);
	let input = $state('');
	let inputEl = $state<HTMLInputElement>();
	let screenEl = $state<HTMLDivElement>();
	let lastFocus: HTMLElement | null = null;
	let nextId = 0;
	let greeted = false;

	// sudo state
	let root = $state(false);
	let rootKey = '';
	let pendingSudo = $state<string | null>(null);
	let sudoTries = 0;

	// history
	const history: string[] = [];
	let hIndex = -1;

	// ASCII equaliser: only the newest eq line animates, older ones freeze.
	let eqId = $state(-1);
	let eqText = $state('');
	const BARS = '▁▂▃▄▅▆▇█';
	let levels = Array.from({ length: 18 }, () => Math.random() * 7);
	function eqFrame(active: boolean) {
		if (!active) return '▁'.repeat(levels.length);
		levels = levels.map((v, i) => {
			const target = 2 + Math.random() * 5.5 + (i < 5 ? 1.5 : 0) - (i > 13 ? 1 : 0);
			return Math.max(0, Math.min(7, v + (target - v) * 0.6));
		});
		return levels.map((v) => BARS[Math.round(v)]).join('');
	}

	const prompt = $derived(pendingSudo !== null ? '[sudo] password for guest:' : root ? 'root@pk:~#' : 'guest@pk:~$');

	function print(text: string, kind: Line['kind'] = 'out') {
		const id = nextId++;
		lines.push({ id, kind, text });
		if (lines.length > 400) lines.splice(0, lines.length - 400);
		return id;
	}

	// ------------------------------------------------------------------ virtual file system
	const files: Record<string, string> = {
		'about.txt': `${site.name}
Software Engineer at Impact Analytics, Bengaluru.
Before that: post-quantum crypto for industrial control systems at Siemens,
OSINT pipelines with the Indian Army, and cyber investigations with GPCSSI.

I like problems that make me think: code, maths, puzzles, ethical hacking,
philosophy. Off the keyboard I run and boulder, which are also problems,
just with more chalk.`,
		'interests.txt': `runs ............ yes, regularly
bouldering ...... reading a wall like a puzzle, then falling off it
code + maths .... the fun kind of hard
puzzles ......... anything with a clean solution hiding in it
ethical hacking . see: this terminal
philosophy ...... see: philosophy.txt
tech ............ always reading the changelog
comics .......... marvel AND dc. no, I won't pick.
nerd stuff ...... pokémon, dragons, hot wheels, anime`,
		'philosophy.txt': `quotes on rotation:

"The unexamined life is not worth living."  (Socrates, in Plato's Apology)
"We suffer more often in imagination than in reality."  (Seneca)
"One must imagine Sisyphus happy."  (Camus)
   ...he was basically bouldering.`,
		'music.txt': `on repeat: techno, afro house, house, desi hip hop,
and rap from kanye, mf doom and eminem.

type \`play\` to see what's spinning right now.`,
		'projects/smart-switch-router.md': `Smart Switch Router · Python, SQLite, Ollama
A local LLM proxy that picks the cheapest model likely to get it right:
price + waiting time + chance of a redo. Signed answer cache, signed
context handoffs between models. 90% best picks on a 172-prompt benchmark.
Also runs RCE-Sentinel, a pre-commit gate for RCE bugs.
> open smart-switch-router`,
		'projects/dark-web-threat-intel.md': `Dark Web Threat Intelligence Platform · Python, FastAPI, Tor/SOCKS5
Crawls, indexes and scores unstructured threat data from dark web sources over Tor,
with batched local LLMs producing 5 deep analysis reports per minute.
> open dark-web-threat-intel`,
		'projects/pokelang.md': `Pokelang Interpreter · TypeScript
A language built from scratch: hand-written lexer, recursive descent parser,
tree-walking AST evaluator, 10+ language constructs.
> open pokelang`,
		'projects/plc-secure-checker.md': `PLC Secure Checker · Rust, WebAssembly
Static analysis for PLC code (SCL, PLCOpen XML, Instruction List) against the
Top 20 Secure PLC Coding Practices. Runs as a CLI or in the browser via WASM.
> open plc-secure-checker`,
		'projects/stegopego.md': `StegoPego · Python
One command to check an image for hidden data: binwalk carves embedded files,
stegoveritas checks bit planes and metadata, zlib payloads get inflated.
> open stegopego`,
		'projects/quantum-eyes.md': `Quantum Eyes · Python, Qiskit, Tkinter
A single-qubit visualiser: tap gates (X, Y, Z, H, S, T, Rx, Ry, Rz) and watch
the state rotate on the Bloch sphere.
> open quantum-eyes`,
		'.hint': `there are ${FLAGS.length} flags hidden on this site. format: ${FLAG_FORMAT}
found one? \`submit PK{...}\`.   stuck? \`hint\`.   progress? \`flags\`.`
	};
	const links: Record<string, string> = {
		'smart-switch-router': 'https://github.com/prakhar-khurana/smart-switch-router',
		'dark-web-threat-intel': 'https://github.com/prakhar-khurana/goodgame',
		pokelang: 'https://github.com/prakhar-khurana/pokelang',
		'plc-secure-checker': 'https://github.com/prakhar-khurana/iwillkms',
		stegopego: 'https://github.com/prakhar-khurana/stegopego',
		'quantum-eyes': 'https://github.com/prakhar-khurana/qbitvisualiser',
		github: site.github,
		linkedin: site.linkedin
	};

	function ls(arg: string, all: boolean) {
		const p = arg.replace(/^~\/?/, '').replace(/^\.\/?/, '').replace(/\/$/, '');
		if (p === '/root' || p === 'root') {
			if (!root) return print('ls: cannot open directory /root: Permission denied', 'err');
			return print('flag.txt');
		}
		if (p === 'projects') {
			return print(Object.keys(files).filter((f) => f.startsWith('projects/')).map((f) => f.slice(9)).join('   '));
		}
		if (p !== '') return print(`ls: cannot access '${arg}': No such file or directory`, 'err');
		const top = Object.keys(files).filter((f) => !f.includes('/') && (all || !f.startsWith('.')));
		print([...(all ? ['.', '..'] : []), ...top, 'projects/'].join('   '));
	}

	function cat(arg: string) {
		if (!arg) return print('cat: missing file operand', 'err');
		const p = arg.replace(/^~\//, '').replace(/^\.\//, '');
		if (p === '/root/flag.txt' || p === 'root/flag.txt') {
			if (!root) return print('cat: /root/flag.txt: Permission denied', 'err');
			return print(unxor(SUDO_FLAG_X, rootKey), 'ok');
		}
		const f = files[p] ?? files[`projects/${p}`];
		if (f === undefined) return print(`cat: ${arg}: No such file or directory`, 'err');
		print(f);
	}

	// ------------------------------------------------------------------ commands
	const COMMANDS: Record<string, string> = {
		help: 'list commands',
		whoami: 'who are you?',
		ls: 'list files (try -a)',
		cat: 'print a file',
		open: 'open a project or profile',
		play: "what's spinning (+ a preview)",
		stop: 'stop the preview',
		pokedex: 'look me up',
		neofetch: 'system info, sort of',
		flags: 'your ctf progress',
		submit: 'submit a flag',
		hint: 'a nudge for each flag',
		sudo: 'do it as root',
		light: 'switch to light mode',
		dark: 'switch to dark mode',
		history: 'past commands',
		clear: 'clear the screen',
		exit: 'close the terminal'
	};

	function flagsLine() {
		const f = get(found);
		return `flags ${f.length}/${FLAGS.length}  ` + FLAGS.map((x) => (f.includes(x.id) ? '■' : '□')).join(' ');
	}

	async function play(args: string[]) {
		const m = get(music);
		const t = m.track;
		if (!t) return print('nothing loaded yet, try again in a sec', 'err');
		const forcePreview = args.includes('--preview') || args.includes('-p');
		if (m.status === 'live') {
			print(`♪ now playing: ${t.title} — ${t.artist}`, 'ok');
		} else {
			print(`♪ nothing on right now · last spun: ${t.title} — ${t.artist}`, 'ok');
		}
		eqId = print(eqFrame(false), 'eq');
		if (m.status !== 'live' || forcePreview) {
			print('  spinning a preview… (`stop` to stop)', 'dim');
			const err = await playPreview();
			if (err) print(`  ${err}`, 'err');
		} else {
			print('  `play --preview` for a clip', 'dim');
		}
	}

	const POKEDEX = `POKéDEX · PRAKHAR
type ....... STEEL / PSYCHIC
category ... the Puzzle-Solving Pokémon
ability .... Logic Drive (gets faster when there's a problem to solve)
moves ...... Static Analysis · Post-Quantum Handshake · OSINT Sweep · Dyno
habitat .... bouldering gyms, running routes, comic shops, techno nights
likes ...... dragons, hot wheels, marvel & dc, anime, mf doom
weak to .... an unsolved puzzle, a good afro house drop
entry ...... Often seen staring at a wall for minutes before climbing it.
             Collects bugs, but only to fix them.`;

	function neofetch() {
		print(`   ▄▀▀▀▀▄     ${root ? 'root' : 'guest'}@pk
  █  PK  █    ----------
  █ ▄▄▄▄ █    os ......... sveltekit (static)
   ▀▄▄▄▄▀     shell ...... pksh 1.0
              host ....... Bengaluru, IN
              role ....... software engineer @ impact analytics
              langs ...... python, rust, c, c++, typescript
              loves ...... running, bouldering, puzzles, maths, philosophy
              music ...... techno · afro house · house · desi hip hop
              nerd ....... pokémon, dragons, hot wheels, comics, anime
              ${flagsLine()}`, 'art');
	}

	async function runAsRoot(cmd: string) {
		await exec(cmd, true);
	}

	async function exec(raw: string, _asRoot = false): Promise<void> {
		const line = raw.trim();
		if (!line) return;
		const [cmd, ...args] = line.split(/\s+/);
		const rest = line.slice(cmd.length).trim();

		switch (cmd) {
			case 'help':
				print(Object.entries(COMMANDS).map(([k, v]) => `  ${k}\t${v}`).join('\n'));
				print('  tip: ↑/↓ history, tab completes, ` or esc closes', 'dim');
				break;
			case 'whoami':
				print(root ? 'root. with great power… you know the rest.' : 'guest. but you could be root. (`sudo`, if you know the password)');
				break;
			case 'ls':
				ls(args.filter((a) => !a.startsWith('-'))[0] ?? '', args.some((a) => /^-\w*a/.test(a)));
				break;
			case 'cat':
				cat(args[0] ?? '');
				break;
			case 'cd':
				print("cd: it's a single page. there's nowhere to go, but everywhere to look.");
				break;
			case 'open': {
				const key = (args[0] ?? '').replace(/\.md$/, '').replace(/^projects\//, '');
				const url = links[key];
				if (!url) {
					print(`open: try one of: ${Object.keys(links).join(', ')}`, 'err');
					break;
				}
				window.open(url, '_blank', 'noopener');
				print(`opening ${url}`, 'dim');
				break;
			}
			case 'play':
				await play(args);
				break;
			case 'stop':
			case 'pause':
				stopPreview();
				print('■ stopped');
				break;
			case 'pokedex':
				print(POKEDEX);
				break;
			case 'neofetch':
				neofetch();
				break;
			case 'flags':
				print(flagsLine());
				FLAGS.forEach((f, i) => print(`  ${i + 1}. ${get(found).includes(f.id) ? '✓' : '·'} ${f.name}`, 'dim'));
				break;
			case 'hint': {
				const n = Number(args[0]);
				if (!n || n < 1 || n > FLAGS.length) {
					print(`usage: hint <1-${FLAGS.length}>`);
					FLAGS.forEach((f, i) => print(`  ${i + 1}. ${f.name}`, 'dim'));
				} else print(FLAGS[n - 1].hint);
				break;
			}
			case 'submit': {
				if (!rest) {
					print(`usage: submit ${FLAG_FORMAT}`, 'err');
					break;
				}
				const r = await submitFlag(rest);
				if (!r.ok) print('✗ nope. not a flag (format matters, so does every character).', 'err');
				else if (r.already) print(`✓ already have "${r.flag.name}". ${flagsLine()}`, 'ok');
				else {
					print(`✓ flag captured: "${r.flag.name}"  ${flagsLine()}`, 'ok');
					if (r.count === FLAGS.length)
						print(`★ all ${FLAGS.length} flags. you clearly like puzzles as much as I do. say hi: ${site.email}`, 'ok');
				}
				break;
			}
			case 'sudo': {
				if (!rest) {
					print('usage: sudo <command>', 'err');
					break;
				}
				if (/^hire\s+prakhar\b/i.test(rest)) {
					print('✓ privilege escalated to recruiter. no password needed for good decisions.', 'ok');
					print(`opening mail to ${site.email}…`, 'dim');
					window.location.href = `mailto:${site.email}?subject=${encodeURIComponent("Let's talk")}`;
					break;
				}
				if (root) {
					await exec(rest, true);
					break;
				}
				pendingSudo = rest;
				sudoTries = 0;
				break;
			}
			case 'light':
			case 'dark':
				if ((cmd === 'light') === isLight()) print(`already in ${cmd} mode.`, 'dim');
				else {
					setTheme(cmd);
					print(cmd === 'light' ? 'lights on. ☀' : 'lights off. ☾', 'ok');
				}
				break;
			case 'theme':
				print(`${isLight() ? 'light' : 'dark'} mode. type \`light\` or \`dark\` to switch.`);
				break;
			case 'su':
				print('su: Authentication failure. (sudo is friendlier)', 'err');
				break;
			case 'history':
				print(history.map((h, i) => `  ${i + 1}\t${h}`).join('\n') || '(empty)');
				break;
			case 'echo':
				print(rest);
				break;
			case 'date':
				print(new Date().toString());
				break;
			case 'rm':
				print('rm: this site is held together with svelte and hope. please don’t.', 'err');
				break;
			case 'vim':
			case 'nano':
			case 'emacs':
				print(`${cmd}: editor wars are out of scope. (esc closes, I promise)`);
				break;
			case 'clear':
				lines = [];
				break;
			case 'exit':
				close();
				break;
			default:
				print(`pksh: command not found: ${cmd}. try \`help\``, 'err');
		}
	}

	async function onSubmit(e: SubmitEvent) {
		e.preventDefault();
		const value = input;
		input = '';
		if (pendingSudo !== null) {
			print(`${prompt}`, 'in');
			const ok = (await sha256(value)) === SUDO_PASS_HASH;
			if (ok) {
				root = true;
				rootKey = value;
				const cmd = pendingSudo;
				pendingSudo = null;
				print('access granted. welcome, root.', 'ok');
				await runAsRoot(cmd);
			} else if (++sudoTries >= 3) {
				pendingSudo = null;
				print('sudo: 3 incorrect password attempts. this incident will be reported (to the cat).', 'err');
			} else {
				print('Sorry, try again.', 'err');
			}
			return;
		}
		print(`${prompt} ${value}`, 'in');
		if (value.trim()) {
			history.push(value.trim());
			hIndex = history.length;
		}
		await exec(value);
	}

	function complete() {
		const parts = input.split(/\s+/);
		const pool =
			parts.length <= 1
				? Object.keys(COMMANDS)
				: parts[0] === 'open'
					? Object.keys(links)
					: parts[0] === 'hint'
						? FLAGS.map((_, i) => String(i + 1))
						: [...Object.keys(files).filter((f) => !f.startsWith('.')), 'projects/'];
		const cur = parts[parts.length - 1];
		const hits = pool.filter((p) => p.startsWith(cur));
		if (hits.length === 1) {
			parts[parts.length - 1] = hits[0];
			input = parts.join(' ') + (hits[0].endsWith('/') ? '' : ' ');
		} else if (hits.length > 1) {
			print(`${prompt} ${input}`, 'in');
			print(hits.join('   '), 'dim');
		}
	}

	function onKey(e: KeyboardEvent) {
		if (e.key === 'Tab') {
			e.preventDefault();
			if (pendingSudo === null) complete();
		} else if (e.key === 'ArrowUp' && pendingSudo === null) {
			e.preventDefault();
			if (hIndex > 0) input = history[--hIndex];
		} else if (e.key === 'ArrowDown' && pendingSudo === null) {
			e.preventDefault();
			if (hIndex < history.length - 1) input = history[++hIndex];
			else {
				hIndex = history.length;
				input = '';
			}
		} else if (e.key === 'c' && e.ctrlKey) {
			print(`${prompt} ${input}^C`, 'in');
			input = '';
			pendingSudo = null;
		} else if (e.key === 'l' && e.ctrlKey) {
			e.preventDefault();
			lines = [];
		}
	}

	// ------------------------------------------------------------------ open / close
	function open() {
		lastFocus = document.activeElement as HTMLElement | null;
		terminalOpen.set(true);
	}
	function close() {
		terminalOpen.set(false);
	}

	// stay mounted through the exit animation, then unmount
	let mounted = $state(false);
	let unmountTimer: ReturnType<typeof setTimeout> | undefined;
	$effect(() => {
		clearTimeout(unmountTimer);
		if ($terminalOpen) mounted = true;
		else if (mounted) unmountTimer = setTimeout(() => (mounted = false), 170);
		return () => clearTimeout(unmountTimer);
	});

	$effect(() => {
		if ($terminalOpen) {
			const a = document.activeElement as HTMLElement | null;
			if (a && a !== inputEl && !a.closest('.term')) lastFocus = a; // so closing returns focus to the opener
			if (!greeted) {
				greeted = true;
				print('pksh 1.0 · type `help` to see what I can do', 'dim');
				print(`psst: ${FLAGS.length} flags are hidden on this site. format ${FLAG_FORMAT}. \`cat .hint\``, 'dim');
			}
			tick().then(() => inputEl?.focus());
		} else {
			lastFocus?.focus?.();
		}
	});

	// keep scrolled to the bottom
	$effect(() => {
		lines.length;
		tick().then(() => screenEl && (screenEl.scrollTop = screenEl.scrollHeight));
	});

	onMount(() => {
		initCtf();

		// keep the terminal above the phone keyboard (iOS does not resize the layout viewport)
		const vv = window.visualViewport;
		const syncVv = () => {
			if (!vv) return;
			document.documentElement.style.setProperty('--vvh', `${vv.height}px`);
			document.documentElement.style.setProperty('--vvt', `${vv.offsetTop}px`);
		};
		syncVv();
		vv?.addEventListener('resize', syncVv);
		vv?.addEventListener('scroll', syncVv);

		const onGlobalKey = (e: KeyboardEvent) => {
			if (e.key === 'Escape' && get(terminalOpen)) {
				close();
				return;
			}
			if (e.key !== '`' || e.ctrlKey || e.metaKey || e.altKey) return;
			const t = e.target as HTMLElement | null;
			const typing = t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));
			if (typing && t !== inputEl) return;
			e.preventDefault();
			if (get(terminalOpen)) close();
			else open();
		};
		window.addEventListener('keydown', onGlobalKey);

		// equaliser animation
		const eqTimer = setInterval(() => {
			if (eqId >= 0) eqText = eqFrame(get(listening));
		}, 110);

		// A hello for people who open devtools.
		console.log(
			'%c hey, curious one %c\n\npress ` (backtick) anywhere on the page to open a terminal.\n' +
				`${FLAGS.length} flags are hidden around here. format ${FLAG_FORMAT}. good luck.`,
			'background:#FCFFFC;color:#040F0F;font:600 14px monospace;padding:4px 8px;border-radius:2px',
			'color:#C8CECC;font:12px monospace'
		);

		return () => {
			window.removeEventListener('keydown', onGlobalKey);
			vv?.removeEventListener('resize', syncVv);
			vv?.removeEventListener('scroll', syncVv);
			clearInterval(eqTimer);
		};
	});
</script>

{#if mounted}
	<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
	<div class="backdrop" class:closing={!$terminalOpen} onclick={close}></div>
	<div class="term" class:closing={!$terminalOpen} role="dialog" aria-modal="true" aria-label="Terminal">
		<div class="bar term-font">
			<span class="lights" aria-hidden="true"><i></i><i></i><i></i></span>
			<span class="title">{root ? 'root' : 'guest'}@pk: ~</span>
			<button class="x" onclick={close} aria-label="Close terminal">esc</button>
		</div>
		<!-- Clicking anywhere in the log focuses the prompt, like a real terminal. -->
		<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions -->
		<div class="screen term-font" bind:this={screenEl} onclick={() => inputEl?.focus()} role="log" aria-live="polite">
			{#each lines as l (l.id)}
				<pre class="line {l.kind}">{l.kind === 'eq' && l.id === eqId ? eqText || l.text : l.text}</pre>
			{/each}
			<form class="input-row" onsubmit={onSubmit}>
				<label for="term-input" class="p">{prompt}</label>
				<input
					id="term-input"
					bind:this={inputEl}
					bind:value={input}
					onkeydown={onKey}
					type={pendingSudo !== null ? 'password' : 'text'}
					autocomplete="off"
					autocapitalize="off"
					autocorrect="off"
					enterkeyhint="go"
					spellcheck="false"
				/>
			</form>
		</div>
	</div>
{/if}

<style>
	.backdrop {
		position: fixed;
		inset: 0;
		z-index: 900;
		background: rgba(0, 0, 0, 0.55);
		animation: fade-in 0.16s ease-out;
	}
	.backdrop.closing {
		animation: fade-out 0.15s ease-in forwards;
		pointer-events: none;
	}
	.term.closing {
		animation: pop-out 0.15s ease-in forwards;
		pointer-events: none;
	}
	@keyframes fade-in {
		from {
			opacity: 0;
		}
	}
	@keyframes fade-out {
		to {
			opacity: 0;
		}
	}
	@keyframes pop-out {
		to {
			opacity: 0;
			scale: 0.98;
		}
	}
	.term-font {
		font-family: var(--terminal);
	}
	.term {
		/* follows the site theme: the shared tokens plus a few terminal-only ones */
		--term-bg: #0C1818;
		--term-edge: rgba(252, 255, 252, 0.14);
		--term-shadow: 0 30px 80px rgba(0, 0, 0, 0.7);
		--term-err: #ff7a7a;
		--term-light: #2D3A3A;
		position: fixed;
		z-index: 901;
		left: 50%;
		top: calc(var(--vvt, 0px) + var(--vvh, 100svh) / 2);
		translate: -50% -50%;
		width: min(760px, calc(100vw - 2rem));
		height: min(480px, calc(var(--vvh, 100svh) - 2rem));
		display: flex;
		flex-direction: column;
		background: var(--term-bg);
		border: 1px solid var(--term-edge);
		border-radius: 6px;
		box-shadow: var(--term-shadow);
		overflow: hidden;
		animation: pop 0.16s ease-out;
	}
	/* light mode: a Mint Cream window, Granite text, deep-celadon prompt */
	:global(:root[data-theme='light']) .term {
		--term-bg: #F0F7F4;
		--term-edge: #B3BFB8;
		--term-shadow: 0 30px 80px rgba(60, 73, 63, 0.35);
		--term-err: #b3261e;
		--term-light: #B3BFB8;
	}
	:global(:root[data-theme='light']) .backdrop {
		background: rgba(60, 73, 63, 0.35);
	}
	@keyframes pop {
		from {
			opacity: 0;
			scale: 0.98;
		}
	}
	.bar {
		display: flex;
		align-items: center;
		gap: 0.75rem;
		padding: 0.5rem 0.75rem;
		border-bottom: 1px solid var(--line);
		font-size: 0.7rem;
		color: var(--text-faint);
	}
	.lights {
		display: flex;
		gap: 6px;
	}
	.lights i {
		width: 10px;
		height: 10px;
		border-radius: 50%;
		background: var(--term-light);
	}
	.title {
		flex: 1;
		text-align: center;
	}
	.x {
		font: inherit;
		color: var(--text-muted);
		background: none;
		border: 1px solid var(--line);
		border-radius: 2px;
		padding: 0.1rem 0.4rem;
		cursor: pointer;
	}
	.screen {
		flex: 1;
		overflow-y: auto;
		padding: 0.9rem 1rem 1rem;
		font-size: 0.8rem;
		line-height: 1.55;
		color: var(--text-dim);
		font-variant-ligatures: none;
		font-feature-settings: 'liga' 0, 'calt' 0;
		cursor: text;
	}
	.screen {
		overscroll-behavior: contain;
	}
	/* iOS zooms the page when a field under 16px is focused */
	@media (pointer: coarse) {
		.screen,
		input {
			font-size: 16px;
		}
		.line.art {
			white-space: pre;
			overflow-x: auto;
		}
		.x {
			padding: 0.4rem 0.8rem;
		}
	}
	.line {
		margin: 0;
		font: inherit;
		white-space: pre-wrap;
		word-break: break-word;
		tab-size: 11; /* one stop clears the longest command name */
	}
	/* drawings made of characters (neofetch's logo) need every character the same width */
	.line.art {
		font-family: var(--mono);
	}
	.line.in {
		color: var(--text-muted);
	}
	.line.err {
		color: var(--term-err);
	}
	.line.ok {
		color: var(--green);
	}
	.line.dim {
		color: var(--text-faint);
	}
	.line.eq {
		color: var(--green);
		letter-spacing: 1px;
	}
	.input-row {
		display: flex;
		gap: 0.5rem;
		align-items: baseline;
	}
	.p {
		color: var(--green);
		white-space: nowrap;
	}
	input {
		flex: 1;
		min-width: 0;
		font: inherit;
		color: var(--text);
		background: transparent;
		border: none;
		outline: none;
		caret-color: var(--green);
		padding: 0;
	}
</style>
