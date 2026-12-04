/**
 * Shared Chart.js configuration.
 *
 * Single registration point plus a theme-aware options/palette factory for every chart
 * component (`ClientCountChart`, `BandwidthChart`, `TimeSeriesChart`, `PieChart`), and the
 * humanised axis formatters (Mbps, bytes, counts).
 *
 * Canvas cannot parse `var(--token)` strings (`PieChart.svelte:66` used to pass
 * `var(--color-bg-secondary)` straight into a canvas fill and silently rendered nothing
 * useful). Every colour handed to Chart.js here is therefore read as a *computed* value via
 * `getComputedStyle(document.documentElement)`, never a raw CSS custom-property string.
 */

import {
	Chart as ChartJS,
	ArcElement,
	DoughnutController,
	CategoryScale,
	LinearScale,
	PointElement,
	LineElement,
	LineController,
	TimeScale,
	Filler,
	Title,
	Tooltip,
	Legend,
	type Chart,
	type ChartOptions,
	type LegendItem
} from 'chart.js';
import 'chartjs-adapter-date-fns';
import { theme as themeStore } from '$stores';
import { formatBytes } from '#lib/utils/format-bytes.js';
import { formatMbps } from '#lib/utils/format-rate.js';
import { prefersReducedMotion } from '#lib/motion.js';

/** No draw-in or update animation when the user asks for reduced motion. */
function motionOptions(): { animation?: false } {
	return prefersReducedMotion() ? { animation: false } : {};
}

let registered = false;

/**
 * Register every Chart.js element/controller/plugin used anywhere in the app. Idempotent —
 * safe to call from every chart component's module scope.
 */
export function registerCharts(): void {
	if (registered) return;
	ChartJS.register(
		ArcElement,
		DoughnutController,
		CategoryScale,
		LinearScale,
		PointElement,
		LineElement,
		LineController,
		TimeScale,
		Filler,
		Title,
		Tooltip,
		Legend
	);
	registered = true;
}

export interface ThemeColors {
	/** The six `--chart-1`..`--chart-6` series colours, in order. */
	series: [string, string, string, string, string, string];
	/** `--chart-grid`, resolved. */
	grid: string;
	/** `--chart-text`, resolved. */
	text: string;
	/** `--color-bg-secondary`, resolved — chart/tooltip surface. */
	surface: string;
	/** `--color-border`, resolved. */
	border: string;
}

const FALLBACK_SERIES: ThemeColors['series'] = [
	'#58a6ff',
	'#3fb950',
	'#d29922',
	'#f85149',
	'#bc8cff',
	'#39c5cf'
];

/**
 * Read the current theme's chart tokens as computed colour values. Must be called client-side
 * (guarded for SSR/test environments with no `document`).
 */
export function readThemeColors(): ThemeColors {
	if (typeof document === 'undefined') {
		return {
			series: FALLBACK_SERIES,
			grid: 'rgba(230, 237, 243, 0.08)',
			text: '#8b949e',
			surface: '#161b22',
			border: '#30363d'
		};
	}

	const computed = getComputedStyle(document.documentElement);
	const read = (name: string, fallback: string) => {
		const value = computed.getPropertyValue(name).trim();
		return value.length > 0 ? value : fallback;
	};

	const series = [1, 2, 3, 4, 5, 6].map((n) =>
		read(`--chart-${n}`, FALLBACK_SERIES[n - 1])
	) as ThemeColors['series'];

	return {
		series,
		grid: read('--chart-grid', 'rgba(230, 237, 243, 0.08)'),
		text: read('--chart-text', '#8b949e'),
		surface: read('--color-bg-secondary', '#161b22'),
		border: read('--color-border', '#30363d')
	};
}

/** The Nth series colour (wraps past 6), from a given (or freshly-read) theme snapshot. */
export function seriesColor(index: number, colors: ThemeColors = readThemeColors()): string {
	return colors.series[
		((index % colors.series.length) + colors.series.length) % colors.series.length
	];
}

/**
 * A named data series token (`--series-download`, `--series-upload`, `--series-1`…), resolved
 * to a colour Chart.js can paint. Download and upload always use these, never status colours.
 */
export function seriesToken(
	name: 'download' | 'upload' | 1 | 2 | 3 | 4 | 5 | 6,
	colors: ThemeColors = readThemeColors()
): string {
	const fallback = colors.series[name === 'download' ? 0 : name === 'upload' ? 1 : name - 1];
	if (typeof document === 'undefined') return fallback;
	const value = getComputedStyle(document.documentElement)
		.getPropertyValue(`--series-${name}`)
		.trim();
	return value.length > 0 && !value.startsWith('var(') ? value : fallback;
}

/** Adds alpha to a `#rrggbb` colour. Falls through unchanged for any other format. */
export function withAlpha(color: string, alpha: number): string {
	const match = /^#([0-9a-f]{6})$/i.exec(color.trim());
	if (!match) return color;
	const int = parseInt(match[1], 16);
	const r = (int >> 16) & 255;
	const g = (int >> 8) & 255;
	const b = int & 255;
	return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

type LegendLabelGenerator = (chart: Chart) => LegendItem[];

/**
 * Every legend marker is the same small filled dot, matching the HTML `.chart-legend .swatch`.
 * Chart.js would otherwise paint a line dataset's marker with its (nearly transparent) area
 * fill and a coloured ring, which reads as a hollow circle next to the dashboard's dots.
 */
function filledDotLabels(chart: Chart): LegendItem[] {
	const type = (chart.config as { type?: string }).type ?? 'line';
	const overrides = ChartJS.overrides as unknown as Record<
		string,
		{ plugins?: { legend?: { labels?: { generateLabels?: LegendLabelGenerator } } } } | undefined
	>;
	const base =
		overrides[type]?.plugins?.legend?.labels?.generateLabels ??
		(Legend.defaults?.labels?.generateLabels as LegendLabelGenerator | undefined);
	if (!base) return [];
	return base(chart).map((item) => {
		// Lines carry their colour on the stroke; slices (doughnut) on the fill.
		const color = type === 'line' ? (item.strokeStyle ?? item.fillStyle) : item.fillStyle;
		return { ...item, fillStyle: color, strokeStyle: color, lineWidth: 0, pointStyle: 'circle' };
	});
}

/** Legend label options shared by every chart: one filled 8 px dot and the chart text colour. */
export function legendLabels(colors: ThemeColors) {
	return {
		color: colors.text,
		usePointStyle: true,
		pointStyle: 'circle' as const,
		boxWidth: 8,
		boxHeight: 8,
		padding: 12,
		generateLabels: filledDotLabels
	};
}

/** The `plugins` block shared by every line/time-series chart, theme-aware. */
function lineChartPlugins(
	title: string,
	valueSuffix: string,
	colors: ThemeColors,
	showLegend: boolean,
	formatValue?: AxisFormatter
): ChartOptions<'line'>['plugins'] {
	return {
		legend: {
			display: showLegend,
			position: 'top',
			align: 'start',
			labels: legendLabels(colors)
		},
		// The card header names the chart; the title is only drawn when a caller asks for it.
		title: {
			display: !!title,
			text: title,
			color: colors.text
		},
		tooltip: {
			backgroundColor: colors.surface,
			borderColor: colors.border,
			borderWidth: 1,
			titleColor: colors.text,
			bodyColor: colors.text,
			callbacks: {
				label: (context) => {
					const value = context.parsed.y;
					if (value === null || value === undefined) return '';
					if (formatValue) return `${context.dataset.label}: ${formatValue(value)}`;
					return `${context.dataset.label}: ${value.toFixed(2)} ${valueSuffix}`.trim();
				}
			}
		}
	};
}

/**
 * Longest data span still labelled by time of day. A 24 h window can carry a boundary point at
 * each end and a daylight-saving shift, hence the margin; anything longer is labelled by day.
 */
export const HOURLY_AXIS_MAX_SPAN_MS = 26 * 60 * 60 * 1000;

/**
 * Time-axis unit for a data span: days ("Nov 27") for multi-day ranges, otherwise Chart.js's
 * own pick (minutes or hours, "14:30"). Without this, Chart.js labels a 7-day daily series in
 * hours, because its auto unit is the smallest one whose ticks fit the axis width.
 */
export function timeAxisFor(spanMs: number | undefined): {
	unit?: 'day';
	tooltipFormat: string;
} {
	if (spanMs !== undefined && Number.isFinite(spanMs) && spanMs > HOURLY_AXIS_MAX_SPAN_MS) {
		return { unit: 'day', tooltipFormat: 'PP' };
	}
	return { tooltipFormat: 'PPpp' };
}

/** Time between the earliest and the latest point across datasets, or undefined with none. */
export function dataSpanMs(datasets: { data: { x: number }[] }[]): number | undefined {
	let min = Infinity;
	let max = -Infinity;
	for (const dataset of datasets) {
		for (const point of dataset.data) {
			if (!Number.isFinite(point.x)) continue;
			if (point.x < min) min = point.x;
			if (point.x > max) max = point.x;
		}
	}
	return max >= min ? max - min : undefined;
}

/** The `scales` block shared by every line/time-series chart, theme-aware. */
function lineChartScales(
	yAxisLabel: string,
	colors: ThemeColors,
	yTickFormat: AxisFormatter | undefined,
	xSpanMs: number | undefined
): ChartOptions<'line'>['scales'] {
	// Signal strength is negative: anchoring it at zero would flatten the line.
	const beginAtZero = yAxisLabel.trim().toLowerCase() !== 'dbm';
	const { unit, tooltipFormat } = timeAxisFor(xSpanMs);
	// Bytes and counts come in whole units: no "0.2 B" or "2.5 devices" ticks, so an all-zero
	// series gets a plain 0 to 1 axis.
	const wholeTicks = yTickFormat === formatAxisBytes || yTickFormat === formatAxisCount;
	return {
		x: {
			type: 'time',
			time: {
				...(unit ? { unit } : {}),
				tooltipFormat,
				displayFormats: { minute: 'HH:mm', hour: 'HH:mm', day: 'MMM d' }
			},
			grid: { color: colors.grid },
			border: { display: false },
			ticks: { color: colors.text, maxRotation: 0, autoSkip: true, maxTicksLimit: 6 }
		},
		y: {
			beginAtZero,
			// No axis titles: the ticks carry the unit ("900 Mbps", "1.2 GB").
			title: { display: false },
			grid: { color: colors.grid },
			border: { display: false },
			ticks: {
				color: colors.text,
				maxTicksLimit: 5,
				...(wholeTicks ? { precision: 0 } : {}),
				...(yTickFormat ? { callback: (value: string | number) => yTickFormat(Number(value)) } : {})
			}
		}
	};
}

/** Formats one axis or tooltip value, e.g. 1.2e9 → "1.1 GB". */
export type AxisFormatter = (value: number) => string;

/** Rate axis: "948 Mbps", the same text as every other rate on screen (`formatMbps`). */
export function formatAxisMbps(value: number): string {
	return formatMbps(value);
}

/**
 * Byte axis: "1.4 GB" (binary steps, the same formatter the data-usage cards use). A tick
 * between 0 and 1 byte has no meaning and is left blank, so an all-zero series reads "0 B".
 */
export function formatAxisBytes(value: number): string {
	if (!Number.isFinite(value)) return '';
	if (value > 0 && value < 1) return '';
	return formatBytes(value, value >= 1024 ** 3 ? 1 : 0);
}

const unitNumber = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 });

/** Any other unit label: the number with the unit after it, "400 GB", "75%". */
export function formatAxisWithUnit(unit: string): AxisFormatter {
	const label = unit.trim();
	return (value: number) => {
		if (!Number.isFinite(value)) return '';
		const number = unitNumber.format(value);
		return label === '%' ? `${number}%` : `${number} ${label}`;
	};
}

/** Count axis: whole numbers only, so a client count never reads "2.5". */
export function formatAxisCount(value: number): string {
	return Number.isInteger(value) ? String(value) : '';
}

/** Signal axis: "-55 dBm". */
export function formatAxisDbm(value: number): string {
	return Number.isFinite(value) ? `${Math.round(value)} dBm` : '—';
}

/**
 * Axis formatter for a unit label ("Mbps" → rate, "bytes" → humanised bytes, "GB" → "400 GB"),
 * or undefined for bare numbers (no label).
 */
export function axisFormatterFor(unit: string | undefined): AxisFormatter | undefined {
	const label = (unit ?? '').trim();
	switch (label.toLowerCase()) {
		case '':
			return undefined;
		case 'mbps':
			return formatAxisMbps;
		case 'bytes':
			return formatAxisBytes;
		case 'dbm':
			return formatAxisDbm;
		case 'devices':
		case 'clients':
		case 'count':
			return formatAxisCount;
		default:
			return formatAxisWithUnit(label);
	}
}

/** Base options shared by every line/time-series chart, theme-aware. */
export function lineChartOptions(
	opts: {
		title?: string;
		yAxisLabel?: string;
		valueSuffix?: string;
		colors?: ThemeColors;
		/** Draw Chart.js's own legend (default). Off when the card renders `.chart-legend`. */
		showLegend?: boolean;
		/** Humanised y ticks and tooltip values; defaults to the formatter for `yAxisLabel`. */
		yTickFormat?: AxisFormatter;
		/** Time between the first and last point: over a day, the x axis is labelled by day. */
		xSpanMs?: number;
	} = {}
): ChartOptions<'line'> {
	const { title = '', yAxisLabel = '', valueSuffix = '', showLegend = true } = opts;
	const colors = opts.colors ?? readThemeColors();
	const yTickFormat = opts.yTickFormat ?? axisFormatterFor(yAxisLabel);

	return {
		...motionOptions(),
		responsive: true,
		maintainAspectRatio: false,
		interaction: { mode: 'index', intersect: false },
		elements: { point: { radius: 0, hoverRadius: 3 }, line: { borderWidth: 2 } },
		plugins: lineChartPlugins(title, valueSuffix, colors, showLegend, yTickFormat),
		scales: lineChartScales(yAxisLabel, colors, yTickFormat, opts.xSpanMs)
	};
}

/** Base options shared by every doughnut/pie chart, theme-aware. */
export function doughnutChartOptions(
	opts: {
		cutout?: string;
		showLegend?: boolean;
		colors?: ThemeColors;
	} = {}
): ChartOptions<'doughnut'> {
	const { cutout = '60%', showLegend = true } = opts;
	const colors = opts.colors ?? readThemeColors();

	return {
		...motionOptions(),
		responsive: true,
		maintainAspectRatio: false,
		cutout,
		plugins: {
			legend: {
				display: showLegend,
				position: 'bottom',
				labels: legendLabels(colors)
			},
			title: { display: false },
			tooltip: {
				backgroundColor: colors.surface,
				borderColor: colors.border,
				borderWidth: 1,
				titleColor: colors.text,
				bodyColor: colors.text
			}
		}
	};
}

/**
 * Subscribe to theme changes (`light`/`dark`, via the existing `theme` store — see
 * `stores/ui.ts`, itself driven by the explicit toggle and by a live `prefers-color-scheme`
 * listener). Invokes `callback` once per change so a chart component can recompute colours and
 * call `chart.update()`. Returns an unsubscribe function.
 *
 * A store subscription is used rather than a `MutationObserver` on `<html data-theme>` because
 * the store is the app's single source of truth for the active theme and already exists;
 * observing the DOM attribute directly would just be a second way to learn the same fact.
 */
export function onThemeChange(callback: () => void): () => void {
	let first = true;
	const unsubscribe = themeStore.subscribe(() => {
		if (first) {
			// The store fires its initial value synchronously on subscribe; the caller has not
			// created its chart yet at that point, so skip it.
			first = false;
			return;
		}
		callback();
	});
	return unsubscribe;
}
