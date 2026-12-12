import { Text } from 'react-native';

import { render, screen } from '@testing-library/react-native';

import { AppProviders } from './AppProviders';

describe('AppProviders', () => {
  it('renders what sits under it', async () => {
    await render(
      <AppProviders>
        <Text>under the providers</Text>
      </AppProviders>,
    );

    const element = screen.getByText('under the providers');
    expect(element).toBeTruthy();
  });
});
