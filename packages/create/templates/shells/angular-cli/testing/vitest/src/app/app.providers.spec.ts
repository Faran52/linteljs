import { EnvironmentInjector } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { appProviders } from './app.providers';

describe('appProviders', () => {
  it('configures an injector', () => {
    TestBed.configureTestingModule({ providers: appProviders });

    const injector = TestBed.inject(EnvironmentInjector);
    expect(injector).toBeInstanceOf(EnvironmentInjector);
  });
});
