/**
 * What TimeSeriesChart hands to Chart.js: no in-chart title by default, and a day-labelled x axis
 * for multi-day data. jsdom has no canvas, so Chart.js is replaced by a stub that records its
 * config and a 2D context is faked.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render } from '@testing-library/svelte';

const configs: { options: Record<string, unknown> }[] = [];

vi.mock('chart.js', async (importOriginal) => {
	const original = await importOriginal<typeof import('chart.js')>();
	class FakeChart {
		static register() {}
		static overrides = original.Chart.overrides;
		static defaults = original.Chart.defaults;
		data: unknown;
		options: unknown;
		constructor(_ctx: unknown, config: { data: unknown; options: Record<string, unknown> }) {
			configs.push(config);
			this.data = config.data;
			this.options = config.options;
		}
		update() {}
		destroy() {}
	}
	return { ...original, Chart: FakeChart };
});

const { default: TimeSeriesChart } = await import('./TimeSeriesChart.svelte');

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;
const start = Date.UTC(2026, 10, 27);

function seriesOver(spanMs: number, stepMs: number) {
	const data = [];
	for (let x = start; x <= start + spanMs; x += stepMs) data.push({ x, y: 1024 ** 3 });
	return [{ label: 'Download', data, borderColor: '#58a6ff' }];
}

type Options = {
	plugins: { title: { display: boolean } };
	scales: { x: { time: { unit?: string } }; y: { title: { display: boolean } } };
};
const lastOptions = () => configs[configs.length - 1].options as unknown as Options;

describe('TimeSeriesChart options', () => {
	let spy: ReturnType<typeof vi.spyOn>;

	beforeEach(() => {
		configs.length = 0;
		spy = vi
			.spyOn(HTMLCanvasElement.prototype, 'getContext')
			.mockReturnValue({} as unknown as CanvasRenderingContext2D);
	});

	afterEach(() => spy.mockRestore());

	it('does not draw its title inside the chart by default', () => {
		render(TimeSeriesChart, {
			props: { title: 'WAN throughput', datasets: seriesOver(HOUR, 5 * 60 * 1000) }
		});
		expect(lastOptions().plugins.title.display).toBe(false);
		expect(lastOptions().scales.y.title.display).toBe(false);
	});

	it('still draws the title when a caller asks for it', () => {
		render(TimeSeriesChart, {
			props: { title: 'WAN throughput', showTitle: true, datasets: seriesOver(HOUR, HOUR) }
		});
		expect(lastOptions().plugins.title.display).toBe(true);
	});

	it('labels a 7-day daily series by day', () => {
		render(TimeSeriesChart, {
			props: { title: 'Data usage', yAxisLabel: 'bytes', datasets: seriesOver(6 * DAY, DAY) }
		});
		expect(lastOptions().scales.x.time.unit).toBe('day');
	});

	it('keeps time-of-day labels for a 24 h hourly series', () => {
		render(TimeSeriesChart, {
			props: { title: 'Data usage', yAxisLabel: 'bytes', datasets: seriesOver(24 * HOUR, HOUR) }
		});
		expect(lastOptions().scales.x.time.unit).toBeUndefined();
	});
});
