import { renderHook } from 'src/test-utils';
import { getSubgraphUrl } from 'src/utils/env';
import { useIsSubgraphSupported } from './useIsSubgraphSupported';

jest.mock('@secured-finance/sf-graph-client', () => ({
    ...jest.requireActual('@secured-finance/sf-graph-client'),
    isGraphSupportedNetwork: (network: string) =>
        ['mainnet', 'sepolia'].includes(network),
}));

jest.mock('src/utils/env', () => ({
    ...jest.requireActual('src/utils/env'),
    getSubgraphUrl: jest.fn(),
}));

describe('useIsSubgraphSupported', () => {
    beforeEach(() => {
        (getSubgraphUrl as jest.Mock).mockReturnValue(undefined);
    });

    it('should return true if the network supports subgraphs', () => {
        const { result } = renderHook(() => useIsSubgraphSupported(11155111));
        expect(result.current).toBe(true);
    });

    it('should return false if the network does not support subgraphs', () => {
        const { result } = renderHook(() => useIsSubgraphSupported(314159));
        expect(result.current).toBe(false);
    });

    it('should return true if a custom subgraph url is set for the chain', () => {
        (getSubgraphUrl as jest.Mock).mockReturnValue('https://subgraph.test');
        const { result } = renderHook(() => useIsSubgraphSupported(314));
        expect(result.current).toBe(true);
    });

    it('should return false for an unknown chain id', () => {
        const { result } = renderHook(() => useIsSubgraphSupported(999999));
        expect(result.current).toBe(false);
    });

    it('should return false if the chain id is undefined', () => {
        const { result } = renderHook(() => useIsSubgraphSupported(undefined));
        expect(result.current).toBe(false);
    });
});
