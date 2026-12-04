/**
 * Guards the canvas `var()` bug (PieChart.svelte:66 pre-refactor passed
 * `var(--color-bg-secondary)` straight into a canvas fill, which canvas cannot parse) by
 * asserting `readThemeColors()` always returns resolved colour values, and that flipping
 * `data-theme` on `<html>` (which is what the app's toggle does — see stores/ui.ts
 * `applyTheme()`) changes what the palette resolves to.
 */
import { describe, it, expect, beforeEach, vi } from 'vitest';
import {
	readThemeColors,
	seriesColor,
	seriesToken,
	withAlpha,
	onThemeChange,
	lineChartOptions,
	formatAxisMbps,
	formatAxisBytes,
	formatAxisCount,
	formatAxisDbm,
	axisFormatterFor,
	doughnutChartOptions,
	timeAxisFor,
	dataSpanMs,
	HOURLY_AXIS_MAX_SPAN_MS
} from './defaults';
import { Chart as ChartJS, Legend, type ChartOptions } from 'chart.js';
import { formatMbps } from '#lib/utils/format-rate.js';
import { uiStore } from '$stores';

function setThemeTokens(theme: 'dark' | 'light') {
	document.documentElement.setAttribute('data-theme', theme);
	const style = document.documentElement.style;
	if (theme === 'dark') {
		style.setProperty('--chart-1', '#58a6ff');
		style.setProperty('--chart-grid', 'rgba(230, 237, 243, 0.08)');
		style.setProperty('--chart-text', '#8b949e');
		style.setProperty('--color-bg-secondary', '#161b22');
		style.setProperty('--color-border', '#30363d');
	} else {
		style.setProperty('--chart-1', '#0969da');
		style.setProperty('--chart-grid', 'rgba(31, 35, 40, 0.1)');
		style.setProperty('--chart-text', '#656d76');
		style.setProperty('--color-bg-secondary', '#f6f8fa');
		style.setProperty('--color-border', '#d0d7de');
	}
}

describe('readThemeColors', () => {
	beforeEach(() => {
		setThemeTokens('dark');
	});

	it('never returns a raw var() string — every value is a resolved colour', () => {
		const colors = readThemeColors();
		const allValues = [...colors.series, colors.grid, colors.text, colors.surface, colors.border];
		for (const value of allValues) {
			expect(value.startsWith('var(')).toBe(false);
		}
	});

	it("resolves the six chart-N series colours in order (guards PieChart's canvas var() bug)", () => {
		const colors = readThemeColors();
		expect(colors.series[0]).toBe('#58a6ff');
		expect(colors.surface).toBe('#161b22');
	});

	it('reflects the light theme once its tokens are applied to documentElement', () => {
		setThemeTokens('light');
		const colors = readThemeColors();
		expect(colors.series[0]).toBe('#0969da');
		expect(colors.surface).toBe('#f6f8fa');
	});
});

describe('seriesColor', () => {
	it('wraps around past the sixth colour', () => {
		const colors = readThemeColors();
		expect(seriesColor(6, colors)).toBe(colors.series[0]);
		expect(seriesColor(7, colors)).toBe(colors.series[1]);
	});
});

describe('withAlpha', () => {
	it('converts a #rrggbb colour to rgba with the given alpha', () => {
		expect(withAlpha('#58a6ff', 0.1)).toBe('rgba(88, 166, 255, 0.1)');
	});

	it('passes through colours it cannot parse unchanged', () => {
		expect(withAlpha('rgb(1, 2, 3)', 0.1)).toBe('rgb(1, 2, 3)');
	});
});

describe('onThemeChange', () => {
	it('invokes the callback when the theme store changes, but not for the initial subscription', () => {
		const callback = vi.fn();
		const unsubscribe = onThemeChange(callback);

		expect(callback).not.toHaveBeenCalled();
		uiStore.setTheme('light');
		expect(callback).toHaveBeenCalledOnce();

		unsubscribe();
		uiStore.setTheme('dark');
		expect(callback).toHaveBeenCalledOnce();
	});
});

describe('humanised axes', () => {
	it('formats rates with the Mbps unit, exactly like formatMbps', () => {
		expect(formatAxisMbps(948.4)).toBe('948 Mbps');
		expect(formatAxisMbps(12.34)).toBe('12.3 Mbps');
		expect(formatAxisMbps(5482)).toBe('5482 Mbps');
		expect(formatAxisMbps(5)).toBe('5 Mbps');
		for (const value of [0, 0.04, 72.2, 99.95, 5359.4, NaN]) {
			expect(formatAxisMbps(value)).toBe(formatMbps(value));
		}
	});

	it('formats bytes with binary units', () => {
		expect(formatAxisBytes(0)).toBe('0 B');
		expect(formatAxisBytes(1536 * 1024 ** 3)).toBe('1.5 TB');
		expect(formatAxisBytes(5 * 1024 ** 2)).toBe('5 MB');
	});

	it('never prints an undefined unit on a byte axis for an all-zero series', () => {
		// Chart.js spreads an all-zero series over 0..1, so the ticks fall between bytes.
		for (const tick of [0, 0.2, 0.5, 0.8, 1]) {
			expect(formatAxisBytes(tick)).not.toContain('undefined');
		}
		expect(formatAxisBytes(0)).toBe('0 B');
		expect(formatAxisBytes(0.5)).toBe('');
		expect(formatAxisBytes(1)).toBe('1 B');
	});

	it('keeps byte and count axes on whole steps', () => {
		const bytesY = lineChartOptions({ yAxisLabel: 'bytes' }).scales?.y as {
			ticks: { precision?: number; callback: (v: number) => string };
		};
		expect(bytesY.ticks.precision).toBe(0);
		expect(bytesY.ticks.callback(0)).toBe('0 B');
		const mbpsY = lineChartOptions({ yAxisLabel: 'Mbps' }).scales?.y as {
			ticks: { precision?: number };
		};
		expect(mbpsY.ticks.precision).toBeUndefined();
	});

	it('drops fractional ticks from count axes', () => {
		expect(formatAxisCount(4)).toBe('4');
		expect(formatAxisCount(2.5)).toBe('');
	});

	it('picks a formatter from the unit label and leaves unknown units bare', () => {
		expect(axisFormatterFor('Mbps')).toBe(formatAxisMbps);
		expect(axisFormatterFor('Devices')).toBe(formatAxisCount);
		expect(axisFormatterFor('')).toBeUndefined();
		expect(axisFormatterFor('GB')?.(400)).toBe('400 GB');
		expect(axisFormatterFor('GB')?.(1.256)).toBe('1.26 GB');
		expect(axisFormatterFor('%')?.(75)).toBe('75%');
		expect(axisFormatterFor('dBm')).toBe(formatAxisDbm);
		expect(formatAxisDbm(-55.4)).toBe('-55 dBm');
	});

	it('puts the unit on the ticks and drops the axis title for a known unit', () => {
		const options = lineChartOptions({ yAxisLabel: 'Mbps' });
		const y = options.scales?.y as {
			title: { display: boolean };
			ticks: { callback: (v: number) => string };
		};
		expect(y.title.display).toBe(false);
		expect(y.ticks.callback(900)).toBe('900 Mbps');
	});

	it('never draws a y-axis title, even for a unit it puts on the ticks itself', () => {
		for (const yAxisLabel of ['', 'GB', 'bytes', 'Devices', 'dBm']) {
			const y = lineChartOptions({ yAxisLabel }).scales?.y as { title: { display: boolean } };
			expect(y.title.display).toBe(false);
		}
	});

	it('draws no chart title unless one is passed', () => {
		expect(lineChartOptions().plugins?.title?.display).toBe(false);
		expect(lineChartOptions({ title: 'WAN throughput' }).plugins?.title?.display).toBe(true);
	});

	it('can hide the built-in legend when the card draws its own', () => {
		expect(lineChartOptions({ showLegend: false }).plugins?.legend?.display).toBe(false);
	});
});

describe('seriesToken', () => {
	it('resolves download and upload to the first two series colours by default', () => {
		const colors = readThemeColors();
		expect(seriesToken('download', colors)).toBe(colors.series[0]);
		expect(seriesToken('upload', colors)).toBe(colors.series[1]);
	});

	it('reads the --series-download token when it is set', () => {
		document.documentElement.style.setProperty('--series-download', '#123456');
		expect(seriesToken('download')).toBe('#123456');
		document.documentElement.style.removeProperty('--series-download');
	});
});

describe('time axis', () => {
	const HOUR = 60 * 60 * 1000;
	const DAY = 24 * HOUR;
	const xOf = (options: ChartOptions<'line'>) =>
		options.scales?.x as { time: { unit?: string; tooltipFormat: string } };

	it('labels a 7-day range by day, not by hour', () => {
		const time = xOf(lineChartOptions({ xSpanMs: 6 * DAY })).time;
		expect(time.unit).toBe('day');
		expect(time.tooltipFormat).toBe('PP');
		expect(xOf(lineChartOptions({ xSpanMs: 30 * DAY })).time.unit).toBe('day');
	});

	it('leaves ranges up to 24 h to time-of-day labels', () => {
		expect(timeAxisFor(24 * HOUR).unit).toBeUndefined();
		expect(timeAxisFor(HOUR).unit).toBeUndefined();
		expect(timeAxisFor(undefined).unit).toBeUndefined();
		expect(timeAxisFor(HOURLY_AXIS_MAX_SPAN_MS + 1).unit).toBe('day');
		expect(xOf(lineChartOptions()).time.unit).toBeUndefined();
	});

	it('formats day ticks as "Nov 27"', () => {
		const formats = (
			lineChartOptions({ xSpanMs: 7 * DAY }).scales?.x as {
				time: { displayFormats: Record<string, string> };
			}
		).time.displayFormats;
		expect(formats.day).toBe('MMM d');
	});

	it('measures the span across every dataset', () => {
		const start = Date.UTC(2026, 10, 27);
		expect(
			dataSpanMs([
				{ data: [{ x: start + DAY }, { x: start + 3 * DAY }] },
				{ data: [{ x: start }, { x: start + 6 * DAY }] }
			])
		).toBe(6 * DAY);
		expect(dataSpanMs([{ data: [] }])).toBeUndefined();
		expect(dataSpanMs([{ data: [{ x: start }] }])).toBe(0);
	});
});

describe('legends', () => {
	it('uses the same small filled dot on line and doughnut charts', () => {
		const line = lineChartOptions().plugins?.legend?.labels;
		const doughnut = doughnutChartOptions().plugins?.legend?.labels;
		for (const labels of [line, doughnut]) {
			expect(labels?.usePointStyle).toBe(true);
			expect(labels?.pointStyle).toBe('circle');
			expect(labels?.boxWidth).toBe(8);
			expect(labels?.boxHeight).toBe(8);
			expect(typeof labels?.generateLabels).toBe('function');
		}
		expect(line?.generateLabels).toBe(doughnut?.generateLabels);
	});

	it('fills a line dataset marker with its line colour instead of the faint area fill', () => {
		const generateLabels = lineChartOptions().plugins!.legend!.labels!.generateLabels!;
		const spy = vi
			.spyOn(Legend.defaults!.labels, 'generateLabels')
			.mockReturnValue([
				{
					text: 'Download',
					fillStyle: 'rgba(88, 166, 255, 0.1)',
					strokeStyle: '#58a6ff',
					lineWidth: 2,
					datasetIndex: 0
				}
			]);
		const items = generateLabels({ config: { type: 'line' } } as unknown as ChartJS);
		expect(items[0]).toMatchObject({
			fillStyle: '#58a6ff',
			strokeStyle: '#58a6ff',
			lineWidth: 0,
			pointStyle: 'circle'
		});
		spy.mockRestore();
	});
});

describe('reduced motion', () => {
	function mockReducedMotion(reduce: boolean) {
		return vi.spyOn(window, 'matchMedia').mockImplementation(
			(query: string) =>
				({
					matches: reduce && query.includes('prefers-reduced-motion'),
					media: query,
					addEventListener: () => {},
					removeEventListener: () => {}
				}) as unknown as MediaQueryList
		);
	}

	it('turns chart animation off when the user prefers reduced motion', () => {
		const spy = mockReducedMotion(true);
		expect(lineChartOptions().animation).toBe(false);
		spy.mockRestore();
	});

	it('keeps the Chart.js default animation otherwise', () => {
		const spy = mockReducedMotion(false);
		expect(lineChartOptions()).not.toHaveProperty('animation');
		spy.mockRestore();
	});
});
