/* eslint-disable @typescript-eslint/tslint/config */
import { ChartWidget, LineToolsAfterEditEventParamsImpl, LineToolsAfterEditEventParamsImplSupplier, LineToolsButtonClickEventParamsImpl, LineToolsButtonClickEventParamsImplSupplier, LineToolsDoubleClickEventParamsImpl, LineToolsDoubleClickEventParamsImplSupplier, LineToolsDuringEditEventParamsImpl, LineToolsDuringEditEventParamsImplSupplier, MouseEventParamsImpl, MouseEventParamsImplSupplier } from '../gui/chart-widget';

import { ensureDefined } from '../helpers/assertions';
import { Delegate } from '../helpers/delegate';
import { warn } from '../helpers/logger';
import { clone, DeepPartial, isBoolean, merge } from '../helpers/strict-type-checks';

import { BarPrice, BarPrices } from '../model/bar';
import { BackgroundBandDataSource } from '../model/background-band-data-source';
import { BarColorOverlayDataSource } from '../model/bar-color-overlay-data-source';
import { ChartOptions, ChartOptionsInternal } from '../model/chart-model';
import { ColorType } from '../model/layout-options';
import { LineTool, LineToolExport, LineToolPoint } from '../model/line-tool';
import { LineToolGroupActionParams } from '../model/line-tool-group';
import { LineToolOptionsMap, LineToolPartialOptionsMap, LineToolType } from '../model/line-tool-options';
import { NewsEventsDataSource } from '../model/news-events-data-source';
import { OverlayBoxDataSource } from '../model/overlay-box-data-source';
import { OverlayLineDataSource } from '../model/overlay-line-data-source';
import { Pane } from '../model/pane';
import { PolygonFillDataSource } from '../model/polygon-fill-data-source';
import { PriceLevelMarkerDataSource } from '../model/price-level-marker-data-source';
import { Series } from '../model/series';
import { TextLabelDataSource } from '../model/text-label-data-source';
import { LineStyle } from '../renderers/draw-line';
import {
	AreaSeriesOptions,
	AreaSeriesPartialOptions,
	BarSeriesOptions,
	BarSeriesPartialOptions,
	BaselineSeriesOptions,
	BaselineSeriesPartialOptions,
	CandlestickSeriesOptions,
	CandlestickSeriesPartialOptions,
	fillUpDownCandlesticksColors,
	HistogramSeriesOptions,
	HistogramSeriesPartialOptions,
	LineSeriesOptions,
	LineSeriesPartialOptions,
	precisionByMinMove,
	PriceFormat,
	PriceFormatBuiltIn,
	SeriesType,
} from '../model/series-options';

import { BackgroundBandApi } from './background-band-api';
import { BarColorOverlayApi } from './bar-color-overlay-api';
import { CandlestickSeriesApi } from './candlestick-series-api';

import { DataUpdatesConsumer, SeriesDataItemTypeMap, Time } from './data-consumer';
import { DataLayer, DataUpdateResponse, SeriesChanges, convertTime } from './data-layer';
import { IBackgroundBandApi } from './ibackground-band-api';
import { IBarColorOverlayApi, BarColorOverlayPair, BarColorOverlayPartialOptions } from './ibar-color-overlay-api';
import { INewsEventsApi, NewsEvent, NewsEventsOptions } from './inews-events-api';
import { IChartApi, LineToolsAfterEditEventHandler, LineToolsAfterEditEventParams, LineToolsButtonClickEventHandler, LineToolsButtonClickEventParams, LineToolsDoubleClickEventHandler, LineToolsDoubleClickEventParams, LineToolsDuringEditEventHandler, LineToolsDuringEditEventParams, LineToolsGroupActionEventHandler, LineToolsGroupActionEventParams, MouseEventHandler, MouseEventParams } from './ichart-api';
import { IOverlayBoxApi, OverlayBoxPartialOptions } from './ioverlay-box-api';
import { IOverlayLineApi, OverlayLinePartialOptions } from './ioverlay-line-api';
import { IPolygonFillApi, PolygonFillOptions } from './ipolygon-fill-api';
import { IPriceScaleApi } from './iprice-scale-api';
import { ISeriesApi } from './iseries-api';
import { ITextLabelApi, TextLabelPartialOptions } from './itext-label-api';
import { ITimeScaleApi } from './itime-scale-api';
import { LineToolApi } from './line-tool-api';
import { NewsEventsApi } from './news-events-api';
import { IPriceLevelMarkerApi, PriceLevelMarkerPartialOptions } from './iprice-level-marker-api';
import { OverlayBoxApi } from './overlay-box-api';
import { OverlayLineApi } from './overlay-line-api';
import { PolygonFillApi } from './polygon-fill-api';
import { PriceLevelMarkerApi } from './price-level-marker-api';
import { TextLabelApi } from './text-label-api';
import { chartOptionsDefaults } from './options/chart-options-defaults';
import { LineToolsOptionDefaults } from './options/line-tools-options-defaults';
import { newsEventsOptionsDefaults } from './options/news-events-options-defaults';
import {
	areaStyleDefaults,
	barStyleDefaults,
	baselineStyleDefaults,
	candlestickStyleDefaults,
	histogramStyleDefaults,
	lineStyleDefaults,
	seriesOptionsDefaults,
} from './options/series-options-defaults';
import { PriceScaleApi } from './price-scale-api';
import { migrateOptions, SeriesApi } from './series-api';
import { TimeScaleApi } from './time-scale-api';

function patchPriceFormat(priceFormat?: DeepPartial<PriceFormat>): void {
	if (priceFormat === undefined || priceFormat.type === 'custom') {
		return;
	}
	const priceFormatBuiltIn = priceFormat as DeepPartial<PriceFormatBuiltIn>;
	if (priceFormatBuiltIn.minMove !== undefined && priceFormatBuiltIn.precision === undefined) {
		priceFormatBuiltIn.precision = precisionByMinMove(priceFormatBuiltIn.minMove);
	}
}

function migrateHandleScaleScrollOptions(options: DeepPartial<ChartOptions>): void {
	if (isBoolean(options.handleScale)) {
		const handleScale = options.handleScale;
		options.handleScale = {
			axisDoubleClickReset: handleScale,
			axisPressedMouseMove: {
				time: handleScale,
				price: handleScale,
			},
			mouseWheel: handleScale,
			pinch: handleScale,
		};
	} else if (options.handleScale !== undefined && isBoolean(options.handleScale.axisPressedMouseMove)) {
		const axisPressedMouseMove = options.handleScale.axisPressedMouseMove;
		options.handleScale.axisPressedMouseMove = {
			time: axisPressedMouseMove,
			price: axisPressedMouseMove,
		};
	}

	const handleScroll = options.handleScroll;
	if (isBoolean(handleScroll)) {
		options.handleScroll = {
			horzTouchDrag: handleScroll,
			vertTouchDrag: handleScroll,
			mouseWheel: handleScroll,
			pressedMouseMove: handleScroll,
		};
	}
}

function migratePriceScaleOptions(options: DeepPartial<ChartOptions>): void {
	/* eslint-disable deprecation/deprecation */
	if (options.priceScale) {
		warn('"priceScale" option has been deprecated, use "leftPriceScale", "rightPriceScale" and "overlayPriceScales" instead');

		options.leftPriceScale = options.leftPriceScale || {};
		options.rightPriceScale = options.rightPriceScale || {};

		const position = options.priceScale.position;
		delete options.priceScale.position;

		options.leftPriceScale = merge(options.leftPriceScale, options.priceScale);
		options.rightPriceScale = merge(options.rightPriceScale, options.priceScale);

		if (position === 'left') {
			options.leftPriceScale.visible = true;
			options.rightPriceScale.visible = false;
		}
		if (position === 'right') {
			options.leftPriceScale.visible = false;
			options.rightPriceScale.visible = true;
		}
		if (position === 'none') {
			options.leftPriceScale.visible = false;
			options.rightPriceScale.visible = false;
		}
		// copy defaults for overlays
		options.overlayPriceScales = options.overlayPriceScales || {};
		if (options.priceScale.invertScale !== undefined) {
			options.overlayPriceScales.invertScale = options.priceScale.invertScale;
		}
		// do not migrate mode for backward compatibility
		if (options.priceScale.scaleMargins !== undefined) {
			options.overlayPriceScales.scaleMargins = options.priceScale.scaleMargins;
		}
	}
	/* eslint-enable deprecation/deprecation */
}

export function migrateLayoutOptions(options: DeepPartial<ChartOptions>): void {
	/* eslint-disable deprecation/deprecation */
	if (!options.layout) {
		return;
	}
	if (options.layout.backgroundColor && !options.layout.background) {
		options.layout.background = { type: ColorType.Solid, color: options.layout.backgroundColor };
	}
	/* eslint-enable deprecation/deprecation */
}

function toInternalOptions(options: DeepPartial<ChartOptions>): DeepPartial<ChartOptionsInternal> {
	migrateHandleScaleScrollOptions(options);
	migratePriceScaleOptions(options);
	migrateLayoutOptions(options);

	return options as DeepPartial<ChartOptionsInternal>;
}

export type IPriceScaleApiProvider = Pick<IChartApi, 'priceScale'>;

export class ChartApi implements IChartApi, DataUpdatesConsumer<SeriesType> {
	private _chartWidget: ChartWidget;
	private _dataLayer: DataLayer = new DataLayer();
	private readonly _seriesMap: Map<SeriesApi<SeriesType>, Series> = new Map();
	private readonly _seriesMapReversed: Map<Series, SeriesApi<SeriesType>> = new Map();

	private readonly _polygonFillMap: Map<PolygonFillApi, PolygonFillDataSource> = new Map();
	private readonly _backgroundBandMap: Map<BackgroundBandApi, BackgroundBandDataSource> = new Map();
	private readonly _textLabelMap: Map<TextLabelApi, TextLabelDataSource> = new Map();
	private readonly _barColorOverlayMap: Map<BarColorOverlayApi, BarColorOverlayDataSource> = new Map();
	private readonly _overlayLineMap: Map<OverlayLineApi, OverlayLineDataSource> = new Map();
	private readonly _overlayBoxMap: Map<OverlayBoxApi, OverlayBoxDataSource> = new Map();
	private readonly _priceLevelMarkerMap: Map<PriceLevelMarkerApi, PriceLevelMarkerDataSource> = new Map();
	private readonly _newsEventsMap: Map<NewsEventsApi, NewsEventsDataSource> = new Map();

	private readonly _clickedDelegate: Delegate<MouseEventParams> = new Delegate();
	private readonly _crosshairMovedDelegate: Delegate<MouseEventParams> = new Delegate();
	private readonly _lineToolsDoubleClickDelegate: Delegate<LineToolsDoubleClickEventParams> = new Delegate();
	private readonly _lineToolsAfterEditDelegate: Delegate<LineToolsAfterEditEventParams> = new Delegate();
	private readonly _lineToolsDuringEditDelegate: Delegate<LineToolsDuringEditEventParams> = new Delegate();
	private readonly _lineToolsButtonClickDelegate: Delegate<LineToolsButtonClickEventParams> = new Delegate();
	private readonly _lineToolsGroupActionDelegate: Delegate<LineToolsGroupActionEventParams> = new Delegate();

	private readonly _timeScaleApi: TimeScaleApi;

	public constructor(container: HTMLElement, options?: DeepPartial<ChartOptions>) {
		const internalOptions = (options === undefined) ?
			clone(chartOptionsDefaults) :
			merge(clone(chartOptionsDefaults), toInternalOptions(options)) as ChartOptionsInternal;

		this._chartWidget = new ChartWidget(container, internalOptions);

		this._chartWidget.clicked().subscribe(
			(paramSupplier: MouseEventParamsImplSupplier) => {
				if (this._clickedDelegate.hasListeners()) {
					this._clickedDelegate.fire(this._convertMouseParams(paramSupplier()));
				}
			},
			this
		);
		this._chartWidget.crosshairMoved().subscribe(
			(paramSupplier: MouseEventParamsImplSupplier) => {
				if (this._crosshairMovedDelegate.hasListeners()) {
					this._crosshairMovedDelegate.fire(this._convertMouseParams(paramSupplier()));
				}
			},
			this
		);

		this._chartWidget.lineToolsDoubleClick().subscribe(
			(paramSupplier: LineToolsDoubleClickEventParamsImplSupplier) => {
				if (this._lineToolsDoubleClickDelegate.hasListeners()) {
					this._lineToolsDoubleClickDelegate.fire(this._convertLineToolsDoubleClickParams(paramSupplier()));
				}
			},
			this
		);

		this._chartWidget.lineToolsAfterEdit().subscribe(
			(paramSupplier: LineToolsAfterEditEventParamsImplSupplier) => {
				if (this._lineToolsAfterEditDelegate.hasListeners()) {
					this._lineToolsAfterEditDelegate.fire(this._convertLineToolsAfterEditParams(paramSupplier()));
				}
			},
			this
		);

		this._chartWidget.lineToolsDuringEdit().subscribe(
			(paramSupplier: LineToolsDuringEditEventParamsImplSupplier) => {
				if (this._lineToolsDuringEditDelegate.hasListeners()) {
					this._lineToolsDuringEditDelegate.fire(this._convertLineToolsDuringEditParams(paramSupplier()));
				}
			},
			this
		);

		this._chartWidget.lineToolsButtonClick().subscribe(
			(paramSupplier: LineToolsButtonClickEventParamsImplSupplier) => {
				if (this._lineToolsButtonClickDelegate.hasListeners()) {
					this._lineToolsButtonClickDelegate.fire(this._convertLineToolsButtonClickParams(paramSupplier()));
				}
			},
			this
		);

		this._chartWidget.model().lineToolsGroupAction().subscribe(
			// The model's params are internal (renamed in the build): copy them into the public shape
			(param: LineToolGroupActionParams) => {
				this._lineToolsGroupActionDelegate.fire({ action: param.action, count: param.count, lineToolIds: param.lineToolIds.slice() });
			},
			this
		);

		const model = this._chartWidget.model();
		this._timeScaleApi = new TimeScaleApi(model, this._chartWidget.timeAxisWidget());
	}

	public setCrossHairXY(x: number, y: number, visible: boolean): void {
		this._chartWidget.paneWidgets()[0].setCrossHair(x, y, visible);
	}

	public clearCrossHair(): void {
		this._chartWidget.paneWidgets()[0].clearCrossHair();
	}

	public setCrosshairPosition(price: number, horizontalPosition: Time, seriesApi: ISeriesApi<SeriesType>): void {
		const series = this._seriesMap.get(seriesApi as SeriesApi<SeriesType>);
		if (series === undefined) {
			return;
		}
		const model = this._chartWidget.model();
		const pane = model.paneForSource(series);
		if (pane === null) {
			return;
		}
		// Snap the time to the nearest indexed bar — important when the
		// source chart's hover lands on a bar this chart doesn't have, so
		// the crosshair still anchors to a real bar instead of disappearing.
		const timePointIndex = model.timeScale().timeToIndex(convertTime(horizontalPosition), true);
		if (timePointIndex === null) {
			return;
		}
		const x = model.timeScale().indexToCoordinate(timePointIndex);
		const firstValue = series.firstValue();
		if (firstValue === null) {
			return;
		}
		const y = series.priceScale().priceToCoordinate(price, firstValue.value);
		// `fire=false` avoids re-emitting `crosshairMove` so paired charts
		// can sync bidirectionally without an event feedback loop.
		model.setAndSaveCurrentPositionFire(x, y, false, pane);
	}

	public clearCrosshairPosition(): void {
		this._chartWidget.model().clearCurrentPosition(false);
	}

	public remove(): void {
		this._chartWidget.clicked().unsubscribeAll(this);
		this._chartWidget.crosshairMoved().unsubscribeAll(this);
		this._chartWidget.lineToolsDoubleClick().unsubscribeAll(this);
		this._chartWidget.lineToolsAfterEdit().unsubscribeAll(this);
		this._chartWidget.lineToolsDuringEdit().unsubscribeAll(this);
		this._chartWidget.lineToolsButtonClick().unsubscribeAll(this);
		this._chartWidget.model().lineToolsGroupAction().unsubscribeAll(this);

		this._timeScaleApi.destroy();
		this._chartWidget.destroy();

		this._seriesMap.clear();
		this._seriesMapReversed.clear();

		this._clickedDelegate.destroy();
		this._crosshairMovedDelegate.destroy();
		this._lineToolsDoubleClickDelegate.destroy();
		this._lineToolsAfterEditDelegate.destroy();
		this._lineToolsDuringEditDelegate.destroy();
		this._lineToolsButtonClickDelegate.destroy();
		this._lineToolsGroupActionDelegate.destroy();
		this._dataLayer.destroy();
	}

	public resize(width: number, height: number, forceRepaint?: boolean): void {
		this._chartWidget.resize(width, height, forceRepaint);
	}

	public addAreaSeries(options: AreaSeriesPartialOptions = {}): ISeriesApi<'Area'> {
		options = migrateOptions(options);
		patchPriceFormat(options.priceFormat);

		const strictOptions = merge(clone(seriesOptionsDefaults), areaStyleDefaults, options) as AreaSeriesOptions;
		const series = this._chartWidget.model().createSeries('Area', strictOptions);

		const res = new SeriesApi<'Area'>(series, this, this);
		this._seriesMap.set(res, series);
		this._seriesMapReversed.set(series, res);

		return res;
	}

	public addBaselineSeries(options: BaselineSeriesPartialOptions = {}): ISeriesApi<'Baseline'> {
		options = migrateOptions(options);
		patchPriceFormat(options.priceFormat);

		// to avoid assigning fields to defaults we have to clone them
		const strictOptions = merge(clone(seriesOptionsDefaults), clone(baselineStyleDefaults), options) as BaselineSeriesOptions;
		const series = this._chartWidget.model().createSeries('Baseline', strictOptions);

		const res = new SeriesApi<'Baseline'>(series, this, this);
		this._seriesMap.set(res, series);
		this._seriesMapReversed.set(series, res);

		return res;
	}

	public addBarSeries(options: BarSeriesPartialOptions = {}): ISeriesApi<'Bar'> {
		options = migrateOptions(options);
		patchPriceFormat(options.priceFormat);

		const strictOptions = merge(clone(seriesOptionsDefaults), barStyleDefaults, options) as BarSeriesOptions;
		const series = this._chartWidget.model().createSeries('Bar', strictOptions);

		const res = new SeriesApi<'Bar'>(series, this, this);
		this._seriesMap.set(res, series);
		this._seriesMapReversed.set(series, res);

		return res;
	}

	public addCandlestickSeries(options: CandlestickSeriesPartialOptions = {}): ISeriesApi<'Candlestick'> {
		options = migrateOptions(options);
		fillUpDownCandlesticksColors(options);
		patchPriceFormat(options.priceFormat);

		const strictOptions = merge(clone(seriesOptionsDefaults), candlestickStyleDefaults, options) as CandlestickSeriesOptions;
		const series = this._chartWidget.model().createSeries('Candlestick', strictOptions);

		const res = new CandlestickSeriesApi(series, this, this);
		this._seriesMap.set(res, series);
		this._seriesMapReversed.set(series, res);

		return res;
	}

	public addHistogramSeries(options: HistogramSeriesPartialOptions = {}): ISeriesApi<'Histogram'> {
		options = migrateOptions(options);
		patchPriceFormat(options.priceFormat);

		const strictOptions = merge(clone(seriesOptionsDefaults), histogramStyleDefaults, options) as HistogramSeriesOptions;
		const series = this._chartWidget.model().createSeries('Histogram', strictOptions);

		const res = new SeriesApi<'Histogram'>(series, this, this);
		this._seriesMap.set(res, series);
		this._seriesMapReversed.set(series, res);

		return res;
	}

	public addLineSeries(options: LineSeriesPartialOptions = {}): ISeriesApi<'Line'> {
		options = migrateOptions(options);
		patchPriceFormat(options.priceFormat);

		const strictOptions = merge(clone(seriesOptionsDefaults), lineStyleDefaults, options) as LineSeriesOptions;
		const series = this._chartWidget.model().createSeries('Line', strictOptions);

		const res = new SeriesApi<'Line'>(series, this, this);
		this._seriesMap.set(res, series);
		this._seriesMapReversed.set(series, res);

		return res;
	}

	public removeSeries(seriesApi: SeriesApi<SeriesType>): void {
		const series = ensureDefined(this._seriesMap.get(seriesApi));

		const update = this._dataLayer.removeSeries(series);
		const model = this._chartWidget.model();
		model.removeSeries(series);

		this._sendUpdateToChart(update);

		this._seriesMap.delete(seriesApi);
		this._seriesMapReversed.delete(series);
	}

	public addBackgroundBand(fromTime: Time, toTime: Time, color: string): IBackgroundBandApi {
		const model = this._chartWidget.model();
		const options = { fromTime, toTime, color };
		const source = new BackgroundBandDataSource(model, options);
		const pane = this._getPane();
		if (pane !== null) {
			pane.addDataSource(source, model.defaultVisiblePriceScaleId(), -100);
		}
		const api = new BackgroundBandApi(source, options);
		this._backgroundBandMap.set(api, source);
		model.lightUpdate();
		return api;
	}

	public removeBackgroundBand(bandApi: IBackgroundBandApi): void {
		const api = bandApi as BackgroundBandApi;
		const source = this._backgroundBandMap.get(api);
		if (source === undefined) {
			return;
		}
		const pane = this._getPane();
		if (pane !== null) {
			pane.removeDataSource(source);
		}
		this._backgroundBandMap.delete(api);
		this._chartWidget.model().lightUpdate();
	}

	public addTextLabel(
		seriesApi: SeriesApi<'Line' | 'Area' | 'Baseline' | 'Bar' | 'Candlestick' | 'Histogram'>,
		time: Time,
		price: number,
		text: string,
		options: TextLabelPartialOptions = {}
	): ITextLabelApi {
		const series = ensureDefined(this._seriesMap.get(seriesApi));
		const model = this._chartWidget.model();
		const fullOptions = {
			time,
			price,
			text,
			color: options.color ?? '#131722',
			fontSize: options.fontSize ?? 12,
			fontFamily: options.fontFamily ?? "'Trebuchet MS', Roboto, Ubuntu, sans-serif",
			bold: options.bold ?? false,
			italic: options.italic ?? false,
			horzAlign: options.horzAlign ?? 'center',
			vertAlign: options.vertAlign ?? 'middle',
			backgroundColor: options.backgroundColor,
			paddingX: options.paddingX ?? 4,
			paddingY: options.paddingY ?? 2,
		};
		const source = new TextLabelDataSource(model, series, fullOptions);
		const pane = this._getPane();
		if (pane !== null) {
			pane.addDataSource(source, model.defaultVisiblePriceScaleId(), 1000);
		}
		const api = new TextLabelApi(source, fullOptions);
		this._textLabelMap.set(api, source);
		model.lightUpdate();
		return api;
	}

	public removeTextLabel(labelApi: ITextLabelApi): void {
		const api = labelApi as TextLabelApi;
		const source = this._textLabelMap.get(api);
		if (source === undefined) {
			return;
		}
		const pane = this._getPane();
		if (pane !== null) {
			pane.removeDataSource(source);
		}
		this._textLabelMap.delete(api);
		this._chartWidget.model().lightUpdate();
	}

	public addBarColorOverlay(pairs: BarColorOverlayPair[], options: BarColorOverlayPartialOptions = {}): IBarColorOverlayApi {
		const model = this._chartWidget.model();
		const internalOptions = {
			pairs,
			widthRatio: options.widthRatio ?? 0.9,
		};
		const source = new BarColorOverlayDataSource(model, internalOptions);
		const pane = this._getPane();
		if (pane !== null) {
			pane.addDataSource(source, model.defaultVisiblePriceScaleId(), 500);
		}
		const api = new BarColorOverlayApi(source, internalOptions);
		this._barColorOverlayMap.set(api, source);
		model.lightUpdate();
		return api;
	}

	public removeBarColorOverlay(overlayApi: IBarColorOverlayApi): void {
		const api = overlayApi as BarColorOverlayApi;
		const source = this._barColorOverlayMap.get(api);
		if (source === undefined) {
			return;
		}
		const pane = this._getPane();
		if (pane !== null) {
			pane.removeDataSource(source);
		}
		this._barColorOverlayMap.delete(api);
		this._chartWidget.model().lightUpdate();
	}

	public addOverlayLine(
		seriesApi: SeriesApi<'Line' | 'Area' | 'Baseline' | 'Bar' | 'Candlestick' | 'Histogram'>,
		time1: Time,
		price1: number,
		time2: Time,
		price2: number,
		options: OverlayLinePartialOptions = {}
	): IOverlayLineApi {
		const series = ensureDefined(this._seriesMap.get(seriesApi));
		const model = this._chartWidget.model();
		const internalOptions = {
			time1,
			price1,
			time2,
			price2,
			color: options.color ?? '#2962ff',
			lineWidth: options.lineWidth ?? 1,
			lineStyle: options.lineStyle ?? LineStyle.Solid,
			xOffsetBars: options.xOffsetBars ?? 0,
		};
		const source = new OverlayLineDataSource(model, series, internalOptions);
		const pane = this._getPane();
		if (pane !== null) {
			pane.addDataSource(source, model.defaultVisiblePriceScaleId(), 600);
		}
		const api = new OverlayLineApi(source, internalOptions);
		this._overlayLineMap.set(api, source);
		model.lightUpdate();
		return api;
	}

	public removeOverlayLine(lineApi: IOverlayLineApi): void {
		const api = lineApi as OverlayLineApi;
		const source = this._overlayLineMap.get(api);
		if (source === undefined) {
			return;
		}
		const pane = this._getPane();
		if (pane !== null) {
			pane.removeDataSource(source);
		}
		this._overlayLineMap.delete(api);
		this._chartWidget.model().lightUpdate();
	}

	public addOverlayBox(
		seriesApi: SeriesApi<'Line' | 'Area' | 'Baseline' | 'Bar' | 'Candlestick' | 'Histogram'>,
		time1: Time,
		price1: number,
		time2: Time,
		price2: number,
		options: OverlayBoxPartialOptions = {}
	): IOverlayBoxApi {
		const series = ensureDefined(this._seriesMap.get(seriesApi));
		const model = this._chartWidget.model();
		const internalOptions = {
			time1,
			price1,
			time2,
			price2,
			fillColor: options.fillColor,
			borderColor: options.borderColor,
			borderWidth: options.borderWidth ?? 1,
			borderStyle: options.borderStyle ?? LineStyle.Solid,
		};
		const source = new OverlayBoxDataSource(model, series, internalOptions);
		const pane = this._getPane();
		if (pane !== null) {
			pane.addDataSource(source, model.defaultVisiblePriceScaleId(), 550);
		}
		const api = new OverlayBoxApi(source, internalOptions);
		this._overlayBoxMap.set(api, source);
		model.lightUpdate();
		return api;
	}

	public removeOverlayBox(boxApi: IOverlayBoxApi): void {
		const api = boxApi as OverlayBoxApi;
		const source = this._overlayBoxMap.get(api);
		if (source === undefined) {
			return;
		}
		const pane = this._getPane();
		if (pane !== null) {
			pane.removeDataSource(source);
		}
		this._overlayBoxMap.delete(api);
		this._chartWidget.model().lightUpdate();
	}

	// eslint-disable-next-line complexity
	public addPriceLevelMarker(
		seriesApi: SeriesApi<'Line' | 'Area' | 'Baseline' | 'Bar' | 'Candlestick' | 'Histogram'>,
		time: Time,
		price: number,
		options: PriceLevelMarkerPartialOptions = {}
	): IPriceLevelMarkerApi {
		const series = ensureDefined(this._seriesMap.get(seriesApi));
		const model = this._chartWidget.model();
		const internalOptions = {
			time,
			price,
			text: options.text,
			color: options.color ?? '#f39c12',
			textColor: options.textColor ?? '#ffffff',
			shape: options.shape ?? 'diamond' as const,
			markerSize: options.markerSize ?? 14,
			showLine: options.showLine ?? true,
			showLabel: options.showLabel ?? true,
			lineStyle: options.lineStyle ?? LineStyle.Solid,
			lineWidth: options.lineWidth ?? 2,
			fontSize: options.fontSize ?? 12,
			fontFamily: options.fontFamily ?? "'Trebuchet MS', Roboto, Ubuntu, sans-serif",
			bold: options.bold ?? true,
			labelPaddingX: options.labelPaddingX ?? 8,
			labelPaddingY: options.labelPaddingY ?? 5,
			labelTailSize: options.labelTailSize ?? 8,
		};
		const source = new PriceLevelMarkerDataSource(model, series, internalOptions);
		const pane = this._getPane();
		if (pane !== null) {
			pane.addDataSource(source, model.defaultVisiblePriceScaleId(), 900);
		}
		const api = new PriceLevelMarkerApi(source, internalOptions);
		this._priceLevelMarkerMap.set(api, source);
		model.lightUpdate();
		return api;
	}

	public removePriceLevelMarker(markerApi: IPriceLevelMarkerApi): void {
		const api = markerApi as PriceLevelMarkerApi;
		const source = this._priceLevelMarkerMap.get(api);
		if (source === undefined) {
			return;
		}
		const pane = this._getPane();
		if (pane !== null) {
			pane.removeDataSource(source);
		}
		this._priceLevelMarkerMap.delete(api);
		this._chartWidget.model().lightUpdate();
	}

	public addNewsEvents(events: readonly NewsEvent[] = [], options: DeepPartial<NewsEventsOptions> = {}): INewsEventsApi {
		const model = this._chartWidget.model();
		const fullOptions = clone(newsEventsOptionsDefaults);
		merge(fullOptions, options);
		const source = new NewsEventsDataSource(model, fullOptions);
		const pane = this._getPane();
		if (pane !== null) {
			// Above series and drawings, so the icons are never hidden under candles or volume.
			pane.addDataSource(source, model.defaultVisiblePriceScaleId(), 1100);
		}
		const api = new NewsEventsApi(source);
		this._newsEventsMap.set(api, source);
		api.setEvents(events);
		return api;
	}

	public removeNewsEvents(newsEventsApi: INewsEventsApi): void {
		const api = newsEventsApi as NewsEventsApi;
		const source = this._newsEventsMap.get(api);
		if (source === undefined) {
			return;
		}
		const model = this._chartWidget.model();
		const hovered = model.hoveredSource();
		if (hovered !== null && hovered.source === source) {
			model.setHoveredSource(null);
		}
		const pane = this._getPane();
		if (pane !== null) {
			pane.removeDataSource(source);
		}
		source.destroy();
		this._newsEventsMap.delete(api);
		model.lightUpdate();
	}

	public addPolygonFill(series1Api: SeriesApi<'Line'>, series2Api: SeriesApi<'Line'>, options: PolygonFillOptions): IPolygonFillApi {
		const s1 = ensureDefined(this._seriesMap.get(series1Api)) as Series<'Line'>;
		const s2 = ensureDefined(this._seriesMap.get(series2Api)) as Series<'Line'>;
		const model = this._chartWidget.model();
		const internalOptions: PolygonFillOptions = { ...options };
		const source = new PolygonFillDataSource(model, s1, s2, internalOptions);
		const pane = this._getPane();
		if (pane !== null) {
			pane.addDataSource(source, model.defaultVisiblePriceScaleId(), -1);
		}
		const api = new PolygonFillApi(source, internalOptions);
		this._polygonFillMap.set(api, source);
		model.lightUpdate();
		return api;
	}

	public removePolygonFill(polygonFillApi: IPolygonFillApi): void {
		const api = polygonFillApi as PolygonFillApi;
		const source = this._polygonFillMap.get(api);
		if (source === undefined) {
			return;
		}
		const pane = this._getPane();
		if (pane !== null) {
			pane.removeDataSource(source);
		}
		this._polygonFillMap.delete(api);
		this._chartWidget.model().lightUpdate();
	}

	public addLineTool<T extends LineToolType>(name: T, points: LineToolPoint[], options?: LineToolPartialOptionsMap[T]): LineToolApi<T> {
		const strictOptions = merge(clone(LineToolsOptionDefaults[name]), options || {}) as LineToolOptionsMap[T];
		const tool = this._chartWidget.model().createLineTool(name, strictOptions, points);
		return new LineToolApi<T>(tool);
	}

	public setDrawingToolLock(locked: boolean): void {
		this._chartWidget.model().lineToolCreator().setLocked(locked);
	}

	public isDrawingToolLocked(): boolean {
		return this._chartWidget.model().lineToolCreator().isLocked();
	}

	public clearQuickMeasure(): void {
		this._chartWidget.model().quickMeasure().clear();
	}

	public setActiveLineTool<T extends LineToolType>(name: T, options?: LineToolPartialOptionsMap[T]): void {
		this._chartWidget.model().lineToolCreator().setActiveLineTool(name, options);
	}

	public removeLineToolsById(ids: string[]): void {
		if (Array.isArray(ids)) {
			const pane = this._getPane();
			if (pane === null) { return; }
			ids.forEach((id: string) => {
				const lineToolToRemove = pane.getLineTool(id);
				if (lineToolToRemove === null) {
					return;
				}
				pane.removeDataSource(lineToolToRemove);
			});
			pane.recalculate();
		}
		return;
	}

	public getSelectedLineTools(): string {
		let lineToolsOptions: LineToolExport<LineToolType>[] = [];
		const pane = this._getPane();
		if (pane === null) { return JSON.stringify(lineToolsOptions); }
		const selectedLineTools = pane.getSelectedLineTools();
		if (selectedLineTools.length > 0) {
			lineToolsOptions = selectedLineTools.map((l: LineTool<LineToolType>) => l.exportLineToolToLineToolExport());
		}
		return JSON.stringify(lineToolsOptions);
	}

	public removeSelectedLineTools(): void {
		const pane = this._getPane();
		if (pane === null) { return; }
		const selectedLineTools = pane.getSelectedLineTools();
		if (selectedLineTools.length > 0) {
			selectedLineTools.forEach((line: LineTool<LineToolType>) => { pane.removeDataSource(line); });
			pane.recalculate();
		}
	}

	public removeAllLineTools(): void {
		const pane = this._getPane();
		if (pane === null) { return; }
		const selectedLineTools = pane.getAllLineTools();
		if (selectedLineTools.length > 0) {
			selectedLineTools.forEach((line: LineTool<LineToolType>) => { pane.removeDataSource(line); });
			pane.recalculate();
		}
	}

	public exportLineTools(): string {
		let lineToolsOptions: LineToolExport<LineToolType>[] = [];
		const pane = this._getPane();
		if (pane === null) {
			return JSON.stringify(lineToolsOptions);
		}
		const lineTools = pane.getAllLineTools();
		if (lineTools.length > 0) {
			lineToolsOptions = lineTools.map((l: LineTool<LineToolType>) => l.exportLineToolToLineToolExport());
		}
		return JSON.stringify(lineToolsOptions);
	}

	public importLineTools(json: string): boolean {
		if (json === 'undefined' || !json) {
			return false;
		}
		const lineTools = JSON.parse(json) as LineToolExport<LineToolType>[];

		lineTools.forEach((line: LineToolExport<LineToolType>) => {
			const lineToolApi = this.addLineTool<LineToolType>(line.toolType, line.points, line.options);
			lineToolApi.lineTool.setId(line.id);
		});

		const pane = this._getPane();
		if (pane !== null) {
			pane.recalculate();
		}
		return true;
	}

	public applyLineToolOptions(newLineTool: Omit<LineToolExport<LineToolType>, 'points'> & { points?: LineToolPoint[] }): boolean {
		const pane = this._getPane();
		if (pane === null) {
			return false;
		}

		const lineTool = pane.getLineTool(newLineTool.id);
		if (lineTool === null) {
			return false;
		}

		if (newLineTool.points) {
			lineTool.setPoints(newLineTool.points);
		}
		const lineToolApi = new LineToolApi(lineTool);
		lineToolApi.applyOptions(newLineTool.options);

		return true;
	}

	public createOrUpdateLineTool<T extends LineToolType>(
		lineToolType: T,
		points: LineToolPoint[],
		options: LineToolPartialOptionsMap[T],
		id: string
	): void {
		const pane = this._getPane();
		if (pane === null) { return; }

		// get the current pane's tool by id.
		const existingLineTool = pane.getLineTool(id);
		// id exists, so update that line tool id
		if (existingLineTool !== null) {
			// Update existing line tool, assuming applyOptions will recalulate the pane by iteslf
			const lineToolApi = new LineToolApi(existingLineTool);
			lineToolApi.setPoints(points);
			lineToolApi.applyOptions(options);
		} else {
			// Create new line tool
			const lineToolApi = this.addLineTool(lineToolType, points, options);
			lineToolApi.lineTool.setId(id);
		}
		// Recalculate i dont think is needed, seems like it recalculates on it own
		// pane.recalculate();
	}

	/**
	 * Retrieves a LineTool by its ID.
	 *
	 * @param id - The ID of the line tool to retrieve.
	 * @returns A JSON string representation of the LineTool, or an empty array as a string if no line tool is found.
	 */
	public getLineToolByID(id: string): string {
		const pane = this._getPane();
		if (pane === null) {
			return JSON.stringify([]); // Return empty array if no pane is active
		}

		const lineTool = pane.getLineTool(id);
		if (lineTool === null) {
			return JSON.stringify([]); // Return empty array if line tool not found
		}

		return JSON.stringify([lineTool.exportLineToolToLineToolExport()]);
	}

	/**
	* Retrieves multiple LineTools whose IDs match a given regular expression.
	*
	* @param regex - The regular expression to match against LineTool IDs.
	* @returns A JSON string representing an array of matching LineTools
	* (in the `LineToolExport` format), or an empty array as a
	* string if no matching line tools are found.
	*/
	public getLineToolsByIdRegex(regex: RegExp): string {
		// Validate input
		if (!(regex instanceof RegExp)) {
			return JSON.stringify([]); // Return an empty array for invalid input
		}

		// Get the active pane from the chart
		const pane = this._getPane();

		// Handle the case where there's no active pane
		if (pane === null) {
			return JSON.stringify([]); // Return an empty JSON array
		}

		// Get all LineTools from the active pane
		const allLineTools = pane.getAllLineTools();
		const exportedTools = []; // Array to store exported tools

		// Manually loop through line tools
		for (const tool of allLineTools) {
			// GOTCHA without resetting the index to 0, it will have eratic behavior matching results.
			// if you do not have the g (global) flag it would work fine, but the user should not have to know to use the g flag or not
			// I will just handle it here and they can use the g flag.
			regex.lastIndex = 0;
			if (regex.test(tool.id())) {
				exportedTools.push(tool.exportLineToolToLineToolExport());
			}
		}

		// Convert the array of exported tools to a JSON string and return it
		return JSON.stringify(exportedTools);
	}

	/**
	 * Removes LineTools whose IDs match a given regular expression.
	 *
	 * @param regex - The regular expression to match against LineTool IDs.
	 */
	public removeLineToolsByIdRegex(regex: RegExp): void {
		if (!(regex instanceof RegExp)) {
			return; // Do nothing if invalid input
		}

		const pane = this._getPane();
		if (pane === null) {
			return; // No active pane
		}

		const allLineTools = pane.getAllLineTools();

		// Manually loop through line tools
		for (const tool of allLineTools) {
			// GOTCHA without resetting the index to 0, it will have eratic behavior matching results.
			// if you do not have the g (global) flag it would work fine, but the user should not have to know to use the g flag or not
			// I will just handle it here and they can use the g flag.
			regex.lastIndex = 0;
			if (regex.test(tool.id())) { // Check for a match
				pane.removeDataSource(tool); // Remove if it matches
			}
		}

		// Recalculate the pane after removal
		pane.recalculate();
	}

	public applyNewData<TSeriesType extends SeriesType>(series: Series<TSeriesType>, data: SeriesDataItemTypeMap[TSeriesType][]): void {
		this._sendUpdateToChart(this._dataLayer.setSeriesData(series, data));
	}

	public updateData<TSeriesType extends SeriesType>(series: Series<TSeriesType>, data: SeriesDataItemTypeMap[TSeriesType]): void {
		this._sendUpdateToChart(this._dataLayer.updateSeriesData(series, data));
	}

	public subscribeClick(handler: MouseEventHandler): void {
		this._clickedDelegate.subscribe(handler);
	}

	public unsubscribeClick(handler: MouseEventHandler): void {
		this._clickedDelegate.unsubscribe(handler);
	}

	public subscribeCrosshairMove(handler: MouseEventHandler): void {
		this._crosshairMovedDelegate.subscribe(handler);
	}

	public unsubscribeCrosshairMove(handler: MouseEventHandler): void {
		this._crosshairMovedDelegate.unsubscribe(handler);
	}

	public subscribeLineToolsDoubleClick(handler: LineToolsDoubleClickEventHandler): void {
		this._lineToolsDoubleClickDelegate.subscribe(handler);
	}

	public unsubscribeLineToolsDoubleClick(handler: LineToolsDoubleClickEventHandler): void {
		this._lineToolsDoubleClickDelegate.unsubscribe(handler);
	}

	public subscribeLineToolsAfterEdit(handler: LineToolsAfterEditEventHandler): void {
		this._lineToolsAfterEditDelegate.subscribe(handler);
	}

	public unsubscribeLineToolsAfterEdit(handler: LineToolsAfterEditEventHandler): void {
		this._lineToolsAfterEditDelegate.unsubscribe(handler);
	}

	public subscribeLineToolsDuringEdit(handler: LineToolsDuringEditEventHandler): void {
		this._lineToolsDuringEditDelegate.subscribe(handler);
	}

	public unsubscribeLineToolsDuringEdit(handler: LineToolsDuringEditEventHandler): void {
		this._lineToolsDuringEditDelegate.unsubscribe(handler);
	}

	public subscribeLineToolsButtonClick(handler: LineToolsButtonClickEventHandler): void {
		this._lineToolsButtonClickDelegate.subscribe(handler);
	}

	public unsubscribeLineToolsButtonClick(handler: LineToolsButtonClickEventHandler): void {
		this._lineToolsButtonClickDelegate.unsubscribe(handler);
	}

	public subscribeLineToolsGroupAction(handler: LineToolsGroupActionEventHandler): void {
		this._lineToolsGroupActionDelegate.subscribe(handler);
	}

	public unsubscribeLineToolsGroupAction(handler: LineToolsGroupActionEventHandler): void {
		this._lineToolsGroupActionDelegate.unsubscribe(handler);
	}

	public lineToolGroupHoldsPress(): boolean {
		return this._chartWidget.model().lineToolGroup().holdsSelection();
	}

	public priceScale(priceScaleId?: string): IPriceScaleApi {
		if (priceScaleId === undefined) {
			warn('Using ChartApi.priceScale() method without arguments has been deprecated, pass valid price scale id instead');
			priceScaleId = this._chartWidget.model().defaultVisiblePriceScaleId();
		}

		return new PriceScaleApi(this._chartWidget, priceScaleId);
	}

	public timeScale(): ITimeScaleApi {
		return this._timeScaleApi;
	}

	public applyOptions(options: DeepPartial<ChartOptions>): void {
		this._chartWidget.applyOptions(toInternalOptions(options));
	}

	public options(): Readonly<ChartOptions> {
		return this._chartWidget.options() as Readonly<ChartOptions>;
	}

	public takeScreenshot(): HTMLCanvasElement {
		return this._chartWidget.takeScreenshot();
	}

	private _sendUpdateToChart(update: DataUpdateResponse): void {
		const model = this._chartWidget.model();

		model.updateTimeScale(update.timeScale.baseIndex, update.timeScale.points, update.timeScale.firstChangedPointIndex);
		update.series.forEach((value: SeriesChanges, series: Series) => series.setData(value.data, value.info));

		model.recalculateAllPanes();
	}

	private _mapSeriesToApi(series: Series): ISeriesApi<SeriesType> {
		return ensureDefined(this._seriesMapReversed.get(series));
	}

	private _getPane(): Pane | null {
		return this._chartWidget.model().getActivePane();
	}

	private _convertMouseParams(param: MouseEventParamsImpl): MouseEventParams {
		const seriesPrices = new Map<ISeriesApi<SeriesType>, BarPrice | BarPrices>();
		param.seriesPrices.forEach((price: BarPrice | BarPrices, series: Series) => {
			seriesPrices.set(this._mapSeriesToApi(series), price);
		});

		const hoveredSeries = param.hoveredSeries === undefined ? undefined : this._mapSeriesToApi(param.hoveredSeries);

		return {
			time: param.time && (param.time.businessDay || param.time.timestamp),
			point: param.point,
			hoveredSeries,
			hoveredMarkerId: param.hoveredObject,
			seriesPrices,
		};
	}

	private _convertLineToolsDoubleClickParams(param: LineToolsDoubleClickEventParamsImpl): LineToolsDoubleClickEventParams {
		return {
			selectedLineTool: param.selectedLineTool,
		};
	}

	private _convertLineToolsAfterEditParams(param: LineToolsAfterEditEventParamsImpl): LineToolsAfterEditEventParams {
		return {
			selectedLineTool: param.selectedLineTool,
			stage: param.stage,
		};
	}

	private _convertLineToolsDuringEditParams(param: LineToolsDuringEditEventParamsImpl): LineToolsDuringEditEventParams {
		return {
			selectedLineTool: param.selectedLineTool,
			stage: param.stage,
		};
	}

	private _convertLineToolsButtonClickParams(param: LineToolsButtonClickEventParamsImpl): LineToolsButtonClickEventParams {
		return {
			selectedLineTool: param.selectedLineTool,
			button: param.button,
		};
	}
}
