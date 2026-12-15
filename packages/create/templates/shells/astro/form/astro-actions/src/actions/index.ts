import { defineAction } from 'astro:actions';

import { sendContact } from './send-contact/sendContact';

export const server = {
  contact: defineAction({
    accept: 'form',
    handler: sendContact,
  }),
};
