import {
  describe,
  expect,
  it,
} from 'vitest';

import { providersPathOf, providersWriter } from './providersWriter';

const DATA = {
  from: '@lib/providers/data/DataProvider',
  name: 'DataProvider',
  order: 300,
};

const STORE = {
  from: '@lib/providers/store/StoreProvider',
  name: 'StoreProvider',
  order: 200,
};

const VUE_DATA = {
  from: '@lib/providers/data/dataProvider',
  name: 'dataProvider',
  order: 300,
};

const VUE_STORE = {
  from: '@lib/providers/store/storeProvider',
  name: 'storeProvider',
  order: 200,
};

const PROVIDE_DATA = {
  from: '@lib/providers/data/data-provider',
  name: 'provideData',
  order: 300,
};

const PROVIDE_STORE = {
  from: '@lib/providers/store/store-provider',
  name: 'provideStore',
  order: 200,
};

const REACT_HEAD = [
  "import type { FC, ReactNode } from 'react';",
  '',
  'export interface AppProvidersProps {',
  '  readonly children: ReactNode;',
  '}',
  '',
  'export const AppProviders: FC<AppProvidersProps> = ({ children }) => {',
];

describe('providersWriter', () => {
  it('renders the children alone with no providers', () => {
    const text = providersWriter({ providers: [] });
    const expected = [
      ...REACT_HEAD,
      '  return children;',
      '};',
      '',
    ].join('\n');

    expect(text).toBe(expected);
  });

  it('wraps the children in the one provider', () => {
    const text = providersWriter({ providers: [DATA] });
    const expected = [
      "import { DataProvider } from '@lib/providers/data/DataProvider';",
      '',
      ...REACT_HEAD,
      '  return <DataProvider>{children}</DataProvider>;',
      '};',
      '',
    ].join('\n');

    expect(text).toBe(expected);
  });

  it('nests the providers by order, outermost first, and imports them by specifier', () => {
    const text = providersWriter({ providers: [
      DATA,
      STORE,
      {
        from: '@lib/providers/a/AProvider',
        name: 'AProvider',
        order: 400,
      },
    ] });
    const expected = [
      "import { AProvider } from '@lib/providers/a/AProvider';",
      "import { DataProvider } from '@lib/providers/data/DataProvider';",
      "import { StoreProvider } from '@lib/providers/store/StoreProvider';",
      '',
      ...REACT_HEAD,
      '  return (',
      '    <StoreProvider>',
      '      <DataProvider>',
      '        <AProvider>{children}</AProvider>',
      '      </DataProvider>',
      '    </StoreProvider>',
      '  );',
      '};',
      '',
    ].join('\n');

    expect(text).toBe(expected);
  });

  it('opens with the client directive under next', () => {
    const text = providersWriter({
      providers: [],
      dependencies: ['next', 'react'],
    });
    const [first, second] = text.split('\n');

    expect([first, second]).toEqual(["'use client';", '']);
  });

  it('writes solid components for a solid tree', () => {
    const empty = providersWriter({
      providers: [],
      framework: 'solid',
    });
    const wrapped = providersWriter({
      providers: [DATA, STORE],
      framework: 'solid',
    });
    const head = [
      "import type { JSX } from '@solidjs/web';",
      '',
      'export interface AppProvidersProps {',
      '  readonly children: JSX.Element;',
      '}',
      '',
      'export const AppProviders = (props: AppProvidersProps): JSX.Element => {',
    ];
    const expectedEmpty = [
      ...head,
      '  return <>{props.children}</>;',
      '};',
      '',
    ].join('\n');
    const expectedWrapped = [
      "import { DataProvider } from '@lib/providers/data/DataProvider';",
      "import { StoreProvider } from '@lib/providers/store/StoreProvider';",
      '',
      ...head,
      '  return (',
      '    <StoreProvider>',
      '      <DataProvider>{props.children}</DataProvider>',
      '    </StoreProvider>',
      '  );',
      '};',
      '',
    ].join('\n');

    expect(empty).toBe(expectedEmpty);
    expect(wrapped).toBe(expectedWrapped);
  });

  it('fails two providers at one order, naming both', () => {
    const tied = {
      ...DATA,
      order: STORE.order,
    };

    expect(() => {
      return providersWriter({ providers: [STORE, tied] });
    }).toThrow('providers StoreProvider and DataProvider share order 200');
  });

  it.each([
    [
      'an import',
      {
        name: 'DataProvider',
        order: 300,
      },
    ],
    [
      'a name',
      {
        from: '@lib/providers/data/DataProvider',
        order: 300,
      },
    ],
    [
      'an integer order',
      {
        ...DATA,
        order: 1.5,
      },
    ],
    ['any key', 'DataProvider'],
  ])('fails a provider without %s', (_, provider) => {
    expect(() => {
      return providersWriter({ providers: [provider] });
    }).toThrow(`provider ${JSON.stringify(provider)} needs a from, a name and an integer order`);
  });

  it('fails providers that are not a list', () => {
    expect(() => {
      return providersWriter({ providers: 'DataProvider' });
    }).toThrow('share key providers must be a list');
  });

  it('installs nothing on a vue app with no providers', () => {
    const text = providersWriter({
      framework: 'vue',
      providers: [],
    });
    const expected = [
      "import type { App } from 'vue';",
      '',
      'export type InstallProviders = (app: App) => void;',
      '',
      'export const installProviders: InstallProviders = () => {',
      '  // Nothing to install.',
      '};',
      '',
    ].join('\n');

    expect(text).toBe(expected);
  });

  it('installs the vue providers on the app by order, outermost first', () => {
    const text = providersWriter({
      framework: 'vue',
      providers: [VUE_DATA, VUE_STORE],
    });
    const expected = [
      "import { dataProvider } from '@lib/providers/data/dataProvider';",
      "import { storeProvider } from '@lib/providers/store/storeProvider';",
      '',
      "import type { App } from 'vue';",
      '',
      'export type InstallProviders = (app: App) => void;',
      '',
      'export const installProviders: InstallProviders = (app) => {',
      '  storeProvider(app);',
      '  dataProvider(app);',
      '};',
      '',
    ].join('\n');

    expect(text).toBe(expected);
  });

  it('writes an empty angular providers list with no providers', () => {
    const text = providersWriter({
      framework: 'angular',
      providers: [],
    });
    const expected = [
      "import type { EnvironmentProviders, Provider } from '@angular/core';",
      '',
      'export const appProviders: (EnvironmentProviders | Provider)[] = [];',
      '',
    ].join('\n');

    expect(text).toBe(expected);
  });

  it('lists the angular providers as calls by order', () => {
    const text = providersWriter({
      framework: 'angular',
      providers: [PROVIDE_DATA, PROVIDE_STORE],
    });
    const expected = [
      "import { provideData } from '@lib/providers/data/data-provider';",
      "import { provideStore } from '@lib/providers/store/store-provider';",
      '',
      "import type { EnvironmentProviders, Provider } from '@angular/core';",
      '',
      'export const appProviders: (EnvironmentProviders | Provider)[] = [',
      '  provideStore(),',
      '  provideData(),',
      '];',
      '',
    ].join('\n');

    expect(text).toBe(expected);
  });
});

describe('providersPathOf', () => {
  it('places the providers by framework', () => {
    const vue = providersPathOf({ framework: 'vue' });
    const angular = providersPathOf({ framework: 'angular' });
    const solid = providersPathOf({ framework: 'solid' });
    const react = providersPathOf({});

    expect(vue).toBe('src/lib/providers/installProviders.ts');
    expect(angular).toBe('src/app/app.providers.ts');
    expect(solid).toBe('src/lib/providers/AppProviders.tsx');
    expect(react).toBe('src/lib/providers/AppProviders.tsx');
  });
});
