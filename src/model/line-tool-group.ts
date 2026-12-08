import { InputEventType, TouchMouseEvent } from '../gui/mouse-event-handler';
import { PaneWidget } from '../gui/pane-widget';

import { clone } from '../helpers/strict-type-checks';

import { ChartModel } from './chart-model';
import { Coordinate } from './coordinate';
import { HitTestResult } from './hit-test-result';
import { LineTool, LineToolExport, LineToolHitTestData, LineToolPoint } from './line-tool';
import { LineToolType } from './line-tool-options';
import { LineTools } from './line-tools';
import { Pane } from './pane';
import { Point } from './point';

/**
 * What a group gesture did: `multiSelect` when a Ctrl/Cmd+click added a drawing to the selection,
 * `clone` when a Ctrl/Cmd+drag left copies behind.
 */
export type LineToolGroupAction = 'multiSelect' | 'clone';

export interface LineToolGroupActionParams {
	action: LineToolGroupAction;
	/** multiSelect: how many drawings are selected now. clone: how many copies were left behind. */
	count: number;
	/**
	 * multiSelect: the ids of the selected drawings. clone: the ids of the drawings that were moved
	 * (the copies left at the old place keep the original ids, so the moved ones are the new drawings).
	 */
	lineToolIds: string[];
}

/** What the group needs from a line tool's pane view (LineToolPaneView). */
interface GroupPaneView {
	hitTestAt(paneWidget: PaneWidget, ctx: CanvasRenderingContext2D, point: Point): HitTestResult<LineToolHitTestData> | null;
	movesByBody(): boolean;
}

function groupPaneView(tool: LineTool<LineToolType>, pane: Pane): GroupPaneView | null {
	for (const view of tool.paneViews(pane)) {
		if (typeof (view as Partial<GroupPaneView>).hitTestAt === 'function') {
			return view as unknown as GroupPaneView;
		}
	}
	return null;
}

// The host app's own option keys (options.custom.tradeLine). Read through variables: the build renames
// property names it doesn't know as public, and these come from the app, not from the library's types.
const CUSTOM_OPTIONS_KEY = 'custom';
const TRADE_LINE_KEY = 'tradeLine';

/** A trade's order, stop, target or position line: drawn by the host app for a trade, never a user drawing. */
export function isTradeLineTool(tool: LineTool<LineToolType>): boolean {
	const custom = (tool.options() as unknown as Record<string, Record<string, unknown> | null | undefined>)[CUSTOM_OPTIONS_KEY];
	return (custom !== undefined && custom !== null && custom[TRADE_LINE_KEY] === true) || String(tool.toolType()).startsWith('Trade');
}

/** Can be Ctrl/Cmd+clicked into a multi-selection: a finished, editable user drawing. */
export function isGroupableLineTool(tool: LineTool<LineToolType>): boolean {
	return tool.finished() && tool.options().editable !== false && !isTradeLineTool(tool);
}

export const enum PressKind {
	/** Today's behaviour: every drawing selects itself when hit and deselects otherwise. */
	Default,
	/** Ctrl/Cmd on a drawing: a click toggles it in the selection, a drag clones. */
	Toggle,
	/** Ctrl/Cmd on empty chart: the selection stays as it is. */
	KeepSelection,
	/** A plain press on a drawing of a multi-selection: a drag moves them all, a click keeps only it. */
	GroupPress,
}

export interface PressPlan {
	kind: PressKind;
	target: LineTool<LineToolType> | null;
	targetWasSelected: boolean;
}

/**
 * Decides what a press does to the selection. `hit` is the topmost editable drawing under the
 * pointer (null when none), `modifier` whether Ctrl or Cmd is held.
 */
export function planPress(selected: readonly LineTool<LineToolType>[], hit: LineTool<LineToolType> | null, modifier: boolean, isTouch: boolean): PressPlan {
	const plain: PressPlan = { kind: PressKind.Default, target: hit, targetWasSelected: hit !== null && hit.selected() };
	if (isTouch) {
		return plain;
	}
	if (modifier) {
		if (hit === null) {
			return { kind: PressKind.KeepSelection, target: null, targetWasSelected: false };
		}
		// a trade line (or another non-groupable tool) is grabbed alone, as without the key
		return isGroupableLineTool(hit) ? { kind: PressKind.Toggle, target: hit, targetWasSelected: hit.selected() } : plain;
	}
	if (hit !== null && hit.selected() && isGroupableLineTool(hit) && selected.filter(isGroupableLineTool).length >= 2) {
		return { kind: PressKind.GroupPress, target: hit, targetWasSelected: true };
	}
	return plain;
}

/** Adds a copy of an exported drawing to the pane at the given points (paste and clone share it). */
export function addLineToolCopy(model: ChartModel, pane: Pane, exported: LineToolExport<LineToolType>, points: LineToolPoint[], priceScaleId: string, selected: boolean): LineTool<LineToolType> {
	// Clone options and points to avoid shared references
	const options = clone(exported.options);
	const copy = new LineTools[exported.toolType](model, options as never, points.map((p: LineToolPoint) => ({ ...p })));
	copy.setSelected(selected);
	pane.addDataSource(copy, priceScaleId);
	return copy;
}

interface Follower {
	tool: LineTool<LineToolType>;
	start: Point[];
}

interface GroupDrag {
	leader: LineTool<LineToolType>;
	leaderStart: Point;
	followers: Follower[];
}

function firstScreenPoint(tool: LineTool<LineToolType>): Point | null {
	const points = tool.points();
	return points.length > 0 ? tool.pointToScreenPoint(points[0]) : null;
}

/**
 * Multi-selection, group moves and Ctrl/Cmd+drag clones of drawings. The pane widget hands it each
 * press, drag and release before the drawings get them (like QuickMeasure); a drawing's pane view
 * asks it whether to leave the selection alone (holdsSelection), whether it follows another
 * drawing's drag (isFollower), and tells it when its body drag starts and moves.
 */
export class LineToolGroup {
	private readonly _model: ChartModel;
	private _plan: PressPlan | null = null;
	private _pane: Pane | null = null;
	private _followers: LineTool<LineToolType>[] = [];
	private _moved: boolean = false;
	private _drag: GroupDrag | null = null;
	private _clonedIds: string[] | null = null;

	public constructor(model: ChartModel) {
		this._model = model;
	}

	public onInputEvent(paneWidget: PaneWidget, ctx: CanvasRenderingContext2D, eventType: InputEventType, event?: TouchMouseEvent): void {
		if (event === undefined) { return; }
		switch (eventType) {
			case InputEventType.MouseDown:
				this._onPress(paneWidget, ctx, event);
				break;
			case InputEventType.PressedMouseMove:
				this._onPressedMove();
				break;
			case InputEventType.MouseUp:
				this._onRelease();
				break;
		}
	}

	/** True while a press is handled here: the drawings keep their selection instead of selecting on hit. */
	public holdsSelection(): boolean {
		return this._plan !== null && this._plan.kind !== PressKind.Default;
	}

	/** True for the other drawings of a group while one of them is pressed: they move with it, not on their own. */
	public isFollower(tool: LineTool<LineToolType>): boolean {
		return this._plan !== null && this._followers.indexOf(tool) !== -1;
	}

	/** Called by the pressed drawing's view when a drag of its body (not an anchor) starts. */
	public beginBodyDrag(leader: LineTool<LineToolType>): void {
		const plan = this._plan;
		if (plan === null || plan.target !== leader || this._drag !== null) { return; }
		if (plan.kind !== PressKind.GroupPress && plan.kind !== PressKind.Toggle) { return; }

		const movers = this._followers.filter((tool: LineTool<LineToolType>) => tool.selected() && this._movesWithGroup(tool));
		if (plan.kind === PressKind.Toggle) {
			this._clonedIds = this._leaveCopies([leader, ...movers]);
		}

		const leaderStart = firstScreenPoint(leader);
		if (leaderStart === null) { return; }
		const followers: Follower[] = [];
		movers.forEach((tool: LineTool<LineToolType>) => {
			const start = tool.points().map((p: LineToolPoint) => tool.pointToScreenPoint(p));
			if (start.length > 0 && start.every((p: Point | null) => p !== null)) {
				followers.push({ tool, start: start as Point[] });
			}
		});
		this._drag = { leader, leaderStart, followers };
	}

	/** Called by the pressed drawing's view after each move of its body: the rest of the group moves as far. */
	public leaderMoved(leader: LineTool<LineToolType>): void {
		const drag = this._drag;
		if (drag === null || drag.leader !== leader || drag.followers.length === 0) { return; }
		const now = firstScreenPoint(leader);
		if (now === null) { return; }
		const dx = now.x - drag.leaderStart.x;
		const dy = now.y - drag.leaderStart.y;

		drag.followers.forEach((follower: Follower) => {
			const points = follower.start.map((p: Point) => follower.tool.screenPointToPoint(new Point((p.x + dx) as Coordinate, (p.y + dy) as Coordinate)));
			if (points.some((p: LineToolPoint | null) => p === null)) { return; }
			follower.tool.setPoints(points as LineToolPoint[]);
			follower.tool.updateAllViews();
			this._model.updateSource(follower.tool);
		});
	}

	private _onPress(paneWidget: PaneWidget, ctx: CanvasRenderingContext2D, event: TouchMouseEvent): void {
		this._reset();
		// taken by the measure tool or a drawing being placed
		if (event.consumed || event.isTouch) { return; }

		const pane = paneWidget.state();
		const selected = pane.getSelectedLineTools();
		const modifier = event.ctrlKey || event.metaKey;
		// Without the key and without a group, nothing changes: skip the hit test
		if (!modifier && selected.filter(isGroupableLineTool).length < 2) { return; }

		const hit = this._topmostHit(paneWidget, ctx, new Point(event.localX, event.localY));
		const plan = planPress(selected, hit, modifier, event.isTouch);
		if (plan.kind === PressKind.Default) { return; }

		this._plan = plan;
		this._pane = pane;
		const target = plan.target;
		if (target !== null && plan.targetWasSelected) {
			this._followers = selected.filter((tool: LineTool<LineToolType>) => tool !== target && isGroupableLineTool(tool));
		}
		if (plan.kind === PressKind.Toggle && target !== null && !plan.targetWasSelected) {
			// Added at once, so it lights up on the press; a trade line can't share the selection
			selected.forEach((tool: LineTool<LineToolType>) => {
				if (!isGroupableLineTool(tool)) { tool.setSelected(false); }
			});
			target.setSelected(true);
			this._model.lightUpdate();
		}
	}

	private _onPressedMove(): void {
		const plan = this._plan;
		const firstMove = !this._moved;
		this._moved = true;
		if (!firstMove || plan === null || this._pane === null) { return; }
		if (plan.kind === PressKind.Toggle && !plan.targetWasSelected) {
			// Ctrl/Cmd+drag on a drawing that wasn't selected: it alone is cloned and dragged
			this._pane.getSelectedLineTools().forEach((tool: LineTool<LineToolType>) => {
				if (tool !== plan.target) { tool.setSelected(false); }
			});
		}
	}

	private _onRelease(): void {
		const plan = this._plan;
		const pane = this._pane;
		if (plan !== null && pane !== null) {
			const target = plan.target;
			if (!this._moved && target !== null) {
				if (plan.kind === PressKind.Toggle && plan.targetWasSelected) {
					target.setSelected(false);
				} else if (plan.kind === PressKind.Toggle) {
					const group = pane.getSelectedLineTools().filter(isGroupableLineTool);
					if (group.length >= 2) {
						this._model.fireLineToolsGroupAction({ action: 'multiSelect', count: group.length, lineToolIds: group.map((tool: LineTool<LineToolType>) => tool.id()) });
					}
				} else if (plan.kind === PressKind.GroupPress) {
					pane.getSelectedLineTools().forEach((tool: LineTool<LineToolType>) => tool.setSelected(tool === target));
				}
				this._model.lightUpdate();
			} else if (this._clonedIds !== null && this._clonedIds.length > 0) {
				this._model.fireLineToolsGroupAction({ action: 'clone', count: this._clonedIds.length, lineToolIds: this._clonedIds });
			}
		}
		this._reset();
	}

	private _reset(): void {
		this._plan = null;
		this._pane = null;
		this._followers = [];
		this._moved = false;
		this._drag = null;
		this._clonedIds = null;
	}

	// The drawing a press lands on: the topmost finished, visible, editable one whose shape or anchor is hit.
	private _topmostHit(paneWidget: PaneWidget, ctx: CanvasRenderingContext2D, point: Point): LineTool<LineToolType> | null {
		const pane = paneWidget.state();
		const sources = pane.orderedSources();
		for (let i = sources.length - 1; i >= 0; i--) {
			const source = sources[i];
			if (!(source instanceof LineTool)) { continue; }
			const tool = source as LineTool<LineToolType>;
			if (!tool.finished() || tool.options().visible === false || tool.options().editable === false) { continue; }
			const view = groupPaneView(tool, pane);
			if (view !== null && view.hitTestAt(paneWidget, ctx, point) !== null) {
				return tool;
			}
		}
		return null;
	}

	// Moved along with the group: an unlocked, visible user drawing that can be dragged by its body
	private _movesWithGroup(tool: LineTool<LineToolType>): boolean {
		if (!isGroupableLineTool(tool) || tool.options().locked === true || tool.options().visible === false) { return false; }
		const pane = this._model.paneForSource(tool);
		const view = pane === null ? null : groupPaneView(tool, pane);
		return view !== null && view.movesByBody();
	}

	// Leaves a copy of each drawing where it is now. The copy takes the drawing's id, so to the host
	// app the drawing stays put and the one being dragged is the new one. Returns the dragged ids.
	private _leaveCopies(tools: LineTool<LineToolType>[]): string[] {
		const movedIds: string[] = [];
		tools.forEach((tool: LineTool<LineToolType>) => {
			const pane = this._model.paneForSource(tool);
			const priceScale = tool.priceScale();
			if (pane === null || priceScale === null) { return; }
			const exported = tool.exportLineToolToLineToolExport();
			const copy = addLineToolCopy(this._model, pane, exported, exported.points, priceScale.id(), false);
			const originalId = tool.id();
			tool.setId(copy.id());
			copy.setId(originalId);
			movedIds.push(tool.id());
		});
		if (movedIds.length > 0) { this._model.lightUpdate(); }
		return movedIds;
	}
}
