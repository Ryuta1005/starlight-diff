import type { Page } from '@playwright/test';

function isViteConnected(payload: string | Buffer) {
	if (typeof payload !== 'string') return false;
	let message: unknown;
	try {
		message = JSON.parse(payload);
	} catch {
		return false;
	}
	return (
		typeof message === 'object' &&
		message !== null &&
		'type' in message &&
		message.type === 'connected'
	);
}

// Page load can finish before Vite is ready to deliver the first file change.
export async function openLivePage(page: Page, url: string) {
	const { host } = new URL(url);
	const connected = page
		.waitForEvent('websocket', (socket) => {
			const endpoint = new URL(socket.url());
			return (
				endpoint.protocol === 'ws:' &&
				endpoint.host === host &&
				endpoint.pathname === '/' &&
				Boolean(endpoint.searchParams.get('token'))
			);
		})
		.then((socket) =>
			socket.waitForEvent('framereceived', ({ payload }) => isViteConnected(payload)),
		);
	const [response] = await Promise.all([page.goto(url), connected]);
	return response;
}
