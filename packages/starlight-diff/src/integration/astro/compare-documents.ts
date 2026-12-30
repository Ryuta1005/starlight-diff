import type {
	ComparisonProject,
	SourceOptions,
} from '../../comparison/application/ports/changed-source-reader';
import { prepareDiffs } from '../../comparison/application/prepare-diffs';
import { collectChangedSources } from '../../comparison/infrastructure/git/git-source-adapter';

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
