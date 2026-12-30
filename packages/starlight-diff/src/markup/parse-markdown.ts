import type { Root } from 'hast';
import { markdownToHast } from 'satteri';
import { frontmatterEnd } from './source-position';

// Keep positions in Git coordinates. Historical MDX is never evaluated.
export function markdownBody(source: string): Root {
	const end = frontmatterEnd(source);
	const body = source.slice(0, end).replace(/[^\r\n]/g, ' ') + source.slice(end);
	const root = markdownToHast(body, { features: { gfm: true, rawHtml: false } });
	if (root.type !== 'root') throw new Error('Expected a Markdown document root');
	return root;
}
