import { relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { AstroConfig } from 'astro';
import { type BodyDiff, planBodyDiff } from './body-diff.js';
import { collectChangedSources, resolveDocsPath, type SourceOptions } from './git.js';
import { markdownSlug, markdownTitle } from './markdown.js';

type Project = Pick<AstroConfig, 'root' | 'srcDir'>;

export interface DeletedDocument {
	id: string;
	locale?: string;
	path: string;
	route: string;
	title?: string;
	sourcePath: string;
	markdown: string;
}

export interface FileChanges {
	added: string[];
	modified: string[];
	deleted: DeletedDocument[];
}

export async function prepareDiffs(
	config: Project,
	baseBranch: string,
	options: SourceOptions & { locales?: string[] } = {},
) {
	if (typeof baseBranch !== 'string' || baseBranch.trim() === '') {
		const value = typeof baseBranch === 'string' ? JSON.stringify(baseBranch) : typeof baseBranch;
		throw new Error(`starlight-diff: baseBranch ${value} must be a non-empty local branch name`);
	}
	const sources = await collectChangedSources(config, baseBranch, options);
	const diffs = new Map<string, BodyDiff>();
	const files: FileChanges = { added: [], modified: [], deleted: [] };
	const docsDir = resolveDocsPath(config, options.docsDir);
	const projectDir = fileURLToPath(config.root);
	for (const { repoPath, sourcePath, before, after } of sources) {
		try {
			if (after === undefined) {
				const parts = relative(docsDir, resolve(projectDir, sourcePath)).split(sep);
				const directory = parts[0];
				const path = parts.join('/');
				const defaultRoute = path.replace(/\.mdx?$/i, '').replace(/(^|\/)index$/, '');
				const routeCandidate = (markdownSlug(before) ?? defaultRoute)
					.normalize()
					.replace(/(^|\/)index$/, '');
				const locale = options.locales?.includes(directory) ? directory : undefined;
				files.deleted.push({
					id: Buffer.from(sourcePath).toString('base64url'),
					locale,
					path,
					route: routeCandidate,
					title: markdownTitle(before),
					sourcePath,
					markdown: before,
				});
				continue;
			}
			if (before === undefined) files.added.push(sourcePath);
			else files.modified.push(sourcePath);
			if (options.filesOnly) continue;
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
	return { diffs: Object.fromEntries(diffs), files };
}
