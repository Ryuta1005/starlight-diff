import type { ChangeRange } from '../../domain/change-range';

export function parseRanges(patch: string): ChangeRange[] {
	const hunks = /(?:^|\n)@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@/g;
	return Array.from(
		patch.matchAll(hunks),
		([, oldStart, oldCount = '1', newStart, newCount = '1']) => ({
			oldStart: Number(oldStart),
			oldCount: Number(oldCount),
			newStart: Number(newStart),
			newCount: Number(newCount),
		}),
	);
}

interface FilePatch {
	status: 'A' | 'D' | 'M';
	oldBlob: string;
	ranges: ChangeRange[];
}

// --raw -z lists paths literally, in patch order. Never parse a quoted diff --git path.
export function parsePatches(output: string) {
	const files = new Map<string, FilePatch>();
	if (!output) return files;
	const boundary = output.indexOf('\0\0');
	if (boundary < 0) throw new Error('Missing Git patch section');
	const records = output.slice(0, boundary).split('\0');
	const patches = output
		.slice(boundary + 2)
		.split(/(?:^|\n)diff --git /)
		.slice(1);
	if (records.length !== 2 * patches.length) throw new Error('Git file and patch counts differ');
	for (const [index, patch] of patches.entries()) {
		const [oldMode, newMode, oldBlob, , status] = records[index * 2].slice(1).split(' ');
		const path = records[index * 2 + 1];
		if (status !== 'A' && status !== 'D' && status !== 'M')
			throw new Error('Unexpected Git change status');
		// Leave symlinks, submodules and paths marked binary out of the document list.
		if (
			![oldMode, newMode].every((mode) => mode === '000000' || mode.startsWith('100')) ||
			patch.includes('\nBinary files ')
		)
			continue;
		const ranges = parseRanges(patch);
		if (status === 'M' && !ranges.length) continue; // Mode-only change.
		files.set(path, { status, oldBlob, ranges });
	}
	return files;
}
