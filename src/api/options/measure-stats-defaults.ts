import { MeasureStatsOptions } from '../../model/line-tool-options';

// Everything on, blue up / red down: TradingView's Date and Price Range. Its own module (literals
// only) so the chart options defaults can use it without importing the line tool defaults.
export const measureStatsDefaults: MeasureStatsOptions = {
	priceChange: true,
	percent: true,
	distance: true,
	bars: true,
	duration: true,
	directionColors: true,
	upColor: '#2962ff',
	downColor: '#f23645',
	fillDirectionColors: true,
	upFillColor: 'rgba(41, 98, 255, 0.2)',
	downFillColor: 'rgba(242, 54, 69, 0.2)',
};
