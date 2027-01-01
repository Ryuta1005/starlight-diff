declare module 'virtual:starlight-diff/display-route' {
	export function getDisplayRoute(locals: App.Locals):
		| {
				entry: { collection?: string; filePath?: string };
				hasContent: boolean;
		  }
		| undefined;
}
