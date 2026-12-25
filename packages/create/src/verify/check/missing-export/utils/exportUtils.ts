import ts from 'typescript';

import {
  ACTUAL_CALLS,
  COMPONENT_CODE,
  COMPONENT_FILE,
} from '../constants';

export interface Module {
  readonly path: string;
  readonly text: string;
}

// One name read from the module a specifier names.
export interface Taken {
  readonly specifier: string;
  readonly name: string;
}

export interface ModuleNames {
  readonly exported: ReadonlySet<string>;
  readonly starSpecifiers: readonly string[];
  readonly taken: readonly Taken[];
}

const sourceOf = ({ path, text }: Module): ts.SourceFile => {
  const code = COMPONENT_FILE.test(path) ? [...text.matchAll(COMPONENT_CODE)].join('\n') : text;

  return ts.createSourceFile(path, code, ts.ScriptTarget.Latest, true);
};

const childrenOf = (node: ts.Node): ts.Node[] => {
  const children: ts.Node[] = [];

  ts.forEachChild(node, (child) => {
    children.push(child);
  });

  return children;
};

const boundNamesOf = (name: ts.BindingName): string[] => {
  if (ts.isIdentifier(name)) {
    const names = [name.text];

    return names;
  }

  return name.elements
    .flatMap((element) => {
      return ts.isOmittedExpression(element) ? [] : boundNamesOf(element.name);
    });
};

// A default export's own name is no name to import.
const isExported = (statement: ts.Statement): boolean => {
  const modifiers = ts.canHaveModifiers(statement) ? ts.getModifiers(statement) : undefined;

  if (modifiers === undefined) {
    return false;
  }

  const kinds = modifiers
    .map(({ kind }) => {
      return kind;
    });

  return kinds.includes(ts.SyntaxKind.ExportKeyword) && !kinds.includes(ts.SyntaxKind.DefaultKeyword);
};

const declaredNamesOf = (statement: ts.Statement): string[] => {
  if (ts.isVariableStatement(statement)) {
    return statement.declarationList.declarations
      .flatMap(({ name }) => {
        return boundNamesOf(name);
      });
  }

  // Of a declaration's own children, its name alone is an identifier.
  return childrenOf(statement)
    .filter(ts.isIdentifier)
    .map(({ text }) => {
      return text;
    });
};

const exportedNamesOf = (statement: ts.Statement): string[] => {
  if (!ts.isExportDeclaration(statement)) {
    return isExported(statement) ? declaredNamesOf(statement) : [];
  }

  const { exportClause } = statement;

  if (exportClause === undefined) {
    return [];
  }

  const names = ts.isNamespaceExport(exportClause) ? [exportClause] : [...exportClause.elements];

  return names
    .map(({ name }) => {
      return name.text;
    });
};

const specifierOf = (node: ts.Node | undefined): string[] => {
  const specifiers = node !== undefined && ts.isStringLiteral(node) ? [node.text] : [];

  return specifiers;
};

const takenOf = (from: ts.Node | undefined, names: readonly string[]): Taken[] => {
  return specifierOf(from)
    .flatMap((specifier) => {
      return names
        .filter((name) => {
          return name !== 'default';
        })
        .map((name) => {
          const taken: Taken = { specifier, name };

          return taken;
        });
    });
};

const listedNamesOf = (list: ts.NamedImports | ts.NamedExports): string[] => {
  return list.elements
    .map(({ name, propertyName }) => {
      const source = propertyName ?? name;

      return source.text;
    });
};

// `import(x)`, `requireActual(x)` and `importActual(x)`, awaited or not.
const loadedFrom = (node: ts.Expression): ts.Node | undefined => {
  if (ts.isAwaitExpression(node)) {
    return loadedFrom(node.expression);
  }

  if (!ts.isCallExpression(node)) {
    return undefined;
  }

  const { expression } = node;
  const isLoad = expression.kind === ts.SyntaxKind.ImportKeyword
    || (ts.isPropertyAccessExpression(expression) && ACTUAL_CALLS.includes(expression.name.text));

  return isLoad ? node.arguments[0] : undefined;
};

const pickedNamesOf = (pattern: ts.ObjectBindingPattern): string[] => {
  return pattern.elements
    .flatMap(({
      dotDotDotToken,
      name,
      propertyName,
    }) => {
      const source = propertyName ?? name;

      const names = dotDotDotToken === undefined && ts.isIdentifier(source) ? [source.text] : [];

      return names;
    });
};

const listTakenAt = (node: ts.Node): Taken[] => {
  if (!ts.isNamedImports(node) && !ts.isNamedExports(node)) {
    return [];
  }

  const names = listedNamesOf(node);
  const { moduleSpecifier } = ts.isNamedImports(node) ? node.parent.parent : node.parent;

  return takenOf(moduleSpecifier, names);
};

const pickTaken = (name: ts.BindingName | undefined, loaded: ts.Expression | undefined): Taken[] => {
  if (name === undefined || loaded === undefined || !ts.isObjectBindingPattern(name)) {
    return [];
  }

  const from = loadedFrom(loaded);
  const names = pickedNamesOf(name);

  return takenOf(from, names);
};

// `const { name } = await import(x)` and `import(x).then(({ name }) => ...)`.
const pickTakenAt = (node: ts.Node): Taken[] => {
  if (ts.isVariableDeclaration(node)) {
    return pickTaken(node.name, node.initializer);
  }

  if (!ts.isCallExpression(node) || !ts.isPropertyAccessExpression(node.expression)) {
    return [];
  }

  const [callback] = node.arguments;
  const parameter = callback !== undefined && ts.isArrowFunction(callback) ? callback.parameters[0] : undefined;

  return pickTaken(parameter?.name, node.expression.expression);
};

const takenAt = (node: ts.Node): Taken[] => {
  const listed = listTakenAt(node);
  const picked = pickTakenAt(node);

  return listed.concat(picked);
};

const nodesOf = (node: ts.Node): ts.Node[] => {
  const inner = childrenOf(node).flatMap(nodesOf);
  const nodes = [node, ...inner];

  return nodes;
};

export const moduleNamesOf = (module: Module): ModuleNames => {
  const source = sourceOf(module);
  const { statements } = source;
  const exported = statements.flatMap(exportedNamesOf);
  const names: ModuleNames = {
    exported: new Set(exported),
    starSpecifiers: statements
      .flatMap((statement) => {
        return ts.isExportDeclaration(statement) && statement.exportClause === undefined
          ? specifierOf(statement.moduleSpecifier)
          : [];
      }),
    taken: nodesOf(source).flatMap(takenAt),
  };

  return names;
};
