import { defineConfig } from 'vitest/config';
import path from 'path';

export default defineConfig({
	test: {
		globals: true,
		environment: 'node',
		alias: {
			'n8n-workflow': path.resolve(__dirname, 'node_modules/n8n-workflow/dist/cjs/index.js'),
		},
	},
});
