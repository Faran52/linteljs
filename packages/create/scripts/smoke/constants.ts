// What package.json `files` keeps out of the tarball, under `templates/`.
export const LEFT_OUT = [
  /^codegen\//u,
  /^[^/]+\/tsconfig\.json$/u,
  /^project\/(?:scripts|plugins)\/.*\.test\.tsx?$/u,
  /^project\/packageManager\/.*\.test\.ts$/u,
  /^project\/plugins\/linteljs\/(?:hooks\/)?tsconfig(?:\.node)?\.json$/u,
  /^project\/plugins\/linteljs\/hooks\/(?:checkRecord|commitGate)Hook\.ts$/u,
  /^project\/typeSafety\/relaxed\/src\/typings\/tsconfig\.json$/u,
];
