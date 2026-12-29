import { execFileSync } from 'node:child_process';
import { mkdir, mkdtemp, realpath, rm, writeFile } from 'node:fs/promises';
import { devNull, tmpdir } from 'node:os';
import { dirname, join, sep } from 'node:path';
import { pathToFileURL } from 'node:url';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { prepareDiffs } from './prepare-diffs.js';

let repoRoot: string;
let siteRoot: string;

function git(...args: string[]) {
	return execFileSync('git', args, { cwd: repoRoot, encoding: 'utf8' }).trimEnd();
}

async function write(path: string, content: string) {
	const target = join(repoRoot, path);
	await mkdir(dirname(target), { recursive: true });
	await writeFile(target, content);
}

function siteConfig() {
	const root = pathToFileURL(siteRoot + sep);
	return { root, srcDir: new URL('src/', root) };
}

beforeEach(async () => {
	vi.stubEnv('GIT_CONFIG_GLOBAL', devNull);
	vi.stubEnv('GIT_CONFIG_NOSYSTEM', '1');
	repoRoot = await realpath(await mkdtemp(join(tmpdir(), 'starlight-diff-prepare-test-')));
	siteRoot = join(repoRoot, 'site');
	git('init', '-b', 'baseline', '--quiet');
	git('config', 'user.name', 'Diff Test');
	git('config', 'user.email', 'diff-test@example.invalid');
	git('config', 'commit.gpgSign', 'false');
	await write('site/src/content/docs/ja/modified.md', '---\ntitle: Modified\n---\nBefore.\n');
	await write(
		'site/src/content/docs/ja/retired.md',
		'---\ntitle: Retired\nslug: ja/retired-custom-route\n---\nArchived.\n',
	);
	await write('site/src/content/docs/ja/unchanged.md', '---\ntitle: Unchanged\n---\nSame.\n');
	git('add', '.');
	git('commit', '-qm', 'Baseline');
	git('switch', '-qc', 'work');
});

afterEach(async () => {
	vi.unstubAllEnvs();
	await rm(repoRoot, { recursive: true, force: true });
});

describe('prepareDiffs file changes', () => {
	it.each([false, true])(
		'classifies added, modified, deleted and unchanged sources (filesOnly: %s)',
		async (filesOnly) => {
			await write('site/src/content/docs/ja/modified.md', '---\ntitle: Modified\n---\nAfter.\n');
			await rm(join(siteRoot, 'src/content/docs/ja/retired.md'));
			await write('site/src/content/docs/ja/added.md', '---\ntitle: Added\n---\nNew.\n');

			const result = await prepareDiffs(siteConfig(), 'baseline', { filesOnly });

			expect(result.files).toMatchObject({
				added: ['src/content/docs/ja/added.md'],
				modified: ['src/content/docs/ja/modified.md'],
				deleted: [
					{
						title: 'Retired',
						route: 'ja/retired-custom-route',
						sourcePath: 'src/content/docs/ja/retired.md',
					},
				],
			});
			if (filesOnly) expect(result.diffs).toEqual({});
			else expect(result.diffs).toHaveProperty('src/content/docs/ja/modified.md');
		},
	);
});

it('uses the explicit original directory for archive paths and omits excluded originals', async () => {
	await write('manual/ja/old.md', '---\ntitle: Old manual\n---\nArchive body.\n');
	await write('manual/README.md', 'Excluded original.\n');
	git('add', 'manual');
	git('commit', '-qm', 'Track external originals');
	git('update-ref', 'refs/heads/baseline', git('rev-parse', 'HEAD'));
	await rm(join(repoRoot, 'manual'), { recursive: true });

	const { files } = await prepareDiffs(siteConfig(), 'baseline', {
		docsDir: '../manual',
		docsPattern: ['**/*.md', '!README.md'],
		locales: ['ja'],
		filesOnly: true,
	});

	expect(files.deleted).toMatchObject([
		{
			sourcePath: '../manual/ja/old.md',
			path: 'ja/old.md',
			route: 'ja/old',
			id: 'Li4vbWFudWFsL2phL29sZC5tZA',
			locale: 'ja',
			title: 'Old manual',
		},
	]);
});
