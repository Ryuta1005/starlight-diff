export interface SourceOptions {
	docsDir?: string;
	docsPattern?: string[];
}

export interface ComparisonProject {
	root: URL;
	srcDir: URL;
}
