import type { SourceBlock } from '../../domain/plan-body-diff.js';

export interface MarkdownReader<Node> {
	readBlocks(source: string): SourceBlock<Node>[];
	readMetadata(source: string): { title?: string; slug?: string };
}
