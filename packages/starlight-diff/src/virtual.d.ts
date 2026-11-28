declare module 'virtual:starlight-diff/diffs' {
	type BodyDiff = import('./body-diff.js').BodyDiff;
	const sourceDiffs:
		| Readonly<Partial<Record<string, BodyDiff>>>
		| ((sourcePath: string) => Promise<BodyDiff | undefined>);
	export default sourceDiffs;
}

declare module 'virtual:starlight-diff/markdown-content' {
	export { default } from '@astrojs/starlight/components/MarkdownContent.astro';
}
