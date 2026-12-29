import { simpleGit } from 'simple-git';

export function createSimpleGitClient(baseDir: string) {
	return simpleGit({
		baseDir,
		trimmed: false,
		errors(error, { exitCode, stdErr }) {
			if (error instanceof Error) return error;
			if (exitCode === 0) return;
			const diagnostic = Buffer.concat(stdErr).toString('utf8').trimEnd();
			return new Error(diagnostic || `Git exited with exit code ${exitCode}`);
		},
	});
}
