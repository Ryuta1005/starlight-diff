import { join, posix, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { ComparisonProject } from './ports/changed-source-reader.js';

export function resolveDocsPath(project: ComparisonProject, docsDir?: string) {
	if (docsDir === undefined) return join(fileURLToPath(project.srcDir), 'content', 'docs');
	return resolve(fileURLToPath(project.root), docsDir);
}

export function normalizeDocumentSourcePath(path: string) {
	return posix.normalize(path.split(sep).join('/'));
}
