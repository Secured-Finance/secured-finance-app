import { GraphApolloClient, useQuery } from '@secured-finance/sf-graph-client';
import { useEffect, useRef, useState } from 'react';
import { useSelector } from 'react-redux';
import { useIsSubgraphSupported } from 'src/hooks/useIsSubgraphSupported';
import { RootState } from 'src/store/types';

type QueryResult<T> = {
    data: T | undefined;
    error: unknown;
    refetch?: unknown;
    networkStatus?: unknown;
    loading: boolean;
};

type QueryResultType<T, K extends keyof T> = Omit<
    QueryResult<T>,
    'data' | 'error'
> & {
    data: T[K] | undefined;
    error: QueryResult<T>['error'] | undefined;
};

const INITIAL_RESULT = {
    data: undefined,
    error: undefined,
    refetch: undefined,
    networkStatus: undefined,
    loading: true,
} as const;

// Stable reference so consumers memoizing on the result don't recompute
// on every render while the query is skipped.
const IDLE_RESULT = { ...INITIAL_RESULT, loading: false } as const;

export function useGraphClientHook<T, TVariables>(
    variables: TVariables,
    queryDocument: Parameters<typeof useQuery<T>>[0]
): QueryResult<T>;

export function useGraphClientHook<T, TVariables, K extends keyof T>(
    variables: TVariables,
    queryDocument: Parameters<typeof useQuery<T>>[0],
    entity: K,
    skip?: boolean,
    realTime?: boolean
): QueryResultType<T, K>;

export function useGraphClientHook<T, TVariables, K extends keyof T>(
    variables: TVariables,
    queryDocument: Parameters<typeof useQuery<T>>[0],
    entity?: K,
    skip = false,
    realTime = false,
    client?: GraphApolloClient
) {
    const block = useSelector(
        (state: RootState) => state.blockchain.latestBlock
    );
    const chainId = useSelector((state: RootState) => state.blockchain.chainId);
    const isSubgraphSupported = useIsSubgraphSupported(chainId);

    // The result is stored with the chain it was fetched for, so a result
    // from a previous chain is never returned after a network switch.
    const [stored, setStored] = useState<{
        chainId: number | undefined;
        result: Omit<QueryResult<T>, 'data' | 'error'> & {
            data: QueryResultType<T, K>['data'] | QueryResult<T>['data'];
            error: QueryResult<T>['error'] | QueryResult<T>['data'];
        };
    }>({ chainId: undefined, result: INITIAL_RESULT });

    const shouldSkip = skip || !isSubgraphSupported;

    // Each chain switch or skip toggle starts a new request epoch, so a late
    // response from an earlier epoch is dropped even if it is for the chain
    // we are on again (e.g. Sepolia -> Mainnet -> Sepolia).
    const epochRef = useRef({ chainId, shouldSkip, epoch: 0 });
    if (
        epochRef.current.chainId !== chainId ||
        epochRef.current.shouldSkip !== shouldSkip
    ) {
        epochRef.current = {
            chainId,
            shouldSkip,
            epoch: epochRef.current.epoch + 1,
        };
    }
    const requestEpoch = epochRef.current.epoch;

    const { refetch, networkStatus, loading } = useQuery<T, TVariables>(
        queryDocument,
        {
            client: client,
            variables: {
                ...variables,
                awaitRefetchQueries: true,
            },
            fetchPolicy: 'network-only',
            notifyOnNetworkStatusChange: true,
            pollInterval: undefined,
            skip: shouldSkip,
            onCompleted: data => {
                if (epochRef.current.epoch !== requestEpoch) return;
                setStored({
                    chainId,
                    result: {
                        data: entity ? data?.[entity] : data,
                        error: undefined,
                        refetch,
                        networkStatus,
                        loading,
                    },
                });
            },
            onError: error => {
                if (epochRef.current.epoch !== requestEpoch) return;
                setStored({
                    chainId,
                    result: {
                        data: undefined,
                        error,
                        refetch,
                        networkStatus,
                        loading,
                    },
                });
                console.error(error);
            },
        }
    );

    useEffect(() => {
        if (realTime && !shouldSkip) {
            refetch?.();
        }
    }, [block, refetch, realTime, shouldSkip]);

    // Drop any result fetched before the skip so it isn't shown again once
    // the query resumes on the same chain (e.g. a caller toggling `skip`).
    useEffect(() => {
        if (shouldSkip) {
            setStored(prev =>
                prev.result === INITIAL_RESULT
                    ? prev
                    : { chainId: undefined, result: INITIAL_RESULT }
            );
        }
    }, [shouldSkip]);

    // Drop the result of a chain we left, so switching back to it doesn't
    // show the old row before the fresh response arrives.
    useEffect(() => {
        setStored(prev =>
            prev.chainId === chainId || prev.result === INITIAL_RESULT
                ? prev
                : { chainId: undefined, result: INITIAL_RESULT }
        );
    }, [chainId]);

    if (shouldSkip) {
        return IDLE_RESULT;
    }

    if (stored.chainId !== chainId) {
        return INITIAL_RESULT;
    }

    return stored.result;
}
