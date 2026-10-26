import { expect } from 'chai';
import { describe, it } from 'mocha';

import { measureStatsDefaults } from '../../src/api/options/measure-stats-defaults';
import { ChartModel } from '../../src/model/chart-model';
import { MeasureStatsOptions } from '../../src/model/line-tool-options';
import { PriceScale } from '../../src/model/price-scale';
import { AnchorPoint } from '../../src/renderers/line-anchor-renderer';
import { PriceRangeRenderer, PriceRangeRendererData } from '../../src/renderers/price-range-renderer';
import { measureDrawing, MeasureEnd, measureLines } from '../../src/views/pane/measure-label';

// 5-decimal quotes like EURUSD, 10px bars, pips of 0.0001.
function fakeModel(pipSize: number = 0.0001, pipLabel: string = 'pips'): ChartModel {
	return {
		options: () => ({ positionTool: { pipSize, pipLabel } }),
		timeScale: () => ({ barSpacing: () => 10 }),
	} as unknown as ChartModel;
}

function fakePriceScale(decimals: number = 5): PriceScale {
	return { formatPriceAbsolute: (price: number) => price.toFixed(decimals) } as unknown as PriceScale;
}

function end(price: number, timestamp: number, x: number): MeasureEnd {
	return { price, timestamp, x, y: 0 };
}

function lines(start: MeasureEnd, finish: MeasureEnd, stats: Partial<MeasureStatsOptions> = {}, model: ChartModel = fakeModel()): string[] {
	return measureLines(model, fakePriceScale(), start, finish, { ...measureStatsDefaults, ...stats });
}

describe('measureLines', () => {
	it('shows the change at the instrument precision, the percent, pips, bars and time', () => {
		// 50 pips over 24 one-hour bars
		const result = lines(end(1.085, 0, 100), end(1.09, 24 * 3600, 340));
		expect(result).to.deep.equal(['+0.00500 (+0.46%) +50 pips', '24 bars, 1d']);
	});

	it('signs a fall with a minus on every number', () => {
		const result = lines(end(1.09, 0, 100), end(1.08875, 6 * 3600, 160));
		expect(result).to.deep.equal(['-0.00125 (-0.11%) -12.5 pips', '6 bars, 6h']);
	});

	it('rounds both ends to the axis precision first', () => {
		// 1.0850049 and 1.0900049 show as 1.08500 and 1.09000: exactly 50 pips
		const result = lines(end(1.0850049, 0, 0), end(1.0900049, 60, 10));
		expect(result[0]).to.equal('+0.00500 (+0.46%) +50 pips');
	});

	it('leaves out what is switched off, and a line with nothing left', () => {
		expect(lines(end(1.085, 0, 0), end(1.09, 60, 10), { priceChange: false, distance: false, bars: false, duration: false }))
			.to.deep.equal(['+0.46%']);
		expect(lines(end(1.085, 0, 0), end(1.09, 3600, 10), { priceChange: false, percent: false, distance: false }))
			.to.deep.equal(['1 bar, 1h']);
	});

	it('skips pips when the chart has no pip size', () => {
		expect(lines(end(1.085, 0, 0), end(1.09, 60, 10), {}, fakeModel(0))[0]).to.equal('+0.00500 (+0.46%)');
	});

	it('leaves out points that would repeat the price change (a point of 1.00)', () => {
		const nq = (stats: Partial<MeasureStatsOptions>) => measureLines(fakeModel(1, 'pts'), fakePriceScale(2), end(18400, 0, 0), end(18204.25, 60, 10), { ...measureStatsDefaults, ...stats })[0];
		expect(nq({})).to.equal('-195.75 (-1.06%)');
		expect(nq({ priceChange: false })).to.equal('-1.06% -195.75 pts');
	});

	it('counts bars and time backwards when the end is left of the start', () => {
		expect(lines(end(1.085, 7200, 100), end(1.085, 0, 80))[1]).to.equal('-2 bars, -2h');
	});
});

describe('measureDrawing colors', () => {
	const box = { border: { width: 1, style: 0, color: '#e58b39' }, background: { color: 'rgba(229, 139, 57, 0.15)' }, extend: { left: false, right: false }, showCenterHorizontalLine: true, showCenterVerticalLine: true, centerHorizontalLineWidth: 1, centerHorizontalLineStyle: 0 };
	const font = { family: 'sans', size: 12, color: '#fff', bold: false, italic: false };
	const colors = (rising: boolean, stats: Partial<MeasureStatsOptions>) => {
		const from = end(1.085, 0, 0);
		const to = end(rising ? 1.09 : 1.08, 60, 10);
		const drawing = measureDrawing(fakeModel(), fakePriceScale(), [from, to], { range: box, stats: { ...measureStatsDefaults, ...stats }, font }, 400);
		return [drawing.range.border?.color, drawing.range.background?.color, drawing.label?.text.box.background?.color];
	};

	it('colors lines, label and fill by direction by default', () => {
		expect(colors(true, {})).to.deep.equal(['#2962ff', 'rgba(41, 98, 255, 0.2)', '#2962ff']);
		expect(colors(false, {})).to.deep.equal(['#f23645', 'rgba(242, 54, 69, 0.2)', '#f23645']);
	});

	it('lets the lines go by direction while the fill keeps one color', () => {
		expect(colors(false, { fillDirectionColors: false })).to.deep.equal(['#f23645', 'rgba(229, 139, 57, 0.15)', '#f23645']);
	});

	it('falls back to the box colors for empty direction colors, and paints a label on an unreadable color', () => {
		expect(colors(false, { downColor: '', downFillColor: '' })).to.deep.equal(['#e58b39', 'rgba(229, 139, 57, 0.15)', '#e58b39']);
		expect(colors(true, { upColor: 'not-a-color' })[2]).to.equal('not-a-color');
	});

	it('lets the fill go by direction while the lines keep one color', () => {
		expect(colors(false, { directionColors: false, downFillColor: 'rgba(0, 0, 0, 0.3)' })).to.deep.equal(['#e58b39', 'rgba(0, 0, 0, 0.3)', '#e58b39']);
	});
});

interface Stroke {
	segments: [number, number, number, number][];
}

function strokes(data: PriceRangeRendererData): Stroke[] {
	const out: Stroke[] = [];
	let path: [number, number, number, number][] = [];
	let from: [number, number] = [0, 0];
	const ctx = {
		canvas: { width: 1000, height: 600 },
		strokeStyle: '',
		fillStyle: '',
		lineWidth: 1,
		save: () => undefined,
		restore: () => undefined,
		setLineDash: () => undefined,
		fillRect: () => undefined,
		beginPath: () => { path = []; },
		moveTo: (x: number, y: number) => { from = [x, y]; },
		lineTo: (x: number, y: number) => { path.push([from[0], from[1], x, y]); from = [x, y]; },
		stroke: () => { out.push({ segments: path }); },
	};
	const renderer = new PriceRangeRenderer();
	renderer.setData(data);
	renderer.draw(ctx as unknown as CanvasRenderingContext2D, 1, false);
	return out;
}

function range(start: [number, number], finish: [number, number]): PriceRangeRendererData {
	return {
		points: [new AnchorPoint(start[0], start[1], 0), new AnchorPoint(finish[0], finish[1], 1)],
		border: { width: 1, color: 'c', style: 0 },
		background: { color: 'b' },
		extend: { left: false, right: false },
		showCenterVerticalLine: true,
		showCenterHorizontalLine: true,
		centerHorizontalLineWidth: 1,
		centerHorizontalLineStyle: 0,
	};
}

// The tip of the vertical arrow: the vertex shared by its two strokes.
function verticalArrowTipY(data: PriceRangeRendererData): number {
	const segments = strokes(data)[0].segments;
	const arrow = segments.slice(-2);
	return arrow[0][3];
}

describe('PriceRangeRenderer arrows', () => {
	it('points the vertical arrow up when the measurement rises', () => {
		// start at the bottom (y 300), end at the top (y 100)
		expect(verticalArrowTipY(range([100, 300], [300, 100]))).to.equal(101);
	});

	it('points the vertical arrow down when the measurement falls', () => {
		expect(verticalArrowTipY(range([100, 100], [300, 300]))).to.equal(299);
	});

	it('points the horizontal arrow at the end side', () => {
		const tipX = (data: PriceRangeRendererData) => strokes(data)[2].segments[0][2];
		expect(tipX(range([100, 100], [300, 300]))).to.equal(299);
		expect(tipX(range([300, 100], [100, 300]))).to.equal(101);
	});
});
