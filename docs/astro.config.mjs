// @ts-check
import { defineConfig } from 'astro/config';
import starlight from '@astrojs/starlight';
import starlightLlmsTxt from 'starlight-llms-txt';

// https://astro.build/config
export default defineConfig({
	// Served from the root of the Cloudflare Pages domain, so no `base`.
	site: 'https://eero-ui-docs.pages.dev',
	integrations: [
		starlight({
			title: 'eero-ui',
			description:
				'Self-hosted web dashboard for Eero mesh Wi-Fi networks: install it with Docker, sign in with a one-time code, monitor devices and eeros, change network settings, and keep your own metrics history.',
			social: [
				{ icon: 'github', label: 'GitHub', href: 'https://github.com/fulviofreitas/eero-ui' },
			],
			editLink: {
				baseUrl: 'https://github.com/fulviofreitas/eero-ui/edit/master/docs/',
			},
			// Pagefind full-text search is built into Starlight; stated explicitly.
			pagefind: true,
			lastUpdated: false,
			logo: { src: './src/assets/logo.png', alt: '', replacesTitle: false },
			favicon: '/favicon.png',
			titleDelimiter: '·',
			head: [{ tag: 'meta', attrs: { name: 'theme-color', content: '#0a0d12' } }],
			customCss: ['./src/styles/theme.css', './src/styles/site.css', './src/styles/reference.css'],
			components: {
				Hero: './src/components/Hero.astro',
				MarkdownContent: './src/components/MarkdownContent.astro',
			},
			expressiveCode: {
				themes: ['github-dark-default', 'github-light-default'],
				styleOverrides: {
					borderRadius: '0.65rem',
					borderColor: 'var(--ea-border-strong)',
					codeFontFamily: "'JetBrains Mono Variable', ui-monospace, SFMono-Regular, Menlo, monospace",
					codeFontSize: '0.8125rem',
					codeLineHeight: '1.7',
					uiFontFamily: "'Inter Variable', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
					codePaddingBlock: '0.9rem',
					codePaddingInline: '1.1rem',
					frames: {
						shadowColor: 'transparent',
						editorActiveTabIndicatorTopColor: 'transparent',
						editorActiveTabIndicatorBottomColor: 'var(--sl-color-accent)',
					},
				},
			},
			plugins: [
				// Machine-readable docs for AI agents: /llms.txt, /llms-full.txt, /llms-small.txt
				// and one file per custom set under /_llms-txt/.
				starlightLlmsTxt({
					projectName: 'eero-ui',
					description:
						'eero-ui is a self-hosted web dashboard for Eero mesh Wi-Fi networks. One Docker image runs a FastAPI backend (which proxies the eero cloud through the eero-api SDK, serves the SvelteKit app, and collects metrics) and an embedded VictoriaMetrics store bound to loopback. Only port 8000 is exposed.',
					details:
						'- Run it with `docker run -p 8000:8000 -v eero-data:/data -e EERO_DASHBOARD_SESSION_SECRET=... ghcr.io/fulviofreitas/eero-ui:latest`.\n- Every setting is an `EERO_DASHBOARD_*` environment variable. Writes that are not verified against a live network stay disabled unless `EERO_DASHBOARD_EXPERIMENTAL_WRITES=true`.\n- The REST API lives under `/api`. Every POST, PUT, PATCH, and DELETE needs the header `X-Requested-With: eero-ui`. DNS and DHCP writes restart every eero in the mesh.',
					customSets: [
						{
							label: 'Guides',
							description:
								'Installation, configuration, and task-oriented guides for each screen of the dashboard.',
							paths: ['getting-started/**', 'installation', 'configuration/**', 'guides/**'],
						},
						{
							label: 'REST API reference',
							description:
								'Every /api endpoint with its method, path, auth, write gates, rate limits, parameters, request and response shapes, and status codes.',
							paths: ['reference/api/**'],
						},
					],
					promote: ['index*', 'getting-started/**', 'installation'],
					demote: ['project/**'],
				}),
			],
			sidebar: [
				{
					label: 'Start here',
					items: [
						{ label: 'Introduction', slug: 'getting-started/introduction' },
						{ label: 'Installation', slug: 'installation' },
						{ label: 'Quick start', slug: 'getting-started/quick-start' },
					],
				},
				{
					label: 'Configure',
					items: [
						{ label: 'Environment variables', slug: 'configuration/environment-variables' },
						{ label: 'Authentication and sessions', slug: 'configuration/authentication' },
						{ label: 'Write gates', slug: 'configuration/write-gates' },
						{ label: 'Reverse proxy and TLS', slug: 'configuration/reverse-proxy' },
					],
				},
				{
					label: 'Use the dashboard',
					items: [
						{ label: 'Dashboard and networks', slug: 'guides/dashboard' },
						{ label: 'Devices', slug: 'guides/devices' },
						{ label: 'Eeros', slug: 'guides/eeros' },
						{ label: 'Profiles and schedules', slug: 'guides/profiles-and-schedules' },
						{ label: 'Network settings', slug: 'guides/network-settings' },
						{ label: 'Metrics and charts', slug: 'guides/metrics-and-charts' },
						{ label: 'Account', slug: 'guides/account' },
					],
				},
				{
					label: 'Reference',
					items: [
						{
							label: 'REST API',
							collapsed: true,
							items: [{ autogenerate: { directory: 'reference/api' } }],
						},
						{ label: 'Metrics', slug: 'reference/metrics' },
						{ label: 'Security', slug: 'reference/security' },
						{ label: 'Architecture', slug: 'reference/architecture' },
						{ label: 'Error types', slug: 'reference/errors' },
					],
				},
				{
					label: 'Help',
					collapsed: true,
					items: [
						{ label: 'FAQ', slug: 'faq' },
						{ label: 'Troubleshooting', slug: 'troubleshooting' },
					],
				},
				{
					label: 'Project',
					collapsed: true,
					items: [
						{ label: 'Upgrading to 6.0', slug: 'project/upgrading-to-6' },
						{ label: 'Development', slug: 'project/development' },
						{ label: 'CI/CD', slug: 'project/ci-cd' },
						{ label: 'Dependency updates', slug: 'project/dependency-updates' },
						{ label: 'Roadmap', slug: 'project/roadmap' },
						{ label: 'Contributing', slug: 'project/contributing' },
						{ label: 'Use with AI agents', slug: 'project/ai-agents' },
						{
							label: 'Changelog',
							link: 'https://github.com/fulviofreitas/eero-ui/blob/master/CHANGELOG.md',
							attrs: { target: '_blank', rel: 'noopener' },
						},
					],
				},
			],
		}),
	],
});
