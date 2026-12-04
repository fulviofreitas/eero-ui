import { describe, it, expect } from 'vitest';
import { userInitials, humanizeRole } from './user';

describe('userInitials', () => {
	it('uses the first and last word of the name', () => {
		expect(userInitials('Sarah Example')).toBe('SE');
		expect(userInitials('  ana  maria  lopez ')).toBe('AL');
	});

	it('uses two letters of a single name, else the email, else "?"', () => {
		expect(userInitials('operator')).toBe('OP');
		expect(userInitials(null, 'sam@example.com')).toBe('S');
		expect(userInitials('', '')).toBe('?');
	});
});

describe('humanizeRole', () => {
	it('sentence-cases raw roles', () => {
		expect(humanizeRole('owner')).toBe('Owner');
		expect(humanizeRole('NETWORK_ADMIN')).toBe('Network admin');
		expect(humanizeRole(null)).toBe('');
	});
});
