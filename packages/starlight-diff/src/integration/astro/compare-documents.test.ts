import { expect, it, vi } from 'vitest';
import { perRequest } from './compare-documents';

it('shares the pending comparison within one request and reads the next baseline on reload', async () => {
	const read = vi.fn().mockResolvedValueOnce('old').mockResolvedValueOnce('new');
	const compare = perRequest(read);
	const locals = {};
	expect(await Promise.all([compare(locals), compare(locals)])).toEqual(['old', 'old']);
	expect(await compare({})).toBe('new');
	expect(read).toHaveBeenCalledTimes(2);
});
