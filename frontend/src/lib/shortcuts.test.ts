import { describe, it, expect } from 'vitest';
import {
	createGoSequence,
	GO_SHORTCUTS,
	isCommandPaletteShortcut,
	isSearchKey,
	isShortcutsHelpKey,
	isTypingTarget,
	SEQUENCE_TIMEOUT_MS,
	shortcuts
} from './shortcuts';

function keydown(init: Partial<KeyboardEventInit> & { key: string }): KeyboardEvent {
	return new KeyboardEvent('keydown', init);
}

describe('isCommandPaletteShortcut', () => {
	it('matches Ctrl+K', () => {
		expect(isCommandPaletteShortcut(keydown({ key: 'k', ctrlKey: true }))).toBe(true);
	});

	it('matches Cmd+K (metaKey)', () => {
		expect(isCommandPaletteShortcut(keydown({ key: 'K', metaKey: true }))).toBe(true);
	});

	it('does not match a bare K', () => {
		expect(isCommandPaletteShortcut(keydown({ key: 'k' }))).toBe(false);
	});
});

describe('isShortcutsHelpKey', () => {
	it('matches a bare "?"', () => {
		expect(isShortcutsHelpKey(keydown({ key: '?' }))).toBe(true);
	});

	it('does not match "?" with a modifier held', () => {
		expect(isShortcutsHelpKey(keydown({ key: '?', ctrlKey: true }))).toBe(false);
		expect(isShortcutsHelpKey(keydown({ key: '?', metaKey: true }))).toBe(false);
		expect(isShortcutsHelpKey(keydown({ key: '?', altKey: true }))).toBe(false);
	});
});

describe('isTypingTarget', () => {
	it('is true for input, textarea and contenteditable elements', () => {
		expect(isTypingTarget(document.createElement('input'))).toBe(true);
		expect(isTypingTarget(document.createElement('textarea'))).toBe(true);

		const editable = document.createElement('div');
		editable.contentEditable = 'true';
		expect(isTypingTarget(editable)).toBe(true);
	});

	it('is false for a plain element or null', () => {
		expect(isTypingTarget(document.createElement('div'))).toBe(false);
		expect(isTypingTarget(null)).toBe(false);
	});
});

describe('isSearchKey', () => {
	it('matches a bare "/" only', () => {
		expect(isSearchKey(keydown({ key: '/' }))).toBe(true);
		expect(isSearchKey(keydown({ key: '/', ctrlKey: true }))).toBe(false);
		expect(isSearchKey(keydown({ key: '?' }))).toBe(false);
	});
});

describe('isTypingTarget (select)', () => {
	it('treats a select as a typing target', () => {
		expect(isTypingTarget(document.createElement('select'))).toBe(true);
	});
});

describe('createGoSequence', () => {
	it('returns the target for each "g" + key shortcut', () => {
		for (const { key, target } of GO_SHORTCUTS) {
			const seq = createGoSequence();
			expect(seq.handle(keydown({ key: 'g' }))).toBeNull();
			expect(seq.pending).toBe(true);
			expect(seq.handle(keydown({ key }))).toBe(target);
			expect(seq.pending).toBe(false);
		}
	});

	it('expires after the timeout and ignores keys without a leading "g"', () => {
		let now = 0;
		const seq = createGoSequence(() => now);
		expect(seq.handle(keydown({ key: 'd' }))).toBeNull();
		seq.handle(keydown({ key: 'g' }));
		now = SEQUENCE_TIMEOUT_MS + 1;
		expect(seq.handle(keydown({ key: 'd' }))).toBeNull();
	});

	it('resets on a modifier or an unknown second key', () => {
		const seq = createGoSequence();
		seq.handle(keydown({ key: 'g' }));
		expect(seq.handle(keydown({ key: 'd', ctrlKey: true }))).toBeNull();
		expect(seq.handle(keydown({ key: 'd' }))).toBeNull();
		seq.handle(keydown({ key: 'g' }));
		expect(seq.handle(keydown({ key: 'z' }))).toBeNull();
		expect(seq.handle(keydown({ key: 'd' }))).toBeNull();
	});
});

describe('shortcuts table', () => {
	it('lists search, help, close and every go-to shortcut once', () => {
		const ids = shortcuts.map((s) => s.id);
		expect(new Set(ids).size).toBe(ids.length);
		expect(ids).toEqual(
			expect.arrayContaining(['command-palette', 'search', 'shortcuts-help', 'close'])
		);
		for (const { key } of GO_SHORTCUTS) {
			expect(shortcuts.some((s) => s.kind === 'sequence' && s.keys.join(' ') === `g ${key}`)).toBe(
				true
			);
		}
	});
});
