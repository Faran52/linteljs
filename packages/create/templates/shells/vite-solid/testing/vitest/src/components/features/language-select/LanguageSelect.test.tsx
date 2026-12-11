import { createSignal, flush } from 'solid-js';
import {
  fireEvent,
  render,
  screen,
} from '@solidjs/testing-library';

import { languages, languageStorageKey } from '@i18n/config';
import { applyLanguage } from '@i18n/i18n';

import { LanguageSelect } from './LanguageSelect';

const last = languages.at(-1)?.id ?? 'en';

describe('LanguageSelect', () => {
  afterEach(() => {
    localStorage.clear();
    applyLanguage('en');
  });

  it('offers every language, each named in itself', () => {
    render(() => {
      return <LanguageSelect />;
    });

    const options = screen.getAllByRole('option');
    const ids = languages
      .map((option) => {
        return option.id;
      });
    const values = options
      .map((option) => {
        return option.getAttribute('value');
      });
    const names = options
      .map((option) => {
        return option.textContent;
      });
    const labels = languages
      .map((option) => {
        return option.label;
      });
    const tags = options
      .map((option) => {
        return option.getAttribute('lang');
      });

    expect(values).toEqual(ids);
    expect(names).toEqual(labels);
    expect(tags).toEqual(ids);
  });

  it('shows the language applied, and stores a choice', () => {
    render(() => {
      return <LanguageSelect />;
    });

    const select = screen.getByRole<HTMLSelectElement>('combobox', { name: 'Language' });

    expect(select.value).toBe('en');

    fireEvent.change(select, { target: { value: last } });

    expect(select.value).toBe(last);
    const item = localStorage.getItem(languageStorageKey);
    expect(item).toBe(last);
  });

  it('shows a language applied before it renders', () => {
    applyLanguage(last);

    render(() => {
      return <LanguageSelect />;
    });

    const select = screen.getByRole<HTMLSelectElement>('combobox');

    expect(select.value).toBe(last);
  });

  it('takes the style its header gives it', () => {
    const headerStyle = { color: 'red' };

    render(() => {
      return <LanguageSelect class="tab" style={headerStyle} />;
    });

    const select = screen.getByRole('combobox');

    const attribute = select.getAttribute('class');
    expect(attribute).toBe('tab');
    expect(select.style.color).toBe('red');
  });

  it('keeps the language shown when its header restyles it', () => {
    const [headerClass, setHeaderClass] = createSignal('tab');

    render(() => {
      return <LanguageSelect class={headerClass()} />;
    });

    const select = screen.getByRole<HTMLSelectElement>('combobox');

    setHeaderClass('tab active');
    flush();

    const attribute = select.getAttribute('class');
    expect(attribute).toBe('tab active');
    expect(select.value).toBe('en');
  });
});
