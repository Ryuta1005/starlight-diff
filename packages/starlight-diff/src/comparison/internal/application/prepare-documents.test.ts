import { expect, it, vi } from 'vitest';
import { createDocument, type Document } from '../../../document/api';
import type { ChangedDocumentReader } from './prepare-documents';
import { prepareDocuments } from './prepare-documents';

const project = { root: new URL('file:///repo/site/'), srcDir: new URL('file:///repo/site/src/') };

it('derives sidebar document changes from the changed documents', async () => {
	const documents: Document[] = [
		createDocument('../guide/new.md', [{ type: 'added' }]),
		createDocument('../guide/edit.md', [
			{
				type: 'modified',
				before: 'Old',
				after: 'New',
				ranges: [{ before: { start: 0, end: 1 }, after: { start: 0, end: 1 } }],
			},
		]),
		createDocument('../guide/sub/old.md', [{ type: 'deleted', before: 'Old' }]),
	];
	const read = vi.fn<ChangedDocumentReader>().mockResolvedValue(documents);
	const selection = { docsDir: '../guide', docsPattern: ['**/*.md', '!README.md'] };
	const result = await prepareDocuments(read, project, 'base', selection);

	expect(read).toHaveBeenCalledExactlyOnceWith(project, 'base', selection);
	expect(result).toEqual({
		documents,
		documentChanges: [
			{ path: '../guide/new.md', changeType: 'added' },
			{ path: '../guide/edit.md', changeType: 'modified' },
			{ path: '../guide/sub/old.md', changeType: 'deleted' },
		],
	});
});

it('does not create a document change for an unchanged document', async () => {
	const document = createDocument('../guide/unchanged.md', []);
	const result = await prepareDocuments(
		vi.fn<ChangedDocumentReader>().mockResolvedValue([document]),
		project,
		'base',
	);

	expect(result.documents).toEqual([document]);
	expect(result.documentChanges).toEqual([]);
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
