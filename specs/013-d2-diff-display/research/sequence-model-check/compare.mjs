// Model-comparison experiment only. No product model or matcher is implemented here.
import assert from 'node:assert/strict';

const participants = ['client', 'service', 'database'];
const request = { sender: 'client', receiver: 'service', label: 'Request' };
const write = { sender: 'service', receiver: 'database', label: 'Write' };
const before = [{ ...request }, { ...write }];
const reordered = [{ ...write }, { ...request }];

// A connection-set projection deliberately has no order semantics. This does not
// determine whether a rendered graph has unchanged layout or drawing conditions.
function connections(messages) {
	return messages.map((message) => JSON.stringify(message)).sort();
}

// Correspondence is GIVEN by the fixture, not inferred from positions or labels.
// Indices are local occurrence handles within each version, never persistent IDs.
function retainedOrder(pairs) {
	return {
		before: [...pairs].sort((a, b) => a.before - b.before).map((pair) => pair.before),
		after: [...pairs].sort((a, b) => a.after - b.after).map((pair) => pair.before),
	};
}

function verifyEndpoints(ids, relationships) {
	assert.equal(new Set(ids).size, ids.length, 'unique participant/node IDs');
	const known = new Set(ids);
	for (const relationship of relationships) {
		assert(known.has(relationship.sender), 'sender/start belongs to this diagram');
		assert(known.has(relationship.receiver), 'receiver/end belongs to this diagram');
	}
}

function verifySequence(ids, messages) {
	assert(Array.isArray(messages), 'messages form an ordered list');
	verifyEndpoints(ids, messages);
}

const checks = [];
assert.deepEqual(connections(before), connections(reordered));
const swapped = retainedOrder([{ before: 0, after: 1 }, { before: 1, after: 0 }]);
assert.notDeepEqual(swapped.before, swapped.after);
checks.push('same connection set can have a different message order');

const inserted = [
	{ sender: 'service', receiver: 'client', label: 'Notification' },
	{ ...request },
	{ ...write },
];
verifySequence(participants, inserted);
const shifted = retainedOrder([{ before: 0, after: 1 }, { before: 1, after: 2 }]);
assert.deepEqual(shifted.before, shifted.after);
checks.push('a prefix insertion does not reorder the retained messages');

const repeated = [{ ...request }, { ...request }];
verifySequence(participants, repeated);
assert.equal(repeated.length, 2);
assert.notEqual(repeated[0], repeated[1]);
checks.push('identical message values are valid distinct occurrences');

const dangling = [{ sender: 'client', receiver: 'missing', label: 'Request' }];
assert.throws(() => verifyEndpoints(participants, dangling));
assert.throws(() => verifySequence(participants, dangling));
checks.push('endpoint membership validation is shared');

assert.throws(() => verifySequence(participants, new Set(before)));
checks.push('a sequence requires an explicit ordered-list contract');

console.log(JSON.stringify({ node: process.version, checks: checks.length, results: checks }, null, 2));
