import { expect, it, vi } from 'vitest';
import type { ChangedSourceReader } from './ports/changed-source-reader';
import { prepareDiffs } from './prepare-diffs';

const project = { root: new URL('file:///repo/site/'), srcDir: new URL('file:///repo/site/src/') };

it('uses one selection for the sidebar, body changes and archived documents', async () => {
	const read = vi.fn<ChangedSourceReader>().mockResolvedValue([
		{ repoPath: 'guide/new.md', sourcePath: '../guide/new.md', kind: 'added' },
		{
			repoPath: 'guide/edit.md',
			sourcePath: '../guide/edit.md',
			kind: 'modified',
			before: 'Old',
			after: '---\ntitle: A\n---\n\nNew',
			ranges: [{ oldStart: 1, oldCount: 1, newStart: 1, newCount: 5 }],
		},
		{
			repoPath: 'guide/sub/old.md',
			sourcePath: '../guide/sub/old.md',
			kind: 'deleted',
			before: '---\ntitle: Old\nslug: former\n---\nArchive',
		},
	]);
	const selection = { docsDir: '../guide', docsPattern: ['**/*.md', '!README.md'] };
	const result = await prepareDiffs(read, project, 'base', selection);
	expect(read).toHaveBeenCalledExactlyOnceWith(project, 'base', selection);
	expect(result).toEqual({
		files: {
			added: ['../guide/new.md'],
			modified: ['../guide/edit.md'],
			deleted: [
				{
					path: 'sub/old.md',
					sourcePath: '../guide/sub/old.md',
					title: 'Old',
					slug: 'former',
					markdown: '---\ntitle: Old\nslug: former\n---\nArchive',
				},
			],
		},
		diffs: {
			'../guide/new.md': 'new-page',
			'../guide/edit.md': {
				before: 'Old',
				ranges: [{ oldStart: 1, oldCount: 1, newStart: 1, newCount: 5 }],
				lineOffset: 4,
			},
		},
	});
});

it('rejects a non-string base branch from a JavaScript config before reading Git', async () => {
	const read = vi.fn<ChangedSourceReader>();
	await expect(prepareDiffs(read, project, 123 as never)).rejects.toThrow(
		'baseBranch number must be a non-empty local branch name',
	);
	expect(read).not.toHaveBeenCalled();
});
