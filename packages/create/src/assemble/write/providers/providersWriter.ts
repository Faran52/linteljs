import { isString } from 'es-toolkit';

import { quote } from '../../utils/quoteUtils';
import {
  isShare,
  type Share,
  type ShareValue,
  stringsOf,
} from '../../utils/shareUtils';

import {
  CLIENT_DIRECTIVE,
  REACT,
  SOLID,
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

// The share's providers nested by order, outermost first, around the app; with none it renders its children.
export const providersWriter = (share: Share): string => {
  const providers = providersOf(share);
  const flavor = share['framework'] === 'solid' ? SOLID : REACT;
  const underNext = stringsOf(share, 'dependencies')
    .includes('next');
  const directive = underNext ? CLIENT_DIRECTIVE : [];
  const imports = providers
    .toSorted((left, right) => {
      return left.from.localeCompare(right.from);
    })
    .map(({ from, name }) => {
      return `import { ${name} } from ${quote(from)};`;
    });
  const importBlock = imports.length === 0 ? [] : [...imports, ''];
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
