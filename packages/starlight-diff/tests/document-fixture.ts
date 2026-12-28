import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';

export const sources = 'src/content/docs/ja';

export async function write(root: string, path: string, content: string) {
	const file = join(root, path);
	await mkdir(dirname(file), { recursive: true });
	await writeFile(file, content);
}

export function document(frontmatter: string, body: string) {
	return `---\n${frontmatter}\n---\n${body}\n`;
}
