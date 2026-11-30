import { useQuery } from '@secured-finance/sf-graph-client';
import queries from '@secured-finance/sf-graph-client/dist/graphclients';
import { initialStore } from 'src/stories/mocks/mockStore';
import { renderHook } from 'src/test-utils';
import { useGraphClientHook } from './useGraphClientHook';

jest.mock('@secured-finance/sf-graph-client', () => ({
    ...jest.requireActual('@secured-finance/sf-graph-client'),
    useQuery: jest.fn(() => ({
        refetch: jest.fn(),
        networkStatus: 7,
        loading: false,
    })),
}));

const mockUseQuery = useQuery as jest.Mock;

const SEPOLIA = 11155111; // has a subgraph
const FILECOIN_CALIBRATION = 314159; // no subgraph

const storeWithChain = (chainId: number) => ({
    preloadedState: {
        ...initialStore,
        blockchain: { ...initialStore.blockchain, chainId },
    },
});

const lastSkip = () => mockUseQuery.mock.calls.at(-1)?.[1].skip;

describe('useGraphClientHook', () => {
    beforeEach(() => {
        mockUseQuery.mockClear();
    });

    it('should run the query on a chain with a subgraph', () => {
        renderHook(
            () => useGraphClientHook({}, queries.DailyVolumesDocument),
            storeWithChain(SEPOLIA)
        );
        expect(lastSkip()).toBe(false);
    });

    it('should skip the query on a chain without a subgraph', () => {
        renderHook(
            () => useGraphClientHook({}, queries.DailyVolumesDocument),
            storeWithChain(FILECOIN_CALIBRATION)
        );
        expect(lastSkip()).toBe(true);
    });

    it('should skip the query on an unknown chain', () => {
        renderHook(
            () => useGraphClientHook({}, queries.DailyVolumesDocument),
            storeWithChain(999999)
        );
        expect(lastSkip()).toBe(true);
    });

    it('should still honour the caller skip flag on a chain with a subgraph', () => {
        renderHook(
            () =>
                useGraphClientHook(
                    {},
                    queries.DailyVolumesDocument,
                    'dailyVolumes',
                    true
                ),
            storeWithChain(SEPOLIA)
        );
        expect(lastSkip()).toBe(true);
    });
});
