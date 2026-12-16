// Light / dark theme. The choice lives on <html data-theme="light"> (dark is the default, no
// attribute) and in localStorage; app.html applies a saved choice before first paint.
// Canvas components listen for THEME_EVENT to re-read their colours.
import { writable } from 'svelte/store';

export type Theme = 'dark' | 'light';
export const THEME_EVENT = 'themechange';

const initial = (): Theme =>
	typeof document !== 'undefined' && document.documentElement.dataset.theme === 'light' ? 'light' : 'dark';

export const theme = writable<Theme>(initial());

export function setTheme(t: Theme) {
	const root = document.documentElement;
	// brief global colour transition so everything switches together, not in a mixed-state flash
	root.classList.add('theme-fade');
	setTimeout(() => root.classList.remove('theme-fade'), 320);
	if (t === 'light') root.dataset.theme = 'light';
	else delete root.dataset.theme;
	document.querySelector('meta[name="theme-color"]')?.setAttribute('content', t === 'light' ? '#F0F7F4' : '#040F0F');
	try {
		localStorage.setItem('theme', t);
	} catch {
		/* private mode: the choice just won't persist */
	}
	theme.set(t);
	window.dispatchEvent(new CustomEvent(THEME_EVENT, { detail: t }));
}

export const isLight = () => typeof document !== 'undefined' && document.documentElement.dataset.theme === 'light';
