import type { Dirent, readdirSync } from 'node:fs';
import { extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { AstroConfig } from 'astro';
import type { glob } from 'astro/loaders';
import { globSync } from 'tinyglobby';

export type SourceConfig = Pick<Parameters<typeof glob>[0], 'base' | 'pattern'>;

export interface SourceSelection {
	directory: string;
	pattern: SourceConfig['pattern'];
}

export function readSourceConfig(source: unknown): SourceConfig | undefined {
	if (source === undefined) return;
	if (typeof source !== 'object' || source === null || Array.isArray(source))
		throw new TypeError('starlight-diff: source must be an object');
	const base = 'base' in source ? source.base : undefined;
	const pattern = 'pattern' in source ? source.pattern : undefined;
	if (base !== undefined && typeof base !== 'string' && !(base instanceof URL))
		throw new TypeError('starlight-diff: source.base must be a relative path or file URL');

	const patterns = Array.isArray(pattern) ? [...pattern] : [pattern];
	if (!patterns.every((value): value is string => typeof value === 'string'))
		throw new TypeError('starlight-diff: source.pattern must be a string or an array of strings');
	if (patterns.some((value) => value.startsWith('/') || value.startsWith('../')))
		throw new TypeError('starlight-diff: source.pattern must be relative to source.base');

	return { base, pattern: typeof pattern === 'string' ? pattern : patterns };
}

export function resolveSourceSelection(
	config: Pick<AstroConfig, 'root' | 'srcDir'>,
	source: SourceConfig | undefined,
): SourceSelection {
	if (source === undefined)
		return {
			directory: fileURLToPath(new URL('content/docs/', config.srcDir)),
			pattern: '**/[^_]*.{md,mdx}',
		};

	try {
		return {
			directory: fileURLToPath(new URL(source.base ?? '.', config.root)),
			pattern: source.pattern,
		};
	} catch (cause) {
		throw new TypeError('starlight-diff: source.base must resolve to a file URL', { cause });
	}
}

function candidateEntry(parentPath: string, name: string, directory: boolean): Dirent {
	return {
		name,
		parentPath,
		isDirectory: () => directory,
		isFile: () => !directory,
		isSymbolicLink: () => false,
		isBlockDevice: () => false,
		isCharacterDevice: () => false,
		isFIFO: () => false,
		isSocket: () => false,
	};
}

export function selectSourcePaths(
	directory: string,
	pattern: SourceSelection['pattern'],
	paths: Iterable<string>,
): string[] {
	const candidates = new Set(paths);
	const children = new Map<string, Map<string, Dirent>>();
	for (const path of candidates) {
		let parent = resolve(directory);
		const segments = path.split('/');
		for (const [index, name] of segments.entries()) {
			let entries = children.get(parent);
			if (!entries) {
				entries = new Map();
				children.set(parent, entries);
			}
			if (!entries.has(name))
				entries.set(name, candidateEntry(parent, name, index < segments.length - 1));
			parent = join(parent, name);
		}
	}

	// tinyglobby's synchronous walker requests Dirents. The adapter only represents Git paths.
	const readEntries = (path: string) => [...(children.get(resolve(path))?.values() ?? [])];
	return globSync(pattern, {
		cwd: directory,
		expandDirectories: false,
		followSymbolicLinks: false,
		fs: { readdirSync: readEntries as unknown as typeof readdirSync },
	}).filter((path) => {
		const extension = extname(path);
		return candidates.has(path) && (extension === '.md' || extension === '.mdx');
	});
}
