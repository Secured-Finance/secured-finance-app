import { composeStories } from '@storybook/react';
import { render } from '@testing-library/react';
import { Chart } from 'chart.js';
import * as stories from './LineChart.stories';

const { Default } = composeStories(stories);

describe('LineChart Component', () => {
    it('should render a LineChart', () => {
        const { container } = render(<Default />);
        const canvas = container.querySelector('canvas');
        const context = canvas?.getContext('2d');
        if (!canvas || !context) throw new Error('Missing line chart canvas');

        const chart = Chart.getChart(canvas);
        if (!chart) throw new Error('Missing Chart.js instance');

        expect(context.__getEvents()).toMatchSnapshot();
        expect(chart.data.labels).toEqual([
            'DEC22',
            'MAR23',
            'JUN23',
            'SEP23',
            'DEC23',
            'MAR24',
            'JUN24',
            'SEP24',
        ]);
        expect(chart.data.datasets).toMatchObject([
            {
                label: 'Borrow',
                data: [50, 34, 27.37, 22.29, 18, 14.22, 10.81, 8.2],
            },
        ]);

        // jsdom provides no layout. Draw one frame at the story's dimensions.
        chart.stop();
        chart.options.animation = false;
        context.__clearEvents();
        chart.resize(500, 350);

        const events = context.__getEvents();
        expect(
            events.filter(event => event.type === 'bezierCurveTo')
        ).toHaveLength(7);
        expect(
            events.filter(event => event.type === 'createLinearGradient')
        ).toHaveLength(8);
        expect(events.filter(event => event.type === 'fillText')).toMatchObject(
            [{ props: { text: '50%' } }]
        );
    });
});
