// @ts-check

import mdx from '@astrojs/mdx';
import sitemap from '@astrojs/sitemap';
import { defineConfig, fontProviders } from 'astro/config';

// Load .env from the project folder (existing env vars take precedence).
try {
	process.loadEnvFile();
} catch {
	// No .env file: rely on variables already set in the environment.
}

// Validate APP_URL before Astro starts, even if no code reads it yet.
if (!process.env.APP_URL) {
	throw new Error('Missing required environment variable: APP_URL. Define it in .env (see .env.example).');
}

// https://astro.build/config
export default defineConfig({
	site: 'https://example.com',
	integrations: [mdx(), sitemap()],
	server: {
		allowedHosts: ['clever-forest-44yz.localtest.me'],
	},
	fonts: [
		{
			provider: fontProviders.local(),
			name: 'Atkinson',
			cssVariable: '--font-atkinson',
			fallbacks: ['sans-serif'],
			options: {
				variants: [
					{
						src: ['./src/assets/fonts/atkinson-regular.woff'],
						weight: 400,
						style: 'normal',
						display: 'swap',
					},
					{
						src: ['./src/assets/fonts/atkinson-bold.woff'],
						weight: 700,
						style: 'normal',
						display: 'swap',
					},
				],
			},
		},
	],
});
