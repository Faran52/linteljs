import {
  describe,
  expect,
  it,
} from 'vitest';

import { manifestReader } from '@choices/read/manifest/manifestReader';
import { type PlannedWorkspace } from '@resolve/types';

import { writeOf } from './generatedUtils';
import { readmeWriteOf } from './readmeUtils';

const questions = await manifestReader();

const HOST: PlannedWorkspace = {
  name: 'shop',
  packageName: 'shop',
  isMonorepo: true,
  packageManager: 'pnpm',
  packageManagerVersion: '12.9.0',
  nodeVersion: '26.0.0',
};

const projectOf = (name: string, dir: string, target: string, packageName = name) => {
  const project = {
    name,
    packageName,
    dir,
    target,
    answers: { target },
  };

  return project;
};

describe('readmeWriteOf', () => {
  it('labels each project as the framework question does, with the scripts its package.json has', () => {
    const projects = [projectOf('web', 'apps/web', 'next'), projectOf('core', 'packages/core', 'typescript')];
    const readme = readmeWriteOf(HOST, questions, projects, [
      writeOf('package.json', '{ "scripts": { "check": "pnpm lint" } }', 'demo'),
      writeOf('apps/web/package.json', '{ "scripts": { "lint:css": "x" } }', 'demo'),
    ]);

    expect(readme).toMatchObject({
      path: 'README.md',
      source: 'assemble/write/readme',
    });

    expect(readme.content).toMatch(/^# shop\n/u);
    expect(readme.content).toContain('`check` runs `pnpm lint`.');
    expect(readme.content).toContain('### web\n\nNext.js, in `apps/web/`.');
    expect(readme.content).toContain('`pnpm --filter web lint:css`');
    expect(readme.content).toContain('### core\n\nTypeScript package, no framework, in `packages/core/`.');
    expect(readme.content).not.toContain('`pnpm --filter core lint:css`');
  });

  it('names a scoped project to its manager in full, and its section for its folder', () => {
    const projects = [projectOf('ui', 'packages/ui', 'typescript', '@me/ui')];
    const readme = readmeWriteOf(HOST, questions, projects, [
      writeOf('packages/ui/package.json', '{ "scripts": { "build": "x" } }', 'demo'),
    ]);

    expect(readme.content).toContain('### ui\n');
    expect(readme.content).toContain('`pnpm --filter @me/ui build`');
  });

  it('finds the framework question wherever it is asked', () => {
    const last = questions.toReversed();
    const readme = readmeWriteOf(HOST, last, [projectOf('web', 'apps/web', 'next')], []);

    expect(readme.content).toContain('### web\n\nNext.js, in `apps/web/`.');
  });

  it.each([
    ['the framework question does not list', questions],
    ['no question asks for', []],
  ])('refuses a target %s', (_, asked) => {
    const writing = (): void => {
      readmeWriteOf(HOST, asked, [projectOf('web', '.', 'remix')], []);
    };

    expect(writing).toThrow('no target question names remix');
  });
});
