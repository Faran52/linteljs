import { renderToString } from 'react-dom/server';

import { render, screen } from '@testing-library/react';

import { useCounter } from '@lib/store/counter/counterStore';

import { StoreProvider } from './StoreProvider';

import type { FC } from 'react';

interface VisitorProps {
  readonly visited: (add: () => void) => void;
}

const Visitor: FC<VisitorProps> = ({ visited }) => {
  const { count, add } = useCounter();
  visited(add);

  return <p>{`count ${String(count)}`}</p>;
};

const pageFor = (visited: VisitorProps['visited']) => {
  return <StoreProvider><Visitor visited={visited} /></StoreProvider>;
};

describe('StoreProvider', () => {
  it('renders what sits under it', () => {
    render(
      <StoreProvider>
        <p>under the store</p>
      </StoreProvider>,
    );

    const element = screen.getByText('under the store');
    expect(element).toBeTruthy();
  });

  it('keeps what one server render stores from the next render', () => {
    const adding = pageFor((add) => {
      add();
    });
    const reading = pageFor(vi.fn());

    renderToString(adding);
    render(reading);

    const element = screen.getByText('count 0');
    expect(element).toBeTruthy();
  });
});
