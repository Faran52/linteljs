import { type PackageManager } from '@config/types';

// Share keys a shell or shell value sets, each a `<fact>/<value>/` folder in any layer.
export const FACTS = [
  'platform',
  'pageKind',
  'framework',
];

// Pinned until the package manager question reaches the assembler.
export const PACKAGE_MANAGER: PackageManager = 'pnpm';
