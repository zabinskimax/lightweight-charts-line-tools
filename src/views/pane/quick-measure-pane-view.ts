import { ChartModel } from '../../model/chart-model';
import { Coordinate } from '../../model/coordinate';
import { LineToolPoint } from '../../model/line-tool';
import { PriceRangeOptions, TextFontOptions } from '../../model/line-tool-options';
import { measureScale, MeasureScale, QuickMeasureSource } from '../../model/quick-measure';
import { UTCTimestamp } from '../../model/time-data';
import { LineStyle } from '../../renderers/draw-line';
import { IPaneRenderer } from '../../renderers/ipane-renderer';
import { PriceRangeRenderer } from '../../renderers/price-range-renderer';
import { TextRenderer } from '../../renderers/text-renderer';

import { IUpdatablePaneView } from './iupdatable-pane-view';
import { measureDrawing, MeasureEnd, MeasureStyle } from './measure-label';

// Pointer distance (px) around the box that still counts as on it.
const BOX_TOLERANCE = 4;

// Draws the box and the label. No hit test: the pointer passes through to the chart and drawings.
class QuickMeasureRenderer implements IPaneRenderer {
	public readonly range: PriceRangeRenderer = new PriceRangeRenderer();
	public readonly label: TextRenderer = new TextRenderer();
	public hasLabel: boolean = false;
	public box: [MeasureEnd, MeasureEnd] | null = null;

	// On the box (inside or on its edge) or on the label, as last drawn.
	public contains(x: Coordinate, y: Coordinate): boolean {
		if (this.box !== null) {
			const [a, b] = this.box;
			const inX = x >= Math.min(a.x, b.x) - BOX_TOLERANCE && x <= Math.max(a.x, b.x) + BOX_TOLERANCE;
			const inY = y >= Math.min(a.y, b.y) - BOX_TOLERANCE && y <= Math.max(a.y, b.y) + BOX_TOLERANCE;
			if (inX && inY) { return true; }
		}
		return this.hasLabel && this.label.hitTest(x, y) !== null;
	}

	public draw(ctx: CanvasRenderingContext2D, pixelRatio: number, isHovered: boolean): void {
		this.range.draw(ctx, pixelRatio, false);
		if (this.hasLabel) {
			this.label.draw(ctx, pixelRatio);
		}
	}
}

/**
 * The Shift+click measurement: a Price Range box with its center arrows and the stats label.
 */
export class QuickMeasurePaneView implements IUpdatablePaneView {
	private readonly _source: QuickMeasureSource;
	private readonly _renderer: QuickMeasureRenderer = new QuickMeasureRenderer();

	public constructor(source: QuickMeasureSource) {
		this._source = source;
	}

	public update(): void {
		// nothing cached: everything is resolved on every render
	}

	public contains(x: Coordinate, y: Coordinate): boolean {
		return this._renderer.contains(x, y);
	}

	public renderer(height: number): IPaneRenderer | null {
		const model = this._source.model();
		const scale = measureScale(model);
		const start = scale === null ? null : this._screenEnd(model, scale, this._source.start());
		const end = scale === null ? null : this._screenEnd(model, scale, this._source.end());
		if (scale === null || start === null || end === null) {
			this._renderer.box = null;
			return null;
		}

		const options = model.options().quickMeasure;
		const font: TextFontOptions = { family: model.options().layout.fontFamily, size: options.fontSize, color: '#ffffff', bold: false, italic: false };
		// The colors used where the stats don't go by direction
		const rangeOptions: PriceRangeOptions = {
			extend: { left: false, right: false },
			background: { color: options.fillColor },
			// Thicker while hovered when finished: a click keeps it as a drawing
			border: { width: this._source.hovered() ? 2 : 1, style: LineStyle.Solid, color: options.lineColor },
			showCenterHorizontalLine: true,
			showCenterVerticalLine: true,
			centerHorizontalLineWidth: 1,
			// Dotted like a Price Range, so keeping it as one changes nothing on screen
			centerHorizontalLineStyle: LineStyle.Dotted,
		};
		const style: MeasureStyle = { range: rangeOptions, stats: options.stats, font };
		const drawing = measureDrawing(model, scale.priceScale, [start, end], style, height);

		this._renderer.range.setData(drawing.range);
		this._renderer.box = [start, end];
		this._renderer.hasLabel = drawing.label !== null;
		if (drawing.label !== null) {
			this._renderer.label.setData({ text: drawing.label.text, points: [drawing.label.point] });
		}
		return this._renderer;
	}

	// `point` must keep the public LineToolPoint type: the build renames the properties of inline types
	private _screenEnd(model: ChartModel, scale: MeasureScale, point: LineToolPoint): MeasureEnd | null {
		const timeScale = model.timeScale();
		if (timeScale.isEmpty()) {
			return null;
		}
		const x = timeScale.timeToCoordinate({ timestamp: point.timestamp as UTCTimestamp });
		const y = scale.priceScale.priceToCoordinate(point.price, scale.base);
		return { price: point.price, timestamp: point.timestamp, x, y };
	}
}
