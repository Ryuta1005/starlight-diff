import type { StarlightRouteData } from '@astrojs/starlight/route-data';
import { AstroError } from 'astro/errors';

export function getStarlightRoute(locals: App.Locals): StarlightRouteData | undefined {
	try {
		return locals.starlightRoute;
	} catch (error) {
		// Starlight's getter throws when a component is rendered outside a Starlight page.
		if (error instanceof AstroError && error.message === '`locals.starlightRoute` is not defined')
			return;
		throw error;
	}
}
