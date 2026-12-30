import { extname } from 'node:path';
import picomatch from 'picomatch';

function isMarkdown(path: string) {
	const extension = extname(path).toLowerCase();
	return extension === '.md' || extension === '.mdx';
}

export function createDocsMatcher(pattern?: string | string[]) {
	if (pattern === undefined) return picomatch('**/[^_]*.{markdown,mdown,mkdn,mkd,mdwn,md,mdx}');
	const patterns = (Array.isArray(pattern) ? pattern : [pattern]).filter(Boolean);
	const isNegation = (value: string) => value.startsWith('!') && !value.startsWith('!(');
	const positive = patterns.filter((value) => !isNegation(value));
	const ignored = patterns
		.filter(isNegation)
		.flatMap((value) => [value.slice(1), `${value.slice(1)}/**`]);
	const matches = picomatch(positive, { ignore: ignored });
	return (path: string) => isMarkdown(path) && matches(path);
}
