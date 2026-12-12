import { TestBed } from '@angular/core/testing';

import { QueryClient } from '@tanstack/angular-query';

import { dataProvider } from './data-provider';

describe('dataProvider', () => {
  it('provides the QueryClient the query services inject', () => {
    TestBed.configureTestingModule({ providers: [dataProvider()] });

    const client = TestBed.inject(QueryClient);

    expect(client).toBeInstanceOf(QueryClient);
  });
});
