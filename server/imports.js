import { parse } from '@babel/parser';

const SOURCE = /\.(js|jsx|mjs|cjs|ts|tsx|mts|cts)$/i;
export const isSourceFile = (path) => SOURCE.test(path) && !/\.d\.ts$/i.test(path);

function pluginsFor(path) {
  if (/\.tsx$/i.test(path)) return ['typescript', 'jsx'];
  if (/\.(ts|mts|cts)$/i.test(path)) return ['typescript']; // "<T>x" casts clash with JSX
  return ['jsx'];
}

// Visit every node in the syntax tree
function walk(node, visit) {
  if (!node || typeof node.type !== 'string') return;
  visit(node);
  for (const key of Object.keys(node)) {
    const value = node[key];
    if (Array.isArray(value)) value.forEach((child) => walk(child, visit));
    else if (value && typeof value === 'object') walk(value, visit);
  }
}

const text = (node) =>
  node && (node.type === 'StringLiteral' || node.type === 'Literal') ? node.value : null;

// Returns every module name a file loads, e.g. ["./db", "express"].
// Returns null if the file cannot be parsed.
export function findImports(code, path) {
  let ast;
  try {
    ast = parse(code, {
      sourceType: 'unambiguous',
      plugins: pluginsFor(path),
      errorRecovery: true,
      allowReturnOutsideFunction: true,
    });
  } catch {
    return null;
  }

  const found = new Set();
  walk(ast.program, (node) => {
    switch (node.type) {
      case 'ImportDeclaration': // import a from './a'
      case 'ExportAllDeclaration': // export * from './a'
      case 'ExportNamedDeclaration': // export { a } from './a'  (source is null otherwise)
        if (text(node.source)) found.add(text(node.source));
        break;
      case 'ImportExpression': // import('./a')
        if (text(node.source)) found.add(text(node.source));
        break;
      case 'CallExpression': {
        const [first] = node.arguments;
        const isRequire = node.callee.type === 'Identifier' && node.callee.name === 'require';
        const isDynamicImport = node.callee.type === 'Import';
        if ((isRequire || isDynamicImport) && text(first)) found.add(text(first));
        break;
      }
    }
  });
  return [...found];
}
