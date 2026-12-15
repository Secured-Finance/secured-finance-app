import { crossHairPlugin } from './constants';

const makeChart = ({
    x = 100,
    y = 50,
    top = 10,
    bottom = 200,
}: Partial<Record<'x' | 'y' | 'top' | 'bottom', number>> = {}) => {
    const ctx = {
        save: jest.fn(),
        beginPath: jest.fn(),
        moveTo: jest.fn(),
        lineTo: jest.fn(),
        createLinearGradient: jest.fn(() => ({ addColorStop: jest.fn() })),
        fillRect: jest.fn(),
        setLineDash: jest.fn(),
        stroke: jest.fn(),
        restore: jest.fn(),
    };
    return {
        ctx,
        chart: {
            ctx,
            scales: { y: { top, bottom } },
            tooltip: { _active: [{ element: { x, y } }] },
        },
    };
};

describe('crossHairPlugin', () => {
    it('draws the crosshair when coordinates are finite', () => {
        const { chart, ctx } = makeChart();
        crossHairPlugin.beforeDraw(chart);
        expect(ctx.createLinearGradient).toHaveBeenCalledWith(
            100,
            200,
            100,
            10
        );
        expect(ctx.stroke).toHaveBeenCalled();
    });

    it.each([
        ['x', { x: NaN }],
        ['y', { y: NaN }],
        ['top', { top: NaN }],
        ['bottom', { bottom: Infinity }],
    ])('skips drawing when %s is not finite', (_, coords) => {
        const { chart, ctx } = makeChart(coords);
        expect(() => crossHairPlugin.beforeDraw(chart)).not.toThrow();
        expect(ctx.createLinearGradient).not.toHaveBeenCalled();
        expect(ctx.save).not.toHaveBeenCalled();
    });
});
