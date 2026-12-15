import {
  Component,
  computed,
  signal,
} from '@angular/core';
import {
  FormControl,
  FormGroup,
  ReactiveFormsModule,
} from '@angular/forms';

import {
  type ContactValues,
  errorText,
  validateContact,
} from '@services/contact-form/contact-form-service';
import { useSubmitContact } from '@apis/contact/contact-api';
import { t } from '@i18n/i18n';

import { Button } from '@ui/button/button';
import { TextInput } from '@ui/text-input/text-input';

import { styles } from './contact.styles';

type Outcome = 'open' | 'failed' | 'sent';

@Component({
  imports: [
    ReactiveFormsModule,
    Button,
    TextInput,
  ],
  selector: 'app-contact',
  templateUrl: './contact.html',
})
export class Contact {
  protected readonly t = t;

  protected readonly form = new FormGroup({
    email: new FormControl('', { nonNullable: true }),
    message: new FormControl('', { nonNullable: true }),
  });

  private readonly outcome = signal<Outcome>('open');

  protected readonly sent = computed(() => {
    return this.outcome() === 'sent';
  });

  protected readonly sending = signal(false);

  // The last answer stands until the next one, so a retry under way clears it here.
  protected readonly failed = computed(() => {
    return this.outcome() === 'failed' && !this.sending();
  });

  private readonly attempted = signal(false);

  private readonly submit = useSubmitContact();

  protected readonly styles = styles;

  // Shown once a field is left: the form holds the values and what was touched, the rules stay shared.
  protected errorOf(name: keyof ContactValues): string | undefined {
    if (!this.form.controls[name].touched) {
      return undefined;
    }

    const found = validateContact(this.form.getRawValue());

    return errorText(found[name], t);
  }

  protected set(name: keyof ContactValues, value: string): void {
    this.form.controls[name].setValue(value);
  }

  // Open until a send is tried, then held until the form passes, as on every other target.
  protected canSend(): boolean {
    if (!this.attempted()) {
      return true;
    }

    const found = validateContact(this.form.getRawValue());

    return Object.keys(found).length === 0;
  }

  protected blur(name: keyof ContactValues): void {
    this.form.controls[name].markAsTouched();
  }

  protected async send(): Promise<void> {
    this.attempted.set(true);
    this.form.markAllAsTouched();

    const values = this.form.getRawValue();
    const found = validateContact(values);

    if (Object.keys(found).length > 0) {
      return;
    }

    this.sending.set(true);

    try {
      await this.submit(values);
      this.outcome.set('sent');
    }
    catch {
      this.outcome.set('failed');
    }

    this.sending.set(false);
  }
}
