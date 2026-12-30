import { afterEach, expect, it, vi } from 'vitest';
import * as parser from '../markup/removed-content';
import { createFileChangesReader } from './archived-documents';

afterEach(() => vi.restoreAllMocks());

const routing = {
	defaultEntryId: (path: string) => path.replace(/\.md$/, ''),
	routeHref: (id: string) => `/${id}/`,
	slugToLocaleData: (id: string) => ({ locale: id.split('/')[0] }),
};
it('exposes only the current source status to the sidebar', () => {
	const reader = createFileChangesReader(
		{
			diffs: { 'new.md': 'new-page', 'edit.md': { before: 'old', ranges: [], lineOffset: 0 } },
			deleted: [],
		},
		routing,
	);
	expect(reader.files.changeFor('new.md')).toBe('added');
	expect(reader.files.changeFor('edit.md')).toBe('modified');
	expect(reader.files.changeFor('other.md')).toBeUndefined();
});
it('uses the slug locale for the URL and the source path for the directory', () => {
	const reader = createFileChangesReader(
		{
			diffs: {},
			deleted: [
				{
					path: 'en/design/guide.md',
					sourcePath: 'src/en/design/guide.md',
					markdown: '---\nslug: ja/archived-guide\n---\n# Guide',
				},
			],
		},
		routing,
	);

	expect(reader.files.deleted).toMatchObject([
		{ locale: 'ja', directory: 'design/', href: expect.stringMatching(/^\/ja\/diff\/deleted\//) },
	]);
});
it('lists deleted routes without parsing bodies and returns a tree only for a matching page', () => {
	const parse = vi.spyOn(parser, 'markdownBody');
	const markdown = '# Archived heading';
	const reader = createFileChangesReader(
		{
			diffs: {},
			deleted: [
				{ path: 'ja/old.md', sourcePath: 'src/ja/old.md', markdown },
				{ path: 'en/other.md', sourcePath: 'src/en/other.md', markdown: '# Other' },
			],
		},
		routing,
	);
	const [archive] = reader.files.deleted;

	expect(archive.directory).toBe('./');
	expect(archive).not.toHaveProperty('markdown');
	expect(archive).not.toHaveProperty('body');
	expect(reader.getDeletedPage(archive.id, 'en')).toBeUndefined();
	expect(reader.getDeletedPage('missing', 'ja')).toBeUndefined();
	expect(parse).not.toHaveBeenCalled();

	const page = reader.getDeletedPage(archive.id, 'ja');

	expect(page).toMatchObject({
		...archive,
		body: {
			type: 'root',
			children: [{ type: 'element', tagName: 'h1', children: [{ value: 'Archived heading' }] }],
		},
	});
	expect(page).not.toHaveProperty('markdown');
	expect(parse).toHaveBeenCalledExactlyOnceWith(markdown);
});

it('keeps the full relative directory for a site without locale prefixes', () => {
	const reader = createFileChangesReader(
		{
			diffs: {},
			deleted: [{ path: 'guide/old.md', sourcePath: 'src/guide/old.md', markdown: 'Archived' }],
		},
		{ ...routing, slugToLocaleData: () => ({}) },
	);
	const [entry] = reader.files.deleted;
	expect(entry.directory).toBe('guide/');
	expect(entry.href).toBe(`/diff/deleted/${entry.id}/`);
	expect(reader.getDeletedPage(undefined, undefined)).toBeUndefined();
	expect(reader.getDeletedPage(entry.id, undefined)?.path).toBe('guide/old.md');
});
