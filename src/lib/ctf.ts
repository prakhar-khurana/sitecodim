// Capture-the-flag state for the site's hidden hunt.
// Only SHA-256 hashes of the flags live in this bundle, so reading the JS won't hand them out.
// (Two flags have to be printed by the page itself; those are XOR-obfuscated, not plain text.)
import { writable, get } from 'svelte/store';

export type FlagId = 'stego' | 'bf' | 'sudo' | 'backspin';

export const FLAGS: { id: FlagId; name: string; hash: string; hint: string }[] = [
	{
		id: 'stego',
		name: 'least significant',
		hash: '898dfb60921ceed9f0fc3237bbe1ad9851fa5ec57c26760faf5c388dfa54194b',
		hint: 'Some pixels say more than they show. That little 88x31 badge in the footer is hiding something in its least significant places.'
	},
	{
		id: 'bf',
		name: 'eight instructions',
		hash: 'a645de7c738b7c313a091130f189872023c153e525530cca4d5755139b3ce14d',
		hint: 'The noise at the very bottom of the page is not noise. It is a program in a language with only eight instructions.'
	},
	{
		id: 'sudo',
		name: 'root of all curiosity',
		hash: '1759cb7b1a28c8e7e27fc91b8ee3b3b80c870413d399f4caa0af6dfbcbda251f',
		hint: "Developers leave notes where only developers look. View the page source, then come back and try `sudo`."
	},
	{
		id: 'backspin',
		name: 'backmasking',
		hash: 'a46ef6bb26af3eb09d955c0d105786450abcb9e9361f45f5003717aa49dcf0ab',
		hint: 'Old records hid messages you could only hear played backwards. Grab the vinyl and spin it the wrong way. Twice.'
	}
];

export const FLAG_FORMAT = 'PK{...}';
export const BF_PROGRAM = '><++++++++[>++++++++++<-]>.-----.<++++++[>++++++++<-]>.<+++++[>-----<-]>.<++++[>++++<-]>.<+++++++[>---------<-]>+.---.<++++++[>++++++++++<-]>+.--------.-------.++++.++++++++.------------.<+++++[>---------<-]>-.<++++++[>+++++++++++<-]>.<++++[>-----<-]>.++++++++++++++.++++++++.--.<++++++[>-----------<-]>.<+++++[>++++++++++<-]>.----.<+++[>+++++++<-]>.<++++++[>-----------<-]>--..<+++++++[>+++++++++++<-]>.';

const KEY = 'pk.ctf.found';

function load(): FlagId[] {
	if (typeof localStorage === 'undefined') return [];
	try {
		const v = JSON.parse(localStorage.getItem(KEY) || '[]');
		return Array.isArray(v) ? v.filter((x) => FLAGS.some((f) => f.id === x)) : [];
	} catch {
		return [];
	}
}

export const found = writable<FlagId[]>([]);
export const terminalOpen = writable(false);

let loaded = false;
export function initCtf() {
	if (loaded) return;
	loaded = true;
	found.set(load());
	found.subscribe((v) => {
		try {
			localStorage.setItem(KEY, JSON.stringify(v));
		} catch {
			/* private mode */
		}
	});
}

async function sha256(text: string): Promise<string> {
	const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
	return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export type SubmitResult =
	| { ok: true; flag: (typeof FLAGS)[number]; already: boolean; count: number }
	| { ok: false };

export async function submitFlag(raw: string): Promise<SubmitResult> {
	const h = await sha256(raw.trim());
	const flag = FLAGS.find((f) => f.hash === h);
	if (!flag) return { ok: false };
	const cur = get(found);
	const already = cur.includes(flag.id);
	if (!already) found.set([...cur, flag.id]);
	return { ok: true, flag, already, count: get(found).length };
}

/** XOR a hex string with a repeating key; used to print the two page-revealed flags. */
export function unxor(hex: string, key: string): string {
	let out = '';
	for (let i = 0; i < hex.length; i += 2) {
		out += String.fromCharCode(parseInt(hex.slice(i, i + 2), 16) ^ key.charCodeAt((i / 2) % key.length));
	}
	return out;
}

export const SUDO_FLAG_X = '38240f0558551133430e30401b043a061901015f07461c1c18';
export const BACKSPIN_FLAG_X = '637809125950581f441e58021c1732475b412f0f0007060d';
/** sha256 of the sudo password; the password itself is in a comment in the page source. */
export const SUDO_PASS_HASH = '799bc3a40a7dced04ba3dbeb9e3469ec38e2d83e95acf8f783c34c9de317fc2c';
export { sha256 };
