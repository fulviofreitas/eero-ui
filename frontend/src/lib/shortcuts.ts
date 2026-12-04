/**
 * Keyboard shortcut table (WP9 § 6.2 Tier 3 "command palette and shortcut layer").
 *
 * Single source of truth so the global keydown handler (+layout.svelte) and the ShortcutsHelp
 * dialog never drift - each shortcut is described once here and both consumers read from this
 * table instead of hardcoding key combos/labels independently.
 */

import type { NavId } from '#lib/components/shell/nav.js';

export interface Shortcut {
	/** Stable id, also the keyed list identity in ShortcutsHelp. */
	id: string;
	/** Human-readable keys, platform-neutral - "Mod" reads as "⌘" on the help dialog. */
	keys: string[];
	/** `combo`: pressed together (⌘ + K). `sequence`: pressed one after the other (g then d). */
	kind?: 'combo' | 'sequence';
	description: string;
}

/** `g` + key go-to shortcuts, keyed by the second key. Targets are shell nav ids (shell/nav.ts). */
export const GO_SHORTCUTS: { key: string; target: NavId; description: string }[] = [
	{ key: 'd', target: 'dashboard', description: 'Go to Dashboard' },
	{ key: 'v', target: 'devices', description: 'Go to Devices' },
	{ key: 'e', target: 'eeros', description: 'Go to Eeros' },
	{ key: 'p', target: 'profiles', description: 'Go to Profiles' },
	{ key: 'n', target: 'network', description: 'Go to Network settings' },
	{ key: 'x', target: 'diagnostics', description: 'Go to Diagnostics' },
	{ key: 'r', target: 'roaming', description: 'Go to Roaming' }
];

export const shortcuts: Shortcut[] = [
	{ id: 'command-palette', keys: ['Mod', 'K'], description: 'Open the command palette' },
	{ id: 'search', keys: ['/'], description: 'Search devices, settings and pages' },
	{ id: 'shortcuts-help', keys: ['?'], description: 'Show keyboard shortcuts' },
	{ id: 'close', keys: ['Esc'], description: 'Close the open dialog, menu or drawer' },
	...GO_SHORTCUTS.map((s): Shortcut => ({
		id: `go-${s.target}`,
		keys: ['g', s.key],
		kind: 'sequence',
		description: s.description
	}))
];

/**
 * True when `event.target` is an editable surface (input/textarea/contenteditable) - shortcuts
 * other than the exact modifier combo they're bound to must not fire while the user is typing,
 * or every plain "?" keystroke in a search box would pop the shortcuts dialog.
 */
export function isTypingTarget(target: EventTarget | null): boolean {
	if (!(target instanceof HTMLElement)) return false;
	const tag = target.tagName;
	if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
	// jsdom doesn't compute `isContentEditable` (it requires full layout), but it does reflect
	// the `contentEditable` IDL attribute as a plain string - check both so this works in real
	// browsers (isContentEditable) and in the test environment (contentEditable === 'true').
	return target.isContentEditable === true || target.contentEditable === 'true';
}

/** True for the ⌘K / Ctrl+K combo - Mod resolves to metaKey on Mac, ctrlKey elsewhere. */
export function isCommandPaletteShortcut(event: KeyboardEvent): boolean {
	return (event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k';
}

/** True for the bare "?" key (Shift+/ on most layouts) used to open the shortcuts help dialog. */
export function isShortcutsHelpKey(event: KeyboardEvent): boolean {
	return event.key === '?' && !event.metaKey && !event.ctrlKey && !event.altKey;
}

/** True for the bare "/" key, which opens search (the command palette). */
export function isSearchKey(event: KeyboardEvent): boolean {
	return event.key === '/' && !event.metaKey && !event.ctrlKey && !event.altKey;
}

/** How long after "g" the second key of a go-to shortcut still counts. */
export const SEQUENCE_TIMEOUT_MS = 1000;

/**
 * Tracks the "g then key" go-to sequences. Feed every keydown that is not typing into a field;
 * it returns the nav target once a sequence completes, otherwise `null`. Any modifier, an
 * unknown second key or a pause longer than SEQUENCE_TIMEOUT_MS resets it.
 */
export function createGoSequence(now: () => number = () => Date.now()) {
	let pendingSince: number | null = null;

	return {
		handle(event: KeyboardEvent): NavId | null {
			if (event.metaKey || event.ctrlKey || event.altKey) {
				pendingSince = null;
				return null;
			}
			const key = event.key.toLowerCase();
			if (pendingSince !== null && now() - pendingSince <= SEQUENCE_TIMEOUT_MS) {
				pendingSince = null;
				return GO_SHORTCUTS.find((s) => s.key === key)?.target ?? null;
			}
			pendingSince = key === 'g' ? now() : null;
			return null;
		},
		/** True while a "g" is waiting for its second key. */
		get pending(): boolean {
			return pendingSince !== null && now() - pendingSince <= SEQUENCE_TIMEOUT_MS;
		},
		reset(): void {
			pendingSince = null;
		}
	};
}
