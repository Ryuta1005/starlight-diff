export { compareDocuments } from '../../comparison/api';

// The sidebar and body can start reading concurrently. Share their in-flight read
// only for the current Astro request, even if the route and file haven't changed.
export function perRequest<T>(read: (locals: object) => Promise<T>) {
	const pending = new WeakMap<object, Promise<T>>();
	return (locals: object) => {
		const existing = pending.get(locals);
		if (existing) return existing;
		const result = read(locals);
		pending.set(locals, result);
		return result;
	};
}
