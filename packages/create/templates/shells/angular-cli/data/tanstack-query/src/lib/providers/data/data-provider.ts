import { provideTanStackQuery, QueryClient } from '@tanstack/angular-query';

import type { EnvironmentProviders } from '@angular/core';

export const dataProvider = (): EnvironmentProviders => {
  return provideTanStackQuery(() => {
    return new QueryClient();
  });
};
