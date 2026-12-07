import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { validateTaskPlan } from './validate-task-plan.mjs';

const task = (id, dependencies = 'none', description = 'Task') =>
  `- [ ] ${id} ${description} <!-- depends: ${dependencies} -->`;

test('accepts dependency order independent of file order and task numbering', () => {
  const markdown = [
    '# Tasks',
    task('T002', 'T001', 'Second task'),
    task('T001'),
    'Execution order: T001 → T002.',
  ].join('\n');

  const result = validateTaskPlan(markdown);
  assert.deepEqual(result.issues, []);
  assert.equal(result.taskCount, 2);
});

test('accepts a higher-numbered prerequisite when dependencies oppose task-ID order', () => {
  const markdown = [task('T001', 'T002', 'Dependent task'), task('T002', 'none', 'Prerequisite task')]
    .join('\n');

  const result = validateTaskPlan(markdown);
  assert.deepEqual(result.issues, []);
  assert.deepEqual(result.taskIds, ['T001', 'T002']);
});

test('rejects duplicate IDs, missing task references, and missing dependency metadata', () => {
  const markdown = [
    task('T001'),
    task('T001'),
    task('T002', 'T009'),
    '- [ ] T004 Task without dependency metadata',
    'See T003 for the follow-up.',
  ].join('\n');

  const messages = validateTaskPlan(markdown).issues.map(({ message }) => message);
  assert(messages.some((message) => message.includes('duplicate task ID T001')));
  assert(messages.some((message) => message.includes('unknown task T009')));
  assert(messages.some((message) =>
    message === 'T004 must declare exactly one <!-- depends: ... --> field',
  ));
  assert(messages.some((message) => message.includes('task reference T003')));
});

test('expands task ranges when checking references', () => {
  const markdown = [task('T001'), task('T003'), 'Tasks T001–T003 are grouped.'].join('\n');
  const messages = validateTaskPlan(markdown).issues.map(({ message }) => message);
  assert(messages.some((message) => message.includes('task reference T002')));
});

test('rejects dependency cycles', () => {
  const markdown = [task('T001', 'T002'), task('T002', 'T001')].join('\n');
  const messages = validateTaskPlan(markdown).issues.map(({ message }) => message);
  assert(messages.some((message) => message.includes('dependency cycle')));
});

test('reports cycle members without including downstream tasks blocked by the cycle', () => {
  const markdown = [
    task('T001', 'T002'),
    task('T002', 'T001'),
    task('T003', 'T002', 'Downstream task'),
  ].join('\n');

  const cycleIssue = validateTaskPlan(markdown).issues.find(({ message }) =>
    message.includes('dependency cycle'),
  );
  assert.ok(cycleIssue);
  assert.equal(cycleIssue.message, 'dependency cycle detected among T001, T002');
});

test('rejects malformed, self, and duplicate dependency IDs', () => {
  const markdown = [
    task('T001', 'T001'),
    task('T002', 'T001,T001'),
    task('T003', 'bad-id'),
  ].join('\n');
  const messages = validateTaskPlan(markdown).issues.map(({ message }) => message);
  assert(messages.some((message) => message.includes('cannot depend on itself')));
  assert(messages.some((message) => message.includes('more than once')));
  assert(messages.some((message) => message.includes('malformed dependency ID')));
});

test('allows legacy files in reference-only mode but still checks IDs', () => {
  const markdown = '- [ ] T001 Task\nSee T002.';
  const result = validateTaskPlan(markdown, { requireDependencies: false });
  assert(result.issues.some(({ message }) => message.includes('task reference T002')));
});

test('accepts a valid dependency-free legacy task list in reference-only mode', () => {
  const markdown = ['- [ ] T001 First task', '- [ ] T002 Second task'].join('\n');

  const result = validateTaskPlan(markdown, { requireDependencies: false });
  assert.deepEqual(result.issues, []);
  assert.equal(result.taskCount, 2);
  assert.deepEqual(result.taskIds, ['T001', 'T002']);
});

test('ignores checklist rows and task references inside fenced code blocks', () => {
  const markdown = [
    '# Tasks',
    '```md',
    task('T001', 'T999', 'Checklist example'),
    task('T002', 'none', 'Another example'),
    'See T777 for details.',
    '```',
    '',
    task('T001', 'T009', 'Actual task'),
  ].join('\n');

  const result = validateTaskPlan(markdown);

  assert.deepEqual(result.taskIds, ['T001']);
  assert.equal(result.taskCount, 1);
  assert.deepEqual(result.issues, [
    { line: 8, message: 'T001 depends on unknown task T009' },
  ]);
});

test('does not treat a four-space-indented backtick line as a fence opener', () => {
  const markdown = [
    '# Tasks',
    '```md',
    task('T900', 'T999', 'Fenced task example'),
    '```',
    '',
    '    ```',
    task('T001', 'none', 'Real task after the valid fence'),
  ].join('\n');

  const result = validateTaskPlan(markdown);

  assert.deepEqual(result.taskIds, ['T001']);
  assert.equal(result.taskCount, 1);
  assert.deepEqual(result.issues, []);
});

test('does not treat a backtick fence opener with a backtick in its info string as a fence', () => {
  const markdown = [
    '# Tasks',
    '```md`invalid',
    task('T001', 'none', 'Real task after the invalid fence opener'),
  ].join('\n');

  const result = validateTaskPlan(markdown);

  assert.deepEqual(result.taskIds, ['T001']);
  assert.equal(result.taskCount, 1);
  assert.deepEqual(result.issues, []);
});

test('does not expose parent path components in diagnostics for an absolute file outside cwd', () => {
  const temporaryDirectory = mkdtempSync(path.join(os.tmpdir(), 'task-plan-cli-'));
  const workingDirectory = path.join(temporaryDirectory, 'working-directory');
  const outsideDirectory = path.join(temporaryDirectory, 'outside-parent');
  const fileName = 'tasks.md';
  const taskPlanPath = path.join(outsideDirectory, fileName);
  const validatorPath = fileURLToPath(new URL('./validate-task-plan.mjs', import.meta.url));

  try {
    mkdirSync(workingDirectory);
    mkdirSync(outsideDirectory);
    writeFileSync(taskPlanPath, '- [ ] T001 Task without dependency metadata\n');

    const result = spawnSync(process.execPath, [validatorPath, taskPlanPath], {
      cwd: workingDirectory,
      encoding: 'utf8',
    });
    const output = `${result.stdout}${result.stderr}`;

    assert.equal(result.status, 1);
    assert(output.includes(fileName));
    assert(!output.includes(temporaryDirectory));
    assert(!output.includes(outsideDirectory));
  } finally {
    rmSync(temporaryDirectory, { recursive: true, force: true });
  }
});
