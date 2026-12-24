export const COMPONENT_FILE = /\.(?:vue|svelte|astro)$/u;

// The script blocks of a component, and the frontmatter an `.astro` file opens with.
export const COMPONENT_CODE = /(?<=<script\b[^>]*>).*?(?=<\/script>)|(?<=^---\n).*?(?=\n---)/gsu;

// What Jest and Vitest call to load a module past its mock.
export const ACTUAL_CALLS = [
  'requireActual',
  'importActual',
];
