import { overrides } from './hostedFramework';
import { extended, rules } from './styling';

const config = {
  extends: extended(),
  rules: rules(),
  overrides: overrides(),
};

export default config;
