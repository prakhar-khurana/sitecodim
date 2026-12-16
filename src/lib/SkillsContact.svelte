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
	}
</style>
