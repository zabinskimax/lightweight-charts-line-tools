/* eslint-disable @typescript-eslint/tslint/config */
/* eslint-disable @typescript-eslint/naming-convention */
import { DeepPartial, OmitRecursively } from '../helpers/strict-type-checks';

import { LineEnd as LineEnd, LineStyle, LineWidth } from '../renderers/draw-line';

export interface IPoint {
	x: number;
	y: number;
}

export const enum BoxVerticalAlignment {
	Top = 'top',
	Middle = 'middle',
	Bottom = 'bottom',
}

export const enum BoxHorizontalAlignment {
	Left = 'left',
	Center = 'center',
	Right = 'right',
}

export const enum TextAlignment {
	Start = 'start',
	Center = 'center',
	End = 'end',
	Left = 'left',
	Right = 'right',
}

export const enum LineJoin {
	Bevel = 'bevel',
	Round = 'round',
	Miter = 'miter',
}

export const enum LineCap {
	Butt = 'butt',
	Round = 'round',
	Square = 'square',
}

export interface ExtendOptions {
	/**
	 * Extend line right.
	 *
	 * @defaultValue `false`
	 */
	right: boolean;

	/**
	 * Extend line left.
	 *
	 * @defaultValue `false`
	 */
	left: boolean;

	/**
	 * Extend area up to the top edge of the pane.
	 *
	 * Only honored by box-area tools (Rectangle, LongShortPosition); ignored by line/Fib tools.
	 *
	 * @defaultValue `false`
	 */
	up?: boolean;

	/**
	 * Extend area down to the bottom edge of the pane.
	 *
	 * Only honored by box-area tools (Rectangle, LongShortPosition); ignored by line/Fib tools.
	 *
	 * @defaultValue `false`
	 */
	down?: boolean;
}

export interface EndOptions {
	/**
	 * Line cap right.
	 *
	 * @defaultValue {@link LineEnd.Normal}
	 */
	left: LineEnd;

	/**
	 * Line cap left.
	 *
	 * @defaultValue {@link LineEnd.Normal}
	 */
	right: LineEnd;
}

export interface BoxAlignmentOptions {
	/**
	 * Text vertical alignment.
	 *
	 * @defaultValue {@link BoxVerticalAlignment.Top}
	 */
	vertical: BoxVerticalAlignment;

	/**
	 * Text horizontal alignment.
	 *
	 * @defaultValue {@link BoxHorizontalAlignment.Left}
	 */
	horizontal: BoxHorizontalAlignment;
}

export interface ShadowOptions {
	blur: number;
	color: string;
	offset: IPoint;
}

export interface TextBoxOptions {
	/**
	 * Box alignment.
	 */
	alignment: BoxAlignmentOptions;

	/**
	 * Box angle.
	*/
	angle: number;

	/**
	 * Box scale.
	 */
	scale: number;

	/**
	 * Box offset.
	 */
	offset?: IPoint;

	/**
	 * Box padding.
	 */
	padding?: IPoint;

	/**
	 * Box max height.
	 */
	maxHeight?: number;

	/**
	 * Box shadow.
	 */
	shadow?: ShadowOptions;

	/**
	 * Box border.
	 */
	border?: BorderOptions;

	/**
	 * Box background.
	 */
	background?: BackroundOptions;
}

export interface EmojiOptions {
	/**
	 * Emoji value.
	 */
	value: string;

	/**
	 * Emoji angle.
	 */
	angle: number;

	/**
	 * Flip emoji horizontally (mirror on vertical axis).
	 */
	flipH: boolean;

	/**
	 * Flip emoji vertically (mirror on horizontal axis).
	 */
	flipV: boolean;
}

export interface TextFontOptions {
	/**
	 * Font color.
	 *
	 * @defaultValue `'#B2B5BE'`
	 */
	color: string;

	/**
	 * Font size.
	 *
	 * @defaultValue `12`
	 */
	size: number;

	/**
	 * If font should be bold.
	 *
	 * @defaultValue `false`
	 */
	bold: boolean;

	/**
	 * If font should be italic.
	 *
	 * @defaultValue `false`
	 */
	italic: boolean;

	/**
	 * Font family.
	 *
	 * @defaultValue `-apple-system, BlinkMacSystemFont, 'Trebuchet MS', Roboto, SegoeUI, Ubuntu, sans-serif`
	 */
	family: string;
}

export interface BackroundOptions {
	/**
	 * Background color.
	 */
	color: string;

	/**
	 * Background inflate.
	 */
	inflation: IPoint;
}

export interface BorderOptions {
	/**
	 * Border color.
	 */
	color: string;

	/**
	 * Border width.
	 */
	width: number;

	/**
	 * Border radius.
	 */
	radius: number;

	/**
	 * If border should be highlighted.
	 */
	highlight: boolean;

	/**
	 * Border style.
	 *
	 * @defaultValue {@link LineStyle.Solid}
	 */
	style: LineStyle;
}

export interface TextOptions {
	/**
	 * Text value.
	 *
	 * @defaultValue `""`
	 */
	value: string;

	/**
	 * Text alignment.
	 *
	 * @defaultValue {@link BoxHorizontalAlignment.Left}
	 */
	alignment: TextAlignment;

	/**
	 * Text font.
	 */
	font: TextFontOptions;

	/**
	 * Text box.
	 */
	box: TextBoxOptions;

	/**
	 * Text padding.
	 */
	padding: number;

	/**
	 * Text word wrap width.
	 */
	wordWrapWidth: number;

	/**
	 * Should force text align.
	 */
	forceTextAlign: boolean;

	/**
	 * Should force calcualte max line width.
	 */
	forceCalculateMaxLineWidth: boolean;
}

/**
 * TradingView's "Middle line": a horizontal line halfway between a rectangle's
 * top and bottom, across the rectangle and any left / right extension.
 */
export interface RectangleMiddleLineOptions {
	/**
	 * Show the middle line.
	 *
	 * @defaultValue `false`
	 */
	visible: boolean;

	/**
	 * Line color. Unset, the line takes the border's color.
	 */
	color?: string;

	/**
	 * Line width.
	 *
	 * @defaultValue `1`
	 */
	width: LineWidth;

	/**
	 * Line style.
	 *
	 * @defaultValue {@link LineStyle.Dashed}
	 */
	style: LineStyle;
}

export interface RectangleOptions {
	/**
	 * Rectangle background.
	 */
	background: Omit<BackroundOptions, 'inflation'>;

	/**
	 * Rectangle border.
	*/
	border: Omit<BorderOptions, 'radius' | 'highlight'>;

	/**
	 * Rectangle extend sides.
	 */
	extend: ExtendOptions;

	/**
	 * Middle line. Only the Rectangle tool sets it.
	 */
	middleLine?: RectangleMiddleLineOptions;
}

/**
 * Numbers shown on the target or the stop label of a position tool.
 */
export interface LongShortPositionSideStats {
	/**
	 * The level itself, e.g. `1.08900`.
	 */
	price: boolean;

	/**
	 * Distance from entry in pips/points (see the chart's `positionTool.pipSize`), e.g. `40 pips`.
	 */
	distance: boolean;

	/**
	 * Distance from entry as a percent of the entry price.
	 */
	percent: boolean;

	/**
	 * Money won or lost at this level (needs the chart's `positionTool` sizing).
	 */
	amount: boolean;
}

/**
 * Stats shown by a position tool.
 */
export interface LongShortPositionStatsOptions {
	/**
	 * Target label contents.
	 */
	target: LongShortPositionSideStats;

	/**
	 * Stop label contents.
	 */
	stop: LongShortPositionSideStats;

	/**
	 * Entry price on the center label.
	 */
	entryPrice: boolean;

	/**
	 * Open / closed P&L on the center label. The position opens on the first bar
	 * that trades through the entry and closes on the first later bar that reaches
	 * the stop or the target (the stop wins when a bar reaches both).
	 */
	pnl: boolean;

	/**
	 * Position size on the center label (needs the chart's `positionTool` sizing).
	 */
	qty: boolean;

	/**
	 * Risk/reward ratio on the center label.
	 */
	riskReward: boolean;

	/**
	 * Shorter labels: no titles, one line.
	 */
	compact: boolean;

	/**
	 * Show the labels all the time. When false they show only while the tool is
	 * hovered or selected.
	 */
	alwaysShow: boolean;
}

export interface LongShortPositionOptions {
	/**
	 * Rectangle config for the Entry to Stop Loss area.
	 */
	entryStopLossRectangle: RectangleOptions;

	/**
	 * Text config for the Entry to Stop Loss area.
	 */
	entryStopLossText: TextOptions;

	/**
	 * Rectangle config for the Entry to Profit Target area.
	 */
	entryTpRectangle: RectangleOptions;

	/**
	 * Text config for the Entry to Profit Target area.
	 */
	entryTpText: TextOptions;

	/**
	 * Info about stop and tp will be displayed as text automatically
	 */
	showAutoText: boolean;

	/**
	 * Which numbers the auto-text labels show (TradingView-style stats).
	 */
	stats: LongShortPositionStatsOptions;

	/**
	 * Keep the target at `riskRewardRatio` times the stop distance. Dragging the
	 * stop or entry moves the target; dragging the target moves the stop.
	 *
	 * @defaultValue `false`
	 */
	lockRiskReward: boolean;

	/**
	 * Reward multiple used while `lockRiskReward` is on (2 means 1:2).
	 *
	 * @defaultValue `2`
	 */
	riskRewardRatio: number;
}

export interface CircleOptions {
	/**
	 * Circle background.
	 */
	background: Omit<BackroundOptions, 'inflation'>;

	/**
	 * Circle border.
	*/
	border: Omit<BorderOptions, 'radius' | 'highlight'>;

	/**
	 * Circle extend sides.
	 */
	extend: ExtendOptions;
}

export interface PriceRangeOptions {
	/**
	 * PriceRange background.
	 */
	background: Omit<BackroundOptions, 'inflation'>;

	/**
	 * PriceRange border.
	*/
	border: Omit<BorderOptions, 'radius' | 'highlight'>;

	/**
	 * PriceRange extend sides.
	 */
	extend: ExtendOptions;
	/**
	 * PriceRange show the center horizontal line.
	 */
	showCenterHorizontalLine: boolean;
	/**
	 * PriceRange show the vertical line.
	 */
	showCenterVerticalLine: boolean;
	/**
	 * PriceRange center horizontal line width.
	 */
	centerHorizontalLineWidth: number;
	/**
	 * PriceRange center horizontal lineStyle.
	 */
	centerHorizontalLineStyle: LineStyle;
}

/**
 * Numbers shown on a measurement label (the Price Range tool and the Shift+click quick measure),
 * e.g. `+0.00500 (+0.46%) +50 pips` over `24 bars, 6h`.
 */
export interface MeasureStatsOptions {
	/**
	 * Price change between the two ends, e.g. `+0.00500`.
	 */
	priceChange: boolean;

	/**
	 * Change as a percent of the start price, e.g. `+0.46%`.
	 */
	percent: boolean;

	/**
	 * Change in pips or points (see the chart's `positionTool.pipSize`), e.g. `+50 pips`.
	 */
	distance: boolean;

	/**
	 * Number of bars between the ends.
	 */
	bars: boolean;

	/**
	 * Time between the ends, e.g. `6h` or `3d 4h`.
	 */
	duration: boolean;

	/**
	 * Color the lines, arrows and label by direction (`upColor` / `downColor`) instead of the
	 * tool's border color.
	 */
	directionColors: boolean;

	/**
	 * Line, arrow and label color of a measurement that ends higher (or level).
	 */
	upColor: string;

	/**
	 * Line, arrow and label color of a measurement that ends lower.
	 */
	downColor: string;

	/**
	 * Color the fill by direction (`upFillColor` / `downFillColor`) instead of the tool's
	 * background color. Independent of `directionColors`.
	 */
	fillDirectionColors: boolean;

	/**
	 * Fill of a measurement that ends higher (or level).
	 */
	upFillColor: string;

	/**
	 * Fill of a measurement that ends lower.
	 */
	downFillColor: string;
}

export interface VolumeProfileBar {
	/**
	 * Center price of this bin.
	 */
	price: number;

	/**
	 * Total volume in this bin. When `buyVolume` and `sellVolume` are both supplied,
	 * this is expected to equal their sum (callers may simply pass `buyVolume + sellVolume`).
	 */
	volume: number;

	/**
	 * Optional buy-side volume in this bin. When set together with `sellVolume`,
	 * the bin renders as two horizontally-stacked segments coloured with `buyColor`/`sellColor`.
	 */
	buyVolume?: number;

	/**
	 * Optional sell-side volume in this bin. See `buyVolume`.
	 */
	sellVolume?: number;

	/**
	 * Optional lower price bound of this bin. When both `priceLow` and `priceHigh`
	 * are supplied, the renderer uses them directly for the bin's vertical extent
	 * (enabling non-uniform layouts such as logarithmic or ATR-anchored binning).
	 * When either is absent, the renderer falls back to a uniform extent derived
	 * from the spacing of the first two `price` values.
	 */
	priceLow?: number;

	/**
	 * Optional upper price bound of this bin. See `priceLow`.
	 */
	priceHigh?: number;
}

export interface FixedRangeVolumeProfileOptions {
	/**
	 * Pre-aggregated volume profile bars.
	 */
	bars: VolumeProfileBar[];

	/**
	 * Number of bins (rows) for the volume profile.
	 *
	 * @defaultValue `24`
	 */
	bins: number;

	/**
	 * Bar color.
	 *
	 * @defaultValue `'rgba(33,150,243,0.5)'`
	 */
	barColor: string;

	/**
	 * Bar color inside the value area.
	 *
	 * @defaultValue `'rgba(33,150,243,0.85)'`
	 */
	valueAreaColor: string;

	/**
	 * Buy-segment color used when bars define both `buyVolume` and `sellVolume`.
	 *
	 * @defaultValue `'rgba(38,166,154,0.7)'`
	 */
	buyColor: string;

	/**
	 * Sell-segment color used when bars define both `buyVolume` and `sellVolume`.
	 *
	 * @defaultValue `'rgba(239,83,80,0.7)'`
	 */
	sellColor: string;

	/**
	 * Color of the Point of Control line.
	 *
	 * @defaultValue `'rgba(255,82,82,1)'`
	 */
	pocColor: string;

	/**
	 * Fraction of total volume that defines the value area (0–1).
	 *
	 * @defaultValue `0.7`
	 */
	valueAreaVolume: number;

	/**
	 * Whether to draw the Point of Control line.
	 *
	 * @defaultValue `true`
	 */
	showPOC: boolean;

	/**
	 * Whether to highlight the value area.
	 *
	 * @defaultValue `true`
	 */
	showValueArea: boolean;

	/**
	 * Whether to draw the value area high (VAH) and value area low (VAL) lines across the
	 * profile box. Only drawn while `showValueArea` is on.
	 *
	 * @defaultValue `true`
	 */
	showValueAreaLines: boolean;

	/**
	 * Color of the VAH and VAL lines.
	 *
	 * @defaultValue `'rgba(41,98,255,1)'`
	 */
	valueAreaLineColor: string;

	/**
	 * Border color of the profile rectangle.
	 *
	 * @defaultValue `'rgba(150,150,150,0.8)'`
	 */
	borderColor: string;

	/**
	 * Background color of the profile rectangle.
	 *
	 * @defaultValue `'rgba(33, 150, 243, 0.1)'`
	 */
	backgroundColor: string;

	/**
	 * Border width in pixels.
	 *
	 * @defaultValue `1`
	 */
	borderWidth: number;

	/**
	 * Direction(s) to extend the POC line beyond the profile rectangle.
	 * `'none'` — no extension; `'right'` — extend to right edge; `'left'` — extend to left edge; `'both'` — extend in both directions.
	 *
	 * @defaultValue `'right'`
	 */
	pocExpansion: 'none' | 'left' | 'right' | 'both';

	/**
	 * Maximum bar width as a fraction of the profile box width (0–1).
	 * The highest-volume bar fills this fraction; all others scale proportionally.
	 *
	 * @defaultValue `0.3`
	 */
	barWidthRatio: number;

	/**
	 * Which side of the profile box the histogram bars hang from.
	 * `'left'` (default) — bars start at the left edge and grow rightward.
	 * `'right'` — bars start at the right edge and grow leftward, useful for visible-range profiles.
	 *
	 * @defaultValue `'left'`
	 */
	barAnchorSide: 'left' | 'right';
}

export interface LineToolFixedRangeVolumeProfileOptions {
	/**
	 * Volume profile config.
	 */
	volumeProfile: FixedRangeVolumeProfileOptions;

	/**
	 * Line config.
	 */
	line: Omit<LineOptions, 'cap' | 'extend' | 'join' | 'end'>;
}

/**
 * Options for the viewport-anchored variant. Shape matches the fixed-range tool —
 * the only difference is that the profile auto-spans the chart's visible time range
 * and re-anchors on pan, zoom, and during playback.
 */
export interface LineToolVisibleRangeVolumeProfileOptions extends LineToolFixedRangeVolumeProfileOptions {}

/**
 * Options for the anchored variant: one anchor point, and the profile of
 * everything from that bar to the last bar (the host supplies `bars` for that
 * range). Shape matches the fixed-range tool; the histogram hangs from the
 * chart's right edge, like TradingView's Anchored Volume Profile.
 */
export interface LineToolAnchoredVolumeProfileOptions extends LineToolFixedRangeVolumeProfileOptions {}

export interface MarketDepthSingleAggregatesData {
	EarliestTime: string;
	LatestTime: string;
	Side: string;
	Price: string;
	TotalSize: string;
	BiggestSize: string;
	SmallestSize: string;
	NumParticipants: number;
	TotalOrderCount: number;
}

export interface MarketDepthAggregatesData {
	Bids: {
		EarliestTime: string;
		LatestTime: string;
		Side: string;
		Price: string;
		TotalSize: string;
		BiggestSize: string;
		SmallestSize: string;
		NumParticipants: number;
		TotalOrderCount: number;
	}[];
	Asks: {
		EarliestTime: string;
		LatestTime: string;
		Side: string;
		Price: string;
		TotalSize: string;
		BiggestSize: string;
		SmallestSize: string;
		NumParticipants: number;
		TotalOrderCount: number;
	}[];
}

export interface MarketDepthOptions {
	/**
	 * MarketDepth line width.
	 */
	lineWidth: number;
	/**
	 * MarketDepth lineStyle.
	 */
	lineStyle: LineStyle;
	/**
	 * MarketDepth lineOffset pixels from the number before the line starts.
	 */
	lineOffset: number;
	/**
	 * MarketDepth lineLength max length the the line will be in pixels.
	 */
	lineLength: number;
	/**
	 * MarketDepth lineBidColor is the color of the line created for bid marketDepth data.
	 */
	lineBidColor: string;
	/**
	 * MarketDepth lineAskColor is the color of the line created for ask marketDepth data.
	 */
	lineAskColor: string;
	/**
	 * MarketDepth totalBidAskCalcMethod will calulate the highest totalSize in marketDepthData based off of bid and ask independently
	 * or the highest totalSize taking into account both bid and ask combined. This number proportionately scales the lineLength.
	 * "independent" will look at ask and find the highest totalSize just in ask entries and the calulation will use that for the ask entries.  likewise for bids
	 * "combined" will look at ask and bid as if it was one thing and find the highest totalSize and both bid and ask will use that for the calculation for the line length
	 * "independent" or "combined" (default)
	 */
	totalBidAskCalcMethod: string;
	/**
	 * MarketDepth timestampStartOffset is from timestamp, how far over until starting to draw.  Example
	 * If a candle series is used, this number will be how far to the right from the timestamp in pixels the number will start drawing.
	 * Then lineOffset applies to offset how far from he number the line start drawing, then the line draws a max of lineLength
	 */
	timestampStartOffset: number;
	/**
	 * MarketDepth MarketDepthAggregatesData will be the array of data used to loop and create the marketDepth levels.
	 * see MarketDepthAggregatesData interface to see how the data should be formatted.  TotalSize is prety much the only data used.
	 */
	marketDepthData: MarketDepthAggregatesData;
}

export interface TriangleOptions {
	/**
	 * Triangle background.
	 */
	background: Omit<BackroundOptions, 'inflation'>;

	/**
	 * Triangle border.
	*/
	border: Omit<BorderOptions, 'radius' | 'highlight'>;
}

export interface LineOptions {
	/**
	 * Line color.
	 *
	 * @defaultValue `'#B2B5BE'`
	 */
	color: string;

	/**
	 * Line width.
	 *
	 * @defaultValue `1`
	 */
	width: LineWidth;

	/**
	 * Line style.
	 *
	 * @defaultValue {@link LineStyle.Solid}
	 */
	style: LineStyle;

	/**
	 * Line join.
	 *
	 * @defaultValue {@link LineJoin.Miter}
	 */
	join: LineJoin;

	/**
	 * Line join.
	 *
	 * @defaultValue {@link LineCap.Round}
	 */
	cap: LineCap;

	/**
	 * Line ends.
	 */
	end: EndOptions;

	/**
	 * Line extend.
	 */
	extend: ExtendOptions;
}

/**
 * Represents fib retracement level.
 */
export interface FibRetracementLevel {
	/**
	 * Level coefficient.
	 */
	coeff: number;

	/**
	 * Level visibility.
	 */
	visible: boolean;

	/**
	 * Level color.
	 */
	color: string;

	/**
	 * Opacity of the background.
	 */
	opacity: number;

	/**
	 * enable or disable the ability to calulate distance from current coeff from x coeff.
	 */
	distanceFromCoeffEnabled: boolean;

	/**
	 * distance from current coeff from stated coeff in this option.
	 */
	distanceFromCoeff: number;
}

/**
 * This represents a single bracket order within the Fib Retracement trade strategy.
 */

export interface FibBracketOrder {
	uniqueId: string | null;
	conditionLevelCoeff: number | null;
	conditionLevelPrice: number;
	entryLevelCoeff: number | null;
	entryLevelPrice: number;
	stopMethod: 'fib' | 'price' | 'points'; // Use a union type for known string values
	stopLevelCoeff: number | null; // Can be null if not using 'fib' method
	stopPriceInput: number | null; // Can be null if not using 'price' method
	stopPointsInput: number | null; // Can be null if not using 'points' method
	finalStopPrice: number;
	ptMethod: 'fib' | 'price' | 'points'; // Use a union type for known string values
	ptLevelCoeff: number | null; // Can be null if not using 'fib' method
	ptPriceInput: number | null; // Can be null if not using 'price' method
	ptPointsInput: number | null; // Can be null if not using 'points' method
	finalPtPrice: number;
	isMoveStopToEnabled: boolean;
	moveStopToMethod: 'fib' | 'price' | 'points';
	moveStopToLevelCoeff: number | null;
	moveStopToPriceInput: number | null;
	moveStopToPointsInput: number | null;
	finalMoveStopToPrice: number;
	triggerBracketUniqueId: string | null;
}

/**
 * Represents fib blank trade strategy object to fill it with anything user wants.
 */
export interface FibRetracementTradeStrategy {
	enabled: boolean;
	longOrShort: 'long' | 'short' | 'neutral' | ''; // Added '' for the "N/A" or initial state
	fibBracketOrders: FibBracketOrder[]; // Array of the FibBracketOrder interface
}

export interface LineToolOptionsCommon {
	/**
	 * Visibility of the line.
	 *
	 * @defaultValue `true`
	 */
	visible: boolean;

	/**
	 * Can the line be edited.
	 *
	 * @defaultValue `true`
	 */
	editable: boolean;

	/**
	 * Can the line be moved or edited.
	 *
	 * @defaultValue `false`
	 */
	locked: boolean;

	/**
	 * The owner source id.
	 */
	ownerSourceId?: string;
}

/**
 * Represents style options for a trend line.
 */
export interface LineToolTrendLineOptions {
	/**
	 * Text config.
	 */
	text: TextOptions;
	/**
	 * Line config.
	 */
	line: Omit<LineOptions, 'join' | 'cap'>;
}

/**
 * Represents style options for a callout.
 */
export interface LineToolCalloutOptions {
	/**
	 * Text config.
	 */
	text: TextOptions;
	/**
	 * Line config.
	 */
	line: Omit<LineOptions, 'join' | 'cap'>;
}

/**
 * Represents style options for a horizotnal line.
 */
export interface LineToolHorizontalLineOptions {
	/**
	 * Text config.
	 */
	text: TextOptions;
	/**
	 * Line config.
	 */
	line: Omit<LineOptions, 'cap' | 'join'>;
}

/**
 * Shared options for the TradingView-style active-position lines
 * (Entry / Take Profit / Stop Loss). The consumer pushes pre-formatted
 * labelText + valueText strings; the library renders whatever it's given.
 */
export interface TradeLineOptionsCommon {
	/**
	 * Groups related lines (entry/TP/SL) for a single trade so the consumer
	 * can find and remove them together. Opaque to the library.
	 */
	tradeId: string;

	/**
	 * Static label (e.g. `'Entry'`, `'TP'`, `'SL'`). Shown before valueText.
	 */
	labelText: string;

	/**
	 * App-computed dynamic value string (e.g. price + P&L). Push on every tick.
	 */
	valueText: string;

	/**
	 * When `false`, both line and pill are rendered at reduced opacity to
	 * indicate the trade has been closed but the line is still visible.
	 *
	 * @defaultValue `true`
	 */
	isActive: boolean;

	/**
	 * Horizontal anchor for the pill along the line.
	 *
	 * @defaultValue {@link BoxHorizontalAlignment.Right}
	 */
	pillAlignment: BoxHorizontalAlignment;

	/**
	 * Pixel offset from the pill alignment anchor. Positive = rightward.
	 * With `pillAlignment: 'right'` and `pillOffsetX: -12`, the pill sits 12px in from
	 * the right edge of the pane.
	 *
	 * @defaultValue `-12`
	 */
	pillOffsetX: number;

	/**
	 * Horizontal padding (px) inside the pill, each side.
	 *
	 * @defaultValue `10`
	 */
	pillPaddingX: number;

	/**
	 * Vertical padding (px) inside the pill, top and bottom.
	 *
	 * @defaultValue `4`
	 */
	pillPaddingY: number;

	/**
	 * Render an `×` glyph to the right of the pill text. Purely visual —
	 * the library does not wire click behavior; consumers hook that up
	 * themselves later.
	 *
	 * @defaultValue `false`
	 */
	showCloseButton: boolean;

	/**
	 * Render a small skip button as its own pill just right of this one, in
	 * the same colors, with a skip-forward icon. Purely visual: a click fires
	 * the button-click event with `'skip'`.
	 *
	 * @defaultValue `false`
	 */
	showSkipButton: boolean;

	/**
	 * What the skip button shows: `'skip'` the skip-forward icon, `'stop'` a
	 * stop square (e.g. while the consumer is skipping).
	 *
	 * @defaultValue `'skip'`
	 */
	skipButtonMode: 'skip' | 'stop';

	/**
	 * Render a small outline-style `+TP` tab above the line (visual only).
	 * Typically enabled on the Entry line and hidden once the consumer
	 * has actually created a TP line.
	 *
	 * @defaultValue `false`
	 */
	showSpawnTP: boolean;

	/**
	 * Render a small outline-style `+SL` tab below the line (visual only).
	 *
	 * @defaultValue `false`
	 */
	showSpawnSL: boolean;

	/**
	 * Horizontal-line style. `line.color` doubles as the pill background.
	 */
	line: Omit<LineOptions, 'cap' | 'join'>;

	/**
	 * Font/padding for the pill text.
	 */
	text: TextOptions;
}

/**
 * Options for the entry price line of an active trade. Non-draggable by default
 * (entry is historical) — defaults set `locked: true`.
 */
export interface LineToolTradeEntryLineOptions extends TradeLineOptionsCommon {}

/**
 * Options for the take-profit line of an active trade. Draggable by default.
 */
export interface LineToolTradeTakeProfitLineOptions extends TradeLineOptionsCommon {}

/**
 * Options for the stop-loss line of an active trade. Draggable by default.
 */
export interface LineToolTradeStopLossLineOptions extends TradeLineOptionsCommon {}

/**
 * Options for a pending order (limit / stop) that hasn't filled yet.
 * Draggable by default so the user can adjust the trigger price.
 */
export interface LineToolTradePendingOrderLineOptions extends TradeLineOptionsCommon {}

/**
 * Represents style options for a vertical line.
 */
export interface LineToolVerticalLineOptions {
	/**
	 * Text config.
	 */
	text: TextOptions;
	/**
	 * Line config.
	 */
	line: Omit<LineOptions, 'cap' | 'extend' | 'join' | 'end'>;
}

/**
 * Represents style options for a cross line.
 */
export interface LineToolCrossLineOptions {
	/**
	 * Line config.
	 */
	line: Omit<LineOptions, 'cap' | 'extend' | 'join' | 'end'>;
}

/**
 * Represents style options for a parallel channel.
 */
export interface LineToolParallelChannelOptions {
	/**
	 * Channel line config.
	 */
	channelLine: Omit<LineOptions, 'cap' | 'extend' | 'join' | 'end'>;

	/**
	 * Middle line config.
	 */
	middleLine: Omit<LineOptions, 'cap' | 'extend' | 'join' | 'end'>;

	/**
	 * If the middle line should be visible.
	 */
	showMiddleLine: boolean;

	/**
	 * Channel extension
	 */
	extend: ExtendOptions;

	/**
	 * Channel background
	 */
	background?: Omit<BackroundOptions, 'inflation'>;
}

/**
 * Represents style options for a rectangle.
 */
export interface LineToolRectangleOptions {
	/**
	 * Text config.
	 */
	text: TextOptions;
	/**
	 * Rectangle config.
	 */
	rectangle: RectangleOptions;
}

/**
 * Represents style options for a circle.
 */
export interface LineToolCircleOptions {
	/**
	 * Text config.
	 */
	text: TextOptions;
	/**
	 * Circle config.
	 */
	circle: CircleOptions;
}

/**
 * Represents style options for a price range.
 */
export interface LineToolPriceRangeOptions {
	/**
	 * Text config.
	 */
	text: TextOptions;
	/**
	 * PriceRange config.
	 */
	priceRange: PriceRangeOptions;
	/**
	 * What the label shows. The label uses `text.font` for its family, size and weight.
	 */
	stats: MeasureStatsOptions;
}

/**
 * Represents style options for market depth.
 */
export interface LineToolMarketDepthOptions {
	/**
	 * Text config.
	 */
	text: TextOptions;
	/**
	 * MarketDepth config.
	 */
	marketDepth: MarketDepthOptions;
}

/**
 * Represents style options for a triangle.
 */
export interface LineToolTriangleOptions {
	/**
	 * Text config.
	 */
	text: TextOptions;
	/**
	 * Triangle config.
	 */
	triangle: TriangleOptions;
}

/**
 * Represents style options for a text.
 */
export interface LineToolTextOptions {
	/**
	 * Text config.
	 */
	text: OmitRecursively<TextOptions, 'alignment'>;
}

/**
 * Represents style options for a brush.
 */
export interface LineToolBrushOptions {
	/**
	 * Line config.
	 */
	line: Omit<LineOptions, 'cap' | 'extend'>;

	/**
	 * Brush background.
	 */
	background?: Omit<BackroundOptions, 'inflation'>;
}

/**
 * Represents style options for a highlighter.
 */
export interface LineToolHighlighterOptions {
	/**
	 * Line config.
	 */
	line: Pick<LineOptions, 'color'>;
}

/**
 * Represents style options for an emoji.
 */
export interface LineToolEmojiOptions {
	/**
	 * Emoji config.
	 */
	emoji: EmojiOptions;
}

/**
 * Represents style options for a path.
 */
export interface LineToolPathOptions {
	/**
	 * Line config.
	 */
	line: Omit<LineOptions, 'cap' | 'extend' | 'join'>;
}

/**
 * Represents style options for a fib retracement.
 */
export interface LineToolFibRetracementOptions {
	/**
	 * Line config.
	 */
	line: Omit<LineOptions, 'extend' | 'join' | 'color' | 'cap' | 'end'>;

	/**
	 * Lines extend.
	 */
	extend: ExtendOptions;

	/**
	 * Fib Levels.
	 */
	levels: FibRetracementLevel[];

	/**
	 * Fib tradeStrategy, left blank to just be a place data can be stored
	 */
	tradeStrategy: FibRetracementTradeStrategy;
}

/**
 * Represents style options for a trend-based fib extension.
 */
export interface LineToolTrendBasedFibExtensionOptions {
	/**
	 * Line config.
	 */
	line: Omit<LineOptions, 'extend' | 'join' | 'color' | 'cap' | 'end'>;

	/**
	 * Lines extend.
	 */
	extend: ExtendOptions;

	/**
	 * Fib Levels.
	 */
	levels: FibRetracementLevel[];

	/**
	 * Fib tradeStrategy.
	 */
	tradeStrategy: FibRetracementTradeStrategy;
}

/**
 * Represents style options for a fib channel.
 */
export interface LineToolFibChannelOptions {
	/**
	 * Line config.
	 */
	line: Omit<LineOptions, 'extend' | 'join' | 'color' | 'cap' | 'end'>;

	/**
	 * Lines extend.
	 */
	extend: ExtendOptions;

	/**
	 * Fib Levels.
	 */
	levels: FibRetracementLevel[];

	/**
	 * Fib tradeStrategy.
	 */
	tradeStrategy: FibRetracementTradeStrategy;
}

/**
 * Represents style options for a fib time zone.
 */
export interface LineToolFibTimeZoneOptions {
	/**
	 * Line config.
	 */
	line: Omit<LineOptions, 'extend' | 'join' | 'color' | 'cap' | 'end'>;

	/**
	 * Lines extend.
	 */
	extend: ExtendOptions;

	/**
	 * Fib Levels.
	 */
	levels: FibRetracementLevel[];

	/**
	 * Fib tradeStrategy.
	 */
	tradeStrategy: FibRetracementTradeStrategy;
}

/**
 * Represents style options for a fib speed resistance fan.
 */
export interface LineToolFibSpeedResistanceFanOptions {
	/**
	 * Line config.
	 */
	line: Omit<LineOptions, 'extend' | 'join' | 'color' | 'cap' | 'end'>;

	/**
	 * Lines extend.
	 */
	extend: ExtendOptions;

	/**
	 * Fib Levels.
	 */
	levels: FibRetracementLevel[];

	/**
	 * Fib tradeStrategy.
	 */
	tradeStrategy: FibRetracementTradeStrategy;
}

/**
 * Represents style options for a trend-based fib time.
 */
export interface LineToolTrendBasedFibTimeOptions {
	/**
	 * Line config.
	 */
	line: Omit<LineOptions, 'extend' | 'join' | 'color' | 'cap' | 'end'>;

	/**
	 * Lines extend.
	 */
	extend: ExtendOptions;

	/**
	 * Fib Levels.
	 */
	levels: FibRetracementLevel[];

	/**
	 * Fib tradeStrategy.
	 */
	tradeStrategy: FibRetracementTradeStrategy;
}

/**
 * Represents style options for a fib circles.
 */
export interface LineToolFibCirclesOptions {
	/**
	 * Line config.
	 */
	line: Omit<LineOptions, 'extend' | 'join' | 'color' | 'cap' | 'end'>;

	/**
	 * Lines extend.
	 */
	extend: ExtendOptions;

	/**
	 * Fib Levels.
	 */
	levels: FibRetracementLevel[];

	/**
	 * Fib tradeStrategy.
	 */
	tradeStrategy: FibRetracementTradeStrategy;
}

/**
 * Represents style options for a fib spiral.
 */
export interface LineToolFibSpiralOptions {
	/**
	 * Line config.
	 */
	line: Omit<LineOptions, 'extend' | 'join' | 'color' | 'cap' | 'end'>;

	/**
	 * Lines extend.
	 */
	extend: ExtendOptions;

	/**
	 * Fib Levels.
	 */
	levels: FibRetracementLevel[];

	/**
	 * Fib tradeStrategy.
	 */
	tradeStrategy: FibRetracementTradeStrategy;
}

/**
 * Represents style options for a fib speed resistance arcs.
 */
export interface LineToolFibSpeedResistanceArcsOptions {
	/**
	 * Line config.
	 */
	line: Omit<LineOptions, 'extend' | 'join' | 'color' | 'cap' | 'end'>;

	/**
	 * Lines extend.
	 */
	extend: ExtendOptions;

	/**
	 * Fib Levels.
	 */
	levels: FibRetracementLevel[];

	/**
	 * Fib tradeStrategy.
	 */
	tradeStrategy: FibRetracementTradeStrategy;
}

/**
 * Represents style options for a fib wedge.
 */
export interface LineToolFibWedgeOptions {
	/**
	 * Line config.
	 */
	line: Omit<LineOptions, 'extend' | 'join' | 'color' | 'cap' | 'end'>;

	/**
	 * Lines extend.
	 */
	extend: ExtendOptions;

	/**
	 * Fib Levels.
	 */
	levels: FibRetracementLevel[];

	/**
	 * Fib tradeStrategy.
	 */
	tradeStrategy: FibRetracementTradeStrategy;
}

/**
 * Represents style options for a pitchfan.
 */
export interface LineToolPitchfanOptions {
	/**
	 * Line config.
	 */
	line: Omit<LineOptions, 'extend' | 'join' | 'color' | 'cap' | 'end'>;

	/**
	 * Lines extend.
	 */
	extend: ExtendOptions;

	/**
	 * Fib Levels.
	 */
	levels: FibRetracementLevel[];

	/**
	 * Fib tradeStrategy.
	 */
	tradeStrategy: FibRetracementTradeStrategy;
}

/**
 * Pitchfork drawing variants.
 * - `original`: Andrews' pitchfork — median starts at point 1.
 * - `schiff`: median starts halfway between point 1 and point 2 prices, at point 1's time.
 * - `modifiedSchiff`: median starts at the midpoint (time and price) of points 1 and 2.
 */
export type PitchforkVariant = 'original' | 'schiff' | 'modifiedSchiff';

/**
 * Represents style options for a pitchfork (Andrews' pitchfork and Schiff variants).
 */
export interface LineToolPitchforkOptions {
	/**
	 * Shared line config (width/style) for the level lines.
	 */
	line: Omit<LineOptions, 'extend' | 'join' | 'color' | 'cap' | 'end'>;

	/**
	 * Median line config.
	 */
	median: Pick<LineOptions, 'color' | 'width' | 'style'>;

	/**
	 * Lines extend.
	 */
	extend: ExtendOptions;

	/**
	 * Level lines drawn parallel to the median. Coeff 1 passes through points 2 and 3.
	 */
	levels: FibRetracementLevel[];

	/**
	 * Which pitchfork variant to draw.
	 */
	variant: PitchforkVariant;
}

/**
 * Represents style options for a Gann box.
 */
export interface LineToolGannBoxOptions {
	/**
	 * Shared line config (width/style).
	 */
	line: Omit<LineOptions, 'extend' | 'join' | 'color' | 'cap' | 'end'>;

	/**
	 * Lines extend.
	 */
	extend: ExtendOptions;

	/**
	 * Horizontal (price) levels, coeff 0..1 between the two anchor prices.
	 */
	priceLevels: FibRetracementLevel[];

	/**
	 * Vertical (time) levels, coeff 0..1 between the two anchor times.
	 */
	timeLevels: FibRetracementLevel[];

	/**
	 * Whether level coefficient labels are drawn.
	 */
	showLabels: boolean;
}

/**
 * Represents style options for a Gann fan.
 */
export interface LineToolGannFanOptions {
	/**
	 * Shared line config (width/style).
	 */
	line: Omit<LineOptions, 'extend' | 'join' | 'color' | 'cap' | 'end'>;

	/**
	 * Fan rays. Coeff is the price/time slope ratio (1 = the 1/1 ray through both points).
	 */
	levels: FibRetracementLevel[];

	/**
	 * Whether ray ratio labels (8/1 … 1/8) are drawn.
	 */
	showLabels: boolean;
}

/**
 * Represents style options for an ellipse.
 */
export interface LineToolEllipseOptions {
	/**
	 * Text config.
	 */
	text: TextOptions;
	/**
	 * Ellipse config (border/background); the two points define the bounding box.
	 */
	ellipse: CircleOptions;
}

/**
 * Represents style options for a date range / date & price range measurement.
 */
export interface LineToolDateRangeOptions {
	/**
	 * Text config (font/box used by the stats label).
	 */
	text: TextOptions;
	/**
	 * Range box config — same shape as the price range tool.
	 */
	priceRange: PriceRangeOptions;
}

/**
 * Represents style options for multi-point pattern tools
 * (XABCD, ABCD, Elliott waves).
 */
export interface LineToolPatternOptions {
	/**
	 * Polyline config.
	 */
	line: Omit<LineOptions, 'extend' | 'join' | 'cap' | 'end'>;

	/**
	 * Fill config for pattern shapes (XABCD triangles). Use a transparent
	 * color to disable.
	 */
	background: Omit<BackroundOptions, 'inflation'>;

	/**
	 * Whether vertex labels (X, A, B, C, D / wave numbers) are drawn.
	 */
	showLabels: boolean;
}

/**
 * Represents style options for cyclic (repeating vertical) lines.
 */
export interface LineToolCyclicLinesOptions {
	/**
	 * Line config.
	 */
	line: Omit<LineOptions, 'extend' | 'join' | 'cap' | 'end'>;
}

/**
 * Represents style options for a price label bubble.
 */
export interface LineToolPriceLabelOptions {
	/**
	 * Text config — the bubble uses the box background/border options; the
	 * value is replaced with the formatted price of the anchor point.
	 */
	text: TextOptions;
}

/**
 * Represents the intersection of a series type `T`'s options and common line tool options.
 *
 * @see {@link LineToolOptionsCommon} for common options.
 */
export type LineToolOptions<T> = T & LineToolOptionsCommon;
/**
 * Represents a {@link LineToolOptions} where every property is optional.
 */
export type LineToolPartialOptions<T> = DeepPartial<T & LineToolOptionsCommon>;

export type PathToolOptions = LineToolOptions<LineToolPathOptions>;
export type PathToolPartialOptions = LineToolPartialOptions<LineToolPathOptions>;

export type BrushToolOptions = LineToolOptions<LineToolBrushOptions>;
export type BrushToolPartialOptions = LineToolPartialOptions<LineToolBrushOptions>;

export type HighlighterToolOptions = LineToolOptions<LineToolHighlighterOptions>;
export type HighlighterToolPartialOptions = LineToolPartialOptions<LineToolHighlighterOptions>;

export type TextToolOptions = LineToolOptions<LineToolTextOptions>;
export type TextToolPartialOptions = LineToolPartialOptions<LineToolTextOptions>;

export type EmojiToolOptions = LineToolOptions<LineToolEmojiOptions>;
export type EmojiToolPartialOptions = LineToolPartialOptions<LineToolEmojiOptions>;

export type TrendLineToolOptions = LineToolOptions<LineToolTrendLineOptions>;
export type TrendLineToolPartialOptions = LineToolPartialOptions<LineToolTrendLineOptions>;

export type CalloutToolOptions = LineToolOptions<LineToolCalloutOptions>;
export type CalloutToolPartialOptions = LineToolPartialOptions<LineToolCalloutOptions>;

export type CrossLineToolOptions = LineToolOptions<LineToolCrossLineOptions>;
export type CrossLineToolPartialOptions = LineToolPartialOptions<LineToolCrossLineOptions>;

export type VerticalLineToolOptions = LineToolOptions<LineToolVerticalLineOptions>;
export type VerticalLineToolPartialOptions = LineToolPartialOptions<LineToolVerticalLineOptions>;

export type HorizontalLineToolOptions = LineToolOptions<LineToolHorizontalLineOptions>;
export type HorizontalLineToolPartialOptions = LineToolPartialOptions<LineToolHorizontalLineOptions>;

export type TradeEntryLineToolOptions = LineToolOptions<LineToolTradeEntryLineOptions>;
export type TradeEntryLineToolPartialOptions = LineToolPartialOptions<LineToolTradeEntryLineOptions>;

export type TradeTakeProfitLineToolOptions = LineToolOptions<LineToolTradeTakeProfitLineOptions>;
export type TradeTakeProfitLineToolPartialOptions = LineToolPartialOptions<LineToolTradeTakeProfitLineOptions>;

export type TradeStopLossLineToolOptions = LineToolOptions<LineToolTradeStopLossLineOptions>;
export type TradeStopLossLineToolPartialOptions = LineToolPartialOptions<LineToolTradeStopLossLineOptions>;

export type TradePendingOrderLineToolOptions = LineToolOptions<LineToolTradePendingOrderLineOptions>;
export type TradePendingOrderLineToolPartialOptions = LineToolPartialOptions<LineToolTradePendingOrderLineOptions>;

export type RectangleToolOptions = LineToolOptions<LineToolRectangleOptions>;
export type RectangleToolPartialOptions = LineToolPartialOptions<LineToolRectangleOptions>;

export type LongShortPositionToolOptions = LineToolOptions<LongShortPositionOptions>;
export type LongShortPositionToolPartialOptions = LineToolPartialOptions<LongShortPositionOptions>;

export type CircleToolOptions = LineToolOptions<LineToolCircleOptions>;
export type CircleToolPartialOptions = LineToolPartialOptions<LineToolCircleOptions>;

export type PriceRangeToolOptions = LineToolOptions<LineToolPriceRangeOptions>;
export type PriceRangeToolPartialOptions = LineToolPartialOptions<LineToolPriceRangeOptions>;

export type MarketDepthToolOptions = LineToolOptions<LineToolMarketDepthOptions>;
export type MarketDepthToolPartialOptions = LineToolPartialOptions<LineToolMarketDepthOptions>;

export type TriangleToolOptions = LineToolOptions<LineToolTriangleOptions>;
export type TriangleToolPartialOptions = LineToolPartialOptions<LineToolTriangleOptions>;

export type ParallelChannelToolOptions = LineToolOptions<LineToolParallelChannelOptions>;
export type ParallelChannelToolPartialOptions = LineToolPartialOptions<LineToolParallelChannelOptions>;

export type FibRetracementToolOptions = LineToolOptions<LineToolFibRetracementOptions>;
export type FibRetracementToolPartialOptions = LineToolPartialOptions<LineToolFibRetracementOptions>;

export type TrendBasedFibExtensionToolOptions = LineToolOptions<LineToolTrendBasedFibExtensionOptions>;
export type TrendBasedFibExtensionToolPartialOptions = LineToolPartialOptions<LineToolTrendBasedFibExtensionOptions>;

export type FibChannelToolOptions = LineToolOptions<LineToolFibChannelOptions>;
export type FibChannelToolPartialOptions = LineToolPartialOptions<LineToolFibChannelOptions>;

export type FibTimeZoneToolOptions = LineToolOptions<LineToolFibTimeZoneOptions>;
export type FibTimeZoneToolPartialOptions = LineToolPartialOptions<LineToolFibTimeZoneOptions>;

export type FibSpeedResistanceFanToolOptions = LineToolOptions<LineToolFibSpeedResistanceFanOptions>;
export type FibSpeedResistanceFanToolPartialOptions = LineToolPartialOptions<LineToolFibSpeedResistanceFanOptions>;

export type TrendBasedFibTimeToolOptions = LineToolOptions<LineToolTrendBasedFibTimeOptions>;
export type TrendBasedFibTimeToolPartialOptions = LineToolPartialOptions<LineToolTrendBasedFibTimeOptions>;

export type FibCirclesToolOptions = LineToolOptions<LineToolFibCirclesOptions>;
export type FibCirclesToolPartialOptions = LineToolPartialOptions<LineToolFibCirclesOptions>;

export type FibSpiralToolOptions = LineToolOptions<LineToolFibSpiralOptions>;
export type FibSpiralToolPartialOptions = LineToolPartialOptions<LineToolFibSpiralOptions>;

export type FibSpeedResistanceArcsToolOptions = LineToolOptions<LineToolFibSpeedResistanceArcsOptions>;
export type FibSpeedResistanceArcsToolPartialOptions = LineToolPartialOptions<LineToolFibSpeedResistanceArcsOptions>;

export type FibWedgeToolOptions = LineToolOptions<LineToolFibWedgeOptions>;
export type FibWedgeToolPartialOptions = LineToolPartialOptions<LineToolFibWedgeOptions>;

export type PitchfanToolOptions = LineToolOptions<LineToolPitchfanOptions>;
export type PitchfanToolPartialOptions = LineToolPartialOptions<LineToolPitchfanOptions>;

export type PitchforkToolOptions = LineToolOptions<LineToolPitchforkOptions>;
export type PitchforkToolPartialOptions = LineToolPartialOptions<LineToolPitchforkOptions>;

export type GannBoxToolOptions = LineToolOptions<LineToolGannBoxOptions>;
export type GannBoxToolPartialOptions = LineToolPartialOptions<LineToolGannBoxOptions>;

export type GannFanToolOptions = LineToolOptions<LineToolGannFanOptions>;
export type GannFanToolPartialOptions = LineToolPartialOptions<LineToolGannFanOptions>;

export type EllipseToolOptions = LineToolOptions<LineToolEllipseOptions>;
export type EllipseToolPartialOptions = LineToolPartialOptions<LineToolEllipseOptions>;

export type DateRangeToolOptions = LineToolOptions<LineToolDateRangeOptions>;
export type DateRangeToolPartialOptions = LineToolPartialOptions<LineToolDateRangeOptions>;

export type PatternToolOptions = LineToolOptions<LineToolPatternOptions>;
export type PatternToolPartialOptions = LineToolPartialOptions<LineToolPatternOptions>;

export type CyclicLinesToolOptions = LineToolOptions<LineToolCyclicLinesOptions>;
export type CyclicLinesToolPartialOptions = LineToolPartialOptions<LineToolCyclicLinesOptions>;

export type PriceLabelToolOptions = LineToolOptions<LineToolPriceLabelOptions>;
export type PriceLabelToolPartialOptions = LineToolPartialOptions<LineToolPriceLabelOptions>;

export type FixedRangeVolumeProfileToolOptions = LineToolOptions<LineToolFixedRangeVolumeProfileOptions>;
export type FixedRangeVolumeProfileToolPartialOptions = LineToolPartialOptions<LineToolFixedRangeVolumeProfileOptions>;

export type VisibleRangeVolumeProfileToolOptions = LineToolOptions<LineToolVisibleRangeVolumeProfileOptions>;
export type VisibleRangeVolumeProfileToolPartialOptions = LineToolPartialOptions<LineToolVisibleRangeVolumeProfileOptions>;

export type AnchoredVolumeProfileToolOptions = LineToolOptions<LineToolAnchoredVolumeProfileOptions>;
export type AnchoredVolumeProfileToolPartialOptions = LineToolPartialOptions<LineToolAnchoredVolumeProfileOptions>;

/**
 * Represents the type of options for each line tool type.
 */
export interface LineToolOptionsMap {
	FibRetracement: FibRetracementToolOptions;
	TrendBasedFibExtension: TrendBasedFibExtensionToolOptions;
	FibChannel: FibChannelToolOptions;
	FibTimeZone: FibTimeZoneToolOptions;
	FibSpeedResistanceFan: FibSpeedResistanceFanToolOptions;
	TrendBasedFibTime: TrendBasedFibTimeToolOptions;
	FibCircles: FibCirclesToolOptions;
	FibSpiral: FibSpiralToolOptions;
	FibSpeedResistanceArcs: FibSpeedResistanceArcsToolOptions;
	FibWedge: FibWedgeToolOptions;
	Pitchfan: PitchfanToolOptions;
	ParallelChannel: ParallelChannelToolOptions;
	HorizontalLine: HorizontalLineToolOptions;
	TradeEntryLine: TradeEntryLineToolOptions;
	TradeTakeProfitLine: TradeTakeProfitLineToolOptions;
	TradeStopLossLine: TradeStopLossLineToolOptions;
	TradePendingOrderLine: TradePendingOrderLineToolOptions;
	VerticalLine: VerticalLineToolOptions;
	Highlighter: HighlighterToolOptions;
	CrossLine: CrossLineToolOptions;
	TrendLine: TrendLineToolOptions;
	Callout: CalloutToolOptions;
	Rectangle: RectangleToolOptions;
	LongShortPosition: LongShortPositionToolOptions;
	Circle: CircleToolOptions;
	PriceRange: PriceRangeToolOptions;
	Triangle: TriangleToolOptions;
	Brush: BrushToolOptions;
	Path: PathToolOptions;
	Text: TextToolOptions;
	Emoji: EmojiToolOptions;

	Ray: TrendLineToolOptions;
	Arrow: TrendLineToolOptions;
	ExtendedLine: TrendLineToolOptions;
	HorizontalRay: HorizontalLineToolOptions;
	TrendAngle: TrendLineToolOptions;
	InfoLine: TrendLineToolOptions;

	Pitchfork: PitchforkToolOptions;
	GannBox: GannBoxToolOptions;
	GannFan: GannFanToolOptions;
	Ellipse: EllipseToolOptions;
	DateRange: DateRangeToolOptions;
	DateAndPriceRange: DateRangeToolOptions;
	XABCDPattern: PatternToolOptions;
	ABCDPattern: PatternToolOptions;
	ElliottImpulseWave: PatternToolOptions;
	ElliottCorrectionWave: PatternToolOptions;
	CyclicLines: CyclicLinesToolOptions;
	PriceLabel: PriceLabelToolOptions;

	MarketDepth: MarketDepthToolOptions;
	FixedRangeVolumeProfile: FixedRangeVolumeProfileToolOptions;
	VisibleRangeVolumeProfile: VisibleRangeVolumeProfileToolOptions;
	AnchoredVolumeProfile: AnchoredVolumeProfileToolOptions;
}

/**
 * Represents the type of partial options for each line tool type.
 */
export interface LineToolPartialOptionsMap {
	FibRetracement: FibRetracementToolPartialOptions;
	TrendBasedFibExtension: TrendBasedFibExtensionToolPartialOptions;
	FibChannel: FibChannelToolPartialOptions;
	FibTimeZone: FibTimeZoneToolPartialOptions;
	FibSpeedResistanceFan: FibSpeedResistanceFanToolPartialOptions;
	TrendBasedFibTime: TrendBasedFibTimeToolPartialOptions;
	FibCircles: FibCirclesToolPartialOptions;
	FibSpiral: FibSpiralToolPartialOptions;
	FibSpeedResistanceArcs: FibSpeedResistanceArcsToolPartialOptions;
	FibWedge: FibWedgeToolPartialOptions;
	Pitchfan: PitchfanToolPartialOptions;
	ParallelChannel: ParallelChannelToolPartialOptions;
	HorizontalLine: HorizontalLineToolPartialOptions;
	TradeEntryLine: TradeEntryLineToolPartialOptions;
	TradeTakeProfitLine: TradeTakeProfitLineToolPartialOptions;
	TradeStopLossLine: TradeStopLossLineToolPartialOptions;
	TradePendingOrderLine: TradePendingOrderLineToolPartialOptions;
	VerticalLine: VerticalLineToolPartialOptions;
	Highlighter: HighlighterToolPartialOptions;
	CrossLine: CrossLineToolPartialOptions;
	TrendLine: TrendLineToolPartialOptions;
	Callout: CalloutToolPartialOptions;
	Rectangle: RectangleToolPartialOptions;
	LongShortPosition: LongShortPositionToolPartialOptions;
	Circle: CircleToolPartialOptions;
	PriceRange: PriceRangeToolPartialOptions;
	Triangle: TriangleToolPartialOptions;
	Brush: BrushToolPartialOptions;
	Path: PathToolPartialOptions;
	Text: TextToolPartialOptions;
	Emoji: EmojiToolPartialOptions;

	Ray: TrendLineToolPartialOptions;
	Arrow: TrendLineToolPartialOptions;
	ExtendedLine: TrendLineToolPartialOptions;
	HorizontalRay: HorizontalLineToolPartialOptions;
	TrendAngle: TrendLineToolPartialOptions;
	InfoLine: TrendLineToolPartialOptions;

	Pitchfork: PitchforkToolPartialOptions;
	GannBox: GannBoxToolPartialOptions;
	GannFan: GannFanToolPartialOptions;
	Ellipse: EllipseToolPartialOptions;
	DateRange: DateRangeToolPartialOptions;
	DateAndPriceRange: DateRangeToolPartialOptions;
	XABCDPattern: PatternToolPartialOptions;
	ABCDPattern: PatternToolPartialOptions;
	ElliottImpulseWave: PatternToolPartialOptions;
	ElliottCorrectionWave: PatternToolPartialOptions;
	CyclicLines: CyclicLinesToolPartialOptions;
	PriceLabel: PriceLabelToolPartialOptions;

	MarketDepth: MarketDepthToolPartialOptions;
	FixedRangeVolumeProfile: FixedRangeVolumeProfileToolPartialOptions;
	VisibleRangeVolumeProfile: VisibleRangeVolumeProfileToolPartialOptions;
	AnchoredVolumeProfile: AnchoredVolumeProfileToolPartialOptions;
}

/**
 * Represents a type of line tool.
 *
 * @see {@link LineToolOptionsMap}
 */
export type LineToolType = keyof LineToolOptionsMap;
