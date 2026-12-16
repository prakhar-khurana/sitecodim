<script lang="ts">
	import { typeIn } from './typein';
	import { site } from './site';
	import { reveal } from './reveal';

	// From the CV (Desktop/Prakhar_CV.pdf), trimmed to the strongest few: one line per box keeps it calm.
	const skills = [
		{ category: 'Languages', items: ['Python', 'Rust', 'C / C++', 'TypeScript', 'SQL'] },
		{ category: 'Backend & infra', items: ['FastAPI', 'PostgreSQL', 'Docker', 'Kubernetes'] },
		{ category: 'AI', items: ['LLM integration', 'Agentic AI', 'RAG', 'CUDA'] },
		{ category: 'Security', items: ['PQC', 'OT / ICS', 'Static analysis', 'OSINT'] }
	];
</script>

<!-- Skills -->
<section id="skills" class="section container" aria-labelledby="skills-title">
	<h2 id="skills-title" class="section-marker" use:typeIn>// skills</h2>

	<dl class="skills" use:reveal>
		{#each skills as row}
			<div class="row">
				<dt class="mono">{row.category}</dt>
				<dd>
					<ul>
						{#each row.items as item}
							<li>{item}</li>
						{/each}
					</ul>
				</dd>
			</div>
		{/each}
	</dl>
</section>

<hr class="divider" />

<!-- Contact -->
<section id="contact" class="section container contact" aria-labelledby="contact-title">
	<p class="section-marker" aria-hidden="true" use:typeIn>// contact</p>

	<h2 id="contact-title">Let's grab a coffee.</h2>

	<p class="lede font-text">
		Hiring, building something hard, or just curious about the work? My inbox is open.
	</p>

	<a class="cta font-text" href="mailto:{site.email}">
		<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">
			<path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/>
			<polyline points="22,6 12,13 2,6"/>
		</svg>
		{site.email}
	</a>

	<ul class="socials">
		<li>
			<a class="link-muted" href={site.resume} target="_blank" rel="noopener noreferrer" aria-label="Resume, PDF (opens in a new tab)">
				<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">
					<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="8" y1="13" x2="16" y2="13"/><line x1="8" y1="17" x2="14" y2="17"/>
				</svg>
			</a>
		</li>
		<li>
			<a class="link-muted" href={site.github} target="_blank" rel="noopener noreferrer" aria-label="GitHub (opens in a new tab)">
				<svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable="false">
					<path d="M12 0C5.374 0 0 5.373 0 12c0 5.302 3.438 9.8 8.207 11.387.599.111.793-.261.793-.577v-2.234c-3.338.726-4.033-1.416-4.033-1.416-.546-1.387-1.333-1.756-1.333-1.756-1.089-.745.083-.729.083-.729 1.205.084 1.839 1.237 1.839 1.237 1.07 1.834 2.807 1.304 3.492.997.107-.775.418-1.305.762-1.604-2.665-.305-5.467-1.334-5.467-5.931 0-1.311.469-2.381 1.236-3.221-.124-.303-.535-1.524.117-3.176 0 0 1.008-.322 3.301 1.23A11.509 11.509 0 0112 5.803c1.02.005 2.047.138 3.006.404 2.291-1.552 3.297-1.23 3.297-1.23.653 1.653.242 2.874.118 3.176.77.84 1.235 1.911 1.235 3.221 0 4.609-2.807 5.624-5.479 5.921.43.372.823 1.102.823 2.222v3.293c0 .319.192.694.801.576C20.566 21.797 24 17.3 24 12c0-6.627-5.373-12-12-12z"/>
				</svg>
			</a>
		</li>
		<li>
			<a class="link-muted" href={site.linkedin} target="_blank" rel="noopener noreferrer" aria-label="LinkedIn (opens in a new tab)">
				<svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable="false">
					<path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433a2.062 2.062 0 01-2.063-2.065 2.064 2.064 0 112.063 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z"/>
				</svg>
			</a>
		</li>
	</ul>
</section>

<style>
	.skills {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 1px;
		background: var(--line-soft);
		border: 1px solid var(--line);
		margin: 0;
	}
	.row {
		display: grid;
		grid-template-columns: auto minmax(0, 1fr);
		background: var(--bg);
	}
	dt {
		padding: 1.25rem 1.5rem;
		border-right: 1px solid var(--line-soft);
		background: rgba(var(--tint-rgb), 0.02);
		font-size: var(--fs-label);
		color: var(--text-faint);
		white-space: nowrap;
		/* every label column the same width: the longest label ("Backend & infra", 15ch) plus padding */
		width: calc(15ch + 3rem);
		/* the label sits in the middle of its box, however many lines the skills wrap to */
		display: flex;
		align-items: center;
		justify-content: center;
		text-align: center;
	}
	dd {
		margin: 0;
		padding: 1.25rem 1.5rem;
		display: flex;
		align-items: center;
	}
	dd ul {
		display: flex;
		flex-wrap: wrap;
		gap: 0.4rem;
		list-style: none;
		margin: 0;
		padding: 0;
	}
	dd li {
		font-size: var(--fs-body);
		color: var(--text-dim);
	}
	/* dot after each item (not before), so a wrapped line never starts with a stray separator */
	dd li:not(:last-child)::after {
		content: '·';
		color: var(--ghost);
		margin-left: 0.4rem;
	}

	.contact {
		text-align: center;
		padding-bottom: clamp(5rem, 12vw, 8rem);
	}
	.contact h2 {
		font-size: clamp(2rem, 5vw, 3.5rem);
		font-weight: 700;
		letter-spacing: -0.03em;
		color: var(--text);
		margin: 0 0 1rem;
		line-height: 1.1;
	}
	.lede {
		font-size: var(--fs-lead);
		color: var(--text-muted);
		max-width: 400px;
		margin: 0 auto 2.5rem;
		line-height: 1.6;
	}
	.cta {
		display: inline-flex;
		align-items: center;
		gap: 0.6rem;
		max-width: 100%;
		font-size: clamp(0.85rem, 2.8vw, 1rem);
		color: var(--text);
		text-decoration: none;
		border: 1px solid rgba(var(--tint-rgb), 0.15);
		padding: 0.75rem 1.75rem;
		border-radius: 2px;
		transition: border-color 0.2s ease, background 0.2s ease;
		margin-bottom: 2.5rem;
		overflow-wrap: anywhere;
	}
	.cta:hover,
	.cta:focus-visible {
		border-color: rgba(var(--tint-rgb), 0.4);
		background: rgba(var(--tint-rgb), 0.05);
	}
	.socials {
		display: flex;
		gap: 1rem;
		justify-content: center;
		list-style: none;
		margin: 0;
		padding: 0;
	}
	.socials a {
		display: inline-flex;
		padding: 0.75rem;
	}
	@media (hover: none) {
		.cta:hover {
			border-color: rgba(var(--tint-rgb), 0.15);
			background: none;
		}
	}
	.cta:active {
		background: rgba(var(--tint-rgb), 0.08);
	}

	@media (max-width: 780px) {
		.skills {
			grid-template-columns: 1fr;
		}
	}
	@media (max-width: 520px) {
		.row {
			grid-template-columns: 1fr;
		}
		dt {
			border-right: none;
			border-bottom: 1px solid var(--line-soft);
			padding: 0.75rem 1.25rem;
			width: auto;
			justify-content: flex-start; /* a header strip here: line up with the skills below */
		}
		dd {
			padding: 1rem 1.25rem;
		}
		.cta {
			padding: 0.75rem 1.1rem;
		}
	}
</style>
