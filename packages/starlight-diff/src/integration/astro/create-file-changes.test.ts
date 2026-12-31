import { expect, it } from 'vitest';
import { createFileChangesReader } from './create-file-changes';

const routing = {
	defaultEntryId: (path: string) => path.replace(/\.md$/, ''),
	routeHref: (id: string) => `/${id}/`,
	slugToLocaleData: (id: string) => ({ locale: id.split('/')[0] }),
};

it('exposes current source change kinds for the sidebar', () => {
	const reader = createFileChangesReader(
		{
			diffs: {
				'new.md': 'new-page',
				'edit.md': { before: 'old', ranges: [], lineOffset: 0 },
			},
			deleted: [],
		},
		routing,
	);

	expect(reader.changeFor('new.md')).toBe('added');
	expect(reader.changeFor('edit.md')).toBe('modified');
	expect(reader.changeFor('other.md')).toBeUndefined();
});

it('combines deleted page routes with current source changes', () => {
	const reader = createFileChangesReader(
		{
			diffs: { 'new.md': 'new-page' },
			deleted: [{ path: 'ja/old.md', sourcePath: 'src/ja/old.md', markdown: '# Old' }],
		},
		routing,
	);

	expect(reader.changeFor('new.md')).toBe('added');
	expect(reader.deleted).toMatchObject([
		{ path: 'ja/old.md', locale: 'ja', href: expect.stringMatching(/^\/ja\/diff\/deleted\//) },
	]);
});
