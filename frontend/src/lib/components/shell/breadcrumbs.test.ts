import { describe, it, expect } from 'vitest';
import { deriveBreadcrumbs } from './breadcrumbs';

const ctx = {
	deviceName: (id: string) => (id === 'd01' ? "Sarah's iPhone 16" : undefined),
	eeroName: (id: string) => (id === 'e1' ? 'Living Room' : undefined),
	profileName: (id: string) => (id === 'p1' ? 'Kids' : undefined)
};

describe('deriveBreadcrumbs', () => {
	it.each([
		['/', [{ label: 'Dashboard' }]],
		['/topology', [{ label: 'Topology' }]],
		['/devices', [{ label: 'Devices' }]],
		['/eeros', [{ label: 'Eeros' }]],
		['/profiles', [{ label: 'Profiles' }]],
		['/account', [{ label: 'Configure' }, { label: 'Account' }]]
	])('%s', (path, expected) => {
		expect(deriveBreadcrumbs(path, ctx)).toEqual(expected);
	});

	it('names detail pages from the context and links back to the list', () => {
		expect(deriveBreadcrumbs('/devices/d01', ctx)).toEqual([
			{ label: 'Devices', href: '/devices' },
			{ label: "Sarah's iPhone 16" }
		]);
		expect(deriveBreadcrumbs('/eeros/e1', ctx)).toEqual([
			{ label: 'Eeros', href: '/eeros' },
			{ label: 'Living Room' }
		]);
		expect(deriveBreadcrumbs('/profiles/p1', ctx)).toEqual([
			{ label: 'Profiles', href: '/profiles' },
			{ label: 'Kids' }
		]);
	});

	it('falls back to a generic name while the entity is unknown', () => {
		expect(deriveBreadcrumbs('/devices/zzz', ctx).at(-1)).toEqual({ label: 'Device' });
		expect(deriveBreadcrumbs('/eeros/zzz').at(-1)).toEqual({ label: 'Eero' });
		expect(deriveBreadcrumbs('/profiles/zzz').at(-1)).toEqual({ label: 'Profile' });
	});

	it('puts network sections under Network settings, with Overview for the bare route', () => {
		expect(deriveBreadcrumbs('/network/net-maple')).toEqual([
			{ label: 'Network settings', href: '/network/net-maple' },
			{ label: 'Overview' }
		]);
		expect(deriveBreadcrumbs('/network/net-maple/dns')).toEqual([
			{ label: 'Network settings', href: '/network/net-maple' },
			{ label: 'DNS & filtering' }
		]);
		expect(deriveBreadcrumbs('/network/net-maple/access').at(-1)).toEqual({
			label: 'Members & notifications'
		});
	});

	it('puts Diagnostics and Roaming under Monitor', () => {
		expect(deriveBreadcrumbs('/network/net-maple/diagnostics')).toEqual([
			{ label: 'Monitor' },
			{ label: 'Diagnostics' }
		]);
		expect(deriveBreadcrumbs('/network/net-maple/roaming')).toEqual([
			{ label: 'Monitor' },
			{ label: 'Roaming' }
		]);
	});

	it('shows an error crumb for error pages and nothing for unknown paths', () => {
		expect(deriveBreadcrumbs('/nope', { status: 404 })).toEqual([{ label: 'Page not found' }]);
		expect(deriveBreadcrumbs('/devices', { status: 500 })).toEqual([
			{ label: 'Something went wrong' }
		]);
		expect(deriveBreadcrumbs('/nope')).toEqual([]);
	});

	it('decodes encoded ids before looking them up', () => {
		const seen: string[] = [];
		deriveBreadcrumbs('/devices/a%3Ab', {
			deviceName: (id) => {
				seen.push(id);
				return null;
			}
		});
		expect(seen).toEqual(['a:b']);
	});
});
