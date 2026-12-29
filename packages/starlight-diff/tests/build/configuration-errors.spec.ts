import { expect, test } from '../diff-fixture.js';

test('fails the Astro build when the configured branch does not exist', {
	tag: '@005-FR-007',
}, async ({ diffFixture }) => {
	const fixture = await diffFixture(undefined, { baseBranch: 'missing-diff-base' });
	const result = await fixture.build();

	expect(result.code).not.toBe(0);
	expect(result.stdout + result.stderr).toMatch(/missing-diff-base.*resolve local branch/);
});

test('fails the Astro build when defaultVisible is not a boolean', {
	tag: '@004-FR-003',
}, async ({ diffFixture }) => {
	const fixture = await diffFixture(undefined, { defaultVisible: 'yes' });
	const result = await fixture.build();

	expect(result.code).not.toBe(0);
	expect(result.stdout + result.stderr).toMatch(/defaultVisible.*boolean/);
});
