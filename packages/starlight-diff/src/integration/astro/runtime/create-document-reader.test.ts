import { expect, it } from 'vitest';
import { ChangeType, Document, LineRange } from '../../../domain/document/api';
import { createDocumentReader } from './create-document-reader';

function lineRange(start: number, end: number): LineRange {
	const range = LineRange.create(start, end);
	if (!range) throw new Error('Test requires a valid LineRange');
	return range;
}

const routing = {
	sourcePathToDocsRelative: (path: string) => path.replace(/^src\//, ''),
	defaultEntryId: (path: string) => path.replace(/\.md$/, ''),
	routeHref: (id: string) => `/${id}/`,
	slugToLocaleData: (id: string) => ({ locale: id.split('/')[0] }),
};

it('returns the original document and its change by source path', () => {
	const added = new Document('src/new.md', [{ type: ChangeType.Added }]);
	const reader = createDocumentReader(
		{
			documents: [
				added,
				new Document('src/edit.md', [
					{
						type: ChangeType.Modified,
						before: 'old',
						after: 'new',
						ranges: [{ before: lineRange(0, 1), after: lineRange(0, 1) }],
					},
				]),
			],
			documentChangeStatuses: [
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
				new Document('src/new.md', [{ type: ChangeType.Added }]),
				new Document('src/ja/old.md', [{ type: ChangeType.Deleted, before: '# Old' }]),
			],
			documentChangeStatuses: [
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
