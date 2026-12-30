import type { StarlightRouteData } from '@astrojs/starlight/route-data';

export function getStarlightRoute(locals: App.Locals): StarlightRouteData | undefined {
	try {
		return locals.starlightRoute;
	} catch {
		// Starlight's getter throws when a component is rendered outside a Starlight page.
		return undefined;
	}
}
