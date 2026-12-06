#!/usr/bin/env node
import { readFileSync } from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { pathToFileURL } from 'node:url';

const TASK_LINE = /^[ \t]*-[ \t]+\[[ xX]\][ \t]+(T\d{3})\b(.*)$/gm;
const DEPENDENCIES = /<!--\s*depends:\s*([^>]*)-->/g;
const TASK_REFERENCE = /\bT(\d{3})\b/g;
const TASK_RANGE = /\bT(\d{3})\s*[–—-]\s*T(\d{3})\b/g;

function maskFencedCodeBlocks(markdown) {
  let fence;
  return markdown.split(/(?<=\n)/).map((line) => {
    const content = line.replace(/\r?\n$/, '');
    if (fence) {
      const closingFence = content.match(/^ {0,3}(`{3,}|~{3,})\s*$/);
      if (closingFence && closingFence[1][0] === fence.character && closingFence[1].length >= fence.length) {
        fence = undefined;
      }
      return line.replace(/[^\r\n]/g, ' ');
    }

    const openingFence = content.match(/^ {0,3}(`{3,}|~{3,})(.*)$/);
    if (openingFence) {
      if (openingFence[1][0] === '`' && openingFence[2].includes('`')) {
        return line;
      }
      fence = { character: openingFence[1][0], length: openingFence[1].length };
      return line.replace(/[^\r\n]/g, ' ');
    }
    return line;
  }).join('');
}

function expandReferences(markdown) {
  const references = new Set();
  const rangeFree = markdown.replace(TASK_RANGE, (_, first, last) => {
    const start = Number(first);
    const end = Number(last);
    if (end < start) {
      references.add(`T${first}–T${last}`);
      return '';
    }
    for (let id = start; id <= end; id += 1) {
      references.add(`T${String(id).padStart(3, '0')}`);
    }
    return '';
  });

  for (const match of rangeFree.matchAll(TASK_REFERENCE)) {
    references.add(`T${match[1]}`);
  }
  return references;
}

function findCycleMembers(taskIds, dependents) {
  let nextIndex = 0;
  const indices = new Map();
  const lowLinks = new Map();
  const stack = [];
  const onStack = new Set();
  const cycleMembers = new Set();

  function visit(id) {
    indices.set(id, nextIndex);
    lowLinks.set(id, nextIndex);
    nextIndex += 1;
    stack.push(id);
    onStack.add(id);

    for (const dependent of dependents.get(id)) {
      if (!indices.has(dependent)) {
        visit(dependent);
        lowLinks.set(id, Math.min(lowLinks.get(id), lowLinks.get(dependent)));
      } else if (onStack.has(dependent)) {
        lowLinks.set(id, Math.min(lowLinks.get(id), indices.get(dependent)));
      }
    }

    if (lowLinks.get(id) !== indices.get(id)) return;

    const component = [];
    let member;
    do {
      member = stack.pop();
      onStack.delete(member);
      component.push(member);
    } while (member !== id);

    if (component.length > 1 || dependents.get(id).includes(id)) {
      for (const cycleMember of component) cycleMembers.add(cycleMember);
    }
  }

  for (const id of taskIds) {
    if (!indices.has(id)) visit(id);
  }
  return cycleMembers;
}

export function validateTaskPlan(markdown, { requireDependencies = true } = {}) {
  const issues = [];
  const tasks = new Map();
  const declaredDependencies = new Map();

  const markdownWithoutFences = maskFencedCodeBlocks(markdown);
  for (const match of markdownWithoutFences.matchAll(TASK_LINE)) {
    const id = match[1];
    const line = markdownWithoutFences.slice(0, match.index).split('\n').length;
    if (tasks.has(id)) {
      issues.push({ line, message: `duplicate task ID ${id}` });
      continue;
    }
    tasks.set(id, { line, text: match[0] });

    const dependencyTags = [...match[2].matchAll(DEPENDENCIES)];
    if (dependencyTags.length !== 1) {
      if (requireDependencies || dependencyTags.length > 0) {
        issues.push({ line, message: `${id} must declare exactly one <!-- depends: ... --> field` });
      }
      declaredDependencies.set(id, []);
      continue;
    }

    const dependencyText = dependencyTags[0][1].trim();
    const dependencies = dependencyText === '' || dependencyText.toLowerCase() === 'none'
      ? []
      : dependencyText.split(/[\s,]+/).filter(Boolean);
    const uniqueDependencies = new Set(dependencies);
    if (uniqueDependencies.size !== dependencies.length) {
      issues.push({ line, message: `${id} lists a dependency more than once` });
    }
    for (const dependency of uniqueDependencies) {
      if (!/^T\d{3}$/.test(dependency)) {
        issues.push({ line, message: `${id} has malformed dependency ID ${dependency}` });
      } else if (dependency === id) {
        issues.push({ line, message: `${id} cannot depend on itself` });
      }
    }
    declaredDependencies.set(id, [...uniqueDependencies]);
  }

  if (tasks.size === 0) {
    issues.push({ line: 1, message: 'no checklist task rows with T### IDs were found' });
  }

  for (const [id, dependencies] of declaredDependencies) {
    for (const dependency of dependencies) {
      if (/^T\d{3}$/.test(dependency) && !tasks.has(dependency)) {
        issues.push({ line: tasks.get(id)?.line ?? 1, message: `${id} depends on unknown task ${dependency}` });
      }
    }
  }

  const textWithoutDependencyTags = markdownWithoutFences.replace(DEPENDENCIES, '');
  for (const reference of expandReferences(textWithoutDependencyTags)) {
    if (!tasks.has(reference)) {
      issues.push({ line: 1, message: `task reference ${reference} has no matching checklist task` });
    }
  }

  const dependents = new Map([...tasks.keys()].map((id) => [id, []]));
  for (const [id, dependencies] of declaredDependencies) {
    for (const dependency of dependencies) {
      if (tasks.has(dependency)) {
        dependents.get(dependency).push(id);
      }
    }
  }

  const cycleMembers = findCycleMembers([...tasks.keys()], dependents);
  if (cycleMembers.size > 0) {
    const orderedCycleMembers = [...tasks.keys()].filter((id) => cycleMembers.has(id));
    issues.push({
      line: 1,
      message: `dependency cycle detected among ${orderedCycleMembers.join(', ')}`,
    });
  }

  return { issues, taskCount: tasks.size, taskIds: [...tasks.keys()] };
}

function main() {
  const args = process.argv.slice(2);
  const allowLegacy = args.includes('--allow-legacy-dependencies');
  const files = args.filter((arg) => !arg.startsWith('--'));
  if (files.length !== 1) {
    console.error('Usage: node .specify/scripts/validate-task-plan.mjs [--allow-legacy-dependencies] <tasks.md>');
    process.exitCode = 2;
    return;
  }

  const file = path.resolve(files[0]);
  const relativeFile = path.relative(process.cwd(), file);
  const displayFile = relativeFile === '' || relativeFile === '..'
    || relativeFile.startsWith(`..${path.sep}`) || path.isAbsolute(relativeFile)
    ? path.basename(file)
    : relativeFile;
  let markdown;
  try {
    markdown = readFileSync(file, 'utf8');
  } catch (error) {
    const code = error && typeof error === 'object' && 'code' in error
      ? ` (${error.code})`
      : '';
    console.error(`Task plan could not be read${code}: ${displayFile}`);
    process.exitCode = 1;
    return;
  }
  const result = validateTaskPlan(markdown, { requireDependencies: !allowLegacy });
  if (result.issues.length > 0) {
    console.error(`Task plan validation failed: ${displayFile}`);
    for (const issue of result.issues) {
      console.error(`  ${displayFile}:${issue.line}: ${issue.message}`);
    }
    process.exitCode = 1;
    return;
  }
  if (allowLegacy) {
    console.log(`Task plan references and declared dependencies passed compatibility checks (${result.taskCount} tasks): ${displayFile}`);
    console.warn('Legacy compatibility mode does not validate completeness of dependency metadata or the full dependency graph.');
  } else {
    console.log(`Task plan references and dependencies are valid (${result.taskCount} tasks): ${displayFile}`);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  main();
}
