import { useTranslation } from 'react-i18next';
import {
  type ColorSchemeName,
  StyleSheet,
  type TextStyle,
  useColorScheme,
} from 'react-native';

import { directionOf } from '@i18n/i18n';

export interface Palette {
  readonly background: string;
  readonly card: string;
  readonly foreground: string;
  readonly muted: string;
  readonly border: string;
  readonly primary: string;
  readonly primaryForeground: string;
  readonly destructive: string;
  readonly input: string;
}

export type Direction = ReturnType<typeof directionOf>;

export type StarterStyles = ReturnType<typeof sheetsFor>;

// The header keeps a fixed height, as iOS's own bars do, and a display glyph is large already: their text stops
// growing here, where body text scales with the system setting.
export const MAX_FONT_SCALE = 1.5;

const PALETTES = {
  light: {
    background: '#faf9f7',
    card: '#fff',
    foreground: '#1c1b19',
    muted: '#63605a',
    border: '#e7e3dd',
    primary: '#a8541c',
    primaryForeground: '#fff',
    destructive: '#b23a32',
    input: '#928f8b',
  },
  dark: {
    background: '#1f2128',
    card: '#262932',
    foreground: '#f0ede7',
    muted: '#aca9a1',
    border: '#32343c',
    primary: '#e8a05c',
    primaryForeground: '#241505',
    destructive: '#db827a',
    input: '#737376',
  },
} satisfies Record<'light' | 'dark', Palette>;

// iOS lays a paragraph out by its first strong letter, so an Arabic one that opens on a Latin name would run left to
// right. A key or a value may be code, which keeps its own direction. Android reads no `writingDirection`.
const PROSE: Record<Direction, TextStyle> = {
  ltr: {},
  rtl: { writingDirection: 'rtl' },
};

// Two sheets: `StyleSheet.create` infers one kind for the whole call, so text and view rules would clash.
const sheetsFor = (colors: Palette, direction: Direction) => {
  const prose = PROSE[direction];
  const layout = StyleSheet.create({
    screen: {
      flex: 1,
      backgroundColor: colors.background,
    },
    // A scroll view's content container, not its style: iOS offsets a padded scroll view's content in RTL.
    page: {
      paddingHorizontal: 24,
      paddingTop: 32,
    },
    hero: {
      alignItems: 'center',
      justifyContent: 'center',
      gap: 12,
    },
    row: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      gap: 16,
      paddingVertical: 8,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: colors.border,
    },
    // Named: the navigator types its style as animated, and an inline literal is checked against that union.
    tabBar: {
      backgroundColor: colors.card,
      borderTopColor: colors.border,
    },
    status: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      padding: 24,
      backgroundColor: colors.background,
    },
    actions: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      justifyContent: 'center',
      gap: 12,
      marginTop: 24,
    },
    // A floor, not a height: the label's line grows with the system text size.
    action: {
      minHeight: 38,
      justifyContent: 'center',
      paddingHorizontal: 15,
      borderRadius: 7,
      borderWidth: 1,
      borderColor: 'transparent',
      backgroundColor: colors.primary,
    },
    actionOutline: {
      borderColor: colors.border,
      backgroundColor: 'transparent',
    },
    actionDisabled: { opacity: 0.5 },
    form: {
      gap: 16,
      marginTop: 16,
      alignItems: 'flex-start',
    },
    field: {
      alignSelf: 'stretch',
      gap: 6,
    },
    input: {
      minHeight: 44,
      paddingHorizontal: 12,
      paddingVertical: 10,
      borderRadius: 7,
      borderWidth: 1,
      borderColor: colors.input,
      backgroundColor: colors.card,
      color: colors.foreground,
      fontSize: 15,
    },
    textarea: {
      minHeight: 120,
      textAlignVertical: 'top',
    },
    inputInvalid: { borderColor: colors.destructive },
    header: { backgroundColor: colors.card },
    // Both header ends sit on the screen's 24, in line with the page below; the title gives way to the end.
    headerStart: {
      flexShrink: 1,
      marginStart: 24,
    },
    // With the language trigger's own 16, its label ends on the screen's 24.
    headerEnd: {
      flexBasis: 'auto',
      paddingEnd: 8,
    },
    scene: { backgroundColor: colors.background },
    mark: { gap: 6 },
    beam: {
      width: 96,
      height: 11,
      borderRadius: 6,
      backgroundColor: colors.primary,
    },
    line: {
      height: 8,
      borderRadius: 4,
      backgroundColor: colors.primary,
    },
  });

  const text = StyleSheet.create({
    title: {
      fontSize: 28,
      fontWeight: '600',
      color: colors.foreground,
    },
    lede: {
      ...prose,
      fontSize: 15,
      color: colors.muted,
      textAlign: 'center',
    },
    hint: {
      ...prose,
      fontSize: 13,
      color: colors.muted,
      textAlign: 'center',
    },
    // 36 is the action's height inside its border, so a link's label sits centred as a button's does.
    action: {
      ...prose,
      color: colors.primaryForeground,
      fontSize: 15,
      fontWeight: '600',
      lineHeight: 36,
    },
    statusCode: {
      fontSize: 56,
      fontWeight: '700',
      lineHeight: 56,
      letterSpacing: -1.7,
      color: colors.foreground,
    },
    statusMessage: {
      ...prose,
      marginTop: 14,
      fontSize: 18,
      color: colors.muted,
      textAlign: 'center',
    },
    actionOutline: { color: colors.foreground },
    label: {
      ...prose,
      color: colors.foreground,
      fontSize: 13,
      fontWeight: '600',
    },
    error: {
      ...prose,
      color: colors.destructive,
      fontSize: 13,
    },
    sent: {
      ...prose,
      marginTop: 16,
      color: colors.foreground,
      fontSize: 15,
    },
    pageTitle: {
      ...prose,
      fontSize: 22,
      fontWeight: '600',
      color: colors.foreground,
      marginBottom: 8,
    },
    sectionTitle: {
      ...prose,
      fontSize: 13,
      fontWeight: '600',
      color: colors.muted,
      marginTop: 20,
      marginBottom: 8,
      textTransform: 'uppercase',
    },
    key: {
      color: colors.foreground,
      fontSize: 13,
    },
    value: {
      color: colors.muted,
      fontSize: 13,
      flexShrink: 1,
      textAlign: 'right',
    },
  });

  const styles = {
    colors,
    layout,
    text,
  };

  return styles;
};

const SHEETS = {
  light: {
    ltr: sheetsFor(PALETTES.light, 'ltr'),
    rtl: sheetsFor(PALETTES.light, 'rtl'),
  },
  dark: {
    ltr: sheetsFor(PALETTES.dark, 'ltr'),
    rtl: sheetsFor(PALETTES.dark, 'rtl'),
  },
};

export const stylesFor = (scheme: ColorSchemeName | null, direction: Direction): StarterStyles => {
  const sheets = scheme === 'dark' ? SHEETS.dark : SHEETS.light;

  return sheets[direction];
};

export const useStarterStyles = (): StarterStyles => {
  const { i18n } = useTranslation();
  const scheme = useColorScheme();
  const direction = directionOf(i18n.language);

  return stylesFor(scheme, direction);
};
