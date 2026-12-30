import { collectChangedSources } from '../../comparison/git/git-source-adapter';
import type { SourceOptions } from '../../comparison/domain/source';
import type { ComparisonProject } from '../../comparison/prepare-diffs';
import { prepareDiffs } from '../../comparison/prepare-diffs';

export function compareDocuments(
	project: ComparisonProject,
	baseBranch: string,
	options: SourceOptions,
) {
	return prepareDiffs(collectChangedSources, project, baseBranch, options);
}

// The sidebar and body can start reading concurrently. Share their in-flight read
// only for the current Astro request, even if the route and file haven't changed.
export function perRequest<T>(read: () => Promise<T>) {
	const pending = new WeakMap<object, Promise<T>>();
	return (locals: object) => {
		const existing = pending.get(locals);
		if (existing) return existing;
		const result = read();
		pending.set(locals, result);
		return result;
	};
}
