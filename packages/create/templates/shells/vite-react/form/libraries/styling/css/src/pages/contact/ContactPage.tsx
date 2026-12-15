import { useTranslation } from 'react-i18next';

import { Button, TextInput } from '@ui';

import { useContactForm } from './use-contact-form/useContactForm';

import type { FC } from 'react';

import './ContactPage.css';

export const ContactPage: FC = () => {
  const { t } = useTranslation();
  const {
    fields,
    sent,
    failed,
    submitting,
    canSubmit,
    onSubmit,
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
            <form noValidate onSubmit={onSubmit}>
              <TextInput {...fields.email} />
              <TextInput {...fields.message} />
              <Button type="submit" disabled={!canSubmit || submitting}>{t('contactSend')}</Button>
              {failed ? <p className="failed" role="alert">{t('contactSendFailed')}</p> : null}
            </form>
          )}
    </main>
  );
};
