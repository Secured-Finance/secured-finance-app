import { useQuery } from '@apollo/client';
import { renderHook } from '@testing-library/react';
import { HistoricalYieldIntervals } from 'src/types';
import { Rate } from 'src/utils';
import { useIsSubgraphSupported } from '../useIsSubgraphSupported';
import { useLendingMarkets } from '../useLendingMarkets';
import { useYieldCurveMarketRatesHistorical } from './index';

jest.mock('src/utils/entities', () => ({
    Maturity: jest.fn().mockImplementation(value => ({
        toNumber: () => Number(value),
        toString: () => String(value),
        equals: () => false,
        isZero: () => value === 0,
    })),
    LoanValue: {
        fromPrice: jest.fn(price => new Rate(price / 1000)),
    },
}));

jest.mock('react-redux', () => ({
    useSelector: jest.fn().mockImplementation(() => ({ currency: 'ETH' })),
}));

jest.mock('../useLendingMarkets', () => ({
    useLendingMarkets: jest.fn(),
}));

jest.mock('../useIsSubgraphSupported', () => ({
    useIsSubgraphSupported: jest.fn(() => true),
}));

jest.mock('@apollo/client', () => ({
    ...jest.requireActual('@apollo/client'),
    useQuery: jest.fn().mockImplementation(() => ({
        data: {
            tx0_0: [{ executionPrice: 1500 }],
            tx0_1: [{ executionPrice: 1800 }],
            tx0_2: [{ executionPrice: 2800 }],
        },
        loading: false,
    })),
}));

describe('useYieldCurveMarketRatesHistorical', () => {
    beforeEach(() => {
        jest.resetModules();
        jest.clearAllMocks();
    });

    it('should correctly handle maturities past 7 days for maximumRate logic', () => {
        const mockLendingMarkets = {
            data: {
                ETH: [
                    {
                        name: 'Market Expired',
                        maturity: Date.now() - 86400 * 8,
                        isOpened: true,
                        marketUnitPrice: 1000,
                        openingUnitPrice: 1200,
                        utcOpeningDate: Date.now() - 86400,
                    },
                ],
            },
        };

        (useLendingMarkets as jest.Mock).mockImplementation(
            () => mockLendingMarkets
        );

        const { result } = renderHook(() =>
            useYieldCurveMarketRatesHistorical()
        );

        expect(
            result.current.historicalRates[HistoricalYieldIntervals['30M']]
        ).toEqual([]);
    });

    describe('subgraph support', () => {
        const openMarket = {
            data: {
                ETH: [
                    {
                        name: 'Open Market',
                        maturity: 1700000000,
                        isOpened: true,
                        isPreOrderPeriod: false,
                        isItayosePeriod: false,
                    },
                ],
            },
        };

        const lastSkip = () =>
            (useQuery as jest.Mock).mock.calls.at(-1)?.[1].skip;

        beforeEach(() => {
            (useLendingMarkets as jest.Mock).mockImplementation(
                () => openMarket
            );
        });

        it('should query historical rates on a chain with a subgraph', () => {
            (useIsSubgraphSupported as jest.Mock).mockReturnValue(true);
            renderHook(() => useYieldCurveMarketRatesHistorical());
            expect(lastSkip()).toBe(false);
        });

        it('should skip the query on a chain without a subgraph', () => {
            (useIsSubgraphSupported as jest.Mock).mockReturnValue(false);
            renderHook(() => useYieldCurveMarketRatesHistorical());
            expect(lastSkip()).toBe(true);
        });
    });
});
