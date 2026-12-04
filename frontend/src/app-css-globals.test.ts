/**
 * Guards for global classes promoted into app.css, so pages stop carrying local copies:
 * - the section rail's `.nav-item` anatomy lives next to `.with-rail` / `.rail`;
 * - `.segmented` scrolls inside itself on narrow screens instead of widening the page.
 */

import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const read = (path: string) => readFileSync(fileURLToPath(new URL(path, import.meta.url)), 'utf8');
const css = read('./app.css');

function rule(selector: string): string {
	const start = css.indexOf(`\n${selector} {`);
	expect(start, `${selector} is defined in app.css`).toBeGreaterThan(-1);
	return css.slice(start, css.indexOf('}', start));
}

describe('app.css global classes', () => {
	it('styles the rail nav items, including hover and the current page', () => {
		expect(rule('.rail .nav-item')).toMatch(/display: flex/);
		expect(rule('.rail .nav-item:hover')).toMatch(/background/);
		expect(rule(".rail .nav-item[aria-current='page']")).toMatch(/--color-accent-subtle/);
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
});
