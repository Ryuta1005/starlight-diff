import { expect, it, vi } from 'vitest';
import { ChangeType, Document, LineRange } from '../../../../domain/document/api';
import type { ChangedDocumentReader } from './prepare-documents';
import { prepareDocuments } from './prepare-documents';

const project = { root: new URL('file:///repo/site/'), srcDir: new URL('file:///repo/site/src/') };

function lineRange(start: number, end: number): LineRange {
	const range = LineRange.create(start, end);
	if (!range) throw new Error('Test requires a valid LineRange');
	return range;
}

it('derives document change statuses from the changed documents', async () => {
	const documents: Document[] = [
		new Document('../guide/new.md', [{ type: ChangeType.Added }]),
		new Document('../guide/edit.md', [
			{
				type: ChangeType.Modified,
				before: 'Old',
				after: 'New',
				ranges: [{ before: lineRange(0, 1), after: lineRange(0, 1) }],
			},
		]),
		new Document('../guide/sub/old.md', [{ type: ChangeType.Deleted, before: 'Old' }]),
	];
	const read = vi.fn<ChangedDocumentReader>().mockResolvedValue(documents);
	const selection = { docsDir: '../guide', docsPattern: ['**/*.md', '!README.md'] };
	const result = await prepareDocuments(read, project, 'base', selection);

	expect(read).toHaveBeenCalledExactlyOnceWith(project, 'base', selection);
	expect(result).toEqual({
		documents,
		documentChangeStatuses: [
			{ path: '../guide/new.md', changeType: 'added' },
			{ path: '../guide/edit.md', changeType: 'modified' },
			{ path: '../guide/sub/old.md', changeType: 'deleted' },
		],
	});
});

it('does not create a document change for an unchanged document', async () => {
	const document = new Document('../guide/unchanged.md', []);
	const result = await prepareDocuments(
		vi.fn<ChangedDocumentReader>().mockResolvedValue([document]),
		project,
		'base',
	);

	expect(result.documents).toEqual([document]);
	expect(result.documentChangeStatuses).toEqual([]);
});

it('rejects a non-string base branch from a JavaScript config before reading Git', async () => {
	const read = vi.fn<ChangedDocumentReader>();
	await expect(prepareDocuments(read, project, 123 as never)).rejects.toThrow(
		'baseBranch number must be a non-empty local branch name',
	);
	expect(read).not.toHaveBeenCalled();
});

it.each(['', '  '])('rejects the blank base branch %j before reading Git', async (baseBranch) => {
	const read = vi.fn<ChangedDocumentReader>();
	await expect(prepareDocuments(read, project, baseBranch)).rejects.toThrow(
		/baseBranch.*non-empty local branch name/,
	);
	expect(read).not.toHaveBeenCalled();
});
