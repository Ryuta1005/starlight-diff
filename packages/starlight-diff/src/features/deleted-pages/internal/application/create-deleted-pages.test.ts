import { afterEach, expect, it, vi } from 'vitest';
import { ChangeType, Document } from '../../../../domain/document/api';
import * as parser from '../../../../shared/markup/api';
import { createDeletedPages } from './create-deleted-pages';

afterEach(() => vi.restoreAllMocks());

const routing = {
	sourcePathToDocsRelative: (path: string) => path.replace(/^src\//, ''),
	defaultEntryId: (path: string) => path.replace(/\.md$/, ''),
	routeHref: (id: string) => `/${id}/`,
	slugToLocaleData: (id: string) => ({ locale: id.split('/')[0] }),
};
it('uses the slug locale for the URL and the source path for the directory', () => {
	const reader = createDeletedPages(
		[
			new Document('src/en/design/guide.md', [
				{ type: ChangeType.Deleted, before: '---\nslug: ja/archived-guide\n---\n# Guide' },
			]),
		],
		routing,
	);

	expect(reader.deleted).toMatchObject([
		{ locale: 'ja', directory: 'design/', href: expect.stringMatching(/^\/ja\/diff\/deleted\//) },
	]);
});
it('lists deleted routes without parsing bodies and returns a tree only for a matching page', () => {
	const parse = vi.spyOn(parser, 'markdownBody');
	const markdown = '# Archived heading';
	const reader = createDeletedPages(
		[
			new Document('src/ja/old.md', [{ type: ChangeType.Deleted, before: markdown }]),
			new Document('src/en/other.md', [{ type: ChangeType.Deleted, before: '# Other' }]),
		],
		routing,
	);
	const [archive] = reader.deleted;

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
	const reader = createDeletedPages(
		[new Document('src/guide/old.md', [{ type: ChangeType.Deleted, before: 'Archived' }])],
		{ ...routing, slugToLocaleData: () => ({}) },
	);
	const [entry] = reader.deleted;
	expect(entry.directory).toBe('guide/');
	expect(entry.href).toBe(`/diff/deleted/${entry.id}/`);
	expect(reader.getDeletedPage(undefined, undefined)).toBeUndefined();
	expect(reader.getDeletedPage(entry.id, undefined)?.path).toBe('guide/old.md');
});
