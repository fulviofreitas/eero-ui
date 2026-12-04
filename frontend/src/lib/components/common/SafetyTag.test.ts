import { describe, it, expect } from 'vitest';
import { render } from '@testing-library/svelte';
import SafetyTag from './SafetyTag.svelte';

describe('SafetyTag', () => {
	it('says "Restarts network" for settings-class writes', () => {
		const { container } = render(SafetyTag, { props: { kind: 'restarts' } });
		const tag = container.querySelector('.tag-safety');
		expect(tag).toHaveTextContent('Restarts network');
		expect(tag).not.toHaveClass('tag-unverified');
	});

	it('says "Not verified" for unverified writes, with the unverified style', () => {
		const { container } = render(SafetyTag, { props: { kind: 'unverified' } });
		const tag = container.querySelector('.tag-safety');
		expect(tag).toHaveTextContent('Not verified');
		expect(tag).toHaveClass('tag-unverified');
	});

	it('keeps its icon decorative so the text is the accessible label', () => {
		const { container } = render(SafetyTag, { props: { kind: 'restarts' } });
		expect(container.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
	});
});
