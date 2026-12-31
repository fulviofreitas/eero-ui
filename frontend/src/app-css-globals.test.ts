/**
 * Guards for global classes promoted into app.css, so pages stop carrying local copies:
 * - the `.nav-item` anatomy (settings rail and app sidebar) lives next to `.with-rail` / `.rail`;
 * - `.segmented` scrolls inside itself on narrow screens instead of widening the page.
 */

import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const read = (path: string) => readFileSync(fileURLToPath(new URL(path, import.meta.url)), 'utf8');
const css = read('./app.css').replace(/\r\n/g, '\n');

function rule(selector: string): string {
	const start = css.indexOf(`\n${selector} {`);
	expect(start, `${selector} is defined in app.css`).toBeGreaterThan(-1);
	return css.slice(start, css.indexOf('}', start));
}

describe('app.css global classes', () => {
	it('styles nav items (settings rail and sidebar), including hover and the current page', () => {
		expect(rule('.nav-item')).toMatch(/display: flex/);
		expect(rule('.nav-item:hover')).toMatch(/background/);
		expect(rule(".nav-item[aria-current='page']")).toMatch(/--color-accent-subtle/);
	});

	it('keeps only the taller row height in the sidebar, not a second copy of .nav-item', () => {
		const sidebar = read('./lib/components/shell/Sidebar.svelte');
		expect(sidebar).not.toMatch(/\.nav-item:hover/);
		expect(sidebar).not.toMatch(/\.nav-item\[aria-current='page'\] \{/);
	});

	it('keeps no scoped .nav-item copy in the network settings layout', () => {
		expect(read('./routes/network/[id]/+layout.svelte')).not.toMatch(/^\s*\.nav-item/m);
	});

	it('lets a segmented control scroll on narrow screens', () => {
		const segmented = rule('.segmented');
		expect(segmented).toMatch(/max-width: 100%/);
		expect(segmented).toMatch(/overflow-x: auto/);
		expect(segmented).toMatch(/scrollbar-width: thin/);
	});

	it('keeps tabs from drawing a stray vertical scrollbar while still scrolling sideways', () => {
		const tabs = rule('.tabs');
		expect(tabs).toMatch(/overflow-x: auto/);
		expect(tabs).toMatch(/overflow-y: hidden/);
		// The baseline and the selected bar stay inside the box: nothing hangs below it.
		expect(tabs).not.toMatch(/border-bottom/);
		expect(rule(".tab[aria-selected='true']::after")).toMatch(/bottom: 0;/);
	});

	it('gives the default (secondary) button its own rule next to the base .btn look', () => {
		expect(rule('.btn,\n.btn-secondary')).toMatch(/background: var\(--color-bg-muted\)/);
	});
});
