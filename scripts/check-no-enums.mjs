import { readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import process from 'node:process';

const ROOT = process.cwd();
const TARGET_DIRS = ['src', 'migrations', 'seeders'];
const EXTENSIONS = new Set(['.ts', '.js', '.cjs', '.mjs']);
const FORBIDDEN_PATTERN = /\bENUM\b/;

/**
 * Recursively collects source files under a directory.
 *
 * @param {string} directory - Absolute directory path.
 * @returns {string[]} Matching absolute file paths.
 */
function collectFiles(directory) {
  let exists = true;

  try {
    statSync(directory);
  } catch {
    exists = false;
  }

  if (!exists) {
    return [];
  }

  const files = [];

  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const fullPath = path.join(directory, entry.name);

    if (entry.isDirectory()) {
      if (entry.name === 'node_modules' || entry.name === 'dist') {
        continue;
      }
      files.push(...collectFiles(fullPath));
      continue;
    }

    if (entry.isFile() && EXTENSIONS.has(path.extname(entry.name))) {
      files.push(fullPath);
    }
  }

  return files;
}

/**
 * Finds lines that use database enum syntax in the given file.
 *
 * @param {string} filePath - Absolute file path.
 * @returns {string[]} Human-readable violation entries.
 */
function scanFile(filePath) {
  const violations = [];
  const lines = readFileSync(filePath, 'utf8').split('\n');

  lines.forEach((line, index) => {
    if (FORBIDDEN_PATTERN.test(line)) {
      violations.push(`${path.relative(ROOT, filePath)}:${index + 1}`);
    }
  });

  return violations;
}

/**
 * Scans project sources and migrations for database enum usage.
 */
function main() {
  const files = TARGET_DIRS.flatMap((directory) => collectFiles(path.join(ROOT, directory)));
  const violations = files.flatMap(scanFile);

  if (violations.length > 0) {
    console.error('Database enum usage is forbidden. Use lookup tables instead:');
    for (const violation of violations) {
      console.error(`  ${violation}`);
    }
    process.exitCode = 1;
    return;
  }

  console.log(`Checked ${files.length} files: no database enum usage found.`);
}

main();
