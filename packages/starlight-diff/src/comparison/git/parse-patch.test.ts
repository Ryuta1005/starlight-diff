import { describe, expect, it } from 'vitest';
import { parsePatches, parseRanges } from './parse-patch';

describe('Git zero-context ranges', () => {
	it('reads explicit and omitted counts, honoring empty sides and ignoring patch text', () => {
		expect(
			parseRanges(
				'@@ -1 +1,2 @@ context\n-@@ -12 +20 @@\n+a\u2028@@ -99 +99 @@\n+b\n@@ -4,2 +4,0 @@\n-c\n-d\n@@ -8,0 +8 @@\n+e\n',
			),
		).toEqual([
			{ oldStart: 1, oldCount: 1, newStart: 1, newCount: 2 },
			{ oldStart: 4, oldCount: 2, newStart: 4, newCount: 0 },
			{ oldStart: 8, oldCount: 0, newStart: 8, newCount: 1 },
		]);
	});
});

describe('Git raw paths and patches', () => {
	const record = ':100644 100644 aaaa bbbb M\0';
	it('uses literal paths and ignores mode changes, symlinks and binary files', () => {
		const output = [
			`${record}a\n\t"\\.md`,
			':100644 100755 aaaa aaaa M\0mode.md',
			':120000 120000 aaaa bbbb M\0link.md',
			`${record}file.md`,
			'',
			[
				'diff --git a b\n@@ -3 +3 @@\n-before\n+after\u2028diff --git text',
				'diff --git a b\nold mode 100644\nnew mode 100755',
				'diff --git a b\n@@ -3 +3 @@',
				'diff --git a b\nBinary files a and b differ',
			].join('\n'),
		].join('\0');
		expect([...parsePatches(output)]).toEqual([
			[
				'a\n\t"\\.md',
				{
					status: 'M',
					oldBlob: 'aaaa',
					ranges: [{ oldStart: 3, oldCount: 1, newStart: 3, newCount: 1 }],
				},
			],
		]);
	});
	it.each([
		[`${record}a.md\0\0diff --git a b\n@@ -bad +1 @@`, 'Invalid hunk'],
		[`${record}a.md\0\0diff --git a b\n@@ -0 +1 @@\n-old\n+new\n`, 'Invalid hunk'],
		[`${record}a.md\0\0diff --git a b\n@@ -1,0 +0,0 @@`, 'Invalid hunk'],
		[`${record}a.md\0\0diff --git a b\n@@ -1 +1 @@\n@@ -x +2 @@`, 'Invalid hunk'],
		[`${record}a.md\0\0diff --git a b\n--- a\n+++ b\n`, 'Missing Git hunk'],
		[`${record}a.md\0`, 'Missing Git patch section'],
		[`${record}a.md\0\0`, 'Git file and patch counts differ'],
		[':100644 100644 aaaa bbbb X\0a.md\0\0diff --git a b\n', 'Invalid Git record'],
	])('rejects ambiguous patch data %j', (patch, message) => {
		expect(() => parsePatches(patch)).toThrow(message);
	});
});
