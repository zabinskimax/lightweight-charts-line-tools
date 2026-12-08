/* eslint-disable @typescript-eslint/naming-convention */
// The fake drawings below set LineTool's own fields (_id, _selected, ...) to use its real methods.
import { expect } from 'chai';
import { beforeEach, describe, it } from 'mocha';

import { InputEventType, TouchMouseEvent } from '../../src/gui/mouse-event-handler';
import { PaneWidget } from '../../src/gui/pane-widget';
import { ChartModel } from '../../src/model/chart-model';
import { Coordinate } from '../../src/model/coordinate';
import { HitTestResult, HitTestType } from '../../src/model/hit-test-result';
import { LineTool, LineToolHitTestData, LineToolPoint } from '../../src/model/line-tool';
import { isGroupableLineTool, LineToolGroup, LineToolGroupActionParams, planPress, PressKind } from '../../src/model/line-tool-group';
import { LineToolType } from '../../src/model/line-tool-options';
import { LineTools } from '../../src/model/line-tools';
import { Pane, PaneCursorType } from '../../src/model/pane';
import { Point } from '../../src/model/point';
import { IPaneRenderer } from '../../src/renderers/ipane-renderer';
import { LineToolPaneView } from '../../src/views/pane/line-tool-pane-view';

// A chart where x is the time and y = 100 - price. Each drawing is a horizontal line through its
// first point: its body is hit within 3 px of that y, its anchor within 3 px of the point.

type Tool = LineTool<LineToolType> & { view: TestView };
interface Keys { ctrl?: boolean; meta?: boolean; touch?: boolean }

class TestView extends LineToolPaneView {
	public bodyMoves: boolean = true;

	public override movesByBody(): boolean {
		return this.bodyMoves;
	}

	protected override _updateImpl(): void {
		super._updateImpl();
		const points = this._points;
		const renderer = {
			draw: () => undefined,
			hitTest: (x: number, y: number): HitTestResult<LineToolHitTestData> | null => {
				if (points.length === 0 || Math.abs(y - points[0].y) > 3) { return null; }
				const onAnchor = Math.abs(x - points[0].x) <= 3;
				return new HitTestResult(HitTestType.MovePoint, onAnchor ? { pointIndex: 0, cursorType: PaneCursorType.Default } : undefined);
			},
		};
		this._renderer = renderer as unknown as IPaneRenderer;
	}
}

interface Scene {
	creator: { active: boolean };
	model: ChartModel;
	group: LineToolGroup;
	tools: Tool[];
	afterEdit: string[];
	actions: LineToolGroupActionParams[];
	add: (id: string, price: number, options?: Record<string, unknown>, toolType?: string) => Tool;
	press: (x: number, y: number, keys?: { ctrl?: boolean; meta?: boolean; touch?: boolean }) => void;
	drag: (x: number, y: number, keys?: { ctrl?: boolean; meta?: boolean; touch?: boolean }) => void;
	release: (keys?: { ctrl?: boolean; meta?: boolean; touch?: boolean }) => void;
	click: (x: number, y: number, keys?: { ctrl?: boolean; meta?: boolean; touch?: boolean }) => void;
	selectedIds: () => string[];
	price: (id: string) => number;
	time: (id: string) => number;
}

let copySerial = 0;

function makeScene(): Scene {
	const tools: Tool[] = [];
	const afterEdit: string[] = [];
	const actions: LineToolGroupActionParams[] = [];
	const crosshair = { x: 0, y: 0 };
	const creator = { active: false };
	let last = { x: 0, y: 0 };

	const pane = {
		orderedSources: () => tools,
		getSelectedLineTools: () => Pane.prototype.getSelectedLineTools.call({ _dataSources: tools }),
		getAllLineTools: () => tools.slice(),
		getLineTool: (id: string) => tools.find((t: Tool) => t.id() === id) ?? null,
		addDataSource: (source: Tool) => { tools.push(source); },
	};
	const paneWidget = { state: () => pane, setCursor: () => undefined } as unknown as PaneWidget;
	const ctx = {} as unknown as CanvasRenderingContext2D;

	const model = {
		lineToolGroup: () => group,
		crosshairSource: () => ({ appliedX: () => crosshair.x, appliedY: () => crosshair.y, originCoordX: () => crosshair.x, originCoordY: () => crosshair.y }),
		magnet: () => ({ enable: () => undefined, disable: () => undefined }),
		updateSource: () => undefined,
		lightUpdate: () => undefined,
		lineToolCreator: () => ({ hasActiveToolLine: () => creator.active }),
		paneForSource: (source: Tool) => (tools.includes(source) ? pane : null),
		timeScale: () => ({ isEmpty: () => false }),
		options: () => ({ touch: { enlargeHandles: false, handleRadius: 10 } }),
		touchInput: () => false,
		fireLineToolsAfterEdit: (tool: { id: string }, stage: string) => { afterEdit.push(`${stage}:${tool.id}`); },
		fireLineToolsDuringEdit: () => undefined,
		fireLineToolsGroupAction: (params: LineToolGroupActionParams) => { actions.push(params); },
	} as unknown as ChartModel;
	const group = new LineToolGroup(model);

	const make = (id: string, toolType: string, options: Record<string, unknown>, points: LineToolPoint[]): Tool => {
		const tool = Object.create(LineTool.prototype) as Tool;
		const scale = { id: () => 'right', isEmpty: () => false };
		Object.assign(tool, {
			_id: id,
			_toolType: toolType,
			_options: { visible: true, editable: true, locked: false, ...options },
			_points: points.map((p: LineToolPoint) => ({ ...p })),
			_selected: false,
			_selectionOrder: 0,
			_hovered: false,
			_editing: false,
			_creating: false,
			_finished: true,
			points: () => (tool as unknown as { _points: LineToolPoint[] })._points.slice(),
			pointsCount: () => 1,
			priceScale: () => scale,
			ownerSource: () => ({ firstValue: () => ({ value: 0 }) }),
			pointToScreenPoint: (p: LineToolPoint) => new Point(p.timestamp as Coordinate, (100 - p.price) as Coordinate),
			screenPointToPoint: (p: Point) => ({ timestamp: p.x, price: 100 - p.y }),
			paneViews: () => [tool.view],
			updateAllViews: () => tool.view.update(),
			lineDrawnWithPressedButton: () => false,
		});
		tool.view = new TestView(tool, model);
		return tool;
	};

	// The copies a clone leaves (LineToolGroup creates them through LineTools[toolType])
	(LineTools as unknown as Record<string, unknown>).TestLine = function testLineCopy(m: ChartModel, options: Record<string, unknown>, points: LineToolPoint[]): Tool {
		copySerial += 1;
		return make(`copy${copySerial}`, 'TestLine', options, points);
	};

	const send = (type: InputEventType, x: number, y: number, keys: { ctrl?: boolean; meta?: boolean; touch?: boolean } = {}): void => {
		crosshair.x = x;
		crosshair.y = y;
		const event = {
			localX: x, localY: y, ctrlKey: !!keys.ctrl, metaKey: !!keys.meta, shiftKey: false, altKey: false,
			isTouch: !!keys.touch, consumed: false, srcType: keys.touch ? 'touchstart' : 'mousedown',
		} as unknown as TouchMouseEvent;
		// a paint between events, as the chart does
		tools.forEach((t: Tool) => t.view.renderer(400, 800));
		// PaneWidget._propagateEvent: the group first, then the drawings from the top one down
		group.onInputEvent(paneWidget, ctx, type, event);
		for (let i = tools.length - 1; i >= 0; i--) {
			tools[i].view.onInputEvent(paneWidget, ctx, type, event);
		}
	};

	const scene: Scene = {
		creator, model, group, tools, afterEdit, actions,
		add: (id: string, price: number, options: Record<string, unknown> = {}, toolType: string = 'TestLine') => {
			const tool = make(id, toolType, options, [{ timestamp: 50, price }]);
			tools.push(tool);
			return tool;
		},
		press: (x: number, y: number, keys: Keys = {}) => { last = { x, y }; send(InputEventType.MouseDown, x, y, keys); },
		drag: (x: number, y: number, keys: Keys = {}) => { last = { x, y }; send(InputEventType.PressedMouseMove, x, y, keys); },
		release: (keys: Keys = {}) => send(InputEventType.MouseUp, last.x, last.y, keys),
		click: (x: number, y: number, keys: Keys = {}) => { scene.press(x, y, keys); scene.release(keys); },
		selectedIds: () => (pane.getSelectedLineTools() as Tool[]).map((t: Tool) => t.id()),
		price: (id: string) => (pane.getLineTool(id) as Tool).points()[0].price,
		time: (id: string) => (pane.getLineTool(id) as Tool).points()[0].timestamp,
	};
	return scene;
}

// Lines at price 80, 60 and 40 are at y = 20, 40 and 60; x = 200 is on their bodies, away from the anchors.
describe('Drawing multi-selection (LineToolGroup)', () => {
	let s: Scene;
	beforeEach(() => {
		s = makeScene();
		s.add('a', 80);
		s.add('b', 60);
		s.add('c', 40);
	});

	describe('Ctrl/Cmd+click', () => {
		it('a plain click selects only the drawing clicked', () => {
			s.click(200, 20);
			s.click(200, 40);
			expect(s.selectedIds()).to.deep.equal(['b']);
		});

		it('Ctrl+click adds a drawing to the selection, in the order clicked', () => {
			s.click(200, 40);
			s.click(200, 20, { ctrl: true });
			expect(s.selectedIds()).to.deep.equal(['b', 'a']);
			s.click(200, 60, { ctrl: true });
			expect(s.selectedIds()).to.deep.equal(['b', 'a', 'c']);
		});

		it('Cmd+click (metaKey) does the same', () => {
			s.click(200, 20);
			s.click(200, 60, { meta: true });
			expect(s.selectedIds()).to.deep.equal(['a', 'c']);
		});

		it('Ctrl+click on a selected drawing takes it out of the selection', () => {
			s.click(200, 20);
			s.click(200, 40, { ctrl: true });
			s.click(200, 20, { ctrl: true });
			expect(s.selectedIds()).to.deep.equal(['b']);
		});

		it('Ctrl+click on empty chart keeps the selection; a plain click there clears it', () => {
			s.click(200, 20);
			s.click(200, 40, { ctrl: true });
			s.click(200, 300, { ctrl: true });
			expect(s.selectedIds()).to.deep.equal(['a', 'b']);
			s.click(200, 300);
			expect(s.selectedIds()).to.deep.equal([]);
		});

		it('a plain click on one drawing of a multi-selection keeps only that one', () => {
			s.click(200, 20);
			s.click(200, 40, { ctrl: true });
			s.click(200, 60, { ctrl: true });
			s.click(200, 40);
			expect(s.selectedIds()).to.deep.equal(['b']);
		});

		it('reports drawing_multiselect only when a Ctrl+click makes the selection 2 or more', () => {
			s.click(200, 20, { ctrl: true });
			expect(s.actions).to.deep.equal([]);
			s.click(200, 40, { ctrl: true });
			s.click(200, 60, { ctrl: true });
			s.click(200, 60, { ctrl: true }); // taken out again: no event
			expect(s.actions).to.deep.equal([
				{ action: 'multiSelect', count: 2, lineToolIds: ['a', 'b'] },
				{ action: 'multiSelect', count: 3, lineToolIds: ['a', 'b', 'c'] },
			]);
		});

		it('touch is unchanged: a tap with ctrlKey set selects only the drawing tapped', () => {
			s.click(200, 20);
			s.click(200, 40, { ctrl: true, touch: true });
			expect(s.selectedIds()).to.deep.equal(['b']);
		});
	});

	describe('trade lines and non-editable drawings', () => {
		it('a trade line is never added to a group, and leaves the selection when a drawing is Ctrl+clicked in', () => {
			s.add('sl', 20, { custom: { tradeLine: true } }, 'TradeStopLossLine'); // y = 80
			s.click(200, 80);
			expect(s.selectedIds()).to.deep.equal(['sl']);
			s.click(200, 20, { ctrl: true });
			expect(s.selectedIds()).to.deep.equal(['a']);
			s.click(200, 40, { ctrl: true });
			s.click(200, 80, { ctrl: true });
			expect(s.selectedIds()).to.deep.equal(['sl']);
		});

		it('a line tagged custom.tradeLine is not groupable whatever its type', () => {
			const line = s.add('entry', 20, { custom: { tradeLine: true } });
			expect(isGroupableLineTool(line)).to.equal(false);
			expect(isGroupableLineTool(s.tools[0])).to.equal(true);
		});

		it('a non-editable drawing counts as empty chart for Ctrl+click', () => {
			s.add('ro', 20, { editable: false }); // y = 80
			s.click(200, 20);
			s.click(200, 40, { ctrl: true });
			s.click(200, 80, { ctrl: true });
			expect(s.selectedIds()).to.deep.equal(['a', 'b']);
		});

		it('planPress: decisions per case', () => {
			const [a, b] = s.tools;
			a.setSelected(true);
			b.setSelected(true);
			expect(planPress([a, b], a, false, false).kind).to.equal(PressKind.GroupPress);
			expect(planPress([a], a, false, false).kind).to.equal(PressKind.Default);
			expect(planPress([a, b], null, true, false).kind).to.equal(PressKind.KeepSelection);
			expect(planPress([a, b], b, true, false).kind).to.equal(PressKind.Toggle);
			expect(planPress([a, b], b, true, true).kind).to.equal(PressKind.Default);
		});
	});

	describe('group move', () => {
		it('dragging the body of a selected drawing moves the whole selection by the same offset', () => {
			s.click(200, 20);
			s.click(200, 60, { ctrl: true });
			s.press(200, 20);
			s.drag(200, 25);
			s.drag(230, 35);
			s.release();
			// a moved 30 px right and 10 px down (the first move only grabs it); c by the same
			expect([s.time('a'), s.price('a')]).to.deep.equal([80, 70]);
			expect([s.time('c'), s.price('c')]).to.deep.equal([80, 30]);
			expect([s.time('b'), s.price('b')]).to.deep.equal([50, 60]);
			expect(s.selectedIds()).to.deep.equal(['a', 'c']);
		});

		it('every moved drawing reports its edit once on release, after all of them have moved', () => {
			s.click(200, 20);
			s.click(200, 60, { ctrl: true });
			s.afterEdit.length = 0;
			s.press(200, 60);
			s.drag(200, 65);
			s.drag(200, 70);
			s.release();
			// the other drawing first (multi-chart sync), then the pressed one; nothing during the drag
			expect(s.afterEdit).to.deep.equal(['lineToolEdited:a', 'lineToolEdited:c']);
			expect([s.price('a'), s.price('c')]).to.deep.equal([75, 35]);
		});

		it('an anchor drag edits only that drawing', () => {
			s.click(200, 20);
			s.click(200, 40, { ctrl: true });
			s.press(50, 20); // a's anchor
			s.drag(50, 25);
			s.drag(50, 30);
			s.release();
			// the anchor goes where the pointer is (y = 30)
			expect(s.price('a')).to.equal(70);
			expect(s.price('b')).to.equal(60);
		});

		it('a locked drawing in the selection stays where it is', () => {
			Object.assign((s.tools[1] as unknown as { _options: Record<string, unknown> })._options, { locked: true });
			s.click(200, 20);
			s.click(200, 40, { ctrl: true });
			s.press(200, 20);
			s.drag(200, 25);
			s.drag(200, 35);
			s.release();
			expect(s.price('a')).to.equal(70);
			expect(s.price('b')).to.equal(60);
		});

		it('a volume profile (moved by its anchors only) stays where it is', () => {
			s.tools[1].view.bodyMoves = false;
			s.click(200, 20);
			s.click(200, 40, { ctrl: true });
			s.press(200, 20);
			s.drag(200, 25);
			s.drag(200, 35);
			s.release();
			expect(s.price('b')).to.equal(60);
		});

		it('a trade line is not moved by a group drag', () => {
			s.add('tp', 20, { custom: { tradeLine: true } }, 'TradeTakeProfitLine'); // y = 80
			s.click(200, 80);
			s.click(200, 20, { ctrl: true });
			s.click(200, 40, { ctrl: true });
			s.press(200, 20);
			s.drag(200, 25);
			s.drag(200, 35);
			s.release();
			expect(s.price('tp')).to.equal(20);
			expect([s.price('a'), s.price('b')]).to.deep.equal([70, 50]);
		});
	});

	describe('Ctrl/Cmd+drag clone', () => {
		it('leaves a copy where the drawing was and moves the drawing', () => {
			s.press(200, 20, { ctrl: true });
			s.drag(200, 25, { ctrl: true });
			s.drag(200, 35, { ctrl: true });
			s.release({ ctrl: true });
			expect(s.tools).to.have.length(4);
			// the copy at the old place keeps the id 'a'; the moved one is the new drawing
			expect(s.price('a')).to.equal(80);
			const moved = s.tools.filter((t: Tool) => !['a', 'b', 'c'].includes(t.id()));
			expect(moved).to.have.length(1);
			expect(moved[0].points()[0].price).to.equal(70);
			expect(s.selectedIds()).to.deep.equal([moved[0].id()]);
			expect(s.actions).to.deep.equal([{ action: 'clone', count: 1, lineToolIds: [moved[0].id()] }]);
		});

		it('cloning a drawing of a multi-selection clones the whole selection', () => {
			s.click(200, 20);
			s.click(200, 40, { ctrl: true });
			s.actions.length = 0;
			s.press(200, 40, { ctrl: true });
			s.drag(200, 45, { ctrl: true });
			s.drag(200, 55, { ctrl: true });
			s.release({ ctrl: true });
			expect(s.tools).to.have.length(5);
			expect([s.price('a'), s.price('b'), s.price('c')]).to.deep.equal([80, 60, 40]);
			const moved = s.selectedIds();
			expect(moved).to.have.length(2);
			expect(moved.map(s.price).sort()).to.deep.equal([50, 70]);
			expect(s.actions).to.have.length(1);
			expect(s.actions[0].action).to.equal('clone');
			expect(s.actions[0].count).to.equal(2);
		});

		it('Ctrl+drag on a drawing outside the selection clones only that drawing', () => {
			s.click(200, 20);
			s.click(200, 40, { ctrl: true });
			s.press(200, 60, { ctrl: true });
			s.drag(200, 65, { ctrl: true });
			s.drag(200, 75, { ctrl: true });
			s.release({ ctrl: true });
			expect(s.tools).to.have.length(4);
			expect([s.price('a'), s.price('b'), s.price('c')]).to.deep.equal([80, 60, 40]);
			expect(s.selectedIds()).to.have.length(1);
			expect(s.price(s.selectedIds()[0])).to.equal(30);
		});

		it('a Ctrl+drag on an anchor edits the point (magnet use), without a copy', () => {
			s.click(200, 20);
			s.press(50, 20, { ctrl: true });
			s.drag(50, 25, { ctrl: true });
			s.drag(50, 35, { ctrl: true });
			s.release({ ctrl: true });
			expect(s.tools).to.have.length(3);
			expect(s.price('a')).to.equal(65);
			expect(s.actions).to.deep.equal([]);
		});

		it('a trade line is never cloned: Ctrl+drag moves it as before', () => {
			s.add('sl', 20, { custom: { tradeLine: true } }, 'TradeStopLossLine'); // y = 80
			s.click(200, 80);
			s.press(200, 80, { ctrl: true });
			s.drag(200, 85, { ctrl: true });
			s.drag(200, 95, { ctrl: true });
			s.release({ ctrl: true });
			expect(s.tools).to.have.length(4);
			expect(s.price('sl')).to.equal(10);
			expect(s.actions).to.deep.equal([]);
		});
	});

	describe('while a drawing is being placed', () => {
		it('Ctrl held (the magnet) on a later point of a new drawing does not select the drawing under it', () => {
			s.click(200, 20);
			// a drawing still being placed (a path is creating until its double-click)
			const placing = s.add('new', 0, {}, 'TestLine'); // y = 100, away from the others
			Object.assign(placing as unknown as { _creating: boolean }, { _creating: true });
			s.click(200, 40, { ctrl: true });
			// as without the key: a is not kept, so no group forms
			expect(s.selectedIds()).to.deep.equal(['b']);
			expect(s.actions).to.deep.equal([]);
		});

		it('nor while a drawing tool is armed', () => {
			s.click(200, 20);
			s.creator.active = true;
			s.press(200, 40, { ctrl: true });
			expect(s.group.holdsSelection()).to.equal(false);
			s.release({ ctrl: true });
			s.creator.active = false;
			expect(s.actions).to.deep.equal([]);
		});
	});

	describe('a Ctrl/Cmd press that wobbles', () => {
		it('past the click distance without moving the drawing: no copy, and the click still toggles', () => {
			s.click(200, 20);
			s.press(200, 40, { ctrl: true });
			s.drag(200, 46, { ctrl: true }); // the first move only grabs the drawing
			s.release({ ctrl: true });
			expect(s.tools).to.have.length(3);
			expect(s.selectedIds()).to.deep.equal(['a', 'b']);
			expect(s.actions).to.deep.equal([{ action: 'multiSelect', count: 2, lineToolIds: ['a', 'b'] }]);
		});

		it('on a selected drawing: no copy, and the click takes it out of the selection', () => {
			s.click(200, 20);
			s.click(200, 40, { ctrl: true });
			s.press(200, 40, { ctrl: true });
			s.drag(200, 46, { ctrl: true });
			s.release({ ctrl: true });
			expect(s.tools).to.have.length(3);
			expect(s.selectedIds()).to.deep.equal(['a']);
		});
	});

	describe('on a Mac', () => {
		beforeEach(() => s.group.setMacPlatform(true));

		it('Ctrl+click (a right-click there) does not add to the selection', () => {
			s.click(200, 20);
			s.click(200, 40, { ctrl: true });
			expect(s.selectedIds()).to.deep.equal(['b']);
			expect(s.actions).to.deep.equal([]);
		});

		it('Cmd+click does', () => {
			s.click(200, 20);
			s.click(200, 40, { meta: true });
			expect(s.selectedIds()).to.deep.equal(['a', 'b']);
		});
	});

	describe('round 2', () => {
		it('tells the host which presses are group gestures (the app keeps its magnet hotkey out of them)', () => {
			const holds = (x: number, y: number, keys: Keys): boolean => {
				s.press(x, y, keys);
				const held = s.group.holdsSelection();
				s.release(keys);
				return held;
			};
			expect(holds(200, 300, { ctrl: true })).to.equal(false); // empty chart, nothing selected: the magnet's
			expect(holds(200, 20, { ctrl: true })).to.equal(true); // a drawing's body
			expect(holds(50, 20, { ctrl: true })).to.equal(false); // its point: a magnet edit of the point
			expect(holds(200, 300, { ctrl: true })).to.equal(true); // empty chart keeping a selection
		});

		it('a horizontal line dragged sideways with Ctrl (no visible move) leaves no copy and still toggles', () => {
			const registry = LineTools as unknown as Record<string, unknown>;
			const real = registry.HorizontalLine;
			registry.HorizontalLine = registry.TestLine;
			try {
				s.add('h', 20, {}, 'HorizontalLine'); // y = 80
				s.click(200, 20);
				s.press(200, 80, { ctrl: true });
				s.drag(206, 80, { ctrl: true });
				s.drag(240, 80, { ctrl: true });
				s.release({ ctrl: true });
				expect(s.tools).to.have.length(4);
				expect(s.selectedIds()).to.deep.equal(['a', 'h']);
			} finally {
				registry.HorizontalLine = real;
			}
		});

		it('a 2 px wobble after the click distance leaves no copy and still toggles', () => {
			s.click(200, 20);
			s.press(200, 40, { ctrl: true });
			s.drag(200, 46, { ctrl: true });
			s.drag(201, 48, { ctrl: true });
			s.release({ ctrl: true });
			expect(s.tools).to.have.length(3);
			expect(s.selectedIds()).to.deep.equal(['a', 'b']);
		});

		it('a drawing deleted during a group drag is not reported on release', () => {
			s.click(200, 20);
			s.click(200, 60, { ctrl: true });
			s.afterEdit.length = 0;
			s.press(200, 20);
			s.drag(200, 25);
			s.drag(200, 35);
			s.tools.splice(s.tools.indexOf(s.tools[2]), 1); // c removed (Delete / Ctrl+Z) mid-drag
			s.release();
			expect(s.afterEdit).to.deep.equal(['lineToolEdited:a']);
		});
	});

	describe('round 3: a group drag the leader moves without a visible offset', () => {
		const withHorizontalLines = (run: () => void): void => {
			const registry = LineTools as unknown as Record<string, unknown>;
			const real = registry.HorizontalLine;
			registry.HorizontalLine = registry.TestLine;
			try { run(); } finally { registry.HorizontalLine = real; }
		};

		it('P1: dragging a horizontal line of a group sideways moves the others, keeps the group and reports every move', () => {
			s.add('h', 20, {}, 'HorizontalLine'); // y = 80
			s.click(200, 20);
			s.click(200, 80, { ctrl: true });
			s.afterEdit.length = 0;
			s.press(200, 80);
			s.drag(206, 80);
			s.drag(260, 80);
			s.release();
			expect(s.time('a')).to.equal(s.time('h'));
			expect(s.time('a')).to.not.equal(50);
			expect(s.afterEdit.sort()).to.deep.equal(['lineToolEdited:a', 'lineToolEdited:h']);
			expect(s.selectedIds()).to.deep.equal(['a', 'h']);
		});

		it('P2: a 2 px move on a group press moves the others as far and reports them (not a silent click)', () => {
			s.click(200, 20);
			s.click(200, 60, { ctrl: true });
			s.afterEdit.length = 0;
			s.press(200, 20);
			s.drag(200, 26);
			s.drag(201, 28);
			s.release();
			expect(s.price('c') - 40).to.equal(s.price('a') - 80);
			expect(s.afterEdit.sort()).to.deep.equal(['lineToolEdited:a', 'lineToolEdited:c']);
			expect(s.selectedIds()).to.deep.equal(['a', 'c']);
		});

		it('a press whose drawing never moves moves nothing else and stays a click', () => {
			s.click(200, 20);
			s.click(200, 60, { ctrl: true });
			s.afterEdit.length = 0;
			s.press(200, 20);
			s.drag(200, 26); // the first move only grabs it
			s.release();
			expect([s.price('a'), s.price('c')]).to.deep.equal([80, 40]);
			expect(s.selectedIds()).to.deep.equal(['a']);
		});

		it('P3: Ctrl+drag of a selected horizontal line sideways: no copy, the group moves and is reported', () => withHorizontalLines(() => {
			s.add('h', 20, {}, 'HorizontalLine');
			s.click(200, 20);
			s.click(200, 80, { ctrl: true });
			s.afterEdit.length = 0;
			s.press(200, 80, { ctrl: true });
			s.drag(206, 80, { ctrl: true });
			s.drag(260, 80, { ctrl: true });
			s.release({ ctrl: true });
			expect(s.tools).to.have.length(4);
			expect(s.time('a')).to.equal(s.time('h'));
			expect(s.afterEdit.sort()).to.deep.equal(['lineToolEdited:a', 'lineToolEdited:h']);
			expect(s.selectedIds()).to.deep.equal(['a', 'h']);
		}));
	});

	describe('selection order', () => {
		it('lists selected drawings in the order they were selected, not the order drawn', () => {
			s.tools[2].setSelected(true);
			s.tools[0].setSelected(true);
			expect(s.selectedIds()).to.deep.equal(['c', 'a']);
		});
	});
});
