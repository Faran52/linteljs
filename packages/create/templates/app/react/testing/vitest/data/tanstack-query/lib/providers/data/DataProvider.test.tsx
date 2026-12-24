import { renderToString } from 'react-dom/server';

import { environmentManager, useQuery } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';

import { DataProvider } from './DataProvider';

import type { FC } from 'react';

interface VisitorProps {
  readonly name: string;
}

const Visitor: FC<VisitorProps> = ({ name }) => {
  const { data } = useQuery({
    queryKey: ['visitor'],
    queryFn: () => {
      return 'nobody';
    },
    initialData: name,
    staleTime: Infinity,
  });

  return <p>{data}</p>;
};

const pageFor = (name: string) => {
  return <DataProvider><Visitor name={name} /></DataProvider>;
};

describe('DataProvider', () => {
  afterEach(() => {
    environmentManager.setIsServer(() => {
      return false;
    });
  });

  it('renders what sits under it', () => {
    render(
      <DataProvider>
        <p>under the data layer</p>
      </DataProvider>,
    );

    const element = screen.getByText('under the data layer');
    expect(element).toBeTruthy();
  });

  it('gives each server render its own cache', () => {
    environmentManager.setIsServer(() => {
      return true;
    });

    const first = renderToString(pageFor('Ada'));
    const second = renderToString(pageFor('Grace'));
    expect(first).toContain('Ada');
    expect(second).toContain('Grace');
  });

  it('keeps one cache in the browser', () => {
    const { unmount } = render(pageFor('Ada'));
    unmount();
    render(pageFor('Grace'));

    const element = screen.getByText('Ada');
    expect(element).toBeTruthy();
  });
});
