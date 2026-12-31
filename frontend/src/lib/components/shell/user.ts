/** Small display helpers for the top bar's user menu. */

/** Up to two initials from a name ("Sarah Example" → "SE"), else the email's first letter. */
export function userInitials(name: string | null | undefined, email?: string | null): string {
	const words = (name ?? '').trim().split(/\s+/).filter(Boolean);
	if (words.length >= 2) return (words[0][0] + words[words.length - 1][0]).toUpperCase();
	if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
	const fromEmail = (email ?? '').trim()[0];
	return fromEmail ? fromEmail.toUpperCase() : '?';
}

/** "owner" → "Owner", "network_admin" → "Network admin"; empty gives an empty string. */
export function humanizeRole(role: string | null | undefined): string {
	const words = (role ?? '').trim().toLowerCase().replace(/[_-]+/g, ' ').replace(/\s+/g, ' ');
	return words ? words.charAt(0).toUpperCase() + words.slice(1) : '';
}
