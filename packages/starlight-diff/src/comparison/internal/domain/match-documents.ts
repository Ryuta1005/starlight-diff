import { extname } from 'node:path';
import picomatch from 'picomatch';

// Match Starlight's docsLoader extensions and filename rule. ** skips hidden directories.
const defaultDocs = picomatch('**/[^_]*.{markdown,mdown,mkdn,mkd,mdwn,md,mdx}');

export function createDocsMatcher(pattern?: string[]) {
	if (pattern === undefined) return defaultDocs;
	const include: string[] = [];
	const ignore: string[] = [];
	for (const glob of pattern) {
		// !(viewer) is an extglob. !viewer excludes the directory and all descendants.
		if (glob.startsWith('!') && !glob.startsWith('!(')) {
			const excluded = glob.slice(1);
			ignore.push(excluded, `${excluded}/**`);
		} else if (glob) include.push(glob);
	}
	const matches = picomatch(include, { ignore });
	return (path: string) => {
		const extension = extname(path).toLowerCase();
		return (extension === '.md' || extension === '.mdx') && matches(path);
	};
}
