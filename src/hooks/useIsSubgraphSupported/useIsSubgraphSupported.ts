import { isGraphSupportedNetwork } from '@secured-finance/sf-graph-client';
import { useMemo } from 'react';
import { Networks } from 'src/store/blockchain';
import { getSubgraphUrl } from 'src/utils';

export const useIsSubgraphSupported = (currentChainId?: number): boolean => {
    return useMemo(() => {
        if (!currentChainId) return false;
        if (getSubgraphUrl(currentChainId)) return true;

        const network = Networks[currentChainId];
        return !!network && isGraphSupportedNetwork(network);
    }, [currentChainId]);
};
