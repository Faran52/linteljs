import { dataAnswer } from '../libraries/data/dataAnswer';
import { formAnswer } from '../libraries/form/formAnswer';
import { nodeVersionAnswer } from '../recorded/node-version/nodeVersionAnswer';
import { DEFAULT_ANSWERS } from '../registry';

import { onlyFor, refusedValue } from './recordUtils';

describe('refusedValue', () => {
  it('names the value the answers so far refuse, and nothing where it fits', () => {
    const refused = refusedValue(dataAnswer, 'rtk-query', {
      ...DEFAULT_ANSWERS,
      store: 'zustand',
    });
    expect(refused).toBe('rtk-query');
    const fitting = refusedValue(dataAnswer, 'rtk-query', {
      ...DEFAULT_ANSWERS,
      store: 'redux-toolkit',
    });
    expect(fitting).toBeUndefined();
  });

  it('refuses nothing that carries no predicate or is not a string', () => {
    const unbound = refusedValue(formAnswer, 'react-hook-form', DEFAULT_ANSWERS);
    expect(unbound).toBeUndefined();
    const listed = refusedValue(dataAnswer, ['rtk-query'], DEFAULT_ANSWERS);
    expect(listed).toBeUndefined();
  });
});

describe('onlyFor', () => {
  it('answers the predicate the chosen value carries, which reads the answers', () => {
    const only = onlyFor(dataAnswer, 'rtk-query');

    const withRedux = only?.({
      ...DEFAULT_ANSWERS,
      store: 'redux-toolkit',
    });

    expect(withRedux).toBe(true);

    const withZustand = only?.({
      ...DEFAULT_ANSWERS,
      store: 'zustand',
    });

    expect(withZustand).toBe(false);
  });

  it('answers undefined where there is no predicate to answer with', () => {
    const only = onlyFor(formAnswer, 'tanstack-form');
    expect(only).toBeUndefined();
    const formAnswerOnly = onlyFor(formAnswer, 'formik');
    expect(formAnswerOnly).toBeUndefined();
    const nodeVersionAnswerOnly = onlyFor(nodeVersionAnswer, '26.1.0');
    expect(nodeVersionAnswerOnly).toBeUndefined();
  });
});
