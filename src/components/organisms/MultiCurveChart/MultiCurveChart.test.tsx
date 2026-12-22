import { composeStories } from '@storybook/react';
import { fireEvent, render, screen } from '@testing-library/react';
import { Chart } from 'chart.js';
import * as stories from './MultiCurveChart.stories';

const { Default } = composeStories(stories);

function renderChart() {
    const { container } = render(<Default />);
    const canvas = container.querySelector('canvas');
    const context = canvas?.getContext('2d');
    if (!canvas || !context) throw new Error('Missing multi-curve canvas');

    const chart = Chart.getChart(canvas);
    if (!chart) throw new Error('Missing Chart.js instance');

    // Copy the data before a chip click can update the datasets in place.
    const series = () =>
        chart.data.datasets.map(({ label, data }) => ({
            label,
            data: data.slice(),
        }));
    return { context, series };
}

describe('MultiCurveChart Component', () => {
    it('renders one chip for each fixture currency', () => {
        render(<Default />);
        expect(
            screen.getAllByRole('button').map(button => button.textContent)
        ).toEqual(['WFIL', 'WBTC', 'ETH', 'USDC']);
    });

    it('renders the four curves on the default canvas', () => {
        const { context, series } = renderChart();
        expect(series().map(({ label, data }) => [label, data.length])).toEqual(
            [
                ['WFIL', 8],
                ['WBTC', 8],
                ['ETH', 8],
                ['USDC', 8],
            ]
        );
        expect(context.__getEvents()).toMatchSnapshot();
    });

    it('hides only the WBTC series and restores it on the next click', () => {
        const { context, series } = renderChart();
        const chip = screen.getByRole('button', { name: 'WBTC' });
        const before = series();
        expect(before.find(curve => curve.label === 'WBTC')?.data).toHaveLength(
            8
        );

        fireEvent.click(chip);
        expect(series()).toEqual(
            before.map(curve =>
                curve.label === 'WBTC' ? { ...curve, data: [] } : curve
            )
        );
        expect(context.__getEvents()).toMatchSnapshot();

        fireEvent.click(chip);
        expect(series()).toEqual(before);
    });
});
