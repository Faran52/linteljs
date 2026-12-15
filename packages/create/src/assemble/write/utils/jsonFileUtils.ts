export interface JsonFile {
  path: string;
  content: string;
}

export const jsonFileOf = (path: string, value: object): JsonFile => {
  const file: JsonFile = {
    path,
    content: `${JSON.stringify(value, null, 2)}\n`,
  };

  return file;
};
