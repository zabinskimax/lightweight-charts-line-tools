import { LineToolsOptionDefaults } from '../api/options/line-tools-options-defaults';

import { PriceFormatter } from '../formatters/price-formatter';

import { IInputEventListener, InputEventType, TouchMouseEvent } from '../gui/mouse-event-handler';
import { PaneWidget } from '../gui/pane-widget';

import { ensureNotNull } from '../helpers/assertions';
import { clone, merge } from '../helpers/strict-type-checks';

import { IPaneView } from '../views/pane/ipane-view';
import { QuickMeasurePaneView } from '../views/pane/quick-measure-pane-view';

import { AutoscaleInfoImpl } from './autoscale-info-impl';
import { ChartModel } from './chart-model';
import { Coordinate } from './coordinate';
import { FirstValue, IPriceDataSource } from './iprice-data-source';
import { LineTool, LineToolPoint } from './line-tool';
import { LineToolOptionsMap, LineToolPartialOptionsMap } from './line-tool-options';
import { Pane, PaneCursorType } from './pane';
import { Point } from './point';
import { PriceDataSource } from './price-data-source';
import { PriceScale } from './price-scale';
import { TimePointIndex } from './time-data';

// Above the series, the drawings and the news flags.
const QUICK_MEASURE_ZORDER = 1200;

/**
 * The scale the line tools draw on (the main pane's right scale) and the base value they convert with
 * (see LineTool.pointToScreenPoint). The measurement uses the same pair, so a kept measurement lands
 * exactly where it was. The first series is not necessarily the candles: a host that swaps its main
 * series leaves e.g. a volume histogram first.
 */
export interface MeasureScale {
	priceScale: PriceScale;
	base: number;
}

export function measureScale(model: ChartModel): MeasureScale | null {
	if (model.panes().length === 0) { return null; }
	const priceScale = model.panes()[0].rightPriceScale();
	if (priceScale.isEmpty()) { return null; }
	const serieses = model.serieses();
	const firstValue = serieses.length > 0 ? serieses[0].firstValue() : null;
	return { priceScale, base: firstValue?.value || 0 };
}
// Pointer travel (px) that turns a Shift+press into a drag, which then ends on release.
const DRAG_DISTANCE = 4;

/**
 * The measurement drawn by {@link QuickMeasure}. Not a line tool, so it is never hovered, selected,
 * exported or saved, and takes no part in autoscale.
 */
export class QuickMeasureSource extends PriceDataSource {
	private readonly _formatter: PriceFormatter = new PriceFormatter();
	private readonly _paneView: QuickMeasurePaneView;
	private readonly _start: LineToolPoint;
	private _end: LineToolPoint;
	// The pointer is on the finished measurement, which a click keeps
	private _hovered: boolean = false;

	public constructor(model: ChartModel, start: LineToolPoint) {
		super(model);
		this._start = start;
		this._end = { ...start };
		this._paneView = new QuickMeasurePaneView(this);
	}

	public start(): LineToolPoint {
		return this._start;
	}

	public end(): LineToolPoint {
		return this._end;
	}

	public setEnd(point: LineToolPoint): void {
		this._end = point;
	}

	// On the box or the label, where it was last drawn.
	public contains(x: Coordinate, y: Coordinate): boolean {
		return this._paneView.contains(x, y);
	}

	public hovered(): boolean {
		return this._hovered;
	}

	// Returns whether it changed.
	public setHovered(hovered: boolean): boolean {
		const changed = hovered !== this._hovered;
		this._hovered = hovered;
		return changed;
	}

	public paneViews(): readonly IPaneView[] {
		return [this._paneView];
	}

	public updateAllViews(): void {
		// nothing cached: the view reads the points and options on every render
	}

	public priceAxisViews(): readonly [] {
		return [];
	}

	public minMove(): number {
		return 0;
	}

	public autoscaleInfo(startTimePoint: TimePointIndex, endTimePoint: TimePointIndex): AutoscaleInfoImpl | null {
		return null;
	}

	public firstValue(): FirstValue | null {
		return null;
	}

	public formatter(): PriceFormatter {
		return this._formatter;
	}

	public priceLineColor(lastBarColor: string): string {
		return lastBarColor;
	}
}

/**
 * Shift + click on the main pane measures like TradingView: the click starts it, the box follows the
 * crosshair, the next click (or the release of a Shift+drag) ends it, and the click after that or
 * Escape removes it. A click on the finished box or its label keeps it instead: it becomes a Price
 * Range drawing that the same press can move or resize. Off unless `quickMeasure.enabled` is on.
 */
export class QuickMeasure implements IInputEventListener {
	private readonly _model: ChartModel;
	private _source: QuickMeasureSource | null = null;
	private _pane: Pane | null = null;
	private _finished: boolean = false;
	private _pressPoint: Point | null = null;
	private _dragged: boolean = false;
	// The chart's document, listened to for Escape while a measurement shows
	private _document: Document | null = null;

	public constructor(model: ChartModel) {
		this._model = model;
	}

	public active(): boolean {
		return this._source !== null;
	}

	public source(): QuickMeasureSource | null {
		return this._source;
	}

	public clear(): void {
		const source = this._source;
		if (source === null) { return; }
		if (this._pane !== null && this._pane.dataSources().includes(source)) {
			this._pane.removeDataSource(source);
		}
		this._source = null;
		this._pane = null;
		this._finished = false;
		this._pressPoint = null;
		this._dragged = false;
		this._document?.removeEventListener('keydown', this._onKeyDown);
		this._document = null;
		this._model.lightUpdate();
	}

	public destroy(): void {
		this.clear();
	}

	public onInputEvent(paneWidget: PaneWidget, ctx: CanvasRenderingContext2D, eventType: InputEventType, event?: TouchMouseEvent): void {
		if (event === undefined) { return; }
		switch (eventType) {
			case InputEventType.MouseDown:
				this._onMouseDown(paneWidget, event);
				break;
			case InputEventType.MouseMove:
				this._onMove(paneWidget, event, false);
				break;
			case InputEventType.PressedMouseMove:
				this._onMove(paneWidget, event, true);
				break;
			case InputEventType.MouseUp:
				this._onMouseUp();
				break;
		}
	}

	private _onMouseDown(paneWidget: PaneWidget, event: TouchMouseEvent): void {
		if (this._source !== null && !this._finished) {
			// The second click ends the measurement
			this._finished = true;
			this._pressPoint = null;
			event.consumed = true;
			return;
		}

		// A click on the finished measurement keeps it as a drawing. The click is left unconsumed, so the
		// new drawing takes it: selected, and moved or resized if the press turns into a drag.
		if (this._source !== null && this._source.contains(event.localX, event.localY)) {
			this._keepAsDrawing();
			return;
		}

		// Any other click on a finished measurement removes it and does nothing else
		const removed = this._source !== null;
		this.clear();
		if (removed) { event.consumed = true; }

		if (event.shiftKey && !event.isTouch && this._canStart(paneWidget)) {
			this._start(paneWidget, event);
			event.consumed = true;
		}
	}

	private _onMove(paneWidget: PaneWidget, event: TouchMouseEvent, pressed: boolean): void {
		const source = this._source;
		if (source === null) { return; }
		if (this._finished) {
			// Hand cursor and a thicker border on the finished measurement: a click keeps it
			const over = !pressed && source.contains(event.localX, event.localY);
			if (source.setHovered(over)) { this._model.updateSource(source); }
			if (over) { paneWidget.setCursor(PaneCursorType.Pointer); }
			return;
		}

		const crosshair = this._model.crosshairSource();
		const point = this._screenToPoint(crosshair.appliedX(), crosshair.appliedY());
		if (point !== null) {
			source.setEnd(point);
			this._model.updateSource(source);
		}

		if (pressed) {
			// Keeps the chart from scrolling while the measurement is dragged out
			event.consumed = true;
			const press = this._pressPoint;
			if (press !== null && Math.hypot(event.localX - press.x, event.localY - press.y) > DRAG_DISTANCE) {
				this._dragged = true;
			}
		}
	}

	private _onMouseUp(): void {
		if (this._source !== null && !this._finished && this._dragged) {
			this._finished = true;
		}
		this._pressPoint = null;
		this._dragged = false;
	}

	// Main pane, chart has data, and no drawing is being placed, edited or pointed at (Shift there
	// keeps its drawing meaning, e.g. a level line while dragging an anchor).
	private _canStart(paneWidget: PaneWidget): boolean {
		const model = this._model;
		if (!model.options().quickMeasure.enabled) { return false; }
		if (paneWidget.state() !== model.panes()[0] || model.timeScale().isEmpty()) { return false; }
		if (measureScale(model) === null) { return false; }
		if (model.lineToolCreator().hasActiveToolLine()) { return false; }

		const busy = model.dataSources().some((source: IPriceDataSource) =>
			source instanceof LineTool && (!source.finished() || source.editing())
		);
		if (busy) { return false; }

		const hovered = model.hoveredSource();
		return hovered === null || !(hovered.source instanceof LineTool);
	}

	private _start(paneWidget: PaneWidget, event: TouchMouseEvent): void {
		const pane = paneWidget.state();
		const crosshair = this._model.crosshairSource();
		const point = this._screenToPoint(crosshair.appliedX(), crosshair.appliedY());
		if (point === null) { return; }

		const source = new QuickMeasureSource(this._model, point);
		pane.addDataSource(source, this._model.defaultVisiblePriceScaleId(), QUICK_MEASURE_ZORDER);
		this._source = source;
		this._pane = pane;
		this._finished = false;
		this._dragged = false;
		this._pressPoint = new Point(event.localX, event.localY);
		this._document = paneWidget.getImage().ownerDocument;
		this._document.addEventListener('keydown', this._onKeyDown);
		this._model.updateSource(source);
	}

	// Replaces the measurement with a Price Range showing the same numbers in the same colors, laid out
	// and selected at once so the current press can grab it, and reported like a freshly drawn tool
	// (the host saves it, adds it to undo and opens its settings).
	private _keepAsDrawing(): void {
		const source = ensureNotNull(this._source);
		const points: LineToolPoint[] = [{ ...source.start() }, { ...source.end() }];
		const quickOptions = this._model.options().quickMeasure;
		const drawingOptions: LineToolPartialOptionsMap['PriceRange'] = {
			stats: { ...quickOptions.stats },
			priceRange: { border: { color: quickOptions.lineColor }, background: { color: quickOptions.fillColor } },
			text: { font: { size: quickOptions.fontSize } },
		};
		const options = merge(clone(LineToolsOptionDefaults.PriceRange), drawingOptions) as LineToolOptionsMap['PriceRange'];
		this.clear();

		const tool = this._model.createLineTool('PriceRange', options, points);
		tool.setSelected(true);
		const pane = this._model.paneForSource(tool);
		if (pane !== null) {
			tool.paneViews(pane).forEach((view: IPaneView) => view.renderer(pane.height(), pane.width()));
		}
		this._model.fireLineToolsAfterEdit(clone(tool.exportLineToolToLineToolExport()), 'lineToolFinished');
	}

	// Price and time under a pane point, the way the line tools convert it.
	private _screenToPoint(x: Coordinate, y: Coordinate): LineToolPoint | null {
		const scale = measureScale(this._model);
		const timeScale = this._model.timeScale();
		if (scale === null || timeScale.isEmpty() || !Number.isFinite(x) || !Number.isFinite(y)) { return null; }
		return {
			price: scale.priceScale.coordinateToPrice(y, scale.base),
			timestamp: timeScale.coordinateToTime(x).timestamp,
		};
	}

	private readonly _onKeyDown = (event: KeyboardEvent): void => {
		if (event.key === 'Escape') {
			this.clear();
		}
	};
}
