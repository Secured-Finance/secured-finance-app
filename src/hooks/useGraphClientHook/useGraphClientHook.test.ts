import { useQuery } from '@secured-finance/sf-graph-client';
import queries from '@secured-finance/sf-graph-client/dist/graphclients';
import { updateChainId, updateLatestBlock } from 'src/store/blockchain';
import { initialStore } from 'src/stories/mocks/mockStore';
import { act, renderHook } from 'src/test-utils';
import { useGraphClientHook } from './useGraphClientHook';

jest.mock('@secured-finance/sf-graph-client', () => ({
    ...jest.requireActual('@secured-finance/sf-graph-client'),
    // Pin which networks have a subgraph so the tests don't depend on the SDK.
    isGraphSupportedNetwork: (network: string) =>
        ['mainnet', 'sepolia'].includes(network),
    useQuery: jest.fn(() => ({
        refetch: jest.fn(),
        networkStatus: 7,
        loading: false,
    })),
}));

const mockUseQuery = useQuery as jest.Mock;

const MAINNET = 1; // has a subgraph
const SEPOLIA = 11155111; // has a subgraph
const FILECOIN_CALIBRATION = 314159; // no subgraph

const storeWithChain = (chainId: number) => ({
    preloadedState: {
        ...initialStore,
        blockchain: { ...initialStore.blockchain, chainId },
    },
});

const lastSkip = () => mockUseQuery.mock.calls.at(-1)?.[1].skip;

const completeLastQuery = (data: unknown) =>
    act(() => {
        mockUseQuery.mock.calls.at(-1)?.[1].onCompleted(data);
    });

describe('useGraphClientHook', () => {
    const defaultImplementation = mockUseQuery.getMockImplementation();
    const refetch = jest.fn();

    beforeEach(() => {
        mockUseQuery.mockClear();
        refetch.mockClear();
    });

    afterEach(() => {
        mockUseQuery.mockImplementation(defaultImplementation);
    });

    const useQueryWithSharedRefetch = () =>
        mockUseQuery.mockImplementation(() => ({
            refetch,
            networkStatus: 7,
            loading: false,
        }));

    const renderRealTimeHook = (initialSkip: boolean) => {
        let skip = initialSkip;
        const rendered = renderHook(
            () =>
                useGraphClientHook(
                    {},
                    queries.DailyVolumesDocument,
                    'dailyVolumes',
                    skip,
                    true
                ),
            storeWithChain(SEPOLIA)
        );
        const setSkip = (value: boolean) => {
            skip = value;
            rendered.rerender();
        };
        return { ...rendered, setSkip };
    };

    it('should run the query on a chain with a subgraph', () => {
        renderHook(
            () => useGraphClientHook({}, queries.DailyVolumesDocument),
            storeWithChain(SEPOLIA)
        );
        expect(lastSkip()).toBe(false);
    });

    it('should skip the query on a chain without a subgraph', () => {
        const { result } = renderHook(
            () => useGraphClientHook({}, queries.DailyVolumesDocument),
            storeWithChain(FILECOIN_CALIBRATION)
        );
        expect(result.current.loading).toBe(false);
        expect(result.current.data).toBeUndefined();
        expect(lastSkip()).toBe(true);
    });

    it('returns a stable idle result while skipped', () => {
        useQueryWithSharedRefetch();
        const { result, setSkip } = renderRealTimeHook(false);
        completeLastQuery({ dailyVolumes: [{ id: 'previous-chain' }] });
        expect(result.current.data).toEqual([{ id: 'previous-chain' }]);

        setSkip(true);
        const idle = result.current;
        expect(idle.loading).toBe(false);
        expect(idle.data).toBeUndefined();
        expect(idle.refetch).toBeUndefined();

        setSkip(true);
        expect(result.current).toBe(idle);
    });

    it('refetches on new blocks only while the query is active', () => {
        useQueryWithSharedRefetch();
        const { store, setSkip } = renderRealTimeHook(false);

        refetch.mockClear();
        act(() => {
            store.dispatch(updateLatestBlock(1));
        });
        expect(refetch).toHaveBeenCalledTimes(1);

        setSkip(true);
        refetch.mockClear();
        act(() => {
            store.dispatch(updateLatestBlock(2));
        });
        expect(refetch).not.toHaveBeenCalled();
    });

    it('does not resurface pre-skip data when the query resumes', () => {
        useQueryWithSharedRefetch();
        const { result, setSkip } = renderRealTimeHook(false);
        completeLastQuery({ dailyVolumes: [{ id: 'previous-chain' }] });

        setSkip(true);
        setSkip(false);
        expect(result.current.data).toBeUndefined();
        expect(result.current.loading).toBe(true);

        completeLastQuery({ dailyVolumes: [{ id: 'fresh' }] });
        expect(result.current.data).toEqual([{ id: 'fresh' }]);
    });

    it('never returns the previous chain data after switching between supported chains', () => {
        useQueryWithSharedRefetch();
        const sepoliaData = { dailyVolumes: [{ id: 'sepolia' }] };
        const mainnetData = { dailyVolumes: [{ id: 'mainnet' }] };
        const renders: Array<{ data: unknown }> = [];
        const { result, store } = renderHook(() => {
            const value = useGraphClientHook({}, queries.DailyVolumesDocument);
            renders.push(value);
            return value;
        }, storeWithChain(SEPOLIA));
        completeLastQuery(sepoliaData);
        expect(result.current.data).toEqual(sepoliaData);

        const rendersBeforeSwitch = renders.length;
        act(() => {
            store.dispatch(updateChainId(MAINNET));
        });

        expect(lastSkip()).toBe(false);
        expect(result.current.data).toBeUndefined();
        expect(result.current.loading).toBe(true);
        // Not even a single render after the switch shows Sepolia data.
        expect(
            renders.slice(rendersBeforeSwitch).map(r => r.data)
        ).not.toContainEqual(sepoliaData);

        completeLastQuery(mainnetData);
        expect(result.current.data).toEqual(mainnetData);
    });

    it('does not show the old result when switching back to a chain before it reloads', () => {
        useQueryWithSharedRefetch();
        const sepoliaData = { dailyVolumes: [{ id: 'sepolia' }] };
        const { result, store } = renderHook(
            () => useGraphClientHook({}, queries.DailyVolumesDocument),
            storeWithChain(SEPOLIA)
        );
        completeLastQuery(sepoliaData);
        expect(result.current.data).toEqual(sepoliaData);

        act(() => {
            store.dispatch(updateChainId(MAINNET));
        });
        act(() => {
            store.dispatch(updateChainId(SEPOLIA));
        });
        expect(result.current.data).toBeUndefined();
        expect(result.current.loading).toBe(true);

        const freshData = { dailyVolumes: [{ id: 'fresh-sepolia' }] };
        completeLastQuery(freshData);
        expect(result.current.data).toEqual(freshData);
    });

    it('ignores a late response for a chain that is no longer selected', () => {
        useQueryWithSharedRefetch();
        const mainnetData = { dailyVolumes: [{ id: 'mainnet' }] };
        const { result, store } = renderHook(
            () => useGraphClientHook({}, queries.DailyVolumesDocument),
            storeWithChain(SEPOLIA)
        );
        const lateSepoliaCompletion =
            mockUseQuery.mock.calls.at(-1)?.[1].onCompleted;

        act(() => {
            store.dispatch(updateChainId(MAINNET));
        });
        completeLastQuery(mainnetData);
        expect(result.current.data).toEqual(mainnetData);

        act(() => {
            lateSepoliaCompletion({ dailyVolumes: [{ id: 'late-sepolia' }] });
        });
        expect(result.current.data).toEqual(mainnetData);
        expect(result.current.loading).toBe(false);
    });

    it('ignores a late response from before leaving and returning to a chain', () => {
        useQueryWithSharedRefetch();
        const freshData = { dailyVolumes: [{ id: 'fresh-sepolia' }] };
        const { result, store } = renderHook(
            () => useGraphClientHook({}, queries.DailyVolumesDocument),
            storeWithChain(SEPOLIA)
        );
        const originalSepolia = mockUseQuery.mock.calls.at(-1)?.[1];

        act(() => {
            store.dispatch(updateChainId(MAINNET));
        });
        act(() => {
            store.dispatch(updateChainId(SEPOLIA));
        });
        completeLastQuery(freshData);
        expect(result.current.data).toEqual(freshData);

        act(() => {
            originalSepolia.onCompleted({
                dailyVolumes: [{ id: 'old-sepolia' }],
            });
        });
        expect(result.current.data).toEqual(freshData);
        expect(result.current.error).toBeUndefined();

        act(() => {
            originalSepolia.onError(new Error('old sepolia failed'));
        });
        expect(result.current.data).toEqual(freshData);
        expect(result.current.error).toBeUndefined();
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
