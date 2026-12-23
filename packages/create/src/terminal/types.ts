import { type Printer } from './printer/printer';

export interface PromptOption {
  value: string;
  label: string;
  hint?: string;
}

export interface SelectRequest {
  message: string;
  initialValue: string;
  options: PromptOption[];
}

export interface MultiSelectRequest {
  message: string;
  initialValues: string[];
  required: boolean;
  options: PromptOption[];
}

export interface TextRequest {
  message: string;
  initialValue: string;
  validate: (value: string) => string | undefined;
}

// `string` because a question's values are only a union at the call site.
export interface Prompter {
  select: (request: SelectRequest) => Promise<string | symbol>;
  multiselect: (request: MultiSelectRequest) => Promise<string[] | symbol>;
  text: (request: TextRequest) => Promise<string | symbol>;
  isCancel: (value: string | readonly string[] | symbol) => value is symbol;
}

export interface MainDeps {
  prompter: Prompter;
  printer: Printer;
  cwd: string;
  isTerminal: boolean;
}
