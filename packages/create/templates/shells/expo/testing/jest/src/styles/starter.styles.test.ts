import { act, renderHook } from '@testing-library/react-native';
import i18next from 'i18next';

import { languages } from '@/i18n/config';

import { stylesFor, useStarterStyles } from './starter.styles';

describe('stylesFor', () => {
  it('answers the dark tokens for a dark scheme', () => {
    const { colors } = stylesFor('dark', 'ltr');

    expect(colors.background).toBe('#1f2128');
    expect(colors.primary).toBe('#e8a05c');
  });

  it('answers the light tokens otherwise', () => {
    const light = stylesFor('light', 'ltr').colors.background;
    const unset = stylesFor(null, 'ltr').colors.background;

    expect(light).toBe('#faf9f7');
    expect(unset).toBe('#faf9f7');
  });

  // A fixed height would clip a label grown with the system text size.
  it('gives an action a floor for its height, not a height', () => {
    const { layout } = stylesFor('light', 'ltr');

    expect(layout.action.minHeight).toBe(38);
    expect(layout.action).not.toHaveProperty('height');
  });

  it('starts the header on the screen\'s own inset', () => {
    const { headerStart, page } = stylesFor('light', 'ltr').layout;

    expect(headerStart.marginStart).toBe(page.paddingHorizontal);
    expect(headerStart.flexShrink).toBe(1);
  });

  // The header's trailing control would otherwise sit flush against the edge.
  it('insets the header\'s trailing control, at its own width', () => {
    const { headerEnd } = stylesFor('light', 'ltr').layout;

    expect(headerEnd.paddingEnd).toBe(8);
    expect(headerEnd.flexBasis).toBe('auto');
  });
});

describe('the direction of a paragraph', () => {
  afterEach(async () => {
    await act(async () => {
      await i18next.changeLanguage('en');
    });
  });

  it('is the language\'s where it reads right to left, whatever its first letter', () => {
    const { text } = stylesFor('light', 'rtl');

    expect(text.lede.writingDirection).toBe('rtl');
    expect(text.pageTitle.writingDirection).toBe('rtl');
  });

  it('is its own in a key and a value, which may be code', () => {
    const { text } = stylesFor('light', 'rtl');

    expect(text.key).not.toHaveProperty('writingDirection');
    expect(text.value).not.toHaveProperty('writingDirection');
  });

  it('is left alone where the language reads left to right', () => {
    const { text } = stylesFor('light', 'ltr');

    expect(text.lede).not.toHaveProperty('writingDirection');
  });

  it('follows the language chosen', async () => {
    const { result } = await renderHook(useStarterStyles);

    for (const { id, dir } of languages) {
      await act(async () => {
        await i18next.changeLanguage(id);
      });

      const { text } = stylesFor('light', dir);
      expect(result.current.text).toBe(text);
    }
  });
});
