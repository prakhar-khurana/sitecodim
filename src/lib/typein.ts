// Types a short monospace label in when it scrolls into view.
// Pure CSS animation (see .type-in in app.css): the text stays in the DOM for screen readers and SEO,
// only its visible width is stepped one character at a time. Works because the font is monospace.
export function typeIn(node: HTMLElement, opts: { delay?: number } = {}) {
	const n = (node.textContent ?? '').length;
	node.style.setProperty('--n', String(n));
	if (opts.delay) node.style.setProperty('--type-delay', `${opts.delay}ms`);
	node.classList.add('type-in');

	const io = new IntersectionObserver(
		(entries) => {
			if (entries.some((e) => e.isIntersecting)) {
				node.classList.add('typed');
				io.disconnect();
			}
		},
		{ threshold: 0.6 }
	);
	io.observe(node);
	return { destroy: () => io.disconnect() };
}
