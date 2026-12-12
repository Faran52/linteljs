import type { EnvironmentProviders } from '@angular/core';

import { provideTanStackQuery, QueryClient } from '@tanstack/angular-query';

export const dataProvider = (): EnvironmentProviders => {
  return provideTanStackQuery(new QueryClient());
};
