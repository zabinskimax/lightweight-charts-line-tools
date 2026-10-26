import { QuickMeasureOptions } from '../../model/chart-model';

import { measureStatsDefaults } from './measure-stats-defaults';

export const quickMeasureOptionsDefaults: QuickMeasureOptions = {
	enabled: false,
	stats: measureStatsDefaults,
	fontSize: 12,
	// A Price Range's own colors, used where the stats don't go by direction
	lineColor: '#9c27b0',
	fillColor: 'rgba(156, 39, 176, 0.2)',
};
