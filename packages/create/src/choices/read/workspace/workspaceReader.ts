import { join } from 'node:path';

import { omit, pick } from 'es-toolkit';

import { type Host } from '@config/types';

import { isJsonObject, parsedAs } from '@utils/objectUtils';

import { parseLinteljsConfig, WORKSPACE_KEYS } from '@answers';
import { CONFIG_PATH, LEGACY_CONFIG_PATH } from '@answers/constants';
import { isShare } from '@assemble/utils/shareUtils';
import { entryExists, readIfPresent } from '@disk';

import { Refused } from '../../errors/refused/refusedError';
import { shellOffersOf } from '../../utils/shellUtils';
import { type CatalogOf } from '../catalogs/catalogsReader';
import { type Answered, type Question } from '../manifest/manifestReader';

interface ProjectRecord extends Answered {
  name?: string;
}

interface WorkspaceRecord extends Omit<Answered, keyof Host>, Host {
  projects: [ProjectRecord, ...ProjectRecord[]];
}

export interface RecordedProject {
  name?: string;
  // The workspace's answers included.
  answered: Answered;
}

export interface RecordedWorkspace {
  // The root package.json's name, where it has one.
  rootName?: string;
  host: Host;
  answers: Answered;
  projects: [RecordedProject, ...RecordedProject[]];
}

interface NamedManifest {
  name: string;
}

// parseLinteljsConfig has read the text strictly by then.
const isRecord = (value: unknown): value is WorkspaceRecord => {
  return isJsonObject(value);
};

const isNamed = (value: unknown): value is NamedManifest => {
  return isShare(value) && typeof value['name'] === 'string';
};

// The answers as linteljs.config.json records them: the parsed config leaves out each `none`, which would then read as
// unanswered.
export const workspaceReader = async (
  root: string,
  questions: readonly Question[],
  catalogOf: CatalogOf,
): Promise<RecordedWorkspace> => {
  const text = await readIfPresent(join(root, CONFIG_PATH));

  if (text !== null) {
    parseLinteljsConfig(text, (target) => {
      const catalog = catalogOf(target);

      return shellOffersOf(questions, catalog);
    });
  }

  const record = parsedAs(text, isRecord);

  if (record === null) {
    const hasLegacy = await entryExists(join(root, LEGACY_CONFIG_PATH));

    throw new Refused(hasLegacy
      ? `${LEGACY_CONFIG_PATH} is from 1.x and is not read: run create --existing and answer again, then delete it`
      : `there is no ${CONFIG_PATH} here: run this in the root of a workspace linteljs wrote`);
  }

  const answers = pick(record, WORKSPACE_KEYS);

  const projectOf = (project: ProjectRecord): RecordedProject => {
    const recorded: RecordedProject = {
      ...pick(project, ['name']),
      answered: {
        ...omit(project, ['name']),
        ...answers,
      },
    };

    return recorded;
  };

  const manifestText = await readIfPresent(join(root, 'package.json'));
  const manifest = parsedAs(manifestText, isNamed);
  const [first, ...rest] = record.projects;
  const workspace: RecordedWorkspace = {
    ...(manifest === null ? {} : { rootName: manifest.name }),
    host: pick(record, [
      'packageManager',
      'packageManagerVersion',
      'nodeVersion',
    ]),
    answers,
    projects: [projectOf(first), ...rest.map(projectOf)],
  };

  return workspace;
};
