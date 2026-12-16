// A tiny bridge between the footer and the cat (Neko.svelte), as plain mutable state: the cat reads
// it on every tick, so there is nothing to subscribe to.
export const cat = {
	/** where the footer wants the cat to go (viewport px, where its feet should land), or null */
	goal: null as { x: number; y: number } | null,
	/** where the cat is (viewport px, centre of its body); `on` once it exists */
	x: 0,
	y: 0,
	on: false,
	/** true while the typing test runs: that section has its own cat, so this one fades out */
	hide: false
};
