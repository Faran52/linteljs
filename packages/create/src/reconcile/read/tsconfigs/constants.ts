// The first one a project has: vue-tsc also follows what a component imports.
export const COMPILERS: readonly string[] = ['node_modules/vue-tsc/bin/vue-tsc.js', 'node_modules/typescript/bin/tsc'];

// An option it lacks, a config it could not read, or its own crash: the list is then short or none.
export const UNLISTED = /error TS(?:5023|5083|6053)\b|^Node\.js v/mu;
