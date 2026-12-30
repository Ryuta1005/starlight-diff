import { afterEach, expect, it, vi } from 'vitest';
import * as parser from '../../markup/parse-markdown';
import { createFileChangesReader } from './file-changes';

afterEach(() => vi.restoreAllMocks());

it('lists deleted routes without parsing bodies and returns a tree only for a matching page', () => {
	const parse = vi.spyOn(parser, 'markdownBody');
	const markdown = '# Archived heading';
	const reader = createFileChangesReader(
		{
			added: [],
			modified: [],
			deleted: [
				{ path: 'ja/old.md', sourcePath: 'src/ja/old.md', markdown },
				{ path: 'en/other.md', sourcePath: 'src/en/other.md', markdown: '# Other' },
			],
		},
		{
			defaultEntryId: (path) => path.replace(/\.md$/, ''),
			routeHref: (id) => `/${id}/`,
			slugToLocaleData: (id) => ({ locale: id.split('/')[0] }),
		},
	);
	const [archive] = reader.files.deleted;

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
