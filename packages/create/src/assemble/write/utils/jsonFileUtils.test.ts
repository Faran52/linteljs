import {
  expect,
  it,
} from 'vitest';

import { jsonFileOf } from './jsonFileUtils';

it('writes the value indented, with a last line break', () => {
  const file = jsonFileOf('a.json', { a: [1] });

  expect(file).toStrictEqual({
    path: 'a.json',
    content: '{\n  "a": [\n    1\n  ]\n}\n',
  });
});
