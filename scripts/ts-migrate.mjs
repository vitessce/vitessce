// Purpose: convert the JavaScript source files of one package to TypeScript,
// as the starting point for typing them by hand.
// This script is temporary: it will be removed once no JavaScript remains in the build.
//
// Usage (from the repository root, after `pnpm run build-tsc`):
//   node ./scripts/ts-migrate.mjs packages/<package-dir> [excluded path prefix...]
// Files under an excluded path prefix (such as vendored code) are left unchanged.
//
// Steps:
// 1. Rewrite JSDoc types that mean `any` in JavaScript (object, Function, *, bare
//    Array/Promise/Map/Set) into types that are valid without `any` in TypeScript.
// 2. `git mv` each .js file to .ts (or .tsx when it contains JSX) and each .jsx file to .tsx,
//    and rewrite relative imports of .jsx files to .js.
// 3. Turn `@import` JSDoc tags into `import type` declarations, `@template` and `@extends`
//    tags into type parameters and arguments, and remove `@ts-check`.
// 4. Apply TypeScript code fixes: JSDoc typedefs to type aliases, JSDoc types to
//    type annotations, and declarations of class properties assigned in methods.
// 5. Remove the type expressions from JSDoc tags, keeping the descriptions,
//    and apply ESLint fixes (such as blank lines between class members).
// 6. Report the remaining type errors of the package, which must be fixed by hand.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import ts from 'typescript';

const packageDir = process.argv[2];
const excludedPrefixes = process.argv.slice(3);
if (!packageDir || !existsSync(join(packageDir, 'tsconfig.json'))) {
  console.error('Usage: node ./scripts/ts-migrate.mjs <package directory with a tsconfig.json> [excluded path prefix...]');
  process.exit(1);
}

const git = (...args) => execFileSync('git', args, { encoding: 'utf8' });

const jsFiles = git('ls-files', '--', join(packageDir, 'src'))
  .split('\n')
  .filter(f => /\.jsx?$/.test(f))
  .filter(f => !excludedPrefixes.some(prefix => f.startsWith(prefix)));
if (jsFiles.length === 0) {
  console.info(`No .js or .jsx files in ${packageDir}/src.`);
  process.exit(0);
}

// Find the end of the type expression that starts with the `{` at `start`.
function findClosingBrace(text, start) {
  let depth = 0;
  for (let i = start; i < text.length; i += 1) {
    if (text[i] === '{') depth += 1;
    if (text[i] === '}') {
      depth -= 1;
      if (depth === 0) return i;
    }
  }
  return -1;
}

// Call `transform(typeText)` on the type expression of each JSDoc tag, and replace
// the `{type}` with its return value (where null removes the type and its braces).
const TYPE_TAG = /@(param|arg|argument|returns?|type|typedef|property|prop|template|this|satisfies)\s*\{/g;
function transformJsDocTypes(text, transform) {
  return text.replace(/\/\*\*[\s\S]*?\*\//g, (comment) => {
    let result = '';
    let last = 0;
    for (const match of comment.matchAll(TYPE_TAG)) {
      const open = match.index + match[0].length - 1;
      if (open < last) continue;
      const close = findClosingBrace(comment, open);
      if (close === -1) break;
      const name = comment.slice(close + 1).match(/^\s*\[?([\w$.]+)/)?.[1];
      const replacement = transform(comment.slice(open + 1, close), name, comment);
      result += comment.slice(last, open);
      if (replacement === null) {
        // Also remove the space between the type and the name or description.
        last = comment[close + 1] === ' ' ? close + 2 : close + 1;
      } else {
        result += `{${replacement}}`;
        last = close + 1;
      }
    }
    return result + comment.slice(last);
  });
}

// JSDoc types that mean `any` in JavaScript files, and what they become.
function toTypeScriptType(type, name, comment) {
  // An object parameter with documented properties (`@param {object} params` followed by
  // `@param {string} params.url`) becomes an object type with those properties.
  const hasDocumentedProperties = name && comment.includes(`} ${name}.`);
  if (/^\s*[Oo]bject\s*$/.test(type) && hasDocumentedProperties) {
    return type;
  }
  return type
    // Remove the comment's ` * ` line prefixes from a type that spans lines.
    .replace(/\n[ \t]*\*(?!\/)/g, '\n')
    .replace(/\bObject\.?<\s*/g, 'Record<')
    .replace(/(?<![\w.])[Oo]bject\b(?![.<])/g, 'Record<string, unknown>')
    .replace(/(?<![\w.])[Ff]unction\b(?![(.<])/g, '((...args: unknown[]) => unknown)')
    .replace(/(?<![\w.])(any|\*|\?)(?![\w.])/g, 'unknown')
    .replace(/(?<![\w.])[Aa]rray\b(?![.<])/g, 'unknown[]')
    .replace(/(?<![\w.])Promise\b(?![.<])/g, 'Promise<unknown>')
    .replace(/(?<![\w.])Map\b(?![.<])/g, 'Map<unknown, unknown>')
    .replace(/(?<![\w.])Set\b(?![.<])/g, 'Set<unknown>')
    .replace(/(?<![\w.])(String|Number|Boolean)\b(?![.<])/g, name => name.toLowerCase())
    .replace(/\.</g, '<');
}

// 1. Rewrite JSDoc types, while the files are still JavaScript.
for (const file of jsFiles) {
  const text = readFileSync(file, 'utf8');
  const newText = transformJsDocTypes(text, toTypeScriptType);
  if (newText !== text) writeFileSync(file, newText);
}

// 2. Rename the files.
function containsJsx(file) {
  const { diagnostics } = ts.transpileModule(readFileSync(file, 'utf8'), {
    fileName: 'file.ts',
    reportDiagnostics: true,
  });
  return diagnostics.length > 0;
}
const renamed = jsFiles.map((file) => {
  const extension = file.endsWith('.jsx') || containsJsx(file) ? '.tsx' : '.ts';
  const newFile = file.replace(/\.jsx?$/, extension);
  git('mv', file, newFile);
  return newFile;
});

// 3. Rewrite imports and JSDoc imports, and add type parameters from JSDoc templates.
function addTypeParameters(file, text) {
  const sourceFile = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true);
  const insertions = [];
  const typeParameterText = tag => tag.typeParameters.map((typeParameter) => {
    const constraintType = tag.constraint?.type.getText(sourceFile);
    const constraint = constraintType && constraintType !== 'unknown' ? ` extends ${constraintType}` : '';
    const defaultType = typeParameter.default ? ` = ${typeParameter.default.getText(sourceFile)}` : '';
    return `${typeParameter.name.text}${constraint}${defaultType}`;
  });
  const visit = (node) => {
    const canHaveTypeParameters = ts.isClassDeclaration(node) || ts.isFunctionDeclaration(node)
      || ts.isMethodDeclaration(node);
    if (canHaveTypeParameters && node.name && !node.typeParameters) {
      const templateTags = ts.getJSDocTags(node).filter(ts.isJSDocTemplateTag);
      if (templateTags.length > 0) {
        insertions.push([node.name.end, `<${templateTags.flatMap(typeParameterText).join(', ')}>`]);
      }
    }
    const heritage = ts.isClassDeclaration(node) && node.heritageClauses
      ?.find(clause => clause.token === ts.SyntaxKind.ExtendsKeyword)?.types[0];
    const extendsTag = heritage && ts.getJSDocTags(node).find(ts.isJSDocAugmentsTag);
    if (extendsTag && extendsTag.class?.typeArguments && !heritage.typeArguments) {
      const typeArguments = extendsTag.class.typeArguments.map(t => t.getText(sourceFile));
      insertions.push([heritage.expression.end, `<${typeArguments.join(', ')}>`]);
    }
    ts.forEachChild(node, visit);
  };
  visit(sourceFile);
  return insertions
    .sort((a, b) => b[0] - a[0])
    .reduce((result, [position, insertion]) => (
      result.slice(0, position) + insertion + result.slice(position)
    ), text);
}
for (const file of renamed) {
  const text = readFileSync(file, 'utf8');
  const newText = addTypeParameters(file, text)
    .replace(/(from\s+'\.{1,2}\/[^']+)\.jsx'/g, '$1.js\'')
    .replace(/\/\*\*\s*@import\s+(\{[^}]*\})\s+from\s+('[^']+')\s*\*\//g, 'import type $1 from $2;')
    .replace(/^\/\/ @ts-check\n/m, '')
    .replace(/^\s+/, '')
    .replace(/\n{3,}/g, '\n\n');
  if (newText !== text) writeFileSync(file, newText);
}

// 4. Apply code fixes with the TypeScript language service.
const configPath = resolve(packageDir, 'tsconfig.json');
const config = ts.getParsedCommandLineOfConfigFile(configPath, {}, {
  ...ts.sys,
  onUnRecoverableConfigFileDiagnostic: (d) => { throw new Error(String(d.messageText)); },
});
const versions = new Map();
const languageService = ts.createLanguageService({
  getScriptFileNames: () => config.fileNames,
  getScriptVersion: f => String(versions.get(f) ?? 0),
  getScriptSnapshot: f => (existsSync(f) ? ts.ScriptSnapshot.fromString(readFileSync(f, 'utf8')) : undefined),
  getCurrentDirectory: () => process.cwd(),
  getCompilationSettings: () => config.options,
  getDefaultLibFileName: o => ts.getDefaultLibFilePath(o),
  fileExists: ts.sys.fileExists,
  readFile: ts.sys.readFile,
  readDirectory: ts.sys.readDirectory,
  directoryExists: ts.sys.directoryExists,
  getDirectories: ts.sys.getDirectories,
  realpath: ts.sys.realpath,
}, ts.createDocumentRegistry());
const formatSettings = ts.getDefaultFormatCodeSettings();
formatSettings.convertTabsToSpaces = true;
formatSettings.indentSize = 2;
formatSettings.tabSize = 2;

const CODE_FIXES = ['convertTypedefToType', 'annotateWithTypeFromJSDoc', 'fixMissingMember'];
for (const fixId of CODE_FIXES) {
  for (const file of renamed) {
    const fileName = resolve(file);
    // A fix can make the same fix applicable elsewhere, so repeat a few times.
    for (let pass = 0; pass < 3; pass += 1) {
      const { changes } = languageService.getCombinedCodeFix(
        { type: 'file', fileName }, fixId, formatSettings, {},
      );
      if (changes.length === 0) break;
      for (const change of changes) {
        let text = readFileSync(change.fileName, 'utf8');
        // fixMissingMember also declares missing methods as stubs that throw,
        // which would override the methods that a class inherits from an untyped base class.
        const edits = [...change.textChanges]
          .filter(edit => !edit.newText.includes('Method not implemented'))
          .sort((a, b) => b.span.start - a.span.start);
        for (const edit of edits) {
          text = text.slice(0, edit.span.start) + edit.newText
            + text.slice(edit.span.start + edit.span.length);
        }
        writeFileSync(change.fileName, text);
        versions.set(change.fileName, (versions.get(change.fileName) ?? 0) + 1);
      }
    }
  }
}

// 5. Remove the JSDoc types, which TypeScript ignores, the tags left without
// a description, and the comments left empty.
for (const file of renamed) {
  const text = readFileSync(file, 'utf8');
  const newText = transformJsDocTypes(text, () => null)
    .replace(/^[ \t]*\*[ \t]*@(type|returns?|this|satisfies)[ \t]*\n/gm, '')
    .replace(/^[ \t]*\*[ \t]*@(template|extends|augments)\b.*\n/gm, '')
    .replace(/^[ \t]*\*[ \t]*@(param|arg|argument)[ \t]+\[?[\w$.]+(=[^\]\s]*)?\]?[ \t]*\n/gm, '')
    .replace(/^[ \t]*\/\*\*[ \t]*@(type|returns?|this|satisfies)[ \t]*\*\/[ \t]*\n/gm, '')
    .replace(/^[ \t]*\/\*\*[\s*]*\*\/[ \t]*\n/gm, '');
  if (newText !== text) writeFileSync(file, newText);
}
try {
  execFileSync('pnpm', ['exec', 'eslint', '--fix', ...renamed], { stdio: 'ignore' });
} catch {
  // ESLint exits with an error when problems remain, which are fixed by hand.
}

// 6. Report the remaining errors.
console.info(`Converted ${renamed.length} files in ${packageDir}.`);
try {
  execFileSync('pnpm', ['exec', 'tsc', '--noEmit', '-p', packageDir], { encoding: 'utf8' });
  console.info('No type errors remain.');
} catch (e) {
  const errors = e.stdout.split('\n').filter(line => / error TS\d+/.test(line));
  const countBy = key => Object.entries(errors.reduce((counts, line) => {
    const k = key(line);
    return { ...counts, [k]: (counts[k] ?? 0) + 1 };
  }, {})).sort((a, b) => b[1] - a[1]);
  console.info(`${errors.length} type errors remain, to be fixed by hand.`);
  console.info('By error code:');
  countBy(line => line.match(/error (TS\d+)/)[1]).forEach(([k, n]) => console.info(`  ${n}\t${k}`));
  console.info('By file:');
  countBy(line => line.split('(')[0]).forEach(([k, n]) => console.info(`  ${n}\t${k}`));
}
