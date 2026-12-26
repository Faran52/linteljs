# @linteljs/native-accessible-name

Require an accessible name on React Native elements that are announced.

- Applies to: JavaScript and TypeScript
- Fixable: no
- In `recommended`: no, opt in explicitly

A control with no name is announced by VoiceOver and TalkBack as "button" and nothing else, which
tells a screen reader user that something is there and not what it does. The icon-only button is
the usual case: it reads perfectly on screen and is silent to everyone who cannot see it.

This rule reports three separate mistakes.

**An operable element with no name.** An element counts as operable when it is one of the
touchables imported from `react-native` (`Pressable`, the `Touchable*` family, `Button`, `Switch`,
`TextInput`), or when the `components` option names it.

**A hint with no name.** `accessibilityHint` is read *after* the name, to say what activating the
element will do. With no name there is nothing for it to qualify, and the hint alone is not a
substitute. This is the opposite of the better-known rule that asks for a hint on every labelled
element: a hint is for the case where the result is not obvious from the label, so demanding one
everywhere produces noise and teaches people to write the label twice.

**An empty label.** `accessibilityLabel=""`, or a blank one, does not leave the name alone, it clears it. A label
overrides the text below the element, so an empty one silences a button that would otherwise have
announced its own contents.

The hint and the empty label are checked on every element imported from `react-native`, `View` and
`Image` included, and on the elements `components` names.

The examples below import their elements from `react-native`.

## Examples of incorrect code for this rule

```tsx
// incorrect: announced as "button", with no way to know what it does
<TouchableOpacity onPress={save}><Icon name="save" /></TouchableOpacity>

// incorrect: an icon behind a condition is still an icon
<Pressable onPress={save}>{canSave && <Icon name="save" />}</Pressable>

// incorrect: a blank title is no name
<Button title="" onPress={save} />

// incorrect: a placeholder disappears as soon as the field has content
<TextInput placeholder="Email" />

// incorrect: the hint has no name to follow
<View accessibilityHint="Opens settings" />

// incorrect: the empty label overrides the text below it
<Pressable accessibilityLabel=""><Text>Save</Text></Pressable>
```

## Examples of correct code for this rule

```tsx
// correct: named outright
<Pressable accessibilityLabel="Save draft" />

// correct: the ARIA alias reaches the same native behaviour
<Pressable aria-label="Save draft" />

// correct: React Native builds the name from the Text below
<Pressable onPress={save}><Text>Save</Text></Pressable>

// correct: and from the label or alt of an element below
<Pressable onPress={close}><Image alt="Close" source={cross} /></Pressable>

// correct: visible text is a name, so the hint has one to follow
<Pressable accessibilityHint="Opens settings"><Text>Settings</Text></Pressable>

// correct: a hint once there is a name for it to qualify
<Pressable accessibilityLabel="Save" accessibilityHint="Saves the draft" />

// correct: decorative content is hidden, not labelled
<Pressable aria-hidden />
```

## Options

`components` (default `[]`) is an array of extra element names to treat as controls. An atomic component library
is the normal case: `IconButton`, `Pill` and `SegmentControl` are invisible to this rule until
they are named, and so is a `Pressable` from `react-native-gesture-handler`. Name the ones that take
their name from `accessibilityLabel`, `aria-label`, `title`, `alt` or their children.

```js
{
  '@linteljs/native-accessible-name': ['error', {
    components: ['IconButton', 'Pill', 'SegmentControl'],
  }],
}
```

## What it leaves alone

- Any other component, `onPress` or not. `<Button label="Save" onPress={save} />` from your own code
  may set its name inside, where this rule cannot see.
- `accessible={false}`. The element is no focus stop, so nothing announces it: a
  `TouchableWithoutFeedback` that dismisses the keyboard is the usual case.
- An element with a spread. `{...props}` may carry the label, so nothing here can be called
  missing.
- An element hidden from assistive technology with `aria-hidden`, `accessibilityElementsHidden`
  or `importantForAccessibility="no-hide-descendants"`. Decorative content is hidden rather than
  labelled, and giving it a name is the wrong fix.
- An element with text, a label or an `alt` below it. React Native builds a missing label by
  joining the ones underneath, so `<Pressable><Text>Save</Text></Pressable>` is correct as written.
- An element whose children include an expression it cannot read. `{label}` may render text, and
  assuming it does costs a missed report where assuming it does not costs a false one on the
  commonest pattern in the language. Elements written inside `&&`, `||`, `??` and `?:` are read.
- A name computed at runtime. `accessibilityLabel={title}` is a label whatever `title` holds, and
  `accessibilityLabel={on ? 'Close' : ''}` is one for as long as either value is.
- An element with a `title`, which is where React Native's `Button` gets its label from.

Both spellings count as a name: `accessibilityLabel` and `aria-label`, `accessibilityLabelledBy`
and `aria-labelledby`. React Native maps the ARIA alias onto the legacy prop, so a rule that knew
only one of the two would report components that are already accessible.

## Why there is no autofix

A label is a sentence about what the control does, which
only the author knows. A fixer would have to invent one, and an invented label is worse than no
label: it silences this rule, reads as done, and ships a button that announces the wrong thing.

## Notes

An element is followed to its import, so `import { Pressable as Press }` and `<RN.Pressable />` from
`import * as RN` are both checked. Names in `components` are matched as written, by the last part of
a qualified name: `IconButton` covers `<Forms.IconButton />`.

This rule is not in `recommended`. Take `all`, or name the rule in a React Native config.
