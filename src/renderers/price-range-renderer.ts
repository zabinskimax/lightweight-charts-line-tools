/* eslint-disable @typescript-eslint/tslint/config */
/* eslint-disable no-trailing-spaces */
/* eslint-disable complexity */
/* eslint-disable @typescript-eslint/no-unsafe-member-access */
import { ensureNotNull } from '../helpers/assertions';
import { DeepPartial } from '../helpers/strict-type-checks';

import { Coordinate } from '../model/coordinate';
import { HitTestResult, HitTestType } from '../model/hit-test-result';
import { distanceToSegment, pointInBox } from '../model/interesection';
import { PriceRangeOptions } from '../model/line-tool-options';
import { Box, equalPoints, Point, Segment } from '../model/point';

import { LineStyle } from '..';
import { setLineStyle } from './draw-line';
import { IPaneRenderer } from './ipane-renderer';
import { AnchorPoint } from './line-anchor-renderer';
import { interactionTolerance } from './optimal-bar-width';

export type PriceRangeRendererData = DeepPartial<PriceRangeOptions> & { points: AnchorPoint[]; hitTestBackground?: boolean };

export class PriceRangeRenderer implements IPaneRenderer {
	protected _backHitTest: HitTestResult<void>;
	protected _hitTest: HitTestResult<void>;
	protected _data: PriceRangeRendererData | null;

	public constructor(hitTest?: HitTestResult<void>, backHitTest?: HitTestResult<void>) {
		this._backHitTest = backHitTest || new HitTestResult(HitTestType.MovePointBackground);
		this._hitTest = hitTest || new HitTestResult(HitTestType.MovePoint);
		this._data = null;
	}

	public setData(data: PriceRangeRendererData): void {
		this._data = data;
	}

	public hitTest(x: Coordinate, y: Coordinate, ctx: CanvasRenderingContext2D): HitTestResult<void> | null {
		if (null === this._data || this._data.points.length < 2) { return null; }
		const pixelRatio = ctx.canvas.ownerDocument && ctx.canvas.ownerDocument.defaultView && ctx.canvas.ownerDocument.defaultView.devicePixelRatio || 1;
		const physicalWidth = ctx.canvas.width;
		const tolerance = interactionTolerance.line + 2;
		const scaledPoint = new Point(x * pixelRatio, y * pixelRatio);
		const [topLeft, bottomRight] = this._getPointsInPhysicalSpace(pixelRatio);
		const topRight = new Point(bottomRight.x, topLeft.y);
		const bottomLeft = new Point(topLeft.x, bottomRight.y);

		const topLineHitResult = this._extendAndHitTestLineSegment(scaledPoint, topLeft, topRight, physicalWidth, tolerance);
		if (topLineHitResult !== null) { return topLineHitResult; }

		const bottomLineHitResult = this._extendAndHitTestLineSegment(scaledPoint, bottomLeft, bottomRight, physicalWidth, tolerance);
		if (bottomLineHitResult !== null) { return bottomLineHitResult; }

		const rightSegmentDistance = distanceToSegment(topRight, bottomRight, scaledPoint);
		if (rightSegmentDistance.distance <= tolerance) { return this._hitTest; }

		const leftSegmentDistance = distanceToSegment(topLeft, bottomLeft, scaledPoint);
		if (leftSegmentDistance.distance <= tolerance) { return this._hitTest; }

		const backgroundHitResult = this._hitTestBackground(scaledPoint, topLeft, bottomRight, physicalWidth);
		if (this._data.hitTestBackground && backgroundHitResult !== null) { return backgroundHitResult; }

		return null;
	}

	public draw(ctx: CanvasRenderingContext2D, pixelRatio: number, isHovered: boolean, hitTestData?: unknown): void {
		const borderWidth = this._data?.border?.width || 0;
		const borderColor = this._data?.border?.color;
		const background = this._data?.background?.color;

		if (null === this._data || this._data.points.length < 2 || (borderWidth <= 0 && !background)) { return; }

		ctx.save();
		const scaledBorderWidth = borderWidth ? Math.max(1, Math.floor(borderWidth * pixelRatio)) : 0;
		const arrowSize = Math.round(6 * pixelRatio);
		const borderStyle = this._data.border?.style || LineStyle.Solid;
		const [point0, point1] = this._getPointsInPhysicalSpace(pixelRatio);
		const { left, right } = this._data.extend || {};
		// The arrows point from the first point to the second: up or down, left or right.
		const [start, end] = this._data.points;
		const endAbove = end.y < start.y;
		const endLeft = end.x < start.x;

		// Draw the filled background
		if (background !== undefined) {
			ctx.fillStyle = background;
			ctx.fillRect(point0.x, point0.y, point1.x - point0.x, point1.y - point0.y);
		}

		// Draw the top and bottom borders
		if (borderColor !== undefined && borderWidth > 0) {
			ctx.beginPath();
			setLineStyle(ctx, borderStyle || LineStyle.Solid);
			ctx.lineWidth = scaledBorderWidth;
			ctx.strokeStyle = borderColor;

			const adjustX = 0.5 * scaledBorderWidth;
			const physicalWidth = ctx.canvas.width;
			const x1 = left ? 0 : point0.x;
			const x2 = right ? physicalWidth : point1.x;

			// Draw the top border
			ctx.moveTo(x1 - (left ? adjustX : 0), point0.y - adjustX);
			ctx.lineTo(x2 + (right ? adjustX : 0), point0.y - adjustX);

			// Draw the bottom border
			ctx.moveTo(x1 - (left ? adjustX : 0), point1.y + adjustX);
			ctx.lineTo(x2 + (right ? adjustX : 0), point1.y + adjustX);

			// Draw the vertical line in the center, arrow at the second point's end
			if (this._data.showCenterVerticalLine) {
				const centerX = (point0.x + point1.x) / 2;
				ctx.moveTo(centerX, point0.y);
				ctx.lineTo(centerX, point1.y);

				if (point1.y - point0.y > arrowSize) {
					const tipY = endAbove ? point0.y + scaledBorderWidth : point1.y - scaledBorderWidth;
					const baseY = endAbove ? tipY + arrowSize : tipY - arrowSize;
					ctx.moveTo(centerX - arrowSize, baseY);
					ctx.lineTo(centerX, tipY);
					ctx.lineTo(centerX + arrowSize, baseY);
				}
			}

			ctx.stroke();
		}

		// Draw the horizontal line in the price range, arrow at the second point's side
		if (this._data.showCenterHorizontalLine && borderColor !== undefined && borderWidth > 0) {
			const scaledWidthHorizontal = this._data.centerHorizontalLineWidth ? Math.max(1, Math.floor(this._data.centerHorizontalLineWidth * pixelRatio)) : 0;
			const centerY = (point0.y + point1.y) / 2;
			ctx.lineWidth = scaledWidthHorizontal;
			ctx.strokeStyle = borderColor;

			ctx.beginPath();
			setLineStyle(ctx, this._data.centerHorizontalLineStyle as LineStyle);
			ctx.moveTo(point0.x, centerY);
			ctx.lineTo(point1.x, centerY);
			ctx.stroke();

			if (point1.x - point0.x > arrowSize * 2) {
				const tipX = endLeft ? point0.x + scaledBorderWidth : point1.x - scaledBorderWidth;
				const baseX = endLeft ? tipX + arrowSize : tipX - arrowSize;
				ctx.beginPath();
				setLineStyle(ctx, LineStyle.Solid);
				ctx.moveTo(baseX, centerY - arrowSize);
				ctx.lineTo(tipX, centerY);
				ctx.lineTo(baseX, centerY + arrowSize);
				ctx.stroke();
			}
		}

		ctx.restore();
	}

	protected _getPointsInPhysicalSpace(pixelRatio: number): Segment {
		const data = ensureNotNull(this._data);
		const [point0, point1] = data.points;
		const minX = Math.min(point0.x, point1.x);
		const maxX = Math.max(point0.x, point1.x);
		const minY = Math.min(point0.y, point1.y);
		const maxY = Math.max(point0.y, point1.y);
		const scaledMinX = Math.round(minX * pixelRatio);
		const scaledMax = Math.round(maxX * pixelRatio);
		const scaledMinY = Math.round(minY * pixelRatio);
		const scaledMaxY = Math.round(maxY * pixelRatio);
		return [new Point(scaledMinX, scaledMinY), new Point(scaledMax, scaledMaxY)];
	}

	protected _extendAndClipLineSegment(end0: Point, end1: Point, physicalWidth: number): Segment | null {
		const data = ensureNotNull(this._data);
		if (equalPoints(end0, end1)) { return null; }

		const minX = Math.min(end0.x, end1.x);
		const maxX = Math.max(end0.x, end1.x);
		const x1 = data.extend?.left ? 0 : Math.max(minX, 0);
		const x2 = data.extend?.right ? physicalWidth : Math.min(maxX, physicalWidth);
		return x1 > x2 || x2 <= 0 || x1 >= physicalWidth ? null : [new Point(x1, end0.y), new Point(x2, end1.y)];
	}

	protected _extendAndHitTestLineSegment(point: Point, end0: Point, end1: Point, physicalWidth: number, tolerance: number): HitTestResult<void> | null {
		const line = this._extendAndClipLineSegment(end0, end1, physicalWidth);
		if (line !== null && distanceToSegment(line[0], line[1], point).distance <= tolerance) { return this._hitTest; }
		return null;
	}

	protected _hitTestBackground(point: Point, end0: Point, end1: Point, physicalWidth: number): HitTestResult<void> | null {
		const line = this._extendAndClipLineSegment(end0, end1, physicalWidth);
		return line !== null && pointInBox(point, new Box(line[0], line[1])) ? this._backHitTest : null;
	}
}
