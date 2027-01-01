import { join, resolve, sep } from 'node:path';
import { pathToFileURL } from 'node:url';
import { describe, expect, it } from 'vitest';
import { normalizeDocumentSourcePath, resolveDocsPath } from './document-source-path';

const rootPath = join(process.cwd(), 'path-test-site');
const project = {
	root: pathToFileURL(`${rootPath}${sep}`),
	srcDir: pathToFileURL(`${join(rootPath, 'src')}${sep}`),
};

describe('resolveDocsPath', () => {
	it('uses the Starlight docs directory when docsDir is not specified', () => {
		expect(resolveDocsPath(project)).toBe(join(rootPath, 'src', 'content', 'docs'));
	});

	it('resolves docsDir relative to the project root', () => {
		expect(resolveDocsPath(project, 'content/manual')).toBe(resolve(rootPath, 'content/manual'));
	});
});

describe('normalizeDocumentSourcePath', () => {
	it('normalizes a document source key to a POSIX path', () => {
		expect(normalizeDocumentSourcePath('src/content/docs/guide/../intro.md')).toBe(
			'src/content/docs/intro.md',
		);
	});
});
