import { spawnSync } from 'node:child_process';
import {
  access,
  constants,
  mkdir,
  mkdtemp,
  readdir,
  readFile,
  rm,
  writeFile,
} from 'node:fs/promises';
import { tmpdir } from 'node:os';
import {
  dirname,
  join,
  normalize,
  relative,
} from 'node:path';
import { execPath } from 'node:process';

import { hostedAnswersFor } from '@mocks/answersFor';
import {
  describe,
  expect,
  it,
} from 'vitest';

import {
  LANGUAGES,
  MANAGED_PATH,
} from '@config/constants';
import {
  type Agent,
  type Answers,
  type Artifact,
  type Data,
  type HostedAnswers,
  type Library,
  type PackageManager,
  type Surface,
  type TargetId,
  type Testing,
  type Workspace,
} from '@config/types';

import { keysOf } from '@utils/objectUtils';

import { ANSWERS } from '@answers';
import {
  managedPathsReader,
  shippedAssetsReader,
  TEMPLATES_ROOT,
} from '@disk';
import { targetCases } from '@e2e/matrix/matrix';
import { STARTER_CASES } from '@e2e/starter-cover/constants';
import { starterCases } from '@e2e/starter-cover/starterCover';
import { targetFor } from '@targets';

import {
  buildArtifacts,
  projectArtifacts,
  ROOT_EMITTERS,
  ROOT_SEED_EMITTERS,
  seedArtifacts,
} from './registry';
import { buildAliases } from './utils/aliasUtils';
import {
  atRoot,
  packageAnswersOf,
  workspaceOf,
} from './utils/layoutUtils';

interface AnswerOverrides {
  agents?: Agent[];
  target?: TargetId;
  testing?: Testing;
  libraries?: Library[];
  packageManager?: PackageManager;
  data?: Data;
}

interface ScannedArtifact {
  target: string;
  text: string;
}

interface Parked {
  path: string;
  until: string;
}

interface ParkedSuite extends Parked {
  target: TargetId;
}

const TARGET_IDS = keysOf(ANSWERS.target.values);

const SOLID_FORM_RELEASE = '@tanstack/solid-form Solid 2 release';
const SOLID_STORE_RELEASE = '@tanstack/solid-store stable on Solid 2';

// Kept for the day their package ships for Solid 2, so no answers reach them until then.
const PARKED_ASSETS: readonly Parked[] = [
  {
    path: 'starter-source/astro/solid/src/views/contact/ContactIsland.test.tsx',
    until: SOLID_FORM_RELEASE,
  },
  {
    path: 'starter-source/astro/solid/src/views/contact/ContactIsland.tsx',
    until: SOLID_FORM_RELEASE,
  },
  {
    path: 'starter-source/astro/solid-i18n/src/views/contact/ContactIsland.test.tsx',
    until: SOLID_FORM_RELEASE,
  },
  {
    path: 'starter-source/astro/solid-i18n/src/views/contact/ContactIsland.tsx',
    until: SOLID_FORM_RELEASE,
  },
  {
    path: 'starter-source/astro/solid-i18n/src/views/contact/ContactPage.test.tsx',
    until: SOLID_FORM_RELEASE,
  },
  {
    path: 'starter-source/astro/solid-i18n/src/views/contact/ContactPage.tsx',
    until: SOLID_FORM_RELEASE,
  },
  {
    path: 'starter-source/solid/i18n/src/pages/contact/ContactPage.tsx',
    until: SOLID_FORM_RELEASE,
  },
  {
    path: 'starter-source/solid/src/components/ui/text-input/TextInput.tsx',
    until: SOLID_FORM_RELEASE,
  },
  {
    path: 'starter-source/solid/src/lib/apis/contact/contactApi.ts',
    until: SOLID_FORM_RELEASE,
  },
  {
    path: 'starter-source/solid/src/lib/apis/contact/index.ts',
    until: SOLID_FORM_RELEASE,
  },
  {
    path: 'starter-source/solid/src/pages/contact/ContactPage.tsx',
    until: SOLID_FORM_RELEASE,
  },
  {
    path: 'starter-source/solid/src/pages/contact/create-contact-form/createContactForm.ts',
    until: SOLID_FORM_RELEASE,
  },
  {
    path: 'starter-source/solid/tanstack-query/src/lib/apis/contact/contactApi.ts',
    until: SOLID_FORM_RELEASE,
  },
  {
    path: 'starter-source/solid/with-form/src/router/router.tsx',
    until: SOLID_FORM_RELEASE,
  },
  {
    path: 'starter-source/solid/tanstack-store/src/lib/store/counter/counterStore.ts',
    until: SOLID_STORE_RELEASE,
  },
  {
    path: 'starter-source/solid/with-store/src/pages/home/HomePage.test.tsx',
    until: SOLID_STORE_RELEASE,
  },
  {
    path: 'starter-source/solid/with-store/src/pages/home/HomePage.tsx',
    until: SOLID_STORE_RELEASE,
  },
  {
    path: 'starter-source/solid/with-store-i18n/src/pages/home/HomePage.test.tsx',
    until: SOLID_STORE_RELEASE,
  },
  {
    path: 'starter-source/solid/with-store-i18n/src/pages/home/HomePage.tsx',
    until: SOLID_STORE_RELEASE,
  },
];

const PARKED_SUITES: readonly ParkedSuite[] = [
  {
    target: 'solid',
    path: 'src/components/ui/text-input/TextInput.test.tsx',
    until: SOLID_FORM_RELEASE,
  },
  {
    target: 'solid',
    path: 'src/lib/apis/contact/contactApi.test.ts',
    until: SOLID_FORM_RELEASE,
  },
  {
    target: 'solid',
    path: 'src/lib/apis/contact/contactEndpoints.test.ts',
    until: SOLID_FORM_RELEASE,
  },
  {
    target: 'solid',
    path: 'src/lib/services/contact-form/contactFormService.test.ts',
    until: SOLID_FORM_RELEASE,
  },
  {
    target: 'solid',
    path: 'src/pages/contact/ContactPage.test.tsx',
    until: SOLID_FORM_RELEASE,
  },
  {
    target: 'solid',
    path: 'src/pages/contact/create-contact-form/createContactForm.test.ts',
    until: SOLID_FORM_RELEASE,
  },
  {
    target: 'solid',
    path: 'src/lib/store/counter/counterStore.test.ts',
    until: SOLID_STORE_RELEASE,
  },
];

const pathsOf = (parked: readonly Parked[]): string[] => {
  return parked
    .map(({ path }) => {
      return path;
    });
};

const workspaceFor = (answers: HostedAnswers, name: string): Workspace => {
  return workspaceOf(name, [{ name, answers }]);
};

const builtFor = (answers: HostedAnswers, name: string): Artifact[] => {
  const workspace = workspaceFor(answers, name);

  return buildArtifacts(workspace);
};

const seededFor = (answers: HostedAnswers, name: string): Artifact[] => {
  const workspace = workspaceFor(answers, name);

  return seedArtifacts(workspace);
};

const textFor = async (overrides: AnswerOverrides, target: string): Promise<string> => {
  const answers = hostedAnswersFor(overrides);
  const artifact = builtFor(answers, 'demo-app')
    .find((candidate) => {
      return candidate.target === target;
    });

  return artifact === undefined ? '' : await shippedAssetsReader(artifact.content);
};

// The record, and the lint wiring `eslintConfigEmitter` and `packageJsonUtils` suites pin.
const SET_BY_THE_ANSWERS = new Set([
  'linteljs.config.json',
  'src/config/linteljs.ts',
  'eslint.config.ts',
  'package.json',
]);

describe('the e2e and stories answers', () => {
  const textsOf = async (overrides: AnswerOverrides): Promise<[string, string][]> => {
    const answers = hostedAnswersFor(overrides);
    const artifacts = [...builtFor(answers, 'demo-app'), ...seededFor(answers, 'demo-app')]
      .filter(({ target }) => {
        return !SET_BY_THE_ANSWERS.has(target);
      });

    const texts = artifacts
      .map(async ({ target, content }): Promise<[string, string]> => {
        const text = await shippedAssetsReader(content);
        const entry: [string, string] = [target, text];

        return entry;
      });

    return Promise.all(texts);
  };

  it.each([
    [{ target: 'react' }, {
      e2e: 'playwright',
      stories: 'storybook',
    }],
    [{
      target: 'react-native',
      testing: 'jest',
    }, { e2e: 'maestro' }],
  ] as const)('emit nothing past the record and the lint wiring yet: %o', async (base, chosen) => {
    const without = await textsOf(base);
    const withChosen = await textsOf({
      ...base,
      ...chosen,
    });

    expect(withChosen).toEqual(without);
  });
});

describe('buildArtifacts', () => {
  it.each(TARGET_IDS)('resolves every artifact for %s', async (target) => {
    const answers = hostedAnswersFor({
      target,
      libraries: ['zod'],
    });
    const artifacts = builtFor(answers, 'demo-app');

    const copies = artifacts
      .flatMap((artifact) => {
        return 'sources' in artifact.content
          ? artifact.content.sources
              .map((source) => {
                const sourcePath = join(TEMPLATES_ROOT, source);

                return access(sourcePath, constants.R_OK);
              })
          : [];
      });

    await Promise.all(copies);

    expect(artifacts.length).toBeGreaterThan(0);
  });

  it.each(TARGET_IDS)('resolves every seeded starter for %s', async (target) => {
    const cases: HostedAnswers[] = [
      hostedAnswersFor({ target }),
      {
        ...hostedAnswersFor({ target }),
        browser: 'firefox',
      },
      {
        ...hostedAnswersFor({ target }),
        router: 'react-router',
      },
      {
        ...hostedAnswersFor({ target }),
        router: 'tanstack-router',
      },
      {
        ...hostedAnswersFor({
          target,
          libraries: [],
        }),
        styling: 'tailwind',
        surfaces: [
          'popup',
          'background',
          'devtools-panel',
        ],
      },
    ];

    const sources = cases
      .flatMap((answers) => {
        return seededFor(answers, 'demo-app')
          .flatMap((artifact) => {
            return 'sources' in artifact.content ? artifact.content.sources : [];
          });
      });

    for (const answers of cases) {
      const targets = seededFor(answers, 'demo-app')
        .map((artifact) => {
          return artifact.target;
        });

      const expected = [...new Set(targets)];
      expect(targets).toEqual(expected);
    }

    const uniqueSources = [...new Set(sources)];
    const accessChecks = uniqueSources
      .map(async (source) => {
        await access(join(TEMPLATES_ROOT, source), constants.R_OK);
      });

    await Promise.all(accessChecks);

    expect(sources.length).toBeGreaterThan(0);
  });

  it.each(TARGET_IDS)('names each path once across both lists for %s', (target) => {
    const answers = hostedAnswersFor({
      target,
      agents: keysOf(ANSWERS.agents.values),
      libraries: ['zod'],
    });
    const artifacts = [...seededFor(answers, 'demo-app'), ...builtFor(answers, 'demo-app')];
    const paths = artifacts
      .map((artifact) => {
        return artifact.target;
      });

    const duplicates = paths
      .filter((path, index) => {
        return paths.indexOf(path) !== index;
      });

    expect(duplicates).toEqual([]);
  });
});

it('keeps next dev from rewriting the agent files a next project owns', async () => {
  const answers = hostedAnswersFor({ target: 'next' });
  const config = seededFor(answers, 'demo-app')
    .find((artifact) => {
      return artifact.target === 'next.config.ts';
    });
  const text = config === undefined ? '' : await shippedAssetsReader(config.content);

  expect(text).toContain('agentRules: false');
});

describe('the page a target serves', () => {
  it.each(TARGET_IDS)('mounts %s on the element its index.html carries', async (target) => {
    const answers = hostedAnswersFor({ target });
    const artifacts = [...seededFor(answers, 'demo-app'), ...builtFor(answers, 'demo-app')];
    const page = artifacts
      .find((artifact) => {
        return artifact.target === 'index.html';
      });

    if (page === undefined) {
      return;
    }

    const html = await shippedAssetsReader(page.content);
    const rootId = /<div id="([^"]+)"><\/div>/u.exec(html)?.[1];
    const entryPath = /<script type="module" src="\/([^"]+)"><\/script>/u.exec(html)?.[1];
    const entry = artifacts
      .find((artifact) => {
        return artifact.target === entryPath;
      });
    const entryText = entry === undefined ? '' : await shippedAssetsReader(entry.content);

    expect(entryText).toMatch(new RegExp(`['"]#?${String(rootId)}['"]`, 'u'));
  });
});

describe('the project the answers write', () => {
  interface Project {
    answers: HostedAnswers;
    artifacts: Artifact[];
    written: Set<string>;
    textOf: (path: string) => Promise<string>;
  }

  const SCRIPT = /\.(?:[cm]?[jt]sx?|vue|svelte|astro)$/u;
  const SPECIFIER = /(?:from |import ?\(?)'([^']+)'/gu;
  // The Claude Code engine provides `claude-code` to the check band.
  const NOT_A_PACKAGE = /^(?:\.|\/|node:|#|~|\$|astro:|virtual:|claude-code$)/u;
  const RESOLVED = [
    '',
    '.ts',
    '.tsx',
    '.vue',
    '.svelte',
    '.astro',
    '/index.ts',
  ];
  // Written by `svelte-kit sync` and the i18n compiler, never by the scaffolder.
  const GENERATED = '.svelte-kit/';

  const projectsFor = (target: TargetId, cases = targetCases(target)): Project[] => {
    // A monorepo case is the widest case moved under apps/, which these path checks read as written at the root.
    return cases
      .filter(({ answers }) => {
        return answers.layout !== 'monorepo';
      })
      .flatMap(({ answers: chosen }) => {
        const variants: Answers[] = [chosen];

        const record = targetFor(chosen);
        const mocks = ANSWERS.mocking.slot(record);

        if (mocks) {
          variants.push({
            ...chosen,
            mocking: 'msw',
            libraries: [],
          });
        }

        if (targetFor(chosen).i18n !== undefined) {
          variants.push({
            ...chosen,
            languages: [...LANGUAGES],
          });
        }

        return variants;
      })
      .map((chosen) => {
        const answers = hostedAnswersFor(chosen);
        const seeded = seededFor(answers, 'demo-app');
        const artifacts = [...seeded, ...builtFor(answers, 'demo-app')];
        const artifactPaths = artifacts
          .map(({ target: path }) => {
            return path;
          });

        const listed = new Set(artifactPaths);

        const writtenPaths = artifacts
          .filter(({ requires = [] }) => {
            return requires
              .every((path) => {
                return listed.has(path);
              });
          })
          .map(({ target: path }) => {
            return path;
          });

        const project: Project = {
          answers,
          artifacts,
          written: new Set(writtenPaths),
          textOf: async (path) => {
            const artifact = artifacts
              .find(({ target: candidate }) => {
                return candidate === path;
              });

            return artifact === undefined ? '' : await shippedAssetsReader(artifact.content);
          },
        };

        return project;
      });
  };

  const scriptsOf = async (project: Project): Promise<[string, string][]> => {
    const writtenPaths = [...project.written];
    const scriptReads = writtenPaths
      .filter((path) => {
        return SCRIPT.test(path);
      })
      .map(async (path): Promise<[string, string]> => {
        const text = await project.textOf(path);
        const script: [string, string] = [path, text];

        return script;
      });

    const scripts = await Promise.all(scriptReads);

    return scripts;
  };

  const specifiersIn = (text: string): string[] => {
    const matches = [...text.matchAll(SPECIFIER)];

    return matches
      .map(([, specifier = '']) => {
        return specifier;
      });
  };

  const aliasedPath = (answers: HostedAnswers, specifier: string): string | undefined => {
    const aliases = {
      ...buildAliases(answers),
      ...targetFor(answers).extraAliases,
    };
    const exact = aliases[specifier];

    if (exact !== undefined) {
      return normalize(exact);
    }

    const wildcard = Object.keys(aliases)
      .find((alias) => {
        const aliasPrefix = alias.slice(0, -1);
        return alias.endsWith('/*') && specifier.startsWith(aliasPrefix);
      });

    if (wildcard === undefined) {
      return undefined;
    }

    const aliasTarget = aliases[wildcard] ?? '';
    const resolved = aliasTarget.replace('*', specifier.slice(wildcard.length - 1));

    return normalize(resolved);
  };

  it.each(TARGET_IDS)('imports no file of its own that a %s project does not write', async (target) => {
    const unresolved = new Set<string>();

    for (const project of projectsFor(target)) {
      const scripts = await scriptsOf(project);

      for (const [path, text] of scripts) {
        for (const specifier of specifiersIn(text)) {
          const stem = specifier.replace(/\.js$/u, '');
          const relativePath = join(dirname(path), stem);
          const base = specifier.startsWith('.')
            ? normalize(relativePath)
            : aliasedPath(project.answers, specifier);

          if (base !== undefined && !base.startsWith(GENERATED) && !RESOLVED
            .some((extension) => {
              return project.written.has(`${base}${extension}`);
            })) {
            unresolved.add(`${path} imports ${specifier}`);
          }
        }
      }
    }

    const actual = [...unresolved];
    expect(actual).toEqual([]);
  });

  const declaredIn = async (project: Project): Promise<Set<string>> => {
    const packageJson = await project.textOf('package.json');
    const entries = [...packageJson.matchAll(/^ {4}"([^"]+)": "/gmu)];
    const declaredNames = entries
      .map(([, name = '']) => {
        return name;
      });

    return new Set(declaredNames);
  };

  const packageOf = (specifier: string): string => {
    const [scope = '', name = ''] = specifier.split('/');

    return specifier.startsWith('@') ? `${scope}/${name}` : scope;
  };

  it.each(TARGET_IDS)('declares every package a %s project imports', async (target) => {
    const undeclared = new Set<string>();

    for (const project of projectsFor(target)) {
      const declared = await declaredIn(project);
      const scripts = await scriptsOf(project);

      for (const [path, text] of scripts) {
        for (const specifier of specifiersIn(text)) {
          const specifierPackage = packageOf(specifier);

          if (!NOT_A_PACKAGE.test(specifier)
            && aliasedPath(project.answers, specifier) === undefined
            && !declared.has(specifierPackage)) {
            undeclared.add(`${path} imports ${specifier}`);
          }
        }
      }
    }

    const actual = [...undeclared];
    expect(actual).toEqual([]);
  });

  it.each(TARGET_IDS)('writes or declares every stylesheet the %s style entry imports', async (target) => {
    const missing = new Set<string>();

    for (const project of projectsFor(target)) {
      const { styleEntry = '' } = targetFor(project.answers);
      const declared = await declaredIn(project);

      const styleText = await project.textOf(styleEntry);
      const styleDir = dirname(styleEntry);

      for (const [, specifier = ''] of styleText.matchAll(/@import "([^"]*)"/gu)) {
        const importedPath = normalize(join(styleDir, specifier));
        const importedPackage = packageOf(specifier);
        const found = specifier.startsWith('.')
          ? project.written.has(importedPath)
          : declared.has(importedPackage);

        if (!found) {
          missing.add(`${styleEntry} imports ${specifier}`);
        }
      }
    }

    const actual = [...missing];
    expect(actual).toEqual([]);
  });

  it.each(TARGET_IDS)('excludes from the %s coverage only files the project writes', (target) => {
    const stale = new Set<string>();

    for (const project of projectsFor(target)) {
      for (const path of targetFor(project.answers).coverageExclude ?? []) {
        if (!path.includes('*') && !project.written.has(path)) {
          stale.add(path);
        }
      }
    }

    const actual = [...stale];
    expect(actual).toEqual([]);
  });

  it.each(TARGET_IDS)('writes every %s starter suite under some answers', (target) => {
    const projects = projectsFor(target);
    const requiring = projects
      .flatMap(({ artifacts }) => {
        return artifacts
          .filter(({ requires }) => {
            return requires !== undefined;
          })
          .map(({ target: path }) => {
            return path;
          });
      });

    const suites = [...new Set(requiring)];
    const targetParked = PARKED_SUITES
      .filter((suite) => {
        return suite.target === target;
      });
    const parked = pathsOf(targetParked);

    const unwritten = suites
      .filter((suite) => {
        return !projects
          .some(({ written }) => {
            return written.has(suite);
          });
      });

    const unparked = unwritten
      .filter((suite) => {
        return !parked.includes(suite);
      });
    expect(unparked).toEqual([]);

    // A parked suite the target no longer lists, or one some project now writes, is due for removal here.
    const liveParked = parked
      .filter((suite) => {
        return !unwritten.includes(suite);
      });
    expect(liveParked).toEqual([]);
  });

  it('reads every starter asset some project is written from, and no other', async () => {
    // The starter cases too, since the pairwise subset may pair a starter only with `testing: none`.
    const starters = starterCases(STARTER_CASES);
    const copiedSources = TARGET_IDS
      .flatMap((target) => {
        const ownStarters = starters
          .filter(({ answers }) => {
            return answers.target === target;
          });

        return projectsFor(target, [...targetCases(target), ...ownStarters])
          .flatMap(({ artifacts }) => {
            return artifacts
              .flatMap(({ content }) => {
                if ('bytes' in content) {
                  const image = [content.bytes];

                  return image;
                }

                return 'sources' in content ? content.sources : [];
              });
          });
      });

    const sources = new Set(copiedSources);
    const starterSource = join(TEMPLATES_ROOT, 'starter-source');
    const entries = await readdir(starterSource, {
      withFileTypes: true,
      recursive: true,
    });
    const assets = entries
      .filter((entry) => {
        return entry.isFile();
      })
      .map((entry) => {
        const assetPath = join(entry.parentPath, entry.name);

        return relative(TEMPLATES_ROOT, assetPath);
      });

    const uniqueSources = [...sources];
    const missingAssets = uniqueSources
      .filter((source) => {
        return source.startsWith('starter-source/') && !assets.includes(source);
      });

    expect(missingAssets).toEqual([]);

    const parked = pathsOf(PARKED_ASSETS);
    const unusedAssets = assets
      .filter((asset) => {
        return !sources.has(asset) && !parked.includes(asset);
      });

    expect(unusedAssets).toEqual([]);

    const liveParked = parked
      .filter((path) => {
        return !assets.includes(path) || sources.has(path);
      });

    expect(liveParked).toEqual([]);
  });
});

describe('the files a webextension surface owns', () => {
  const OWNED: Record<Surface, string[]> = {
    'popup': [
      'index.html',
      'src/lib/mark/mark.css',
      'src/lib/mark/mark.test.ts',
      'src/lib/mark/mark.ts',
      'src/main.ts',
      'src/popup/popup.test.ts',
      'src/popup/popup.ts',
    ],
    'background': [
      'src/background/background.ts',
      'src/background/onInstalled.test.ts',
      'src/background/onInstalled.ts',
    ],
    'devtools-panel': [
      'devtools.html',
      'panel.html',
      'src/devtools/devtools.ts',
      'src/panel/main.ts',
      'src/panel/panel.test.ts',
      'src/panel/panel.ts',
    ],
  };
  const SURFACE_PATH = /^(?:[^/]+\.html|src\/(?:main\.ts|popup\/|background\/|devtools\/|panel\/|lib\/mark\/))/u;
  const SURFACES = keysOf(ANSWERS.surfaces.values);

  const byLocale = (left: string, right: string): number => {
    return left.localeCompare(right, 'en');
  };

  const combinations = SURFACES
    .reduce<Surface[][]>((subsets, surface) => {
      const withSurface = subsets
        .map((subset) => {
          const extended = [...subset, surface];

          return extended;
        });
      const grown = [...subsets, ...withSurface];

      return grown;
    }, [[]])
    .map((surfaces): [string, Surface[]] => {
      const label = surfaces.join(' + ') || 'no surface';
      const row: [string, Surface[]] = [label, surfaces];

      return row;
    });

  it.each(combinations)('writes exactly what %s names', (_label, surfaces) => {
    const answers = {
      ...hostedAnswersFor({ target: 'webextension' }),
      styling: 'tailwind' as const,
      surfaces,
    };
    const artifacts = [...seededFor(answers, 'demo-app'), ...builtFor(answers, 'demo-app')];
    const writtenPaths = artifacts
      .map(({ target: path }) => {
        return path;
      })
      .filter((path) => {
        return SURFACE_PATH.test(path);
      })
      .toSorted(byLocale);
    const expectedPaths = surfaces
      .flatMap((surface) => {
        return OWNED[surface];
      })
      .toSorted(byLocale);
    const { html } = targetFor(answers);

    expect(writtenPaths).toEqual(expectedPaths);
    expect(html).toBe(surfaces.includes('popup') || surfaces.includes('devtools-panel'));
  });

  it.each(['index.html', 'panel.html'])('links %s to an icon the extension ships', async (page) => {
    const answers = {
      ...hostedAnswersFor({ target: 'webextension' }),
      surfaces: ['popup', 'devtools-panel'] satisfies Surface[],
    };
    const artifacts = [...seededFor(answers, 'demo-app'), ...builtFor(answers, 'demo-app')];
    const content = artifacts
      .find(({ target: path }) => {
        return path === page;
      })
      ?.content ?? { text: '' };
    const text = 'text' in content ? content.text : await shippedAssetsReader(content);
    const href = /rel="icon"\s+type="image\/png"\s+href="\/([^"]+)"/u.exec(text)?.[1];
    const paths = artifacts
      .map(({ target: path }) => {
        return path;
      });

    expect(paths).toContain(`public/${href ?? ''}`);
  });
});

describe('the emitted checker against the emitted starter code', () => {
  const CHECKER = 'scripts/checkBannedPatterns.ts';

  const scannedFor = async (target: TargetId): Promise<ScannedArtifact[]> => {
    const builtAnswers = hostedAnswersFor({
      target,
      libraries: [],
      data: 'tanstack-query',
    });
    const seededAnswers = hostedAnswersFor({ target });
    const emitted = builtFor(builtAnswers, 'demo-app')
      .filter((artifact) => {
        return !('text' in artifact.content) && artifact.target !== CHECKER;
      })
      .map((artifact) => {
        const file = {
          target: artifact.target,
          read: async () => {
            const text = await shippedAssetsReader(artifact.content);

            return text;
          },
        };

        return file;
      });
    const copied = seededFor(seededAnswers, 'demo-app')
      .flatMap((artifact) => {
        return 'sources' in artifact.content
          ? artifact.content.sources
              .map((source) => {
                const sourcePath = join(TEMPLATES_ROOT, source);
                const file = {
                  target: artifact.target,
                  read: async () => {
                    const text = await readFile(sourcePath, 'utf8');

                    return text;
                  },
                };

                return file;
              })
          : [];
      });
    const files = [...emitted, ...copied];
    const typescriptFiles = files
      .filter(({ target: path }) => {
        return /\.[cm]?tsx?$/.test(path);
      });

    const texts = typescriptFiles
      .map(async ({ target: path, read }) => {
        const text = await read();
        const scanned: ScannedArtifact = {
          target: path,
          text,
        };

        return scanned;
      });

    const scanned = await Promise.all(texts);

    return scanned;
  };

  it.each(TARGET_IDS)('passes on everything %s is generated with', async (target) => {
    const tempPrefix = join(tmpdir(), 'linteljs-floor-');
    const cwd = await mkdtemp(tempPrefix);

    try {
      const checker = await textFor({ target }, CHECKER);
      const scanned = await scannedFor(target);

      const scriptsDir = join(cwd, dirname(CHECKER));

      await mkdir(scriptsDir, { recursive: true });
      await writeFile(join(cwd, CHECKER), checker, 'utf8');

      for (const file of scanned) {
        const filePath = join(cwd, file.target);

        await mkdir(dirname(filePath), { recursive: true });
        await writeFile(filePath, file.text, 'utf8');
      }

      const actual = [
        scanned
          .some(({ target: path }) => {
            return path === 'scripts/typecheckStaged.ts';
          }),
        scanned
          .filter(({ target: path }) => {
            return path.startsWith('src/');
          }).length > 1,
      ];
      const expected = [true, true];
      expect(actual).toEqual(expected);

      const { status, stderr } = spawnSync(
        execPath,
        [CHECKER, ...scanned
          .map(({ target: path }) => {
            return path;
          })],
        {
          cwd,
          encoding: 'utf8',
        },
      );

      expect(`${String(status)}\n${stderr}`).toBe('0\n');
    }
    finally {
      await rm(cwd, {
        recursive: true,
        force: true,
      });
    }
  });
});

describe('the managed record', () => {
  const removableOf = async (overrides: AnswerOverrides): Promise<string[]> => {
    const tempPrefix = join(tmpdir(), 'linteljs-managed-');
    const cwd = await mkdtemp(tempPrefix);
    const written = join(cwd, MANAGED_PATH);

    try {
      const managedText = await textFor(overrides, MANAGED_PATH);

      await mkdir(dirname(written), { recursive: true });
      await writeFile(written, managedText, 'utf8');

      const removable = await managedPathsReader(cwd);

      return removable;
    }
    finally {
      await rm(cwd, {
        recursive: true,
        force: true,
      });
    }
  };

  const byCodeUnit = (left: string, right: string): number => {
    return left < right ? -1 : Number(left > right);
  };

  it.each<[string, AnswerOverrides]>([
    ['the defaults', {}],
    ['every agent, zod and npm', {
      agents: [
        'claude-code',
        'codex',
        'copilot',
        'cursor',
      ],
      libraries: ['zod'],
      packageManager: 'npm',
    }],
    ['no agent and no suite', {
      agents: [],
      testing: 'none',
    }],
    ['yarn', { packageManager: 'yarn' }],
  ])('orders %s by locale rather than by code unit', async (_case, overrides) => {
    const removable = await removableOf(overrides);

    const localeOrder = removable
      .toSorted((left, right) => {
        return left.localeCompare(right, 'en');
      });
    const codeUnitOrder = removable.toSorted(byCodeUnit);

    expect(removable).toEqual(localeOrder);
    expect(removable).not.toEqual(codeUnitOrder);
  });
});

describe('the monorepo layout', () => {
  it('writes the app under apps/<name> and the tooling at the root', () => {
    const answers = hostedAnswersFor({ layout: 'monorepo' });

    const targets = [...seededFor(answers, '@acme/shop'), ...builtFor(answers, '@acme/shop')]
      .map((artifact) => {
        return artifact.target;
      });

    expect(targets).toEqual(expect.arrayContaining([
      'apps/shop/package.json',
      'package.json',
      'apps/shop/eslint.config.ts',
      'eslint.config.ts',
      'apps/shop/src/main.tsx',
      '.husky/pre-commit',
      'linteljs.config.json',
      MANAGED_PATH,
    ]));

    const strays = targets
      .filter((target) => {
        return target.startsWith('src/') || target === 'vite.config.ts';
      });

    expect(strays).toEqual([]);
  });
});

describe('projectArtifacts', () => {
  it('writes a TypeScript package\'s own files under packages/<name>, and no root file', () => {
    const answers = packageAnswersOf(hostedAnswersFor({
      target: 'react',
      layout: 'monorepo',
    }));

    const targets = projectArtifacts({ name: 'lib', answers })
      .map((artifact) => {
        return artifact.target;
      });

    expect(targets).toEqual(expect.arrayContaining([
      'packages/lib/package.json',
      'packages/lib/eslint.config.ts',
      'packages/lib/tsconfig.json',
      'packages/lib/lint-staged.config.js',
      'packages/lib/tsdown.config.ts',
      'packages/lib/src/index.ts',
    ]));

    const outside = targets
      .filter((target) => {
        return !target.startsWith('packages/lib/');
      });

    expect(outside).toEqual([]);
  });
});

describe('a workspace of several projects', () => {
  const projectsFor = (): Workspace => {
    const web = hostedAnswersFor({ target: 'react', layout: 'monorepo' });
    const admin = hostedAnswersFor({ target: 'vue', layout: 'monorepo' });
    const lib = hostedAnswersFor({ target: 'typescript', layout: 'monorepo' });

    return workspaceOf('acme', [
      { name: 'web', answers: web },
      { name: 'admin', answers: admin },
      { name: 'lib', answers: lib },
    ]);
  };

  it('writes each path once, every app under apps/<n> and a package under packages/<n>', () => {
    const workspace = projectsFor();
    const targets = [...seedArtifacts(workspace), ...buildArtifacts(workspace)]
      .map((artifact) => {
        return artifact.target;
      });
    const unique = new Set(targets);

    expect(targets).toHaveLength(unique.size);

    expect(targets).toEqual(expect.arrayContaining([
      'apps/web/package.json',
      'apps/admin/package.json',
      'packages/lib/package.json',
      'package.json',
      'pnpm-workspace.yaml',
      'README.md',
      'linteljs.config.json',
      MANAGED_PATH,
    ]));
  });

  it('writes the root manifest and README from the root emitters', () => {
    const workspace = projectsFor();
    const rootTargets = [
      ...Object.values(ROOT_EMITTERS),
      ...Object.values(ROOT_SEED_EMITTERS),
    ]
      .flatMap((emit) => {
        return emit(workspace);
      })
      .map((artifact) => {
        return artifact.target;
      });

    expect(rootTargets).toEqual(expect.arrayContaining(['package.json', 'README.md']));
  });
});

// The rule copies are per target by design; every other root file is the workspace's alone.
const RULE_COPIES = [
  '.cursor/rules/',
  '.github/instructions/',
  '.agents/rules/',
  'plugins/linteljs/skills/linteljs/references/',
];

describe('the root files a project writes', () => {
  const rootTextsFor = async (target: TargetId): Promise<Map<string, string>> => {
    const answers = hostedAnswersFor({
      target,
      layout: 'monorepo',
      agents: keysOf(ANSWERS.agents.values),
    });
    const workspace = workspaceFor(answers, 'demo-app');
    const fromRootEmitters = [
      ...Object.values(ROOT_EMITTERS),
      ...Object.values(ROOT_SEED_EMITTERS),
    ]
      .flatMap((emit) => {
        return emit(workspace);
      })
      .map((artifact) => {
        return artifact.target;
      });
    const rooted = [...seedArtifacts(workspace), ...buildArtifacts(workspace)]
      .filter(({ target: path }) => {
        const copied = RULE_COPIES
          .some((copy) => {
            return path.startsWith(copy);
          });

        return atRoot(path) && !copied && path !== MANAGED_PATH && !fromRootEmitters.includes(path);
      });
    const entries = await Promise.all(rooted
      .map(async (artifact) => {
        const text = await shippedAssetsReader(artifact.content);
        const entry: [string, string] = [artifact.target, text];

        return entry;
      }));

    return new Map(entries);
  };

  it.each(TARGET_IDS)('is the same for %s as for react, rule copies aside', async (target) => {
    const expected = await rootTextsFor('react');
    const actual = await rootTextsFor(target);
    const expectedTexts = Object.fromEntries(expected);
    const actualTexts = Object.fromEntries(actual);

    expect(actualTexts).toEqual(expectedTexts);
  });
});
