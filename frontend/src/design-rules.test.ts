/**
 * Design rules
 *
 * Static checks of the design system rules (the documentation site's Development page,
 * https://eero-ui-docs.pages.dev/project/development/) over every Svelte component, so a pull
 * request that breaks one fails CI with the file and the rule. The rendered checks (accessibility, reflow, safety tags) live in
 * `scripts/check-pages.mjs`.
 *
 * An exemption names the file and says why. Add one only when the rule cannot apply, never to get
 * a change through.
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { describe, it, expect } from 'vitest';

const SRC = join(__dirname);

function svelteFiles(dir: string): string[] {
	return readdirSync(dir).flatMap((name) => {
		const path = join(dir, name);
		if (statSync(path).isDirectory()) return svelteFiles(path);
		return name.endsWith('.svelte') ? [path] : [];
	});
}

const FILES = svelteFiles(SRC).map((path) => {
	const rel = relative(SRC, path).split(sep).join('/');
	const raw = readFileSync(path, 'utf8');
	// Comments may describe what a rule forbids; only code counts.
	const code = raw.replace(/<!--[\s\S]*?-->/g, '').replace(/\/\*[\s\S]*?\*\//g, '');
	const style = [...code.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)].map((m) => m[1]).join('\n');
	const markup = code.replace(/<style[^>]*>[\s\S]*?<\/style>/g, '');
	return { rel, style, markup };
});

/**
 * Topology nodes are drawn for the @xyflow map canvas at a fixed zoom-independent size, with
 * their own measurements (see .claude/rules/svelte-flow-diagrams.md in the context repo).
 */
const CANVAS_SIZED = (rel: string) =>
	rel.startsWith('lib/components/topology/') ||
	// These plugin components also render fixed-size nodes and controls on an xyflow canvas.
	rel === 'lib/plugins/virtualization/ProxmoxNode.svelte' ||
	rel === 'lib/plugins/virtualization/VirtualizationMap.svelte';

function violations(
	check: (file: (typeof FILES)[number]) => string[],
	exempt: (rel: string) => boolean = () => false
): string[] {
	return FILES.filter((f) => !exempt(f.rel)).flatMap((f) => check(f).map((v) => `${f.rel}: ${v}`));
}

describe('design rules', () => {
	it('finds the components it checks', () => {
		expect(FILES.length).toBeGreaterThan(100);
	});

	it('uses colour tokens, never colour literals', () => {
		expect(
			violations((f) =>
				[...f.style.matchAll(/#[0-9a-fA-F]{3,8}\b|\b(?:rgba?|hsla?)\(/g)].map((m) => m[0])
			)
		).toEqual([]);
	});

	it('uses type tokens for font size and weight', () => {
		expect(
			violations(
				(f) =>
					[...f.style.matchAll(/font-size:\s*[0-9.]+(?:px|rem|em)\b|font-weight:\s*\d+/g)].map(
						(m) => m[0]
					),
				CANVAS_SIZED
			)
		).toEqual([]);
	});

	it('uses radius tokens', () => {
		expect(
			violations(
				(f) => [...f.style.matchAll(/border-radius:\s*[1-9][0-9.]*px/g)].map((m) => m[0]),
				CANVAS_SIZED
			)
		).toEqual([]);
	});

	it('uses space tokens for margin, padding and gap', () => {
		expect(
			violations(
				(f) =>
					[...f.style.matchAll(/(?:margin|padding|gap)[a-z-]*:\s*([^;}]*)/g)]
						.filter((m) => /(?<![\w.-])(?:[2-9]|[1-9]\d+)(?:\.\d+)?px/.test(m[1]))
						.map((m) => m[0].trim()),
				CANVAS_SIZED
			)
		).toEqual([]);
	});

	it('keeps styles out of markup', () => {
		// Runtime measurements (virtual scroll spacers) and the hidden icon sprite are the only
		// inline styles, static or expression-valued; everything else is a class.
		const allowed = new Set([
			'lib/components/common/VirtualBody.svelte',
			'lib/icons/IconSprite.svelte'
		]);
		expect(
			violations(
				(f) => [...f.markup.matchAll(/\sstyle=(?:"[^"]*"|\{[^}]*\})/g)].map((m) => m[0].trim()),
				(rel) => allowed.has(rel)
			)
		).toEqual([]);
	});

	it('renders tables only through DataTable', () => {
		// The table components themselves, and the confirm dialog's small before/after diff
		// (dialogs are exempt from the three views).
		const allowed = new Set([
			'lib/components/common/DataTable.svelte',
			'lib/components/common/VirtualBody.svelte',
			'lib/components/common/TableViewSwitch.svelte',
			'lib/components/common/ConfirmDialog.svelte'
		]);
		expect(
			violations(
				(f) => (/<table\b/.test(f.markup) ? ['<table>'] : []),
				(rel) => allowed.has(rel)
			)
		).toEqual([]);
	});

	it('uses PageHeader or DetailHeader instead of a hand-written header', () => {
		const allowed = new Set([
			'lib/components/common/PageHeader.svelte',
			'lib/components/shell/TopBar.svelte',
			// Draggable canvas-node heading, not a page header.
			'lib/plugins/virtualization/ProxmoxNode.svelte'
		]);
		expect(
			violations(
				(f) => (/<header\b/.test(f.markup) ? ['<header>'] : []),
				(rel) => allowed.has(rel)
			)
		).toEqual([]);
	});

	it('gives every Button an explicit variant', () => {
		expect(
			violations((f) =>
				[...f.markup.matchAll(/<Button\b((?:[^>{]|\{[^}]*\})*)>/g)]
					.filter((m) => !/\bvariant\b/.test(m[1]) && !m[1].includes('{...'))
					.map((m) => `<Button${m[1].replace(/\s+/g, ' ').slice(0, 60)}>`)
			)
		).toEqual([]);
	});

	it('formats rates only through format-rate', () => {
		// A rate built by hand ("55.0 Mbps", "1.2 Gbps") drifts from formatMbps.
		expect(
			violations((f) =>
				[...f.markup.matchAll(/\$\{[^}]*\}\s*[GM]bps|toFixed\([^)]*\)\s*\}?\s*[GM]bps/g)].map(
					(m) => m[0]
				)
			)
		).toEqual([]);
	});
});
