import assert from 'node:assert/strict';
import { dev, preview } from 'astro';

const options = { server: { host: '127.0.0.1', port: 0 }, logLevel: 'silent' };
const server = process.argv[2] === 'dev' ? await dev(options) : await preview(options);

// Delayed content-store writes must not outlive the fixture directory.
async function shutdown() {
	await server.stop();
	process.exit(0);
}

assert(process.connected, 'Fixture server must be started through an IPC channel');
process.once('disconnect', shutdown);
process.send('address' in server ? server.address.port : server.port);
