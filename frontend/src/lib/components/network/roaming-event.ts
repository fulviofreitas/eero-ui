import type { RoamingEventType } from '$api/types';

/** Badge tone for a roaming event: one of the global `.badge-*` variants. */
export type RoamingEventTone = 'info' | 'warning' | 'success' | 'neutral';

interface RoamingEventStyle {
	label: string;
	tone: RoamingEventTone;
}

/**
 * One meaning per colour, read the same way as everywhere else in the dashboard:
 * - Move: info. The device changed eero, the routine roaming case.
 * - Disconnect: warning. The device dropped off the mesh; worth a look, not an error.
 * - Reconnect: success. The device came back.
 * Anything else is neutral. The text label always renders, so colour is never the only cue.
 */
const STYLES: Record<RoamingEventType, RoamingEventStyle> = {
	move: { label: 'Move', tone: 'info' },
	disconnect: { label: 'Disconnect', tone: 'warning' },
	reconnect: { label: 'Reconnect', tone: 'success' }
};

/** Label and badge tone for a roaming event type; unknown types are humanised and neutral. */
export function roamingEventStyle(type: string | null | undefined): RoamingEventStyle {
	const key = (type ?? '').trim().toLowerCase();
	const known = STYLES[key as RoamingEventType];
	if (known) return known;
	const words = key.replace(/[_-]+/g, ' ').trim();
	return {
		label: words ? words.charAt(0).toUpperCase() + words.slice(1) : '—',
		tone: 'neutral'
	};
}
