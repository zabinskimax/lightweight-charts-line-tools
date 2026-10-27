import { expect } from 'chai';
import { describe, it } from 'mocha';

import { timeScaleOptionsDefaults } from '../../src/api/options/time-scale-options-defaults';
import { ChartModel } from '../../src/model/chart-model';
import { Coordinate } from '../../src/model/coordinate';
import { LocalizationOptions } from '../../src/model/localization-options';
import {
	TimePointIndex,
	TimeScalePoint,
	UTCTimestamp,
} from '../../src/model/time-data';
import { TimeScale } from '../../src/model/time-scale';

function chartModelMock(): ChartModel {
	// eslint-disable-next-line @typescript-eslint/consistent-type-assertions
	return {
		recalculateAllPanes: () => {},
		lightUpdate: () => {},
	} as ChartModel;
}

function tsUpdate(to: number): Parameters<TimeScale['update']> {
	const points: TimeScalePoint[] = [];

	const startIndex = 0;
	for (let i = startIndex; i <= to; ++i) {
		points.push({ time: { timestamp: i as UTCTimestamp }, timeWeight: 20 });
	}

	return [points, 0];
}

describe('TimeScale', () => {
	// eslint-disable-next-line @typescript-eslint/no-explicit-any
	const fakeLocalizationOptions: LocalizationOptions = {} as any;

	it('indexToCoordinate and coordinateToIndex inverse', () => {
		const lastIndex = 499 as TimePointIndex;

		const ts = new TimeScale(chartModelMock(), { ...timeScaleOptionsDefaults, barSpacing: 1, rightOffset: 0 }, fakeLocalizationOptions);
		ts.setWidth(500);
		ts.update(...tsUpdate(lastIndex));
		ts.setBaseIndex(lastIndex);

		expect(ts.indexToCoordinate(ts.coordinateToIndex(499.5 as Coordinate))).to.be.equal(499.5 as Coordinate);
	});

	it('all *ToCoordinate functions should return same coordinate for the same index', () => {
		const lastIndex = 499 as TimePointIndex;

		const ts = new TimeScale(chartModelMock(), { ...timeScaleOptionsDefaults, barSpacing: 1, rightOffset: 0 }, fakeLocalizationOptions);
		ts.setWidth(500);
		ts.update(...tsUpdate(lastIndex));
		ts.setBaseIndex(lastIndex);

		const index = 1 as TimePointIndex;
		const expectedValue = 0.5 as Coordinate;

		expect(ts.indexToCoordinate(index)).to.be.equal(expectedValue, 'indexToCoordinate');

		{
			const indexes = [{ time: index, x: 0 as Coordinate }];
			ts.indexesToCoordinates(indexes);
			expect(indexes[0].x).to.be.equal(expectedValue, 'indexesToCoordinates');
		}
	});

	describe('timeToIndex', () => {
		it('should return index for time on scale', () => {
			const ts = new TimeScale(chartModelMock(), timeScaleOptionsDefaults, fakeLocalizationOptions);

			ts.update(...tsUpdate(2));

			expect(ts.timeToIndex({ timestamp: 0 as UTCTimestamp }, false)).to.be.equal(0);
			expect(ts.timeToIndex({ timestamp: 1 as UTCTimestamp }, false)).to.be.equal(1);
			expect(ts.timeToIndex({ timestamp: 2 as UTCTimestamp }, false)).to.be.equal(2);
		});

		it('should return null for time not on scale', () => {
			const ts = new TimeScale(chartModelMock(), timeScaleOptionsDefaults, fakeLocalizationOptions);

			ts.update(...tsUpdate(2));

			expect(ts.timeToIndex({ timestamp: -1 as UTCTimestamp }, false)).to.be.equal(null);
			expect(ts.timeToIndex({ timestamp: 3 as UTCTimestamp }, false)).to.be.equal(null);
		});

		it('should return null if time scale is empty', () => {
			const ts = new TimeScale(chartModelMock(), timeScaleOptionsDefaults, fakeLocalizationOptions);

			expect(ts.timeToIndex({ timestamp: 123 as UTCTimestamp }, false)).to.be.equal(null);
		});

		it('should return null if timestamp is between two values on the scale', () => {
			const ts = new TimeScale(chartModelMock(), timeScaleOptionsDefaults, fakeLocalizationOptions);

			ts.update(...tsUpdate(1));

			expect(ts.timeToIndex({ timestamp: 0.5 as UTCTimestamp }, false)).to.be.equal(null);
		});

		it('should return last index if timestamp is greater than last timestamp and findNearest is parameter is true', () => {
			const ts = new TimeScale(chartModelMock(), timeScaleOptionsDefaults, fakeLocalizationOptions);

			ts.update(...tsUpdate(2));

			expect(ts.timeToIndex({ timestamp: 3 as UTCTimestamp }, true)).to.be.equal(2);
		});

		it('should return first index if timestamp is less than first timestamp and findNearest is parameter is true', () => {
			const ts = new TimeScale(chartModelMock(), timeScaleOptionsDefaults, fakeLocalizationOptions);

			ts.update(...tsUpdate(2));

			expect(ts.timeToIndex({ timestamp: -1 as UTCTimestamp }, true)).to.be.equal(0);
		});

		it('should return next index if timestamp is between two values on the scale and findNearest parameter is true', () => {
			const ts = new TimeScale(chartModelMock(), timeScaleOptionsDefaults, fakeLocalizationOptions);

			ts.update(...tsUpdate(1));

			expect(ts.timeToIndex({ timestamp: 0.5 as UTCTimestamp }, true)).to.be.equal(1);
		});
	});

	describe('zoom', () => {
		function zoomTimeScale(rightBarStaysOnScroll: boolean): TimeScale {
			const lastIndex = 499 as TimePointIndex;
			const ts = new TimeScale(chartModelMock(), { ...timeScaleOptionsDefaults, barSpacing: 10, rightOffset: 0, rightBarStaysOnScroll }, fakeLocalizationOptions);
			ts.setWidth(500);
			ts.update(...tsUpdate(lastIndex));
			ts.setBaseIndex(lastIndex);
			return ts;
		}

		it('keeps the bar under the zoom point in place by default', () => {
			const ts = zoomTimeScale(false);
			const point = ts.indexToCoordinate(480 as TimePointIndex);
			ts.zoom(point, 1);
			expect(ts.barSpacing()).to.be.closeTo(11, 1e-9);
			expect(ts.indexToCoordinate(480 as TimePointIndex)).to.be.closeTo(point, 1e-3);
		});

		it('keeps the right offset with rightBarStaysOnScroll, unless told to keep the point', () => {
			const ts = zoomTimeScale(true);
			ts.zoom(ts.indexToCoordinate(480 as TimePointIndex), 1);
			expect(ts.barSpacing()).to.be.closeTo(11, 1e-9);
			expect(ts.rightOffset()).to.be.equal(0);

			const point = ts.indexToCoordinate(480 as TimePointIndex);
			ts.zoom(point, 1, true);
			expect(ts.indexToCoordinate(480 as TimePointIndex)).to.be.closeTo(point, 1e-3);
		});

		it('keeps a right offset of 10 bars over many wheel steps in and out', () => {
			const ts = zoomTimeScale(true);
			ts.setRightOffset(10);
			const x = ts.indexToCoordinate(450 as TimePointIndex);
			for (const scale of [1, 1, 1, -1, -1, -1, -1, -1, 1]) {
				ts.zoom(x, scale);
				expect(ts.rightOffset()).to.be.equal(10);
			}
		});
	});
});
