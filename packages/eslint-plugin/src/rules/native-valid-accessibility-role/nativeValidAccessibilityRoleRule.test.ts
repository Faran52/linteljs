import { tsxRuleTester } from '@mocks/ruleTesters';

import { nativeValidAccessibilityRole } from './nativeValidAccessibilityRoleRule.ts';

const ACCESSIBILITY_ROLES = [
  'adjustable',
  'alert',
  'button',
  'checkbox',
  'combobox',
  'drawerlayout',
  'dropdownlist',
  'grid',
  'header',
  'horizontalscrollview',
  'iconmenu',
  'image',
  'imagebutton',
  'keyboardkey',
  'link',
  'list',
  'menu',
  'menubar',
  'menuitem',
  'none',
  'pager',
  'progressbar',
  'radio',
  'radiogroup',
  'scrollbar',
  'scrollview',
  'search',
  'slidingdrawer',
  'spinbutton',
  'summary',
  'switch',
  'tab',
  'tabbar',
  'tablist',
  'text',
  'timer',
  'togglebutton',
  'toolbar',
  'viewgroup',
  'webview',
];

const ARIA_ROLES = [
  'alert',
  'alertdialog',
  'application',
  'article',
  'banner',
  'button',
  'cell',
  'checkbox',
  'columnheader',
  'combobox',
  'complementary',
  'contentinfo',
  'definition',
  'dialog',
  'directory',
  'document',
  'feed',
  'figure',
  'form',
  'grid',
  'group',
  'heading',
  'img',
  'link',
  'list',
  'listitem',
  'log',
  'main',
  'marquee',
  'math',
  'menu',
  'menubar',
  'menuitem',
  'meter',
  'navigation',
  'none',
  'note',
  'option',
  'presentation',
  'progressbar',
  'radio',
  'radiogroup',
  'region',
  'row',
  'rowgroup',
  'rowheader',
  'scrollbar',
  'searchbox',
  'separator',
  'slider',
  'spinbutton',
  'status',
  'summary',
  'switch',
  'tab',
  'table',
  'tablist',
  'tabpanel',
  'term',
  'timer',
  'toolbar',
  'tooltip',
  'tree',
  'treegrid',
  'treeitem',
];

tsxRuleTester.run('native-valid-accessibility-role', nativeValidAccessibilityRole, {
  valid: [
    ...ACCESSIBILITY_ROLES
      .map((role) => {
        return `const view = <View accessibilityRole="${role}" />;`;
      }),
    ...ARIA_ROLES
      .map((role) => {
        return `const view = <View role="${role}" />;`;
      }),
    'const view = <View accessibilityRole="button" role="button" />;',
    'const view = <View accessibilityRole=<Role /> />;',
    'const view = <View accessibilityRole={role} />;',
    'const view = <View role={role} />;',
    'const view = <View />;',
    "const view = <View accessibilityRole={'button'} />;",
    'const view = <View {...props} role="button" />;',
    'const view = <Animated.View /* tappable */ accessibilityRole="button" />;',
    'const view = <View accessibilityRole={`button`} />;',
    'const view = <View accessibilityRole={`${kind}button`} />;',
    'const view = <View accessibilityRole={on ? "button" : null} />;',
    'const view = <View accessibilityRole={on ? "button" : undefined} />;',
    'const view = <View accessibilityRole={"buton" as Role} />;',
  ],
  invalid: [
    ...[
      '`buton`',
      '"buton" as const',
      'on ? "buton" : "button"',
      'on ? role : `buton`',
    ]
      .map((written) => {
        const testCase = {
          code: `const view = <View accessibilityRole={${written}} />;`,
          errors: [{
            messageId: 'invalidRole' as const,
            data: {
              prop: 'accessibilityRole',
              value: 'buton',
            },
          }],
        };

        return testCase;
      }),
    {
      code: 'const view = <View accessibilityRole="buton" />;',
      errors: [{
        messageId: 'invalidRole',
        data: {
          prop: 'accessibilityRole',
          value: 'buton',
        },
      }],
    },
    {
      code: 'const view = <View accessibilityRole="img" />;',
      errors: [{
        messageId: 'invalidRole',
        data: {
          prop: 'accessibilityRole',
          value: 'img',
        },
      }],
    },
    {
      code: 'const view = <View role="imagebutton" />;',
      errors: [{
        messageId: 'invalidRole',
        data: {
          prop: 'role',
          value: 'imagebutton',
        },
      }],
    },
    {
      code: 'const view = <View accessibilityRole={true} />;',
      errors: [{
        messageId: 'invalidRole',
        data: {
          prop: 'accessibilityRole',
          value: 'true',
        },
      }],
    },
    {
      code: 'const view = <View accessibilityRole />;',
      errors: [{
        messageId: 'invalidRole',
        data: {
          prop: 'accessibilityRole',
          value: 'true',
        },
      }],
    },
    {
      code: 'const view = <View accessibilityRole="btn" role="btn" />;',
      errors: [
        {
          messageId: 'invalidRole',
          data: {
            prop: 'accessibilityRole',
            value: 'btn',
          },
        },
        {
          messageId: 'invalidRole',
          data: {
            prop: 'role',
            value: 'btn',
          },
        },
      ],
    },
    {
      code: 'const view = <View accessibilityRole="button" role="buton" />;',
      errors: [{
        messageId: 'invalidRole',
        data: {
          prop: 'role',
          value: 'buton',
        },
      }],
    },
    ...[
      {
        written: '""',
        value: '',
      },
      {
        written: '"Button"',
        value: 'Button',
      },
      {
        written: '" button"',
        value: ' button',
      },
      {
        written: '{5}',
        value: '5',
      },
      {
        written: '{null}',
        value: 'null',
      },
      {
        written: "{'buton'}",
        value: 'buton',
      },
    ]
      .map(({ written, value }) => {
        const testCase = {
          code: `const view = <View accessibilityRole=${written} />;`,
          errors: [{
            messageId: 'invalidRole' as const,
            data: {
              prop: 'accessibilityRole',
              value,
            },
          }],
        };

        return testCase;
      }),
    {
      code: 'const view = <View role="adjustable" />;',
      errors: [{
        messageId: 'invalidRole',
        data: {
          prop: 'role',
          value: 'adjustable',
        },
      }],
    },
    {
      code: 'const view = <View {...props} accessibilityRole="buton" />;',
      errors: [{
        messageId: 'invalidRole',
        data: {
          prop: 'accessibilityRole',
          value: 'buton',
        },
      }],
    },
    {
      code: 'const view = <Animated.View /* tappable */ role="buton"><Text>Go</Text></Animated.View>;',
      errors: [{
        messageId: 'invalidRole',
        data: {
          prop: 'role',
          value: 'buton',
        },
        column: 14,
        endColumn: 57,
      }],
    },
  ],
});
