import { config } from '@n8n/node-cli/eslint';

export default [
	{ ignores: ['tests/**', 'vitest.config.ts', '.superpowers/**', 'docs/**'] },
	...config,
];
