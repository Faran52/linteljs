import { type Printer } from '../printer/printer';

export const staged = async <T>(sink: Printer, label: string, run: () => Promise<T>): Promise<T> => {
  const started = performance.now();

  sink.stage(label);

  const done = await run();

  sink.stageDone(label, performance.now() - started);

  return done;
};
