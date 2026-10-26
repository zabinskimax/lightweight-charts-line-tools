import { generateContrastColors } from '../../helpers/color';
import { deepCopy } from '../../helpers/deep-copy';

import { ChartModel } from '../../model/chart-model';
import { Coordinate } from '../../model/coordinate';
import { BoxHorizontalAlignment, BoxVerticalAlignment, MeasureStatsOptions, PriceRangeOptions, TextAlignment, TextFontOptions, TextOptions } from '../../model/line-tool-options';
import { Point } from '../../model/point';
import { PriceScale } from '../../model/price-scale';
import { LineStyle } from '../../renderers/draw-line';
import { AnchorPoint } from '../../renderers/line-anchor-renderer';
import { PriceRangeRendererData } from '../../renderers/price-range-renderer';

import { formatDuration } from './date-range-pane-view';

/**
 * One end of a measurement: its price and time, and where it sits on screen.
 */
export interface MeasureEnd {
	price: number;
	timestamp: number;
	x: number;
	y: number;
}

export interface MeasureLabelData {
	text: TextOptions;
	point: Point;
}

/**
 * How a measurement looks: the box, which numbers its label shows, and the label font.
 */
export interface MeasureStyle {
	range: PriceRangeOptions;
	stats: MeasureStatsOptions;
	font: TextFontOptions;
}

export interface MeasureDrawing {
	range: PriceRangeRendererData;
	label: MeasureLabelData | null;
}

// Gap between the box and its label.
const LABEL_GAP = 6;

// Up to 2 decimals without trailing zeros: 50, 50.5, 12.25.
function trimNumber(value: number): string {
	return String(Number(value.toFixed(2)));
}

// A price rounded to what the axis shows, so the change matches the axis labels.
function roundedPrice(priceScale: PriceScale, price: number): number {
	const rounded = Number(priceScale.formatPriceAbsolute(price));
	return Number.isFinite(rounded) ? rounded : price;
}

/**
 * The label's lines: `+0.00500 (+0.46%) +50 pips` and `24 bars, 6h`. Either line is left out when
 * all of its items are off.
 */
export function measureLines(model: ChartModel, priceScale: PriceScale, start: MeasureEnd, end: MeasureEnd, stats: MeasureStatsOptions): string[] {
	return [priceLine(model, priceScale, start, end, stats), timeLine(model, start, end, stats)].filter((line: string) => line !== '');
}

function priceLine(model: ChartModel, priceScale: PriceScale, start: MeasureEnd, end: MeasureEnd, stats: MeasureStatsOptions): string {
	const from = roundedPrice(priceScale, start.price);
	const to = roundedPrice(priceScale, end.price);
	const change = to - from;
	let sign = '';
	if (change > 0) { sign = '+'; } else if (change < 0) { sign = '-'; }

	const priceParts: string[] = [];
	if (stats.priceChange) {
		priceParts.push(sign + priceScale.formatPriceAbsolute(Math.abs(change)));
	}
	if (stats.percent && from !== 0) {
		const percent = `${sign}${Math.abs(change / from * 100).toFixed(2)}%`;
		priceParts.push(stats.priceChange ? `(${percent})` : percent);
	}
	const { pipSize, pipLabel } = model.options().positionTool;
	// A point of 1.00 (futures) would repeat the price change
	const repeatsChange = stats.priceChange && pipSize === 1;
	if (stats.distance && pipSize > 0 && !repeatsChange) {
		priceParts.push(`${sign}${trimNumber(Math.abs(change) / pipSize)} ${pipLabel}`);
	}
	return priceParts.join(' ');
}

function timeLine(model: ChartModel, start: MeasureEnd, end: MeasureEnd, stats: MeasureStatsOptions): string {
	const timeParts: string[] = [];
	if (stats.bars) {
		const barSpacing = model.timeScale().barSpacing();
		const bars = barSpacing > 0 ? Math.round((end.x - start.x) / barSpacing) : 0;
		timeParts.push(`${bars} ${Math.abs(bars) === 1 ? 'bar' : 'bars'}`);
	}
	if (stats.duration) {
		timeParts.push(formatDuration(Number(end.timestamp) - Number(start.timestamp)));
	}
	return timeParts.join(', ');
}

// The up or down color while going by direction, else the box's own; an empty one falls back to the box's.
function directionColor(byDirection: boolean, directional: string, own: string): string {
	return (byDirection && directional) || own;
}

/**
 * The box and its stats label. The lines (with the label) and the fill each take the up or down
 * color when set to go by direction, else the box's own border or background color. Rising (or
 * level) measurements put the label above the box, falling ones below, unless that side has no
 * room in the pane.
 */
export function measureDrawing(model: ChartModel, priceScale: PriceScale, ends: [MeasureEnd, MeasureEnd], style: MeasureStyle, paneHeight: number): MeasureDrawing {
	const [start, end] = ends;
	const { stats, font } = style;
	const rising = end.price >= start.price;
	const color = directionColor(stats.directionColors, rising ? stats.upColor : stats.downColor, style.range.border.color);
	const fill = directionColor(stats.fillDirectionColors, rising ? stats.upFillColor : stats.downFillColor, style.range.background.color);
	const range: PriceRangeRendererData = {
		...deepCopy(style.range),
		points: [new AnchorPoint(start.x, start.y, 0), new AnchorPoint(end.x, end.y, 1)],
		hitTestBackground: false,
	};
	range.border = { ...range.border, color };
	range.background = { ...range.background, color: fill };

	const lines = measureLines(model, priceScale, start, end, stats);
	if (lines.length === 0) {
		return { range, label: null };
	}

	const top = Math.min(start.y, end.y);
	const bottom = Math.max(start.y, end.y);
	const labelHeight = lines.length * font.size * 1.3 + font.size / 2 + LABEL_GAP;
	let above = rising;
	if (above && top - labelHeight < 0 && bottom + labelHeight <= paneHeight) {
		above = false;
	} else if (!above && bottom + labelHeight > paneHeight && top - labelHeight >= 0) {
		above = true;
	}

	const anchor = new Point((start.x + end.x) / 2 as Coordinate, (above ? top : bottom) as Coordinate);
	return { range, label: measurePill(lines.join('\n'), font, color, anchor, above) };
}

// Black or white text on the label background; white when the color can't be read, so a bad
// saved color never stops the chart from painting.
function labelTextColor(background: string): string {
	try {
		return generateContrastColors(background).foreground;
	} catch {
		return 'white';
	}
}

/**
 * Solid rounded label centered on `anchor`, above or below it, with black or white text by contrast.
 */
export function measurePill(value: string, font: TextFontOptions, background: string, anchor: Point, above: boolean): MeasureLabelData {
	const size = font.size;
	return {
		point: anchor,
		text: {
			value,
			alignment: TextAlignment.Center,
			font: { ...font, color: labelTextColor(background) },
			padding: Math.round(size / 4),
			wordWrapWidth: 0,
			forceTextAlign: false,
			forceCalculateMaxLineWidth: false,
			box: {
				alignment: { vertical: above ? BoxVerticalAlignment.Top : BoxVerticalAlignment.Bottom, horizontal: BoxHorizontalAlignment.Center },
				angle: 0,
				scale: 1,
				offset: { x: 0, y: LABEL_GAP },
				padding: { x: Math.round(size / 2), y: Math.round(size / 4) },
				background: { color: background, inflation: { x: 0, y: 0 } },
				border: { color: background, width: 1, radius: 4, highlight: false, style: LineStyle.Solid },
			},
		},
	};
}
