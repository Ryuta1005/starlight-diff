// PoC only: load the existing TypeScript modules without changing product files.
import { existsSync, readFileSync } from 'node:fs';
import { registerHooks, stripTypeScriptTypes } from 'node:module';
import { fileURLToPath } from 'node:url';

registerHooks({
	resolve(specifier, context, nextResolve) {
		if (specifier.startsWith('.') && context.parentURL) {
			const url = new URL(specifier, context.parentURL);
			for (const suffix of ['.ts', '/index.ts']) {
				const candidate = new URL(url.href + suffix);
				if (existsSync(fileURLToPath(candidate))) return nextResolve(candidate.href, context);
			}
		}
		return nextResolve(specifier, context);
	},
	load(url, context, nextLoad) {
		if (!url.endsWith('.ts')) return nextLoad(url, context);
		let source = readFileSync(fileURLToPath(url), 'utf8');
		if (url.endsWith('/bodyDiff/internal/application/renderBodyDiff.ts')) {
			const seam = 'const parent = markdownBody(before);';
			if (source.split(seam).length !== 2) throw new Error('Product seam changed');
			// Simulate the proposed old-tree projection seam; all grouping and rendering stay original.
			source = source.replace(seam, `${seam}\nglobalThis.__bodyPartitionPoc?.(parent);`);
		}
		return {
			format: 'module',
			shortCircuit: true,
			source: stripTypeScriptTypes(source, { mode: 'transform' }),
		};
	},
});
