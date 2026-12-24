import { useDispatch, useSelector } from 'react-redux';

import { configureStore, createSlice } from '@reduxjs/toolkit';

import { baseApi } from '@apis/base/baseApi';

export interface Counter {
  count: number;
  add: () => void;
}

export type AppStore = ReturnType<typeof makeStore>;

export type RootState = ReturnType<AppStore['getState']>;

const counterSlice = createSlice({
  name: 'counter',
  initialState: { count: 0 },
  reducers: {
    add: (state) => {
      state.count += 1;
    },
  },
});

// The middleware gives an endpoint its cache and invalidation; the reducer alone leaves the hooks inert.
export const makeStore = () => {
  return configureStore({
    reducer: {
      counter: counterSlice.reducer,
      [baseApi.reducerPath]: baseApi.reducer,
    },
    middleware: (getDefaultMiddleware) => {
      return getDefaultMiddleware().concat(baseApi.middleware);
    },
  });
};

export const useCounter = (): Counter => {
  const count = useSelector((state: RootState) => {
    return state.counter.count;
  });
  const dispatch = useDispatch();

  const counter = {
    count,
    add: () => {
      dispatch(counterSlice.actions.add());
    },
  };

  return counter;
};
