import { expect, test } from '../diff-fixture.js';

test('fails the Astro build when the configured branch does not exist', {
	tag: '@005-FR-007',
}, async ({ diffFixture }) => {
	const fixture = await test.step('Given the comparison branch is absent from the repository', () =>
		diffFixture(undefined, { baseBranch: 'missing-diff-base' }));
	const result = await test.step('When building with a missing comparison branch', () =>
		fixture.build());

	await test.step('Then the build fails and names the configured branch', async () => {
		expect(result.code).not.toBe(0);
		expect(result.stdout + result.stderr).toMatch(/missing-diff-base.*resolve local branch/);
	});
});

test('rejects an empty comparison branch name', { tag: '@004-FR-001' }, async ({ diffFixture }) => {
	const fixture = await test.step('Given a repository with a local comparison branch', () =>
		diffFixture());
	const result = await test.step('When building with an empty branch name', () =>
		fixture.build(''));
	await test.step('Then the empty branch name is rejected', async () => {
		expect(result.code).not.toBe(0);
		expect(result.stdout + result.stderr).toMatch(/baseBranch|branch/i);
	});
});

test('rejects a whitespace-only comparison branch name', {
	tag: '@004-FR-001',
}, async ({ diffFixture }) => {
	const fixture = await test.step('Given a repository with a local comparison branch', () =>
		diffFixture());
	const result = await test.step('When building with a whitespace-only branch name', () =>
		fixture.build('   '));
	await test.step('Then the whitespace-only branch name is rejected', async () => {
		expect(result.code).not.toBe(0);
		expect(result.stdout + result.stderr).toMatch(/baseBranch|branch/i);
	});
});

test('rejects a remote-tracking branch as the comparison base', {
	tag: '@004-FR-001',
}, async ({ diffFixture }) => {
	const fixture = await test.step('Given a local branch and its remote-tracking ref', async () => {
		const created = await diffFixture();
		const commit = (await created.git('rev-parse', 'diff-base')).trim();
		await created.git('update-ref', 'refs/remotes/origin/diff-base', commit);
		return created;
	});
	const result = await test.step('When building with the remote-tracking branch name', () =>
		fixture.build('origin/diff-base'));
	await test.step('Then the remote-tracking branch is rejected', async () => {
		expect(result.code).not.toBe(0);
		expect(result.stdout + result.stderr).toContain('origin/diff-base');
	});
});

test('rejects a tag as the comparison base', { tag: '@004-FR-001' }, async ({ diffFixture }) => {
	const fixture = await test.step('Given a local branch and a tag pointing to it', async () => {
		const created = await diffFixture();
		const commit = (await created.git('rev-parse', 'diff-base')).trim();
		await created.git('tag', 'diff-base-tag', commit);
		return created;
	});
	const result = await test.step('When building with the tag name', () =>
		fixture.build('diff-base-tag'));
	await test.step('Then the tag is rejected as a comparison base', async () => {
		expect(result.code).not.toBe(0);
		expect(result.stdout + result.stderr).toContain('diff-base-tag');
	});
});

test('rejects a commit ID as the comparison base', { tag: '@004-FR-001' }, async ({
	diffFixture,
}) => {
	const fixture = await test.step('Given a local branch and its commit ID', () => diffFixture());
	const commit = (await fixture.git('rev-parse', 'diff-base')).trim();
	const result = await test.step('When building with the commit ID', () => fixture.build(commit));
	await test.step('Then the commit ID is rejected as a comparison base', async () => {
		expect(result.code).not.toBe(0);
		expect(result.stdout + result.stderr).toContain(commit);
	});
});

test('rejects a revision expression as the comparison base', {
	tag: '@004-FR-001',
}, async ({ diffFixture }) => {
	const fixture = await test.step('Given a repository with a local comparison branch', () =>
		diffFixture());
	const result = await test.step('When building with a revision expression', () =>
		fixture.build('diff-base~0'));
	await test.step('Then the revision expression is rejected as a comparison base', async () => {
		expect(result.code).not.toBe(0);
		expect(result.stdout + result.stderr).toContain('diff-base~0');
	});
});

test('fails when the comparison branch is missing even with diffs initially hidden', {
	tag: ['@004-FR-001', '@005-FR-007'],
}, async ({ diffFixture }) => {
	const fixture = await test.step('Given a missing branch and diffs initially disabled', () =>
		diffFixture(undefined, {
			baseBranch: 'missing-diff-base',
			defaultVisible: false,
		}));
	const result =
		await test.step('When building with the missing branch and defaultVisible off', () =>
			fixture.build());

	await test.step('Then comparison still fails with the missing branch name', async () => {
		expect(result.code).not.toBe(0);
		expect(result.stdout + result.stderr).toMatch(/missing-diff-base.*resolve local branch/);
	});
});

test('fails the Astro build when defaultVisible is not a boolean', {
	tag: '@004-FR-003',
}, async ({ diffFixture }) => {
	const fixture = await test.step('Given defaultVisible is set to a string', () =>
		diffFixture(undefined, { defaultVisible: 'yes' }));
	const result = await test.step('When building with a non-boolean defaultVisible value', () =>
		fixture.build());

	await test.step('Then the invalid defaultVisible value is reported', async () => {
		expect(result.code).not.toBe(0);
		expect(result.stdout + result.stderr).toMatch(/defaultVisible.*boolean/);
	});
});
