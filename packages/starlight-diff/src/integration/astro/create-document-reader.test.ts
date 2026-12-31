import { expect, it } from 'vitest';
import { createDocument } from '../../document/api';
import { createDocumentReader } from './create-document-reader';

const routing = {
	sourcePathToDocsRelative: (path: string) => path.replace(/^src\//, ''),
	defaultEntryId: (path: string) => path.replace(/\.md$/, ''),
	routeHref: (id: string) => `/${id}/`,
	slugToLocaleData: (id: string) => ({ locale: id.split('/')[0] }),
};

it('returns the original document and its change by source path', () => {
	const added = createDocument('src/new.md', [{ type: 'added' }]);
	const reader = createDocumentReader(
		{
			documents: [
				added,
				createDocument('src/edit.md', [
					{
						type: 'modified',
						before: 'old',
						after: 'new',
						ranges: [{ before: { start: 0, end: 1 }, after: { start: 0, end: 1 } }],
					},
				]),
			],
			documentChanges: [
				{ path: 'src/new.md', changeType: 'added' },
				{ path: 'src/edit.md', changeType: 'modified' },
			],
		},
		routing,
	);

	expect(reader.documentFor('src/new.md')).toBe(added);
	expect(reader.changeFor('src/new.md')).toBe('added');
	expect(reader.changeFor('src/edit.md')).toBe('modified');
	expect(reader.changeFor('other.md')).toBeUndefined();
});

it('combines deleted page routes with current source changes', () => {
	const reader = createDocumentReader(
		{
			documents: [
				createDocument('src/new.md', [{ type: 'added' }]),
				createDocument('src/ja/old.md', [{ type: 'deleted', before: '# Old' }]),
			],
			documentChanges: [
				{ path: 'src/new.md', changeType: 'added' },
				{ path: 'src/ja/old.md', changeType: 'deleted' },
			],
		},
		routing,
	);

	expect(reader.changeFor('src/new.md')).toBe('added');
	expect(reader.changeFor('src/ja/old.md')).toBeUndefined();
	expect(reader.deleted).toMatchObject([
		{ path: 'ja/old.md', locale: 'ja', href: expect.stringMatching(/^\/ja\/diff\/deleted\//) },
	]);
});
