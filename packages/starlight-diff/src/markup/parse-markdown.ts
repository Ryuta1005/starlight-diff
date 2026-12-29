import { fromMarkdown } from 'mdast-util-from-markdown';
import { gfmFromMarkdown } from 'mdast-util-gfm';
import { toHast } from 'mdast-util-to-hast';
import { gfm } from 'micromark-extension-gfm';

export function markdownBody(source: string) {
	const frontmatter = /^\uFEFF?---[\t ]*\r?\n[\s\S]*?^---[\t ]*(?=\r?$)/m.exec(source);
	// Blank the frontmatter while preserving the line numbers used by the diff.
	const body =
		frontmatter?.index === 0
			? frontmatter[0].replace(/[^\r\n]/g, ' ') + source.slice(frontmatter[0].length)
			: source;
	return toHast(fromMarkdown(body, { extensions: [gfm()], mdastExtensions: [gfmFromMarkdown()] }));
}
