import { drawScaled } from '../helpers/canvas-helpers';
import { applyAlpha } from '../helpers/color';
import { makeFont } from '../helpers/make-font';

import { HitTestResult, HitTestType } from '../model/hit-test-result';
import { LineToolButtonHitData, LineToolButtonId } from '../model/line-tool';
import { BoxHorizontalAlignment } from '../model/line-tool-options';

import { IPaneRenderer } from './ipane-renderer';

interface PillRect { x: number; y: number; w: number; h: number }

export interface TradeLinePanePillRendererData {
	visible: boolean;
	text: string;
	/** Line's y coordinate in logical pane pixels. */
	y: number;
	/** Logical pane width. */
	paneWidth: number;
	alignment: BoxHorizontalAlignment;
	/** Pixel offset from the alignment anchor. Positive = rightward. */
	offsetX: number;
	background: string;
	color: string;
	fontSize: number;
	fontFamily: string;
	fontBold: boolean;
	fontItalic: boolean;
	paddingX: number;
	paddingY: number;
	showClose: boolean;
	/** A small pill just right of this one with a skip-forward icon. */
	showSkip: boolean;
	/** The skip pill shows a stop square instead. */
	skipStop: boolean;
	showSpawnTP: boolean;
	showSpawnSL: boolean;
}

const CLOSE_GLYPH = '×'; // ×
const CLOSE_LEFT_PADDING = 3; // gap between the divider and the × glyph
const CLOSE_RIGHT_PADDING = 6; // gap between the × glyph and the pill's right inner edge
const TEXT_DIVIDER_GAP = 4; // extra breathing room between text end and the ×-divider line
const SEPARATOR_INSET = 3; // vertical inset for the text/× divider line
const SPAWN_TAB_GAP = 5; // vertical gap between pill edge and spawn tab
const SPAWN_TAB_PADDING_X = 6;
const SPAWN_TAB_PADDING_Y = 2;
const SPAWN_TAB_BORDER = 1;
const SKIP_PILL_GAP = 6; // between the pill and the skip pill
const SKIP_PILL_WIDTH = 23; // the skip pill: the icon plus 7 px each side
const SKIP_ICON_SCALE = 0.5; // icon height as a share of the font size, like the × glyph
const SKIP_TRIANGLE_WIDTH = 0.55; // each triangle's width as a share of the icon height
const SKIP_BAR_WIDTH = 1.2;
const SKIP_BAR_GAP = 0.4;

export class TradeLinePanePillRenderer implements IPaneRenderer {
	private _data: TradeLinePanePillRendererData | null = null;
	private _hitRect: PillRect | null = null;
	// Sub-region rects (logical pane px) for the clickable glyphs, captured at draw time.
	private _closeRect: PillRect | null = null;
	private _skipRect: PillRect | null = null;
	private _spawnTPRect: PillRect | null = null;
	private _spawnSLRect: PillRect | null = null;

	public setData(data: TradeLinePanePillRendererData): void {
		this._data = data;
		this._hitRect = null;
		this._closeRect = null;
		this._skipRect = null;
		this._spawnTPRect = null;
		this._spawnSLRect = null;
	}

	public draw(ctx: CanvasRenderingContext2D, pixelRatio: number): void {
		const data = this._data;
		if (data === null || !data.visible || !data.text) { return; }

		const style = [data.fontBold ? 'bold' : '', data.fontItalic ? 'italic' : ''].filter((s: string) => s.length > 0).join(' ') || undefined;
		const mainFont = makeFont(data.fontSize, data.fontFamily, style);
		const spawnFontSize = Math.max(9, data.fontSize - 2);
		const spawnFont = makeFont(spawnFontSize, data.fontFamily, 'bold');

		ctx.save();
		drawScaled(ctx, pixelRatio, () => {
			ctx.font = mainFont;
			const textWidth = Math.ceil(ctx.measureText(data.text).width);
			const pillHeight = data.fontSize + data.paddingY * 2;
			const closeGlyphWidth = data.showClose ? Math.ceil(ctx.measureText(CLOSE_GLYPH).width) : 0;
			const closeAreaWidth = data.showClose ? closeGlyphWidth + CLOSE_LEFT_PADDING + CLOSE_RIGHT_PADDING : 0;
			const separatorW = data.showClose ? 1 : 0;
			const dividerGap = data.showClose ? TEXT_DIVIDER_GAP : 0;
			const pillWidth = data.paddingX + textWidth + data.paddingX + dividerGap + separatorW + closeAreaWidth;

			const centerX = this._resolveCenterX(data, pillWidth);
			const left = centerX - pillWidth / 2;
			const right = centerX + pillWidth / 2;
			const top = data.y - pillHeight / 2;
			const bottom = data.y + pillHeight / 2;

			// capsule body
			ctx.fillStyle = data.background;
			this._capsulePath(ctx, left, top, pillWidth, pillHeight);
			ctx.fill();

			// main label text (left-aligned within its slot)
			ctx.fillStyle = data.color;
			ctx.textAlign = 'left';
			ctx.textBaseline = 'middle';
			const textLeft = left + data.paddingX;
			ctx.fillText(data.text, textLeft, data.y);

			// X close area (purely visual)
			if (data.showClose) {
				const separatorX = textLeft + textWidth + data.paddingX + TEXT_DIVIDER_GAP;
				ctx.strokeStyle = applyAlpha(data.color, 0.4);
				ctx.lineWidth = 1;
				ctx.beginPath();
				ctx.moveTo(separatorX, top + SEPARATOR_INSET);
				ctx.lineTo(separatorX, bottom - SEPARATOR_INSET);
				ctx.stroke();

				ctx.fillStyle = data.color;
				ctx.textAlign = 'center';
				ctx.fillText(CLOSE_GLYPH, separatorX + separatorW + CLOSE_LEFT_PADDING + closeGlyphWidth / 2, data.y);

				// clickable close area: from the divider to the pill's right inner edge
				this._closeRect = { x: separatorX, y: top, w: right - separatorX, h: pillHeight };
			}

			// Skip button: its own small pill in the same colors, just right of this one
			if (data.showSkip) {
				const skipLeft = right + SKIP_PILL_GAP;
				ctx.fillStyle = data.background;
				this._capsulePath(ctx, skipLeft, top, SKIP_PILL_WIDTH, pillHeight);
				ctx.fill();
				this._drawSkipIcon(ctx, pixelRatio, skipLeft + SKIP_PILL_WIDTH / 2, data, mainFont);
				this._skipRect = { x: skipLeft, y: top, w: SKIP_PILL_WIDTH, h: pillHeight };
			}

			// outline-style spawn tabs above/below
			ctx.font = spawnFont;
			if (data.showSpawnTP) {
				this._spawnTPRect = this._drawSpawnTab(ctx, '+TP', centerX, top - SPAWN_TAB_GAP, 'above', data, spawnFontSize);
			}
			if (data.showSpawnSL) {
				this._spawnSLRect = this._drawSpawnTab(ctx, '+SL', centerX, bottom + SPAWN_TAB_GAP, 'below', data, spawnFontSize);
			}

			this._hitRect = { x: left, y: top, w: pillWidth, h: pillHeight };
		});
		ctx.restore();
	}

	public hitTest(x: number, y: number): HitTestResult<LineToolButtonHitData> | null {
		// Glyph sub-regions take priority over the pill body so a button click is
		// distinguishable (HitTestType.Custom + button payload) from a move (MovePoint).
		const closeHit = this._hitButton(x, y, this._closeRect, 'close');
		if (closeHit !== null) { return closeHit; }
		const skipHit = this._hitButton(x, y, this._skipRect, 'skip');
		if (skipHit !== null) { return skipHit; }
		const tpHit = this._hitButton(x, y, this._spawnTPRect, 'addTP');
		if (tpHit !== null) { return tpHit; }
		const slHit = this._hitButton(x, y, this._spawnSLRect, 'addSL');
		if (slHit !== null) { return slHit; }

		const rect = this._hitRect;
		if (rect === null) { return null; }
		if (x < rect.x || x > rect.x + rect.w || y < rect.y || y > rect.y + rect.h) { return null; }
		return new HitTestResult<LineToolButtonHitData>(HitTestType.MovePoint);
	}

	// A capsule (fully rounded ends) path; the caller fills it.
	private _capsulePath(ctx: CanvasRenderingContext2D, left: number, top: number, width: number, height: number): void {
		const radius = height / 2;
		const midY = top + radius;
		ctx.beginPath();
		ctx.moveTo(left + radius, top);
		ctx.lineTo(left + width - radius, top);
		ctx.arc(left + width - radius, midY, radius, -Math.PI / 2, Math.PI / 2);
		ctx.lineTo(left + radius, top + height);
		ctx.arc(left + radius, midY, radius, Math.PI / 2, -Math.PI / 2);
		ctx.closePath();
	}

	// The skip-forward icon (two triangles and a bar), or a stop square, sized like
	// the × glyph and centred on the ×'s own ink middle (the glyph sits a little
	// above the pill's middle), with its edges on whole device pixels.
	private _drawSkipIcon(ctx: CanvasRenderingContext2D, pixelRatio: number, centerX: number, data: TradeLinePanePillRendererData, font: string): void {
		ctx.font = font;
		ctx.textBaseline = 'middle';
		const glyph = ctx.measureText(CLOSE_GLYPH);
		const middle = data.y + (glyph.actualBoundingBoxDescent - glyph.actualBoundingBoxAscent) / 2;
		const size = Math.round(data.fontSize * SKIP_ICON_SCALE) - (data.skipStop ? 1 : 0);
		const sizeDev = Math.round(size * pixelRatio);
		const top = Math.round(middle * pixelRatio - sizeDev / 2) / pixelRatio;
		const height = sizeDev / pixelRatio;
		ctx.fillStyle = data.color;

		if (data.skipStop) {
			const left = Math.round((centerX - height / 2) * pixelRatio) / pixelRatio;
			ctx.fillRect(left, top, height, height);
			return;
		}

		const triangleDev = Math.max(2, Math.round(height * SKIP_TRIANGLE_WIDTH * pixelRatio));
		const barDev = Math.max(1, Math.round(SKIP_BAR_WIDTH * pixelRatio));
		const gapDev = Math.round(SKIP_BAR_GAP * pixelRatio);
		const x = Math.round(centerX * pixelRatio - (2 * triangleDev + gapDev + barDev) / 2) / pixelRatio;
		const w = triangleDev / pixelRatio;
		const middleY = top + height / 2;
		ctx.beginPath();
		ctx.moveTo(x, top);
		ctx.lineTo(x + w, middleY);
		ctx.lineTo(x, top + height);
		ctx.closePath();
		ctx.moveTo(x + w, top);
		ctx.lineTo(x + 2 * w, middleY);
		ctx.lineTo(x + w, top + height);
		ctx.closePath();
		ctx.fill();
		ctx.fillRect(x + 2 * w + gapDev / pixelRatio, top, barDev / pixelRatio, height);
	}

	private _hitButton(x: number, y: number, rect: PillRect | null, button: LineToolButtonId): HitTestResult<LineToolButtonHitData> | null {
		if (rect === null) { return null; }
		if (x < rect.x || x > rect.x + rect.w || y < rect.y || y > rect.y + rect.h) { return null; }
		return new HitTestResult(HitTestType.Custom, { button });
	}

	// eslint-disable-next-line max-params
	private _drawSpawnTab(
		ctx: CanvasRenderingContext2D,
		label: string,
		centerX: number,
		anchorY: number,
		placement: 'above' | 'below',
		data: TradeLinePanePillRendererData,
		fontSize: number
	): PillRect {
		const textWidth = Math.ceil(ctx.measureText(label).width);
		const tabWidth = textWidth + SPAWN_TAB_PADDING_X * 2;
		const tabHeight = fontSize + SPAWN_TAB_PADDING_Y * 2;
		const tabLeft = centerX - tabWidth / 2;
		const tabRight = centerX + tabWidth / 2;
		const tabTop = placement === 'above' ? anchorY - tabHeight : anchorY;
		const tabBottom = tabTop + tabHeight;
		const tabRadius = Math.min(4, tabHeight / 2);

		// rounded-rect path
		ctx.beginPath();
		ctx.moveTo(tabLeft + tabRadius, tabTop);
		ctx.lineTo(tabRight - tabRadius, tabTop);
		ctx.arcTo(tabRight, tabTop, tabRight, tabTop + tabRadius, tabRadius);
		ctx.lineTo(tabRight, tabBottom - tabRadius);
		ctx.arcTo(tabRight, tabBottom, tabRight - tabRadius, tabBottom, tabRadius);
		ctx.lineTo(tabLeft + tabRadius, tabBottom);
		ctx.arcTo(tabLeft, tabBottom, tabLeft, tabBottom - tabRadius, tabRadius);
		ctx.lineTo(tabLeft, tabTop + tabRadius);
		ctx.arcTo(tabLeft, tabTop, tabLeft + tabRadius, tabTop, tabRadius);
		ctx.closePath();

		// translucent fill behind text so the line underneath doesn't poke through
		ctx.fillStyle = applyAlpha(data.background, 0.12);
		ctx.fill();

		ctx.strokeStyle = data.background;
		ctx.lineWidth = SPAWN_TAB_BORDER;
		ctx.stroke();

		ctx.fillStyle = data.background;
		ctx.textAlign = 'center';
		ctx.textBaseline = 'middle';
		ctx.fillText(label, centerX, (tabTop + tabBottom) / 2);

		return { x: tabLeft, y: tabTop, w: tabWidth, h: tabHeight };
	}

	private _resolveCenterX(data: TradeLinePanePillRendererData, pillWidth: number): number {
		const half = pillWidth / 2;
		let anchor: number;
		switch (data.alignment) {
			case BoxHorizontalAlignment.Left:
				anchor = half;
				break;
			case BoxHorizontalAlignment.Right:
				anchor = data.paneWidth - half;
				break;
			case BoxHorizontalAlignment.Center:
			default:
				anchor = data.paneWidth / 2;
				break;
		}
		return anchor + data.offsetX;
	}
}
