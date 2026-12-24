import { stdout } from 'node:process';

import { type RunOutput } from '@config/types';

import {
  MS_PER_SECOND,
  SPINNER_FRAMES,
  SPINNER_INTERVAL,
} from './constants';

export interface Printer {
  readonly output: RunOutput;
  stage: (label: string) => void;
  stageDone: (label: string, milliseconds: number) => void;
  notice: (message: string) => void;
}

const say = (message: string): void => {
  stdout.write(`${message}\n`);
};

const secondsOf = (milliseconds: number): string => {
  return `${(milliseconds / MS_PER_SECOND).toFixed(1)}s`;
};

// `clear, text, carriage return`, so the next write lands over the spinner's line.
const livePrinter = (): Printer => {
  let turning: ReturnType<typeof setInterval> | undefined;
  let frame = 0;

  const printer: Printer = {
    output: 'capture',
    stage: (label) => {
      const paint = (): void => {
        frame = (frame + 1) % SPINNER_FRAMES.length;
        stdout.write(`\u001B[K  ${SPINNER_FRAMES.charAt(frame)} ${label}\r`);
      };

      // Unreferenced, so a stage that throws cannot leave a timer holding the process open.
      turning = setInterval(paint, SPINNER_INTERVAL).unref();
      paint();
    },
    stageDone: (label, milliseconds) => {
      clearInterval(turning);
      say(`\u001B[K  ${label}  done in ${secondsOf(milliseconds)}`);
    },
    notice: (message) => {
      say(`\u001B[K  ${message}`);
    },
  };

  return printer;
};

// Behind a pipe every event is its own line: what a CI log carries.
const pipedPrinter = (): Printer => {
  const printer: Printer = {
    output: 'inherit',
    stage: say,
    // Six spaces, so it sits under the label.
    stageDone: (_label, milliseconds) => {
      say(`      done in ${secondsOf(milliseconds)}`);
    },
    notice: (message) => {
      say(`  ${message}`);
    },
  };

  return printer;
};

// A redirected run has a terminal on stdin without one on stdout.
export const printer = (): Printer => {
  return stdout.isTTY ? livePrinter() : pipedPrinter();
};
