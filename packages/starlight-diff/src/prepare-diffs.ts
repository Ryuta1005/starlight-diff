import type { AstroConfig } from 'astro';
import { type BodyDiff, planBodyDiff } from './body-diff.js';
import { collectChangedSources } from './git.js';

type Project = Pick<AstroConfig, 'root' | 'srcDir'>;

export async function prepareDiffs(config: Project, baseBranch: string, sourcePath?: string) {
	if (typeof baseBranch !== 'string' || baseBranch.trim() === '') {
		const value = typeof baseBranch === 'string' ? JSON.stringify(baseBranch) : typeof baseBranch;
		throw new Error(`starlight-diff: baseBranch ${value} must be a non-empty local branch name`);
	}
	const sources = await collectChangedSources(config, baseBranch, sourcePath);
	const diffs = new Map<string, BodyDiff>();
	for (const { repoPath, sourcePath, before, after } of sources) {
		try {
			const diff = planBodyDiff(before, after);
			if (diff) diffs.set(sourcePath, diff);
		} catch (cause) {
			const detail = cause instanceof Error ? cause.message : String(cause);
			throw new Error(
				`starlight-diff (${JSON.stringify(baseBranch)}): prepare body diff ${JSON.stringify(repoPath)}: ${detail}`,
				{ cause },
			);
		}
	}
	return Object.fromEntries(diffs);
}
