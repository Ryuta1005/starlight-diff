// bodyDiff-local domain experiment. Inputs contain only line ranges and local handles.
// No Markdown AST, HTML/SVG node, rendering option or cross-feature internal type enters here.
export function partitionChanges(before, after, changes, lineRange) {
	function subtract(range, excluded) {
		if (range.isEmpty()) return [];
		let parts = [range];
		for (const fence of excluded) {
			parts = parts.flatMap((part) => {
				if (!part.overlaps(fence.range)) return [part];
				return [
					part.start < fence.range.start && lineRange(part.start, fence.range.start),
					fence.range.end < part.end && lineRange(fence.range.end, part.end),
				].filter(Boolean);
			});
		}
		return parts;
	}
	function exclusions(input) {
		return input.fences.map((fence) => {
			const owner = input.blocks.find((block) => block.id === fence.owner);
			if (!owner || !owner.range.contains(fence.range))
				throw new Error('Unverified fence ownership');
			return { id: fence.id, owner: owner.id, range: fence.range };
		});
	}
	const oldFences = exclusions(before);
	const currentFences = exclusions(after);
	const body = [];
	const placement = [];
	const fragments = [];
	for (const change of changes) {
		const oldBody = subtract(change.before, oldFences);
		const newBody = subtract(change.after, currentFences);
		fragments.push({ before: oldBody, after: newBody });
		if (oldBody.length || newBody.length) {
			// Existing grouping needs an envelope, not a fictional line-by-line pairing.
			// This envelope only selects the parent block; fence exclusion remains separate.
			body.push({
				before: oldBody.length
					? lineRange(oldBody[0].start, oldBody.at(-1).end)
					: lineRange(change.before.start, change.before.start),
				after: newBody.length
					? lineRange(newBody[0].start, newBody.at(-1).end)
					: lineRange(change.after.start, change.after.start),
			});
		}
		if (
			before.blocks.some(
				(block) =>
					change.before.contains(block.range) &&
					oldFences.some((fence) => fence.owner === block.id),
			) ||
			after.blocks.some(
				(block) =>
					change.after.contains(block.range) &&
					currentFences.some((fence) => fence.owner === block.id),
			)
		) {
			// A whole diagram-only parent needs its shell for correct diagram placement.
			placement.push(change);
		}
	}
	return { oldFences, currentFences, body, placement, fragments };
}
