import { expect, it, vi } from 'vitest';
import { perRequest } from './compare-documents';

it('shares a read within one request and reads again for distinct request locals', async () => {
	const read = vi.fn().mockResolvedValueOnce('old').mockResolvedValueOnce('new');
	const compare = perRequest(read);
	const locals = {};
	const nextLocals = {};
	expect(await Promise.all([compare(locals), compare(locals)])).toEqual(['old', 'old']);
	expect(await compare(nextLocals)).toBe('new');
	expect(read).toHaveBeenCalledTimes(2);
	expect(read.mock.calls[0][0]).toBe(locals);
	expect(read.mock.calls[1][0]).toBe(nextLocals);
});
