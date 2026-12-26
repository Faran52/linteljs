import ts from 'typescript';

import { BESIDE_BASE } from '../constants';

import {
  hasModifier,
  parse,
  textOf,
} from './sourceUtils';

// A local name that stands for one export of a parameter module.
export interface Binding {
  specifier: string;
  exported: string;
}

// One import line as the output will print it.
export interface ImportEntry {
  specifier: string;
  isType: boolean;
  isBare: boolean;
  defaultName?: string;
  namespaceName?: string;
  // The `with { ... }` clause as written.
  attributes: string | undefined;
  // A local name to the export it stands for.
  names: Map<string, string>;
  // The local names imported as `type X` inside a value import.
  typeNames: Set<string>;
  // The comment an option module writes above a side-effect import.
  comment: string | undefined;
}

export interface Sources {
  // What the base opens with before its imports: comments and directives such as 'use client'.
  header: string;
  body: string;
  modules: Map<string, ts.SourceFile>;
  // Modules held only to prove what a member read of theirs does: never bound, inlined or printed.
  held: Map<string, ts.SourceFile>;
  // The specifiers, exact or with `*` for any run of characters but `/`, whose exports are taken as plain data.
  plainData: readonly string[];
  // The specifiers, in the same patterns, whose functions are taken to run no code beyond what they answer.
  pureCalls: readonly string[];
  bindings: Map<string, Binding>;
  imports: ImportEntry[];
  // Each name a case spliced at the top level declares, to the option module of that case; written by the splice.
  spliced: Map<string, ts.SourceFile>;
  // Each option value written where it was read that is made anew each time it runs; written as values land.
  landed: Set<ts.Expression>;
}

// What the request declares the engine may take without seeing the source.
export interface Trust {
  plainData: readonly string[];
  pureCalls: readonly string[];
}

interface NamedClass extends ts.ClassDeclaration {
  readonly name: ts.Identifier;
}

export type Exported = ts.VariableDeclaration | ts.InterfaceDeclaration | ts.TypeAliasDeclaration | NamedClass;

type Parts = Pick<Sources, 'body' | 'header'>;

type Edge = [from: string, to: string];

const isExported = (statement: ts.Statement): boolean => {
  const isDefault = hasModifier(statement, ts.SyntaxKind.DefaultKeyword);

  return hasModifier(statement, ts.SyntaxKind.ExportKeyword) && !isDefault;
};

const isNamedClass = (statement: ts.Statement): statement is NamedClass => {
  return ts.isClassDeclaration(statement) && statement.name !== undefined;
};

const declarationsOf = (statement: ts.Statement): Exported[] => {
  if (ts.isVariableStatement(statement)) {
    const declarations: Exported[] = [...statement.declarationList.declarations];

    return declarations;
  }

  const isType = ts.isInterfaceDeclaration(statement)
    || ts.isTypeAliasDeclaration(statement)
    || isNamedClass(statement);

  const own: Exported[] = isType ? [statement] : [];

  return own;
};

// Every declaration a module exports by name: values, types and classes.
export const exportsOf = (module: ts.SourceFile): Exported[] => {
  return module.statements
    .filter(isExported)
    .flatMap(declarationsOf);
};

// An option module's export by name, or undefined: an optional export is the option's to leave out.
export const exportOf = (module: ts.SourceFile, name: string | undefined): Exported | undefined => {
  return exportsOf(module)
    .find((declaration) => {
      return ts.isIdentifier(declaration.name) && declaration.name.text === name;
    });
};

const specifierOf = (declaration: ts.ImportDeclaration): string => {
  return textOf(declaration.moduleSpecifier)
    .slice(1, -1);
};

export const entryOf = (declaration: ts.ImportDeclaration): ImportEntry => {
  const clause = declaration.importClause;
  const bindings = clause?.namedBindings;
  const named = bindings !== undefined && ts.isNamedImports(bindings) ? bindings.elements : [];
  const pairs = named
    .map((element) => {
      const exported = element.propertyName ?? element.name;
      const pair: [string, string] = [element.name.text, exported.text];

      return pair;
    });
  const typed = named
    .filter((element) => {
      return element.isTypeOnly;
    })
    .map((element) => {
      return element.name.text;
    });
  const entry: ImportEntry = {
    specifier: specifierOf(declaration),
    isType: clause?.phaseModifier === ts.SyntaxKind.TypeKeyword,
    isBare: clause === undefined,
    attributes: declaration.attributes === undefined ? undefined : textOf(declaration.attributes),
    comment: undefined,
    names: new Map(pairs),
    typeNames: new Set(typed),
  };

  if (clause?.name !== undefined) {
    entry.defaultName = clause.name.text;
  }

  if (bindings !== undefined && ts.isNamespaceImport(bindings)) {
    entry.namespaceName = bindings.name.text;
  }

  return entry;
};

// Every local name an import line binds.
export const localsOf = (entry: ImportEntry): string[] => {
  const single = [entry.defaultName, entry.namespaceName]
    .filter((name) => {
      return name !== undefined;
    });

  const locals = [...single, ...entry.names.keys()];

  return locals;
};

// One local name must mean one thing across the base and every option module.
const claim = (owners: Map<string, string>, entry: ImportEntry, local: string): void => {
  const exported = entry.names.get(local) ?? local;
  const source = `${entry.specifier}#${exported}`;
  const owner = owners.get(local);

  if (owner !== undefined && owner !== source) {
    throw new Error(`"${local}" is imported from ${owner} and from ${source}; one name must have one source.`);
  }

  owners.set(local, source);
};

// A parameter module's exports are taken by name, so each one can be found and filled.
const bind = (bindings: Map<string, Binding>, entry: ImportEntry): void => {
  const isWhole = entry.defaultName !== undefined || entry.namespaceName !== undefined || entry.isBare;

  if (isWhole) {
    throw new Error(`${entry.specifier} is a parameter module; import its exports by name.`);
  }

  for (const [local, exported] of entry.names) {
    bindings.set(local, {
      specifier: entry.specifier,
      exported,
    });
  }
};

// The entries of a module's imports; an option's side-effect import brings the comment above it.
const entriesOf = (file: ts.SourceFile, isOption: boolean): ImportEntry[] => {
  return file.statements
    .filter(ts.isImportDeclaration)
    .map((declaration) => {
      const entry = entryOf(declaration);
      const ranges = ts.getLeadingCommentRanges(file.text, declaration.getFullStart());
      const above = ranges?.at(0);

      if (isOption && entry.isBare && above !== undefined) {
        const start = declaration.getStart();

        entry.comment = file.text
          .slice(above.pos, start)
          .trimEnd();
      }

      return entry;
    });
};

const isDirective = (statement: ts.Statement): boolean => {
  return ts.isExpressionStatement(statement) && ts.isStringLiteral(statement.expression);
};

// The base around its imports: what it opens with, and everything after the last import.
const partsOf = (base: string, file: ts.SourceFile): Parts => {
  const imports = file.statements.filter(ts.isImportDeclaration);
  const starts = imports
    .map((declaration) => {
      return declaration.getStart();
    });
  const ends = imports
    .map((declaration) => {
      return declaration.getEnd();
    });
  const end = Math.max(0, ...ends);
  const start = Math.min(end, ...starts);
  const block = base.slice(start, end);
  const between = imports
    .map(textOf)
    .reduce((text, written) => {
      return text.replace(written, '');
    }, block);
  const early = file.statements
    .find((statement) => {
      return statement.getStart() < start && !isDirective(statement);
    });

  if (between.trim() !== '' || early !== undefined) {
    throw new Error('Only comments and directives may come before a base\'s imports, and nothing between them.');
  }

  const parts: Parts = {
    header: base.slice(0, start),
    body: base
      .slice(end)
      .trimStart(),
  };

  return parts;
};

const parsedOf = (texts: Readonly<Record<string, string>>): Map<string, ts.SourceFile> => {
  const parsed = Object.entries(texts)
    .map(([specifier, source]) => {
      const pair: [string, ts.SourceFile] = [specifier, parse(source)];

      return pair;
    });

  return new Map(parsed);
};

// Each import of each option module, as the specifiers of the module it is in and the one it names.
const edgesOf = (modules: ReadonlyMap<string, ts.SourceFile>): Edge[] => {
  const entries = [...modules];

  return entries
    .flatMap(([from, file]) => {
      return file.statements
        .filter(ts.isImportDeclaration)
        .map((declaration) => {
          const to = specifierOf(declaration);
          const edge: Edge = [from, to];

          return edge;
        });
    });
};

// The shortest chain of imports that opens with one import and returns to the module it is in. Each specifier is
// reached once, and a map walks the entries it gains, so the walk ends with nothing new to reach.
const ringFrom = ([start, next]: Edge, edges: readonly Edge[]): string[] | undefined => {
  const opened = [start, next];
  const trails = new Map([[next, opened]]);

  for (const [at, trail] of trails) {
    for (const [from, to] of edges) {
      if (from === at && !trails.has(to)) {
        trails.set(to, [...trail, to]);
      }
    }
  }

  return trails.get(start);
};

// Option modules that import each other in a ring would be filled into each other without end.
const cycleCheck = (modules: ReadonlyMap<string, ts.SourceFile>): void => {
  const edges = edgesOf(modules);
  const ring = edges
    .map((edge) => {
      return ringFrom(edge, edges);
    })
    .find((trail) => {
      return trail !== undefined;
    });

  if (ring !== undefined) {
    throw new Error(`Option modules import each other in a ring, so filling them never ends: ${ring.join(' -> ')}`);
  }
};

// The base without its imports, each option module parsed, and what every import stands for.
export const sourcesOf = (
  base: string,
  options: Readonly<Record<string, string>>,
  given: Readonly<Record<string, string>>,
  { plainData, pureCalls }: Trust,
): Sources => {
  const elsewhere = Object.keys(options)
    .find((specifier) => {
      return !BESIDE_BASE.test(specifier);
    });

  if (elsewhere !== undefined) {
    throw new Error(`An option module must sit in the base's own directory, imported as ./<name>: ${elsewhere}`);
  }

  const baseFile = parse(base);
  const modules = parsedOf(options);
  const held = parsedOf(given);
  const both = [...held.keys()]
    .find((specifier) => {
      return modules.has(specifier);
    });

  if (both !== undefined) {
    throw new Error(`${both} is given both as a parameter module and as a module held for proof.`);
  }

  cycleCheck(modules);

  const bindings = new Map<string, Binding>();
  const imports: ImportEntry[] = [];
  const owners = new Map<string, string>();
  // A base may import a parameter module bare, for the side-effect imports its option brings: it binds nothing.
  const named = entriesOf(baseFile, false)
    .filter((entry) => {
      return !entry.isBare || !modules.has(entry.specifier);
    });
  const moved = [...modules.values()]
    .flatMap((file) => {
      return entriesOf(file, true);
    });

  const entries = [...named, ...moved];

  for (const entry of entries) {
    for (const local of localsOf(entry)) {
      claim(owners, entry, local);
    }

    if (modules.has(entry.specifier)) {
      bind(bindings, entry);
    }
    else {
      imports.push(entry);
    }
  }

  const { header, body } = partsOf(base, baseFile);
  const sources: Sources = {
    header,
    body,
    modules,
    held,
    plainData,
    pureCalls,
    bindings,
    imports,
    spliced: new Map(),
    landed: new Set(),
  };

  return sources;
};

// The export a binding names, or a refusal that says which option module lacks it.
export const resolved = (sources: Sources, local: string): Exported => {
  const unbound: Binding = {
    specifier: 'no parameter module',
    exported: local,
  };
  const { specifier, exported } = sources.bindings.get(local) ?? unbound;
  const module = sources.modules.get(specifier);
  const found = module === undefined ? undefined : exportOf(module, exported);

  if (found === undefined) {
    throw new Error(`"${local}" has no export in its option module (${specifier}).`);
  }

  return found;
};
