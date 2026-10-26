import { TouchMouseEvent } from '../../gui/mouse-event-handler';
import { PaneWidget } from '../../gui/pane-widget';
import { TextEditor } from '../../gui/text-editor';

import { deepCopy } from '../../helpers/deep-copy';

import { ChartModel } from '../../model/chart-model';
// import { Coordinate } from '../../model/coordinate';
import { LineTool, LineToolOptionsInternal } from '../../model/line-tool';
import { BoxHorizontalAlignment, LineToolType } from '../../model/line-tool-options';
import { Point } from '../../model/point';
// import { Logical, LogicalRange } from '../../model/time-data';
import { CompositeRenderer } from '../../renderers/composite-renderer';
import { SegmentRenderer } from '../../renderers/segment-renderer';
import { TextRenderer } from '../../renderers/text-renderer';

import { LineToolPaneView } from './line-tool-pane-view';

export class TrendLinePaneView extends LineToolPaneView {
	protected _lineRenderer: SegmentRenderer = new SegmentRenderer();
	protected _labelRenderer: TextRenderer = new TextRenderer();
	private _textEditor: TextEditor | null = null;

	public constructor(source: LineTool<LineToolType>, model: ChartModel) {
		super(source, model);
		this._renderer = null;
	}

	// eslint-disable-next-line complexity
	protected override _updateImpl(): void {
		const options = this._source.options() as LineToolOptionsInternal<'TrendLine'>;

		if (!options.visible) {
			return;
		}

		this._renderer = null;
		this._invalidated = false;

		const priceScale = this._source.priceScale();
		const timeScale = this._model.timeScale();

		if (!priceScale || priceScale.isEmpty() || timeScale.isEmpty()) {
			return;
		}

		const visibleTimestampRange = timeScale.timestampRangeFromVisibleLogicalRange();
		// console.log('visibleTimestampRange', visibleTimestampRange);

		if (visibleTimestampRange === null) { return; }
		const points = this._source.points();
		if (points.length < 2) { return; }

		const point0Data = points[0];
		const point1Data = points[1];

		if (!point0Data || !point1Data) {
			return;
		}

		const ownerSource = this._source.ownerSource();
		const firstValue = ownerSource?.firstValue();
		if (!firstValue) { return; }

		const point0ScreenY = priceScale.priceToCoordinate(point0Data.price, firstValue.value);
		const point1ScreenY = priceScale.priceToCoordinate(point1Data.price, firstValue.value);

		const y0 = point0ScreenY;
		const y1 = point1ScreenY;

		const pane = this._model.paneForSource(this._source);
		const paneHeight = pane?.height() ?? 0;
		// const paneWidth = pane?.width() ?? 0;

		// Consolidated vertical top and bottom off-screen check
		const isOffScreenTopVertical = (y0 < 0 && y1 < 0);
		const isOffScreenBottomVertical = (y0 > paneHeight && y1 > paneHeight);
		const isOffScreenVertical = isOffScreenTopVertical || isOffScreenBottomVertical;

		// Consolidated horizontal right and left off-screen check
		const isOffScreenRightHorizontal = Math.min(points[0].timestamp, points[1].timestamp) > Number(visibleTimestampRange.to);
		const isOffScreenLeftHorizontal = Math.max(points[0].timestamp, points[1].timestamp) < Number(visibleTimestampRange.from);
		const isOffScreenHorizontal = isOffScreenRightHorizontal || isOffScreenLeftHorizontal;

		const isOutsideView = isOffScreenVertical || isOffScreenHorizontal;

		if (!isOutsideView || options.line.extend.left || options.line.extend.right) {
			// console.log('draw trend line');
			super._updateImpl();

			if (this._points.length < 2) { return; }
			const compositeRenderer = new CompositeRenderer();
			this._lineRenderer.setData({ line: options.line, points: this._points });

			compositeRenderer.append(this._lineRenderer);
			// Selected tools lay out an empty label too (one blank line), so a double-click opens the text editor where the text will go
			if (options.text.value || this._source.selected()) {
				const point0 = this._points[0];
				const point1 = this._points[1];
				const start = point0.x < point1.x ? point0 : point1;
				const end = start === point0 ? point1 : point0;
				this._labelSpan = [start, end];

				const angle = Math.atan((end.y - start.y) / (end.x - start.x)) / Math.PI * -180;
				const align = options.text.box.alignment.horizontal;
				const pivot = align === BoxHorizontalAlignment.Left
					? start.clone() : align === BoxHorizontalAlignment.Right
						? end.clone() : new Point((point0.x + point1.x) / 2, (point0.y + point1.y) / 2);

				const labelOptions = deepCopy(options.text);
				labelOptions.box = { ...labelOptions.box, angle };
				labelOptions.value ||= ' ';

				this._labelRenderer.setData({ text: labelOptions, points: [pivot], editing: !!this._textEditor });
				if (options.text.value) {
					compositeRenderer.append(this._labelRenderer);
				}
			}

			this.addAnchors(compositeRenderer);
			this._renderer = compositeRenderer;
		}
	}

	protected override _onMouseDoubleClick(paneWidget: PaneWidget, ctx: CanvasRenderingContext2D, originPoint: Point, appliedPoint: Point, event: TouchMouseEvent): boolean {
		if (this._source.options().editable === false || this._source.options().locked) {
			return false;
		}

		const options = this._source.options() as LineToolOptionsInternal<'TrendLine'>;

		// Anywhere on the selected tool (line, label or handle), with or without text yet
		if (this._source.selected() && this._hitTest(paneWidget, ctx, originPoint)) {
			if (this._textEditor) {
				this._textEditor.destroy();
			}

			const previousAlignment = this._alignNewTextToClick(originPoint);

			const rect = this._labelRenderer.textRect();
			const pixelRatio = ctx.canvas.width / ctx.canvas.getBoundingClientRect().width;

			this._source.setEditing(true);
			this._source.updateAllViews();

			const align = options.text.box.alignment.horizontal;
			const alignment = align === BoxHorizontalAlignment.Left
				? 'left' : align === BoxHorizontalAlignment.Right
					? 'right' : 'center';
			// textRect() already returns the positioned text rectangle
			// For left: pivot is at rect.x
			// For center: pivot is at rect.x + rect.width / 2
			// For right: pivot is at rect.x + rect.width
			const anchorX = align === BoxHorizontalAlignment.Left
				? rect.x : align === BoxHorizontalAlignment.Right
					? rect.x + rect.width : rect.x + rect.width / 2;

			this._textEditor = new TextEditor({
				container: paneWidget.canvasWrapper(),
				text: options.text,
				pixelRatio: pixelRatio,
				pivotX: anchorX,
				pivotY: rect.y - 4,
				alignment: alignment,
				rect: {
					left: rect.x,
					top: rect.y - 4,
					width: rect.width,
					height: rect.height,
				},
				onBlur: (newValue: string) => {
					this._source.setEditing(false);
					if (newValue !== options.text.value) {
						this._source.applyOptions({
							text: { value: newValue },
						});
						// Like a finished drag, so the host app records undo and syncs its panel and charts
						this.getSelectedAndFireAfterEdit(paneWidget, 'lineToolEdited', this._source.id());
					} else {
						if (previousAlignment) { this._source.applyOptions({ text: previousAlignment }); }
						this._source.updateAllViews();
					}
					this._textEditor?.destroy();
					this._textEditor = null;
				},
				onCancel: () => {
					this._source.setEditing(false);
					if (previousAlignment) { this._source.applyOptions({ text: previousAlignment }); }
					this._source.updateAllViews();
					this._textEditor?.destroy();
					this._textEditor = null;
				},
			});
			return true;
		}

		return false;
	}
}
