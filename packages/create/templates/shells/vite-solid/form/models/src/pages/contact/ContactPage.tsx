import { t } from '@i18n/i18n';

import { Button, TextInput } from '@ui';

import { styles } from './ContactPage.styles';
import { createContactForm } from './create-contact-form/createContactForm';

import type { JSX } from '@solidjs/web';

export const ContactPage = (): JSX.Element => {
  const form = createContactForm(t);

  return (
    <main {...styles.page}>
      <h1 {...styles.pageTitle}>{t('contact')}</h1>
      <p {...styles.pageLede}>{t('contactLede')}</p>

      {form.sent()
        ? <p {...styles.sent} role="status">{t('contactSent')}</p>
        : (
            <form novalidate onSubmit={form.onSubmit}>
              <TextInput {...form.fields.email} />
              <TextInput {...form.fields.message} />
              <Button type="submit" disabled={!form.canSubmit()}>{t('contactSend')}</Button>
              {form.failed()
                ? <p {...styles.failed} role="alert">{t('contactSendFailed')}</p>
                : null}
            </form>
          )}
    </main>
  );
};
