'use client';

import { useTranslations } from 'next-intl';

import { Button, TextInput } from '@ui';

import { useContactForm } from './use-contact-form/useContactForm';

import type { ReactNode } from 'react';

import './page.css';

// A client component: a form is state.
const ContactPage = (): ReactNode => {
  const t = useTranslations();
  const {
    fields,
    sent,
    failed,
    submitting,
    action,
  } = useContactForm((key) => {
    return t(key);
  });

  return (
    <main className="page">
      <h1 className="page-title">{t('contact')}</h1>
      <p className="page-lede">{t('contactLede')}</p>

      {sent
        ? (
            <p className="sent" role="status">{t('contactSent')}</p>
          )
        : (
            <form noValidate action={action}>
              <TextInput {...fields.email} />
              <TextInput {...fields.message} />
              <Button type="submit" disabled={submitting}>{t('contactSend')}</Button>
              {failed ? <p className="failed" role="alert">{t('contactSendFailed')}</p> : null}
            </form>
          )}
    </main>
  );
};

export default ContactPage;
