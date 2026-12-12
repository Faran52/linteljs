import { isString } from 'es-toolkit';

import { quote } from '../../utils/quoteUtils';
import {
  isShare,
  type Share,
  type ShareValue,
  stringsOf,
} from '../../utils/shareUtils';

import {
  ANGULAR_PATH,
  CLIENT_DIRECTIVE,
  JSX_PATH,
  REACT,
  SOLID,
  VUE_PATH,
} from './constants';

interface Provider {
  from: string;
  name: string;
  order: number;
}

const providerOf = (value: ShareValue): Provider => {
  const entry = isShare(value) ? value : {};
  const {
    from,
    name,
    order,
  } = entry;
  const named = isString(from) && isString(name);

  if (!named || typeof order !== 'number' || !Number.isInteger(order)) {
    throw new Error(`provider ${JSON.stringify(value)} needs a from, a name and an integer order`);
  }

  const provider: Provider = {
    from,
    name,
    order,
  };

  return provider;
};

// Two providers at one order would nest in no defined order.
const providersOf = (share: Share): Provider[] => {
  const { providers: value } = share;

  if (!Array.isArray(value)) {
    throw new TypeError('share key providers must be a list');
  }

  const providers = value
    .map(providerOf)
    .toSorted((left, right) => {
      return left.order - right.order;
    });

  providers
    .forEach((provider, index) => {
      const previous = providers[index - 1];

      if (previous?.order === provider.order) {
        throw new Error(`providers ${previous.name} and ${provider.name} share order ${String(provider.order)}`);
      }
    });

  return providers;
};

const indent = (depth: number): string => {
  return ' '.repeat(depth * 2);
};

const bodyOf = (names: readonly string[], children: string, empty: string): string[] => {
  const outer = names.slice(0, -1);
  const inner = names.at(-1);

  if (inner === undefined) {
    const passThrough = [`  return ${empty};`];

    return passThrough;
  }

  const innermost = `<${inner}>${children}</${inner}>`;

  if (outer.length === 0) {
    const single = [`  return ${innermost};`];

    return single;
  }

  const opening = outer
    .map((name, depth) => {
      return `${indent(depth + 2)}<${name}>`;
    });
  const closing = outer
    .map((name, depth) => {
      return `${indent(depth + 2)}</${name}>`;
    })
    .toReversed();
  const nested = [
    '  return (',
    ...opening,
    `${indent(outer.length + 2)}${innermost}`,
    ...closing,
    '  );',
  ];

  return nested;
};

const importsOf = (providers: readonly Provider[]): string[] => {
  const imports = providers
    .toSorted((left, right) => {
      return left.from.localeCompare(right.from);
    })
    .map(({ from, name }) => {
      return `import { ${name} } from ${quote(from)};`;
    });

  const block = imports.length === 0 ? [] : [...imports, ''];

  return block;
};

// Vue installs each provider as a plugin on the app, outermost first.
const vueText = (providers: readonly Provider[]): string => {
  const calls = providers
    .map(({ name }) => {
      return `  ${name}(app);`;
    });
  const body = calls.length === 0
    ? ['export const installProviders: InstallProviders = () => {', '  // Nothing to install.']
    : ['export const installProviders: InstallProviders = (app) => {', ...calls];
  const lines = [
    ...importsOf(providers),
    "import type { App } from 'vue';",
    '',
    'export type InstallProviders = (app: App) => void;',
    '',
    ...body,
    '};',
    '',
  ];

  return lines.join('\n');
};

const angularText = (providers: readonly Provider[]): string => {
  const entries = providers
    .map(({ name }) => {
      return `  ${name}(),`;
    });
  const declaration = 'export const appProviders: (EnvironmentProviders | Provider)[] =';
  const list = entries.length === 0
    ? [`${declaration} [];`]
    : [
        `${declaration} [`,
        ...entries,
        '];',
      ];
  const lines = [
    ...importsOf(providers),
    "import type { EnvironmentProviders, Provider } from '@angular/core';",
    '',
    ...list,
    '',
  ];

  return lines.join('\n');
};

// Nested by order, outermost first, around the app; with none it renders its children.
const jsxText = (share: Share, providers: readonly Provider[]): string => {
  const flavor = share['framework'] === 'solid' ? SOLID : REACT;
  const underNext = stringsOf(share, 'dependencies')
    .includes('next');
  const directive = underNext ? CLIENT_DIRECTIVE : [];
  const importBlock = importsOf(providers);
  const names = providers
    .map(({ name }) => {
      return name;
    });
  const lines = [
    ...directive,
    ...importBlock,
    flavor.typeImport,
    '',
    'export interface AppProvidersProps {',
    `  readonly children: ${flavor.childrenType};`,
    '}',
    '',
    flavor.signature,
    ...bodyOf(names, flavor.children, flavor.empty),
    '};',
    '',
  ];

  return lines.join('\n');
};

// The share's providers in order, written in the tree's framework: a Vue install function, an Angular providers
// list, else a JSX component nesting them around the app.
export const providersWriter = (share: Share): string => {
  const providers = providersOf(share);
  const { framework } = share;

  if (framework === 'vue') {
    return vueText(providers);
  }

  if (framework === 'angular') {
    return angularText(providers);
  }

  return jsxText(share, providers);
};

export const providersPathOf = (share: Share): string => {
  const { framework } = share;

  if (framework === 'vue') {
    return VUE_PATH;
  }

  return framework === 'angular' ? ANGULAR_PATH : JSX_PATH;
};
