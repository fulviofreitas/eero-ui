/**
 * Tests for SettingRow - label -> current value -> inline control, exactly
 * once per setting (Security & WAN consistency pass, 2026-10-07).
 */

import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/svelte';
import { createRawSnippet } from 'svelte';
import SettingRow from './SettingRow.svelte';

describe('SettingRow', () => {
	it('renders the label and a plain string value', () => {
		render(SettingRow, { props: { label: 'UPnP', value: 'Enabled' } });

		expect(screen.getByText('UPnP')).toBeInTheDocument();
		expect(screen.getByText('Enabled')).toBeInTheDocument();
	});

	it('renders a dash for a null or empty value', () => {
		const { unmount } = render(SettingRow, { props: { label: 'Lease time', value: null } });
		expect(screen.getByText('—')).toBeInTheDocument();
		unmount();

		render(SettingRow, { props: { label: 'Lease time', value: '' } });
		expect(screen.getByText('—')).toBeInTheDocument();
	});

	it('renders no value column when value is left out', () => {
		const control = createRawSnippet(() => ({ render: () => `<button>Rename</button>` }));
		const { container } = render(SettingRow, { props: { label: 'Name', control } });

		expect(container.querySelector('.setting-value')).toBeNull();
		expect(screen.queryByText('—')).toBeNull();
		expect(screen.getByRole('button', { name: 'Rename' })).toBeInTheDocument();
	});

	it('renders a value snippet', () => {
		const value = createRawSnippet(() => ({ render: () => `<span class="badge">WPA3</span>` }));
		render(SettingRow, { props: { label: 'WPA3 (2.4 GHz)', value } });

		expect(screen.getByText('WPA3')).toBeInTheDocument();
	});

	it('renders a control snippet when not readonly', () => {
		const control = createRawSnippet(() => ({ render: () => `<button>Toggle</button>` }));
		render(SettingRow, { props: { label: 'SQM', value: 'Enabled', control } });

		expect(screen.getByRole('button', { name: 'Toggle' })).toBeInTheDocument();
	});

	it('hides the control and shows a Read-only tag when readonly', () => {
		const control = createRawSnippet(() => ({ render: () => `<button>Toggle</button>` }));
		render(SettingRow, {
			props: { label: 'WPA3 (6 GHz)', value: 'WPA2', control, readonly: true }
		});

		expect(screen.queryByRole('button', { name: 'Toggle' })).not.toBeInTheDocument();
		expect(screen.getByText('Read-only')).toBeInTheDocument();
	});

	it('renders an optional hint under the label', () => {
		render(SettingRow, {
			props: { label: 'IP address prefix', value: '10.0.0.0/8', hint: 'Derived from subnet IP' }
		});

		expect(screen.getByText('Derived from subnet IP')).toBeInTheDocument();
	});

	it('shows safety tags next to the label', () => {
		render(SettingRow, {
			props: { label: 'DNS mode', value: 'Automatic', safety: ['restarts', 'unverified'] }
		});
		expect(screen.getByText('Restarts network')).toBeInTheDocument();
		expect(screen.getByText('Not verified')).toBeInTheDocument();
	});

	it('accepts help as the name for the line under the label', () => {
		render(SettingRow, { props: { label: 'Band steering', help: 'Moves devices to 5 GHz' } });
		expect(screen.getByText('Moves devices to 5 GHz')).toHaveClass('setting-help');
	});

	it('shows a disabled reason visibly and passes it to the control as aria-describedby', () => {
		const control = createRawSnippet((ctx: () => { describedBy: string | undefined }) => ({
			render: () =>
				`<input type="checkbox" role="switch" aria-label="UPnP" aria-describedby="${ctx().describedBy ?? ''}" disabled />`
		}));
		render(SettingRow, {
			props: {
				label: 'UPnP',
				help: 'Lets apps open ports',
				value: 'Off',
				control,
				disabledReason: 'Disabled by operator'
			}
		});
		const reason = screen.getByText('Disabled by operator');
		expect(reason).toHaveClass('disabled-reason');
		expect(screen.getByRole('switch', { name: 'UPnP' })).toHaveAccessibleDescription(
			'Lets apps open ports Disabled by operator'
		);
	});
});
