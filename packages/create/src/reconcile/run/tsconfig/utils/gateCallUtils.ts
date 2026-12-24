import {
  CHANGES_FOLDER,
  OTHER_SEPARATOR,
  RUNS_SCRIPT,
  RUNS_SCRIPTS,
} from '../constants';

import {
  isQuotedWhole,
  type Rewrite,
  scriptRewrite,
  unchangedOf,
} from './commandUtils';

type Scripts = Readonly<Record<string, string>>;

// Whether the text of `name` runs the same in the place of its call, with no hook around it.
const isInlinable = (script: string, text: string, name: string, scripts: Scripts): boolean => {
  const isHooked = Object.hasOwn(scripts, `pre${name}`) || Object.hasOwn(scripts, `post${name}`);
  const isPlain = isQuotedWhole(text) && !CHANGES_FOLDER.test(text) && !OTHER_SEPARATOR.test(text);
  const isChained = !text.includes('&&') || !OTHER_SEPARATOR.test(script);

  return !isHooked && isPlain && isChained;
};

// The script with the project's own text of `name` in the place of each call to it.
export const gateCallRewrite = (script: string, name: string, scripts: Scripts): Rewrite => {
  const { [name]: text = '' } = scripts;

  if (text === '') {
    return unchangedOf(script);
  }

  const call = new RegExp(String.raw`\b(?:${RUNS_SCRIPT}|${RUNS_SCRIPTS})["']?${name}(?![\w:.-])`, 'u');
  const plainCall = new RegExp(String.raw`^(?<before>\s*)(?:${RUNS_SCRIPT})${name}(?<after>\s*)$`, 'u');
  const isRead = isInlinable(script, text, name, scripts);

  const isCall = (command: string): boolean => {
    return call.test(command);
  };

  return scriptRewrite(script, isCall, (command) => {
    const { before = '', after = '' } = plainCall.exec(command)?.groups ?? {};
    const isPlain = isRead && plainCall.test(command);
    const rewrite: Rewrite = {
      text: isPlain ? `${before}${text}${after}` : command,
      isLeft: !isPlain,
    };

    return rewrite;
  });
};
