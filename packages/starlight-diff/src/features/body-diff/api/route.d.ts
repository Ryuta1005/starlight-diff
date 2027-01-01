declare module 'virtual:starlight-diff/body-route' {
	export function getBodyRoute(locals: App.Locals):
		| {
				entry: { collection?: string; id?: string; filePath?: string };
				hasContent: boolean;
		  }
		| undefined;
}
