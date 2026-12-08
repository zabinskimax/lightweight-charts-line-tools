import { InputEventType, TouchMouseEvent } from '../gui/mouse-event-handler';
import { PaneWidget } from '../gui/pane-widget';

import { isMac } from '../helpers/browsers';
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
			// Ctrl/Cmd on empty chart keeps a selection; with nothing selected it is not a group press
			return selected.some(isGroupableLineTool) ? { kind: PressKind.KeepSelection, target: null, targetWasSelected: false } : plain;
		}
		// a trade line (or another non-groupable tool) is grabbed alone, as without the key
		return isGroupableLineTool(hit) ? { kind: PressKind.Toggle, target: hit, targetWasSelected: hit.selected() } : plain;
	}
	if (hit !== null && hit.selected() && isGroupableLineTool(hit) && selected.filter(isGroupableLineTool).length >= 2) {
		return { kind: PressKind.GroupPress, target: hit, targetWasSelected: true };
	}
	return plain;
}

/**
 * The key that groups drawings: Cmd on a Mac (where Ctrl+click is a right-click), Ctrl or Cmd elsewhere.
 */
export function isGroupModifier(event: { ctrlKey: boolean; metaKey: boolean }, mac: boolean): boolean {
	return mac ? event.metaKey : (event.ctrlKey || event.metaKey);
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
	// The drawings to copy, as they were when the drag started; copied once the leader really moves
	pendingCopies: { tool: LineTool<LineToolType>; exported: LineToolExport<LineToolType> }[] | null;
	// Whether the leader has moved at all from where it was grabbed: then the press is a drag, the
	// rest of the group follows, and every moved drawing reports its edit on release
	moved: boolean;
}

// How far the dragged drawing must visibly move before a Ctrl/Cmd+drag leaves copies
const DRAG_MIN_OFFSET = 3;

// The offset that shows on screen: a horizontal line only shows its price, a vertical line its time
export function visibleOffset(toolType: string, dx: number, dy: number): number {
	if (toolType === 'HorizontalLine') { return Math.abs(dy); }
	if (toolType === 'VerticalLine') { return Math.abs(dx); }
	return Math.sqrt(dx * dx + dy * dy);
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
	// Cmd is the group key on a Mac (set from the platform; tests change it)
	private _mac: boolean;

	public constructor(model: ChartModel) {
		this._model = model;
		this._mac = isMac();
	}

	public setMacPlatform(mac: boolean): void {
		this._mac = mac;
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

		const leaderStart = firstScreenPoint(leader);
		if (leaderStart === null) { return; }
		// Ctrl/Cmd+drag on a drawing outside the selection clones it alone; on a selected one, the selection
		const cloneAlone = plan.kind === PressKind.Toggle && !plan.targetWasSelected;
		const movers = cloneAlone ? [] : this._followers.filter((tool: LineTool<LineToolType>) => tool.selected() && this._movesWithGroup(tool));
		const followers: Follower[] = [];
		movers.forEach((tool: LineTool<LineToolType>) => {
			const start = tool.points().map((p: LineToolPoint) => tool.pointToScreenPoint(p));
			if (start.length > 0 && start.every((p: Point | null) => p !== null)) {
				followers.push({ tool, start: start as Point[] });
			}
		});
		const pendingCopies = plan.kind === PressKind.Toggle
			? [leader, ...followers.map((f: Follower) => f.tool)].map((tool: LineTool<LineToolType>) => ({ tool, exported: clone(tool.exportLineToolToLineToolExport()) }))
			: null;
		this._drag = { leader, leaderStart, followers, pendingCopies, moved: false };
	}

	/** Called by the pressed drawing's view after each move of its body: the rest of the group moves as far. */
	public leaderMoved(leader: LineTool<LineToolType>): void {
		const drag = this._drag;
		if (drag === null || drag.leader !== leader) { return; }
		const now = firstScreenPoint(leader);
		if (now === null) { return; }
		const dx = now.x - drag.leaderStart.x;
		const dy = now.y - drag.leaderStart.y;
		// Until the dragged drawing has moved at all, nothing else moves and the press is still a click
		if (!drag.moved && dx === 0 && dy === 0) { return; }
		drag.moved = true;

		// Copies only once it has visibly moved: a wobble must not stack a copy on the original
		if (drag.pendingCopies !== null && visibleOffset(String(leader.toolType()), dx, dy) >= DRAG_MIN_OFFSET) {
			const copies = drag.pendingCopies;
			drag.pendingCopies = null;
			if (this._plan !== null && this._plan.kind === PressKind.Toggle && !this._plan.targetWasSelected && this._pane !== null) {
				// Ctrl/Cmd+drag on a drawing that wasn't selected: it alone is cloned and dragged
				this._pane.getSelectedLineTools().forEach((tool: LineTool<LineToolType>) => {
					if (tool !== leader) { tool.setSelected(false); }
				});
			}
			this._clonedIds = this._leaveCopies(copies);
		}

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
		const pane = paneWidget.state();
		if (!this._canGroup(pane, event)) { return; }
		const selected = pane.getSelectedLineTools();
		const modifier = isGroupModifier(event, this._mac);
		// Without the key and without a group, nothing changes: skip the hit test
		if (!modifier && selected.filter(isGroupableLineTool).length < 2) { return; }

		const hitResult = this._topmostHit(paneWidget, ctx, new Point(event.localX, event.localY));
		// Ctrl/Cmd on a drawing's point edits that point with the magnet, as before: not a group press
		if (modifier && hitResult !== null && hitResult.onAnchor) { return; }
		const plan = planPress(selected, hitResult === null ? null : hitResult.tool, modifier, event.isTouch);
		if (plan.kind !== PressKind.Default) {
			this._startPlan(plan, pane, selected);
		}
	}

	// Not for touch, a press another tool took (the measure tool, a drawing being placed), or while a
	// drawing is being placed: the creator consumes only its first click, and Ctrl held there is the magnet
	private _canGroup(pane: Pane, event: TouchMouseEvent): boolean {
		if (event.consumed || event.isTouch) { return false; }
		if (this._model.lineToolCreator().hasActiveToolLine()) { return false; }
		return !pane.getAllLineTools().some((tool: LineTool<LineToolType>) => !tool.finished() || tool.creating());
	}

	private _startPlan(plan: PressPlan, pane: Pane, selected: LineTool<LineToolType>[]): void {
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
		this._moved = true;
	}

	private _onRelease(): void {
		const plan = this._plan;
		const pane = this._pane;
		const drag = this._drag;
		if (plan !== null && pane !== null) {
			// No pointer move, or a body drag that never moved the drawing: a click
			const clicked = !this._moved || (drag !== null && !drag.moved);
			if (clicked) {
				this._releaseClick(plan, pane);
			} else if (drag !== null && drag.moved) {
				this._releaseDrag(drag);
			}
		}
		this._reset();
	}

	private _releaseClick(plan: PressPlan, pane: Pane): void {
		const target = plan.target;
		if (target === null) { return; }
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
	}

	private _releaseDrag(drag: GroupDrag): void {
		if (this._clonedIds !== null && this._clonedIds.length > 0) {
			this._model.fireLineToolsGroupAction({ action: 'clone', count: this._clonedIds.length, lineToolIds: this._clonedIds });
		}
		// The other moved drawings report their edit too (multi-chart sync listens to it). The pressed one
		// reports its own right after; all of them are already where they end, so an undo that snapshots
		// on the first report records the whole move as one step.
		drag.followers.forEach((follower: Follower) => {
			// one deleted (Delete or Ctrl+Z) during the drag must not be reported back into other charts
			if (this._model.paneForSource(follower.tool) === null) { return; }
			this._model.fireLineToolsAfterEdit(clone(follower.tool.exportLineToolToLineToolExport()), 'lineToolEdited');
		});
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
	private _topmostHit(paneWidget: PaneWidget, ctx: CanvasRenderingContext2D, point: Point): { tool: LineTool<LineToolType>; onAnchor: boolean } | null {
		const pane = paneWidget.state();
		const sources = pane.orderedSources();
		for (let i = sources.length - 1; i >= 0; i--) {
			const source = sources[i];
			if (!(source instanceof LineTool)) { continue; }
			const tool = source as LineTool<LineToolType>;
			if (!tool.finished() || tool.options().visible === false || tool.options().editable === false) { continue; }
			const view = groupPaneView(tool, pane);
			const hit = view === null ? null : view.hitTestAt(paneWidget, ctx, point);
			if (hit !== null) {
				return { tool, onAnchor: typeof hit.data()?.pointIndex === 'number' };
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

	// Leaves a copy of each drawing where it was when the drag started. The copy takes the drawing's id, so to the host
	// app the drawing stays put and the one being dragged is the new one. Returns the dragged ids.
	private _leaveCopies(copies: { tool: LineTool<LineToolType>; exported: LineToolExport<LineToolType> }[]): string[] {
		const movedIds: string[] = [];
		copies.forEach(({ tool, exported }: { tool: LineTool<LineToolType>; exported: LineToolExport<LineToolType> }) => {
			const pane = this._model.paneForSource(tool);
			const priceScale = tool.priceScale();
			if (pane === null || priceScale === null) { return; }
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
