import { expect, it, vi } from 'vitest';
import type { ChangedSourceReader } from './prepare-diffs';
import { prepareDiffs } from './prepare-diffs';

const project = { root: new URL('file:///repo/site/'), srcDir: new URL('file:///repo/site/src/') };

it('uses one selection for the sidebar, body changes and archived documents', async () => {
	const read = vi.fn<ChangedSourceReader>().mockResolvedValue([
		{ sourcePath: '../guide/new.md', kind: 'added' },
		{
			sourcePath: '../guide/edit.md',
			kind: 'modified',
			before: 'Old',
			after: '---\ntitle: A\n---\n\nNew',
			ranges: [{ before: { start: 0, end: 1 }, after: { start: 0, end: 5 } }],
		},
		{
			sourcePath: '../guide/sub/old.md',
			kind: 'deleted',
			before: '---\ntitle: Old\nslug: former\n---\nArchive',
		},
	]);
	const selection = { docsDir: '../guide', docsPattern: ['**/*.md', '!README.md'] };
	const result = await prepareDiffs(read, project, 'base', selection);
	expect(read).toHaveBeenCalledExactlyOnceWith(project, 'base', selection);
	expect(result).toEqual({
		deleted: [
			{
				path: 'sub/old.md',
				sourcePath: '../guide/sub/old.md',
				markdown: '---\ntitle: Old\nslug: former\n---\nArchive',
			},
		],
		diffs: {
			'../guide/new.md': 'new-page',
			'../guide/edit.md': {
				before: 'Old',
				ranges: [{ before: { start: 0, end: 1 }, after: { start: 0, end: 5 } }],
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

it.each(['', '  '])('rejects the blank base branch %j before reading Git', async (baseBranch) => {
	const read = vi.fn<ChangedSourceReader>();
	await expect(prepareDiffs(read, project, baseBranch)).rejects.toThrow(
		/baseBranch.*non-empty local branch name/,
	);
	expect(read).not.toHaveBeenCalled();
});
