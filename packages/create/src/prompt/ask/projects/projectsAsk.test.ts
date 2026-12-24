import { scriptedPrompter } from '@mocks/scriptedPrompter';
import {
  describe,
  expect,
  it,
} from 'vitest';

import { manifestReader } from '@choices/read/manifest/manifestReader';
import { type Prompter } from '@terminal';

import { type NameErrorOf, projectsAsk } from './projectsAsk';

const questions = await manifestReader();

const WORKSPACE_PROMPTS = [
  'Type safety',
  'AI agents',
  'AI plugins',
];

const PROJECT_PROMPTS = [
  'Project 1 name',
  'Project 2 name',
  'Project 3 name',
  'Framework',
];

const COUNT = 'How many projects?';

const nameErrorOf: NameErrorOf = (name, taken) => {
  return name !== name.toLowerCase() || taken.includes(name) ? `${name} is refused` : undefined;
};

const timesIn = (messages: readonly string[], wanted: string): number => {
  return messages
    .filter((message) => {
      return message === wanted;
    })
    .length;
};

describe('a single repo', () => {
  it('is one unnamed project, asked its layout first and no count', async () => {
    const { prompter, messages } = scriptedPrompter();

    const projects = await projectsAsk(prompter, questions, nameErrorOf);
    const [project] = projects;

    const opening = messages.slice(0, 2);

    expect(projects).toHaveLength(1);
    expect(project).not.toHaveProperty('name');

    expect(project.answered).toMatchObject({
      layout: 'single',
      target: 'vite-react',
      typeSafety: 'strict',
    });

    expect(opening).toStrictEqual(['Repository layout', 'Framework']);
    expect(messages).not.toContain(COUNT);
  });
});

describe('a monorepo', () => {
  it('of one project stays unnamed', async () => {
    const { prompter, messages } = scriptedPrompter({ 'Repository layout': ['monorepo'] });

    const projects = await projectsAsk(prompter, questions, nameErrorOf);
    const [project] = projects;

    expect(projects).toHaveLength(1);
    expect(project).not.toHaveProperty('name');
    expect(project.answered.layout).toBe('monorepo');
    expect(messages).not.toContain('Project 1 name');
  });

  it('asks each project its name, framework and questions, and the workspace questions once', async () => {
    const { prompter, messages } = scriptedPrompter({
      'Repository layout': ['monorepo'],
      [COUNT]: ['3'],
      'Project 1 name': ['web'],
      'Project 2 name': ['core'],
      'Project 3 name': ['mobile'],
      'Framework': [
        'next',
        'typescript',
        'expo',
      ],
      'Type safety': ['relaxed'],
      'AI agents': ['cursor'],
    });

    const projects = await projectsAsk(prompter, questions, nameErrorOf);
    const opened = messages
      .filter((message) => {
        return PROJECT_PROMPTS.includes(message);
      });

    const opening = messages.slice(0, 2);
    const closing = messages.slice(-3);
    const safetyTimes = timesIn(messages, 'Type safety');
    const shared = {
      layout: 'monorepo',
      typeSafety: 'relaxed',
      agents: ['cursor'],
    };

    expect(projects).toMatchObject([
      {
        name: 'web',
        answered: {
          ...shared,
          target: 'next',
        },
      },
      {
        name: 'core',
        answered: {
          ...shared,
          target: 'typescript',
        },
      },
      {
        name: 'mobile',
        answered: {
          ...shared,
          target: 'expo',
        },
      },
    ]);

    expect(opening).toStrictEqual(['Repository layout', COUNT]);

    expect(opened).toStrictEqual([
      'Project 1 name',
      'Framework',
      'Project 2 name',
      'Framework',
      'Project 3 name',
      'Framework',
    ]);

    expect(closing).toStrictEqual(WORKSPACE_PROMPTS);
    expect(safetyTimes).toBe(1);
  });

  it.each([
    [
      'leaves frontend-design out where every project is a package',
      ['typescript', 'typescript'],
      ['ponytail', 'context7'],
    ],
    [
      'preselects every plugin for a package beside an app',
      ['typescript', 'next'],
      [
        'ponytail',
        'context7',
        'frontend-design',
      ],
    ],
  ])('%s', async (_, targets, expected) => {
    const { prompter } = scriptedPrompter({
      'Repository layout': ['monorepo'],
      [COUNT]: ['2'],
      'Project 1 name': ['core'],
      'Project 2 name': ['web'],
      'Framework': targets,
    });

    const projects = await projectsAsk(prompter, questions, nameErrorOf);
    const plugins = projects
      .map(({ answered }) => {
        return answered.plugins;
      });

    expect(plugins).toStrictEqual([expected, expected]);
  });

  it('asks a name again when it is refused, one already taken included', async () => {
    const { prompter, messages } = scriptedPrompter({
      'Repository layout': ['monorepo'],
      [COUNT]: ['2'],
      'Project 1 name': ['Web', 'web'],
      'Project 2 name': ['web', 'admin'],
    });

    const projects = await projectsAsk(prompter, questions, nameErrorOf);
    const names = projects
      .map(({ name }) => {
        return name;
      });

    const firstTimes = timesIn(messages, 'Project 1 name');
    const secondTimes = timesIn(messages, 'Project 2 name');

    expect(names).toStrictEqual(['web', 'admin']);
    expect(firstTimes).toBe(2);
    expect(secondTimes).toBe(2);
  });

  it('asks a count outside 1 to 20 again', async () => {
    const refused = [
      '0',
      '21',
      'two',
      '1.5',
      '',
    ];
    const names = Array.from({ length: 20 }, (_, index): [string, string[]] => {
      const position = String(index + 1);
      const queue: [string, string[]] = [`Project ${position} name`, [`app-${position}`]];

      return queue;
    });
    const { prompter, messages } = scriptedPrompter({
      ...Object.fromEntries(names),
      'Repository layout': ['monorepo'],
      [COUNT]: [...refused, '20'],
    });

    const projects = await projectsAsk(prompter, questions, nameErrorOf);

    const countTimes = timesIn(messages, COUNT);

    expect(projects).toHaveLength(20);
    expect(countTimes).toBe(refused.length + 1);
  });

  it('says which counts it takes', async () => {
    const { prompter } = scriptedPrompter({
      'Repository layout': ['monorepo'],
      [COUNT]: ['21', '1'],
    });
    const refusals: (string | undefined)[] = [];

    const text: Prompter['text'] = async (request) => {
      return await prompter.text({
        ...request,
        validate: (value) => {
          const refusal = request.validate(value);

          refusals.push(refusal);

          return refusal;
        },
      });
    };

    await projectsAsk({
      ...prompter,
      text,
    }, questions, nameErrorOf);

    expect(refusals).toStrictEqual(['Enter a number from 1 to 20.', undefined]);
  });

  it('opens a name empty', async () => {
    const { prompter } = scriptedPrompter({
      'Repository layout': ['monorepo'],
      [COUNT]: ['2'],
      'Project 2 name': ['admin'],
    });

    const [first] = await projectsAsk(prompter, questions, nameErrorOf);

    expect(first.name).toBe('');
  });

  it.each([COUNT, 'Project 2 name'])('stops where %s is cancelled', async (cancelAt) => {
    const { prompter, messages } = scriptedPrompter({
      'Repository layout': ['monorepo'],
      [COUNT]: ['2'],
      'Project 1 name': ['web'],
    }, cancelAt);

    const asking = projectsAsk(prompter, questions, nameErrorOf);

    await expect(asking).rejects.toThrow('Cancelled: nothing was written.');

    const last = messages.at(-1);

    expect(last).toBe(cancelAt);
  });
});
