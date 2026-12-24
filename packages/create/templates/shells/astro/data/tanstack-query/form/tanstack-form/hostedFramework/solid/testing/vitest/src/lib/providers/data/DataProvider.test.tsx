import { render, screen } from '@solidjs/testing-library';

import {
  environmentManager,
  type QueryClient,
  useQueryClient,
} from '@tanstack/solid-query';

import { DataProvider } from './DataProvider';

const clientInside = (): QueryClient | undefined => {
  let client: QueryClient | undefined;

  const Probe = () => {
    client = useQueryClient();

    return null;
  };

  render(() => {
    return <DataProvider><Probe /></DataProvider>;
  });

  return client;
};

describe('DataProvider', () => {
  afterEach(() => {
    environmentManager.setIsServer(() => {
      return false;
    });
  });

  it('renders what sits under it', () => {
    render(() => {
      return (
        <DataProvider>
          <p>under the data layer</p>
        </DataProvider>
      );
    });

    const element = screen.getByText('under the data layer');
    expect(element).toBeTruthy();
  });

  it('gives each server render its own cache', () => {
    environmentManager.setIsServer(() => {
      return true;
    });

    const first = clientInside();
    const second = clientInside();
    expect(first).toBeDefined();
    expect(second).toBeDefined();
    expect(second).not.toBe(first);
  });

  it('keeps one cache in the browser', () => {
    const first = clientInside();
    const second = clientInside();
    expect(first).toBeDefined();
    expect(second).toBe(first);
  });
});
