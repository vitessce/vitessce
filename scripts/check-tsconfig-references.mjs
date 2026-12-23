// Purpose: check that
// 1. all subdirectories with tsconfig.json files are referenced
//    from the root tsconfig.json, and
// 2. each of those projects references the projects of its workspace
//    dependencies, so that `tsc --build` builds the dependencies first.
//    TypeScript 7 builds projects in parallel, so it relies on these references.
// Run with --fix to write the expected references into each project's tsconfig.json.
// Reference: https://www.typescriptlang.org/docs/handbook/project-references.html
import tsconfig from '../tsconfig.json' with { type: 'json' };
import { dirname, basename, join, normalize, relative, sep } from 'node:path';
import { readdir, readFile, writeFile } from 'node:fs/promises';
import { difference, isEqual } from 'lodash-es';
import ts from 'typescript';

// Walk subdirectories to find all non-root tsconfig.json files.
// Reference: https://stackoverflow.com/a/45130990
async function* getFiles(dir) {
  const dirents = await readdir(dir, { withFileTypes: true });
  for (const dirent of dirents) {
    const res = join(dir, dirent.name);
    // Skip node_modules and hidden directories such as .git and git worktrees.
    if (dirent.isDirectory() && basename(res) !== "node_modules" && !basename(res).startsWith('.')) {
      yield* getFiles(res);
    } else if (res !== "tsconfig.json" && basename(res) === "tsconfig.json"){
      yield dirname(res);
    }
  }
}

// Get the list of subdirectories referenced from the root tsconfig.json.
const tsconfigReferences = tsconfig.references.map(r => normalize(r.path));
// Get the list of subdirectories that actually have tsconfig.json files.
const tsconfigDirs = [];
for await (const f of getFiles('.')) {
  tsconfigDirs.push(f);
}

// The sites are type-checked with `tsc --noEmit` (see the typecheck-sites script),
// rather than built with `tsc --build`.
// On Windows, the paths use backslashes.
const builtTsconfigDirs = tsconfigDirs.filter(d => !/^sites[\\/]/.test(d));
// Take the set difference.
const diff = difference(builtTsconfigDirs, tsconfigReferences);
// Throw error if necessary.
if (diff.length > 0) {
  console.error("Error: expected all directories with tsconfig.json files to be included in the Project References.");
  console.error(JSON.stringify(diff), "were not referenced.");
  process.exit(1);
}

// Map each package name to the directory of its project.
const packageJsons = {};
const dirsByName = {};
for (const dir of tsconfigReferences) {
  const packageJson = JSON.parse(await readFile(join(dir, 'package.json'), 'utf8'));
  packageJsons[dir] = packageJson;
  dirsByName[packageJson.name] = dir;
}

// The tsconfig.json files may contain comments, so read them with TypeScript
// and replace their "references" as text.
function withReferences(text, paths) {
  const withoutReferences = text.replace(/,\s*"references":\s*\[[^\]]*\]/, '');
  const end = withoutReferences.lastIndexOf('}');
  const before = withoutReferences.slice(0, end).replace(/,?\s*$/, '');
  const block = paths.length > 0
    ? `,\n  "references": [\n${paths.map(p => `    { "path": "${p}" }`).join(',\n')}\n  ]`
    : '';
  return `${before}${block}\n}\n`;
}

const shouldFix = process.argv.includes('--fix');
const mismatched = [];
for (const dir of tsconfigReferences) {
  const { dependencies, devDependencies, peerDependencies } = packageJsons[dir];
  const expected = Object.keys({ ...dependencies, ...devDependencies, ...peerDependencies })
    .filter(name => dirsByName[name] && dirsByName[name] !== dir)
    // The references use forward slashes, also on Windows.
    .map(name => relative(dir, dirsByName[name]).split(sep).join('/'))
    .sort();
  const file = join(dir, 'tsconfig.json');
  const text = await readFile(file, 'utf8');
  const { config, error } = ts.parseConfigFileTextToJson(file, text);
  if (error) {
    console.error(`Error: could not parse ${file}.`);
    process.exit(1);
  }
  const actual = (config.references ?? []).map(r => r.path).sort();
  if (!isEqual(actual, expected)) {
    if (shouldFix) {
      await writeFile(file, withReferences(text, expected));
    } else {
      mismatched.push(file);
    }
  }
}
if (mismatched.length > 0) {
  console.error("Error: the references of these projects do not match their workspace dependencies:");
  console.error(JSON.stringify(mismatched));
  console.error("Run `node scripts/check-tsconfig-references.mjs --fix` to update them.");
  process.exit(1);
}
