import { provideTanStackQuery, QueryClient } from '@tanstack/angular-query';

import type { EnvironmentProviders } from '@angular/core';

export const dataProvider = (): EnvironmentProviders => {
  const client = new QueryClient();

  return provideTanStackQuery(client);
};
