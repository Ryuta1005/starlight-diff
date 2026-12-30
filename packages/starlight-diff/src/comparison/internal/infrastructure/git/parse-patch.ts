interface GitChangeRange {
	oldStart: number;
	oldCount: number;
	newStart: number;
	newCount: number;
}

function readHunkHeader(line: string): GitChangeRange {
	// Counts default to one. Only an empty side can refer to the boundary before line 1.
	const header = /^@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@/.exec(line);
	if (!header) throw new Error('Invalid hunk header');
	const [, oldStart, oldCount = '1', newStart, newCount = '1'] = header;
	const range = {
		oldStart: Number(oldStart),
		oldCount: Number(oldCount),
		newStart: Number(newStart),
		newCount: Number(newCount),
	};
	if (
		!Object.values(range).every(Number.isSafeInteger) ||
		(range.oldCount && !range.oldStart) ||
		(range.newCount && !range.newStart) ||
		(!range.oldCount && !range.newCount)
	)
		throw new Error('Invalid hunk range');
	return range;
}

export function parseRanges(patch: string): GitChangeRange[] {
	// Git separates lines by LF. Unicode separators and "@@" in the text are not headers.
	return Array.from(patch.matchAll(/(?:^|\n)(@@[^\n]*)/g), ([, line]) => readHunkHeader(line));
}

export type FilePatch =
	| { status: 'A' }
	| { status: 'D'; oldBlob: string }
	| { status: 'M'; oldBlob: string; ranges: GitChangeRange[] };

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
		const path = records[index * 2 + 1];
		const record = /^:([0-7]{6}) ([0-7]{6}) ([a-f0-9]+) [a-f0-9]+ ([ADM])$/.exec(
			records[index * 2],
		);
		if (!record || !path) throw new Error(`Invalid Git record for ${JSON.stringify(path)}`);
		const [, oldMode, newMode, oldBlob, status] = record;
		// Leave symlinks, submodules and paths marked binary out of the document list.
		if (
			![oldMode, newMode].every((mode) => mode === '000000' || mode.startsWith('100')) ||
			patch.includes('\nBinary files ')
		)
			continue;
		try {
			const ranges = parseRanges(patch);
			if (!ranges.length) {
				// Mode-only edits and empty file additions/deletions have no text patch.
				if (oldMode === newMode || patch.includes('\n--- ')) throw new Error('Missing Git hunk');
				if (status === 'M') continue;
			}
			if (status === 'A') files.set(path, { status });
			else if (status === 'D') files.set(path, { status, oldBlob });
			else files.set(path, { status: 'M', oldBlob, ranges });
		} catch (cause) {
			throw new Error(`Invalid Git patch for ${JSON.stringify(path)}: ${cause}`, { cause });
		}
	}
	return files;
}
