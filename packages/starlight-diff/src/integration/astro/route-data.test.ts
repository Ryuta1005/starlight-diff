import { AstroError } from 'astro/errors';
import { expect, it } from 'vitest';
import { getStarlightRoute } from './route-data';

it('preserves the current Starlight route, including a translation fallback', () => {
	const route = { entry: { filePath: 'src/content/docs/en/guide.md' }, isFallback: true };
	expect(getStarlightRoute({ starlightRoute: route } as App.Locals)).toBe(route);
});

it('allows the content component to render outside a Starlight route', () => {
	const locals = {
		get starlightRoute(): App.Locals['starlightRoute'] {
			throw new AstroError('`locals.starlightRoute` is not defined');
		},
	};
	expect(getStarlightRoute(locals as App.Locals)).toBeUndefined();
});

it('propagates errors unrelated to missing route data', () => {
	const cause = new AstroError('Failed to load the route');
	const locals = {
		get starlightRoute(): App.Locals['starlightRoute'] {
			throw cause;
		},
	};
	expect(() => getStarlightRoute(locals as App.Locals)).toThrow(cause);
});
