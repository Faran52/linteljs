import { Text } from 'react-native';

import { environmentManager, useQuery } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react-native';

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

  return <Text>{data}</Text>;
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

  it('renders what sits under it', async () => {
    await render(
      <DataProvider>
        <Text>under the data layer</Text>
      </DataProvider>,
    );

    const element = screen.getByText('under the data layer');
    expect(element).toBeTruthy();
  });

  it('gives each server render its own cache', async () => {
    environmentManager.setIsServer(() => {
      return true;
    });

    const { unmount } = await render(pageFor('Ada'));
    await unmount();
    await render(pageFor('Grace'));

    const element = screen.getByText('Grace');
    expect(element).toBeTruthy();
  });

  it('keeps one cache in the app', async () => {
    const { unmount } = await render(pageFor('Ada'));
    await unmount();
    await render(pageFor('Grace'));

    const element = screen.getByText('Ada');
    expect(element).toBeTruthy();
  });
});
