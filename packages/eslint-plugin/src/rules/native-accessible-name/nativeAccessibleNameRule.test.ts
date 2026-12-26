import { tsxRuleTester } from '@mocks/ruleTesters';

import { nativeAccessibleName } from './nativeAccessibleNameRule.ts';

// On its own line, so the columns read as written.
const native = (code: string): string => {
  const names = 'Animated, Button, Image, Pressable, Switch, Text, TextInput, TouchableOpacity, '
    + 'TouchableWithoutFeedback, View';

  return `import { ${names} } from 'react-native';\n${code}`;
};

tsxRuleTester.run('native-accessible-name', nativeAccessibleName, {
  valid: [
    native('const view = <Pressable accessibilityLabel="Save" />;'),
    native('const view = <Pressable aria-label="Save" />;'),
    native('const view = <TouchableOpacity accessibilityLabelledBy="heading" />;'),
    native('const view = <TouchableOpacity aria-labelledby="heading" />;'),
    native('const view = <Button title="Save" onPress={save} />;'),
    native('const view = <Pressable onPress={save}><Text>Save</Text></Pressable>;'),
    native('const view = <Pressable><View><Text>Save</Text></View></Pressable>;'),
    native('const view = <Pressable>Save</Pressable>;'),
    native('const view = <Pressable>{label}</Pressable>;'),
    native('const view = <Pressable {...props} />;'),
    native('const view = <Pressable aria-hidden />;'),
    native('const view = <Pressable accessibilityElementsHidden />;'),
    native('const view = <Pressable importantForAccessibility="no-hide-descendants" />;'),
    native('const view = <View />;'),
    native('const view = <View><Icon /></View>;'),
    native('const view = <CustomButton />;'),
    native('const view = <Pressable accessibilityLabel="Save" accessibilityHint="Saves the draft" />;'),
    native('const view = <View accessibilityHint="Opens settings" aria-label="Settings" />;'),
    native('const view = <Pressable accessibilityLabel={title} />;'),
    {
      code: native('const view = <Pressable accessibilityLabel="Save" />;'),
      options: [{ components: ['CustomButton'] }],
    },
    native('const view = <Pressable title="Save" />;'),
    native('const view = <Pressable aria-hidden={hidden} />;'),
    native('const view = <Pressable aria-hidden={true} />;'),
    native('const view = <Pressable aria-hidden accessibilityLabel="" />;'),
    native('const view = <View aria-hidden accessibilityHint="Opens settings" />;'),
    native('const view = <Pressable {...props} accessibilityLabel="" />;'),
    native('const view = <Pressable accessibilityLabel="" {...props} />;'),
    native('const view = <Pressable accessibilityLabel={`Save`} />;'),
    native('const view = <Pressable accessibilityLabel />;'),
    native('const view = <Pressable accessibilityLabelledBy="heading" accessibilityHint="Saves the draft" />;'),
    native('const view = <Button title="Save" accessibilityHint="Saves the draft" />;'),
    native('const view = <Pressable><>Save</></Pressable>;'),
    native('const view = <Pressable>{/* icon */}<Text>Save</Text></Pressable>;'),
    native('const view = <Pressable>{ready && <Text>Save</Text>}</Pressable>;'),
    native('const view = <Pressable /* named below */ accessibilityLabel="Save" />;'),
    native('const view = <Pressable<Props> accessibilityLabel="Save" />;'),
    native('const view = <Pressable importantForAccessibility={mode} accessibilityLabel="Save" />;'),
    native('const view = <Card />;'),
    native('const view = <Text>Save</Text>;'),
    ...[
      '<Pressable accessibilityHint="Saves the draft"><Text>Save</Text></Pressable>',
      '<Text accessibilityHint="Opens the terms" onPress={open}>Terms</Text>',
      '<Image alt="Close" accessibilityHint="Closes the sheet" />',
      '<Pressable accessibilityHint="Closes"><Image alt="Close" /></Pressable>',
      '<Pressable><Image accessibilityLabel="Close" /></Pressable>',
      '<Pressable><View><Image aria-label="Close" /></View></Pressable>',
      '<Pressable>{on && <Image alt="Close" />}</Pressable>',
      '<Pressable><Pressable accessibilityLabel="Save" /></Pressable>',
      '<TouchableWithoutFeedback onPress={dismiss} accessible={false}><View /></TouchableWithoutFeedback>',
      '<Pressable accessible={false} accessibilityHint="Closes" />',
      '<Pressable accessible={false as const} />',
      '<Pressable accessibilityLabel={undefined}><Text>Save</Text></Pressable>',
      '<Pressable accessibilityLabel={on ? "Close" : ""} />',
      '<Pressable>{on ? <Icon /> : label}</Pressable>',
      '<Pressable>{label || <Icon />}</Pressable>',
      '<Pressable>{icon ?? "Save"}</Pressable>',
      '<Pressable>{`Save`}</Pressable>',
      '<Pressable>{<Text>Save</Text>}</Pressable>',
      '<Button label="Save" accessibilityLabel={title} />',
      '<View onPress={go} />',
      '<Animated.View onLongPress={go} />',
      '<Card item={item} onPress={open} />',
      '<Card accessibilityHint="Opens the card" onPress={open} />',
      '<Card accessibilityLabel="" onPress={open} />',
      '<svg:rect onPress={go} />',
    ]
      .map((jsx) => {
        return native(`const view = ${jsx};`);
      }),
    'const view = <Pressable onPress={go} />;',
    "import { Pressable } from 'react-native-gesture-handler';\nconst view = <Pressable onPress={go} />;",
    "import { Button } from './Button';\nconst view = <Button label=\"Save\" onPress={save} />;",
    "import * as UI from './ui';\nconst view = <UI.Pressable onPress={go} />;",
    "import { View as Pressable } from 'react-native';\nconst view = <Pressable />;",
    "import { Pressable } from 'react-native';\nconst show = (Pressable) => <Pressable />;",
  ],
  invalid: [
    ...[
      '<Pressable accessibilityLabel={undefined} />',
      '<Pressable accessibilityLabel={null} />',
      '<Pressable title="" />',
      '<Pressable title={` `} />',
      '<Pressable aria-labelledby="" />',
      '<Pressable><Image alt="" /></Pressable>',
      '<Pressable><Image alt={on ? "" : undefined} /></Pressable>',
      '<Pressable>{<Icon />}</Pressable>',
      '<Pressable>{on && <Icon />}</Pressable>',
      '<Pressable>{on ? <Icon /> : null}</Pressable>',
      '<Pressable>{on ? <Icon /> : <><Icon /></>}</Pressable>',
      '<Pressable>{null}</Pressable>',
      '<Pressable>{undefined}</Pressable>',
      '<Pressable>{" "}</Pressable>',
      '<Pressable accessible={isOn} />',
    ]
      .map((jsx) => {
        const testCase = {
          code: native(`const view = ${jsx};`),
          errors: [{
            messageId: 'interactiveNeedsName' as const,
            data: { name: 'Pressable' },
          }],
        };

        return testCase;
      }),
    ...[
      '" "',
      '{``}',
      '{"" as const}',
      '{on ? "" : undefined}',
      '{on ? "" : null}',
    ]
      .map((label) => {
        const testCase = {
          code: native(`const view = <Pressable accessibilityLabel=${label}><Text>Save</Text></Pressable>;`),
          errors: [{ messageId: 'emptyName' as const }],
        };

        return testCase;
      }),
    ...[
      {
        code: "import { Pressable as Press } from 'react-native';\nconst view = <Press />;",
        name: 'Press',
      },
      {
        code: "import * as RN from 'react-native';\nconst view = <RN.Pressable />;",
        name: 'Pressable',
      },
      {
        code: "import RN from 'react-native';\nconst view = () => { return <RN.Pressable />; };",
        name: 'Pressable',
      },
    ]
      .map(({ code, name }) => {
        const testCase = {
          code,
          errors: [{
            messageId: 'interactiveNeedsName' as const,
            data: { name },
          }],
        };

        return testCase;
      }),
    {
      code: 'const view = <Forms.IconButton icon="save" />;',
      options: [{ components: ['IconButton'] }],
      errors: [{
        messageId: 'interactiveNeedsName',
        data: { name: 'IconButton' },
      }],
    },
    {
      code: 'const view = <IconButton accessibilityHint="Saves" />;',
      options: [{ components: ['IconButton'] }],
      errors: [{ messageId: 'hintNeedsName' }],
    },
    {
      code: 'const view = <IconButton accessibilityLabel="" />;',
      options: [{ components: ['IconButton'] }],
      errors: [{ messageId: 'emptyName' }],
    },
    {
      code: native('const view = <Pressable />;'),
      errors: [{
        messageId: 'interactiveNeedsName',
        data: { name: 'Pressable' },
      }],
    },
    {
      code: native('const view = <TouchableOpacity onPress={save}><Icon name="save" /></TouchableOpacity>;'),
      errors: [{
        messageId: 'interactiveNeedsName',
        data: { name: 'TouchableOpacity' },
      }],
    },
    {
      code: native('const view = <Pressable>\n  <Icon />\n</Pressable>;'),
      errors: [{
        messageId: 'interactiveNeedsName',
        data: { name: 'Pressable' },
      }],
    },
    {
      code: native('const view = <Pressable>{/* nothing yet */}</Pressable>;'),
      errors: [{
        messageId: 'interactiveNeedsName',
        data: { name: 'Pressable' },
      }],
    },
    {
      code: native('const view = <TextInput placeholder="Email" />;'),
      errors: [{
        messageId: 'interactiveNeedsName',
        data: { name: 'TextInput' },
      }],
    },
    {
      code: native('const view = <CustomButton />;'),
      options: [{ components: ['CustomButton'] }],
      errors: [{
        messageId: 'interactiveNeedsName',
        data: { name: 'CustomButton' },
      }],
    },
    {
      code: native('const view = <Pressable aria-hidden={false} />;'),
      errors: [{ messageId: 'interactiveNeedsName' }],
    },
    {
      code: native('const view = <Pressable accessibilityLabel=""><Text>Save</Text></Pressable>;'),
      errors: [{ messageId: 'emptyName' }],
    },
    {
      code: native("const view = <Pressable accessibilityLabel={''} />;"),
      errors: [{ messageId: 'emptyName' }],
    },
    {
      code: native('const view = <View accessibilityHint="Opens settings" />;'),
      errors: [{ messageId: 'hintNeedsName' }],
    },
    {
      code: native('const view = <Pressable accessibilityHint="Saves the draft" />;'),
      errors: [{ messageId: 'hintNeedsName' }],
    },
    {
      code: native('const view = <Pressable aria-label="" />;'),
      errors: [{ messageId: 'emptyName' }],
    },
    {
      code: native('const view = <View accessibilityLabel="" />;'),
      errors: [{ messageId: 'emptyName' }],
    },
    {
      code: native('const view = <Pressable accessibilityLabel="" accessibilityHint="Saves the draft" />;'),
      errors: [{ messageId: 'emptyName' }],
    },
    {
      code: native('const view = <Pressable accessibilityLabel="" title="Save" />;'),
      errors: [{ messageId: 'emptyName' }],
    },
    {
      code: native('const view = <Pressable />;'),
      options: [{ components: ['CustomButton'] }],
      errors: [{
        messageId: 'interactiveNeedsName',
        data: { name: 'Pressable' },
      }],
    },
    {
      code: native('const view = <Pressable />;'),
      options: [{ components: [] }],
      errors: [{
        messageId: 'interactiveNeedsName',
        data: { name: 'Pressable' },
      }],
    },
    {
      code: native('const view = <Pressable />;'),
      options: [{}],
      errors: [{
        messageId: 'interactiveNeedsName',
        data: { name: 'Pressable' },
      }],
    },
    {
      code: native('const view = <Button onPress={save} />;'),
      errors: [{
        messageId: 'interactiveNeedsName',
        data: { name: 'Button' },
      }],
    },
    {
      code: native('const view = <Switch value={on} />;'),
      errors: [{
        messageId: 'interactiveNeedsName',
        data: { name: 'Switch' },
      }],
    },
    {
      code: native('const view = <Pressable<Props> onPress={go} />;'),
      errors: [{
        messageId: 'interactiveNeedsName',
        data: { name: 'Pressable' },
      }],
    },
    {
      code: native('const view = <Pressable /* no name */ onPress={go} />;'),
      errors: [{
        messageId: 'interactiveNeedsName',
        data: { name: 'Pressable' },
      }],
    },
    {
      code: native('const view = <Pressable>   </Pressable>;'),
      errors: [{
        messageId: 'interactiveNeedsName',
        data: { name: 'Pressable' },
      }],
    },
    {
      code: native('const view = <Pressable><></></Pressable>;'),
      errors: [{
        messageId: 'interactiveNeedsName',
        data: { name: 'Pressable' },
      }],
    },
    {
      code: native('const view = <Pressable importantForAccessibility="no" />;'),
      errors: [{
        messageId: 'interactiveNeedsName',
        data: { name: 'Pressable' },
      }],
    },
    {
      code: native('const view = <Pressable accessibilityElementsHidden={false} />;'),
      errors: [{
        messageId: 'interactiveNeedsName',
        data: { name: 'Pressable' },
      }],
    },
    {
      code: native('const view = <Pressable><TouchableOpacity /></Pressable>;'),
      errors: [
        {
          messageId: 'interactiveNeedsName',
          data: { name: 'Pressable' },
          column: 14,
        },
        {
          messageId: 'interactiveNeedsName',
          data: { name: 'TouchableOpacity' },
          column: 25,
        },
      ],
    },
  ],
});
