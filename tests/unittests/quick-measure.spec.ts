import { expect } from 'chai';
import { beforeEach, describe, it } from 'mocha';

import { InputEventType, TouchMouseEvent } from '../../src/gui/mouse-event-handler';
import { PaneWidget } from '../../src/gui/pane-widget';
import { ChartModel } from '../../src/model/chart-model';
import { IPriceDataSource } from '../../src/model/iprice-data-source';
import { LineTool } from '../../src/model/line-tool';
import { QuickMeasure } from '../../src/model/quick-measure';

type KeyHandler = (event: { key: string }) => void;

// Price = 100 - y, time = x seconds: enough of a chart for the state machine.
interface Chart {
	model: ChartModel;
	paneWidget: PaneWidget;
	sources: IPriceDataSource[];
	crosshair: { x: number; y: number };
	options: { quickMeasure: { enabled: boolean } };
	armed: { value: boolean };
	hovered: { source: unknown } | null;
	created: { type: string; options: { stats: { directionColors: boolean }; priceRange: { border: { color: string }; background: { color: string } } }; points: unknown[]; selected: boolean; rendered: number }[];
	finished: string[];
}

function fakeChart(): Chart {
	const sources: IPriceDataSource[] = [];
	const crosshair = { x: 0, y: 0 };
	const options = { quickMeasure: { enabled: true, stats: { bars: false, directionColors: false, fillDirectionColors: true }, fontSize: 14, lineColor: '#e58b39', fillColor: 'rgba(0, 0, 0, 0.1)' } };
	const armed = { value: false };
	const created: Chart['created'] = [];
	const finished: string[] = [];
	const chart: Partial<Chart> = { sources, crosshair, options, armed, hovered: null, created, finished };
	const pane = {
		addDataSource: (source: IPriceDataSource) => { sources.push(source); },
		removeDataSource: (source: IPriceDataSource) => { sources.splice(sources.indexOf(source), 1); },
		dataSources: () => sources,
		// The scale line tools draw on
		rightPriceScale: () => ({ isEmpty: () => false, coordinateToPrice: (y: number) => 100 - y }),
	};
	// The first series is a volume histogram on its own scale, as after the app swaps its main series
	const series = {
		firstValue: () => ({ value: 5000 }),
		priceScale: () => ({ id: () => 'volume', coordinateToPrice: (y: number) => 10000 - y * 50 }),
	};
	chart.model = {
		options: () => options,
		panes: () => [pane],
		timeScale: () => ({ isEmpty: () => false, coordinateToTime: (x: number) => ({ timestamp: x }) }),
		serieses: () => [series],
		lineToolCreator: () => ({ hasActiveToolLine: () => armed.value }),
		dataSources: () => sources,
		hoveredSource: () => chart.hovered,
		crosshairSource: () => ({ appliedX: () => crosshair.x, appliedY: () => crosshair.y }),
		updateSource: () => undefined,
		lightUpdate: () => undefined,
		defaultVisiblePriceScaleId: () => 'right',
		createLineTool: (type: string, toolOptions: Chart['created'][0]['options'], points: unknown[]) => {
			const record = { type, options: toolOptions, points, selected: false, rendered: 0 };
			created.push(record);
			return {
				setSelected: (value: boolean) => { record.selected = value; },
				paneViews: () => [{ renderer: () => { record.rendered++; } }],
				exportLineToolToLineToolExport: () => ({ id: 'kept', toolType: type, options: toolOptions, points }),
			};
		},
		paneForSource: () => ({ height: () => 400, width: () => 800 }),
		fireLineToolsAfterEdit: (tool: unknown, stage: string) => { finished.push(stage); },
	} as unknown as ChartModel;
	chart.paneWidget = { state: () => pane, getImage: () => ({ ownerDocument: fakeDocument }) } as unknown as PaneWidget;
	return chart as Chart;
}

let keyHandlers: KeyHandler[] = [];
const fakeDocument = {
	addEventListener: (type: string, handler: KeyHandler) => { keyHandlers.push(handler); },
	removeEventListener: (type: string, handler: KeyHandler) => { keyHandlers = keyHandlers.filter((h: KeyHandler) => h !== handler); },
};

function mouse(x: number, y: number, shiftKey: boolean = false): TouchMouseEvent {
	return { localX: x, localY: y, shiftKey, isTouch: false } as unknown as TouchMouseEvent;
}

describe('QuickMeasure', () => {
	beforeEach(() => {
		keyHandlers = [];
	});

	function send(measure: QuickMeasure, chart: Chart, type: InputEventType, event: TouchMouseEvent): TouchMouseEvent {
		chart.crosshair.x = event.localX;
		chart.crosshair.y = event.localY;
		measure.onInputEvent(chart.paneWidget, null as unknown as CanvasRenderingContext2D, type, event);
		return event;
	}

	it('starts on Shift+click, follows the crosshair, ends on the next click and goes on the one after', () => {
		const chart = fakeChart();
		const measure = new QuickMeasure(chart.model);

		const startClick = send(measure, chart, InputEventType.MouseDown, mouse(10, 40, true));
		send(measure, chart, InputEventType.MouseUp, mouse(10, 40));
		expect(startClick.consumed).to.equal(true);
		// Read on the drawings' scale, not the first series' (volume) scale
		expect(measure.source()?.start()).to.deep.equal({ price: 60, timestamp: 10 });

		send(measure, chart, InputEventType.MouseMove, mouse(50, 20));
		expect(measure.source()?.end()).to.deep.equal({ price: 80, timestamp: 50 });

		const endClick = send(measure, chart, InputEventType.MouseDown, mouse(60, 10));
		expect(endClick.consumed).to.equal(true);
		send(measure, chart, InputEventType.MouseMove, mouse(90, 90));
		expect(measure.source()?.end()).to.deep.equal({ price: 80, timestamp: 50 });

		const removeClick = send(measure, chart, InputEventType.MouseDown, mouse(90, 90));
		expect(removeClick.consumed).to.equal(true);
		expect(measure.active()).to.equal(false);
		expect(chart.sources).to.have.length(0);
	});

	it('keeps a finished measurement as a selected Price Range when the click lands on it', () => {
		const chart = fakeChart();
		const measure = new QuickMeasure(chart.model);
		send(measure, chart, InputEventType.MouseDown, mouse(10, 40, true));
		send(measure, chart, InputEventType.MouseMove, mouse(50, 20));
		send(measure, chart, InputEventType.MouseDown, mouse(50, 20));
		const source = measure.source();
		if (source === null) { throw new Error('no measurement'); }
		source.contains = () => true;

		const grab = send(measure, chart, InputEventType.MouseDown, mouse(30, 30));
		// Left for the new drawing, which takes the same press
		expect(grab.consumed).to.equal(undefined);
		expect(measure.active()).to.equal(false);
		expect(chart.sources).to.have.length(0);
		expect(chart.created).to.have.length(1);
		const kept = chart.created[0];
		expect(kept.type).to.equal('PriceRange');
		expect(kept.points).to.deep.equal([{ price: 60, timestamp: 10 }, { price: 80, timestamp: 50 }]);
		// Same look as the measurement: its stats, its line and fill colors, its text size
		expect(kept.options.stats).to.include({ bars: false, directionColors: false, fillDirectionColors: true, percent: true });
		expect(kept.options.priceRange.border.color).to.equal('#e58b39');
		expect(kept.options.priceRange.background.color).to.equal('rgba(0, 0, 0, 0.1)');
		expect((kept.options as unknown as { text: { font: { size: number } } }).text.font.size).to.equal(14);
		expect(kept.selected).to.equal(true);
		expect(kept.rendered).to.equal(1);
		expect(chart.finished).to.deep.equal(['lineToolFinished']);
	});

	it('ends a Shift+drag on release and keeps the chart from scrolling meanwhile', () => {
		const chart = fakeChart();
		const measure = new QuickMeasure(chart.model);

		send(measure, chart, InputEventType.MouseDown, mouse(10, 40, true));
		const drag = send(measure, chart, InputEventType.PressedMouseMove, mouse(40, 30));
		expect(drag.consumed).to.equal(true);
		send(measure, chart, InputEventType.MouseUp, mouse(40, 30));
		send(measure, chart, InputEventType.MouseMove, mouse(70, 70));
		expect(measure.source()?.end()).to.deep.equal({ price: 70, timestamp: 40 });
	});

	it('leaves plain clicks alone', () => {
		const chart = fakeChart();
		const measure = new QuickMeasure(chart.model);
		const click = send(measure, chart, InputEventType.MouseDown, mouse(10, 40));
		expect(click.consumed).to.equal(undefined);
		expect(measure.active()).to.equal(false);
	});

	it('does not start when off, while a drawing tool is armed or on a drawing', () => {
		const off = fakeChart();
		off.options.quickMeasure.enabled = false;
		const offMeasure = new QuickMeasure(off.model);
		send(offMeasure, off, InputEventType.MouseDown, mouse(10, 40, true));
		expect(offMeasure.active()).to.equal(false);

		const armed = fakeChart();
		armed.armed.value = true;
		const armedMeasure = new QuickMeasure(armed.model);
		send(armedMeasure, armed, InputEventType.MouseDown, mouse(10, 40, true));
		expect(armedMeasure.active()).to.equal(false);

		const onDrawing = fakeChart();
		onDrawing.hovered = { source: Object.create(LineTool.prototype) as unknown };
		const onDrawingMeasure = new QuickMeasure(onDrawing.model);
		const click = send(onDrawingMeasure, onDrawing, InputEventType.MouseDown, mouse(10, 40, true));
		expect(onDrawingMeasure.active()).to.equal(false);
		expect(click.consumed).to.equal(undefined);
	});

	it('goes on Escape', () => {
		const chart = fakeChart();
		const measure = new QuickMeasure(chart.model);
		send(measure, chart, InputEventType.MouseDown, mouse(10, 40, true));
		expect(keyHandlers).to.have.length(1);
		keyHandlers[0]({ key: 'Escape' });
		expect(measure.active()).to.equal(false);
		expect(keyHandlers).to.have.length(0);
	});
});
