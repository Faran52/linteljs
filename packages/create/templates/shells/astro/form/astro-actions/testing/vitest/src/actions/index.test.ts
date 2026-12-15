// @vitest-environment node
import { createContext } from 'astro/middleware';

import { server } from './index';

import type { ContactState } from './send-contact/sendContact';
import type { SafeResult } from 'astro:actions';

const answerOf = async (formData: FormData): Promise<SafeResult<FormData, ContactState>> => {
  return await createContext({
    request: new Request('http://localhost/contact'),
    defaultLocale: 'en',
    locals: {},
  })
    .callAction(server.contact, formData);
};

describe('server', () => {
  it('answers a posted form', async () => {
    const formData = new FormData();

    formData.set('email', 'not-an-address');
    formData.set('message', 'Ten characters, at least.');

    const result = await answerOf(formData);

    expect(result).toStrictEqual({
      data: {
        stage: 'refused',
        values: {
          email: 'not-an-address',
          message: 'Ten characters, at least.',
        },
      },
      error: undefined,
    });
  });
});
