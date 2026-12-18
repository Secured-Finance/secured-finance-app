import { OrderSide } from '@secured-finance/sf-client';
import { composeStories } from '@storybook/react';
import { zeroRates } from 'src/hooks/useYieldCurveHistoricalRates/constant';
import { dec22Fixture, dec24Fixture } from 'src/stories/mocks/fixtures';
import { initialStore } from 'src/stories/mocks/mockStore';
import { mockTransaction24HQuery } from 'src/stories/mocks/queries';
import { mockUseSF } from 'src/stories/mocks/useSFMock';
import { fireEvent, render, screen, waitFor } from 'src/test-utils.js';
import { CurrencySymbol } from 'src/utils';
import timemachine from 'timemachine';
import * as stories from './Itayose.stories';

const { Default } = composeStories(stories);

jest.mock('next/router', () => ({
    useRouter: jest.fn(() => ({
        pathname: '/',
        push: jest.fn(),
        query: { market: 'WBTC-DEC2024' },
    })),
}));

jest.mock(
    'next/link',
    () =>
        ({ children }: { children: React.ReactNode }) =>
            children
);

jest.mock('src/hooks/useYieldCurveHistoricalRates', () => ({
    useYieldCurveMarketRatesHistorical: jest.fn(() => ({
        historicalRates: zeroRates,
        loading: false,
    })),
}));

const preloadedState = {
    landingOrderForm: {
        currency: CurrencySymbol.WBTC,
        maturity: dec22Fixture,
        side: OrderSide.BORROW,
        amount: '0',
        unitPrice: 0,
    },
};

const mockSecuredFinance = mockUseSF();
jest.mock('src/hooks/useSecuredFinance', () => () => mockSecuredFinance);

describe('Itayose Component', () => {
    it('should render a Itayose', async () => {
        await waitFor(() =>
            render(<Default />, {
                apolloMocks: Default.parameters?.apolloClient.mocks,
            })
        );
    });

    it.skip('should convert the amount to changed currency when the user change the currency', async () => {
        const { store } = await waitFor(() =>
            render(<Default />, {
                preloadedState,
                apolloMocks: Default.parameters?.apolloClient.mocks,
            })
        );
        expect(store.getState().landingOrderForm.amount).toEqual('0');
        const ele = await screen.findByRole('textbox', { name: 'Size' });
        await waitFor(() => {
            fireEvent.change(ele, {
                target: { value: '1' },
            });
        });
        expect(store.getState().landingOrderForm.amount).toEqual('1');

        fireEvent.click(screen.getByRole('button', { name: 'WBTC-DEC2024' }));
        fireEvent.click(screen.getByRole('row', { name: 'WFIL-DEC2024' }));

        await waitFor(() => {
            expect(store.getState().landingOrderForm.amount).toEqual('1');
            expect(screen.getByRole('textbox', { name: 'Size' })).toHaveValue(
                '1'
            );
        });
    }, 8000);

    it('should only show the pre-order orders of the user when they are connected', async () => {
        render(<Default />, {
            apolloMocks: Default.parameters?.apolloClient.mocks,
        });
        fireEvent.click(screen.getByRole('tab', { name: 'Open Orders' }));

        const openOrders = await screen.findAllByRole('row');
        expect(openOrders).toHaveLength(1);
    });

    describe('Dynamic orderbook depth', () => {
        let previousDate: string;

        beforeAll(() => {
            // WBTC-DEC2024 accepts pre-orders from May 25 to June 1 in the fixture.
            previousDate = new Date().toISOString();
            timemachine.reset();
            timemachine.config({ dateString: '2023-05-29T12:00:00.000Z' });
        });

        afterAll(() => {
            timemachine.reset();
            timemachine.config({ dateString: previousDate });
        });

        const clearDepthCalls = () => {
            mockSecuredFinance.getBorrowOrderBook.mockClear();
            mockSecuredFinance.getLendOrderBook.mockClear();
        };

        const expectDepth = async (depth: number) => {
            await waitFor(() => {
                for (const fetchOrders of [
                    mockSecuredFinance.getBorrowOrderBook,
                    mockSecuredFinance.getLendOrderBook,
                ]) {
                    expect(fetchOrders).toHaveBeenLastCalledWith(
                        expect.objectContaining({ symbol: 'WBTC' }),
                        dec24Fixture.toNumber(),
                        expect.anything(),
                        depth
                    );
                }
            });
        };

        const renderBook = async () => {
            clearDepthCalls();
            // Anchor the story's rolling history query to the same pre-order clock.
            const { request, result } = mockTransaction24HQuery[0];
            const to = Math.round(Date.now() / 1000);
            const history = {
                data: {
                    transactions: result.data.transactions.map(tx => ({
                        ...tx,
                        createdAt: tx.createdAt + (to - request.variables.to),
                        maturity: tx.maturity + (to - request.variables.to),
                    })),
                },
            };
            render(<Default />, {
                apolloMocks: [
                    ...Default.parameters?.apolloClient.mocks,
                    {
                        request: {
                            query: request.query,
                            variables: {
                                ...request.variables,
                                from: to - 86400,
                                to,
                            },
                        },
                        result: history,
                        newData: () => history,
                    },
                ],
                preloadedState: {
                    ...initialStore,
                    landingOrderForm: {
                        ...initialStore.landingOrderForm,
                        currency: CurrencySymbol.WBTC,
                        maturity: dec24Fixture.toNumber(),
                    },
                },
            });
            expect(
                await screen.findByRole('button', { name: 'WBTC-DEC2024' })
            ).toBeInTheDocument();
            await expectDepth(15);
            expect(await screen.findAllByTestId('buyOrders-row')).toHaveLength(
                6
            );
            expect(screen.getAllByTestId('sellOrders-row')).toHaveLength(6);
            // Exclude transient requests on mount from the post-click assertions.
            clearDepthCalls();
        };

        it('doubles depth and shows only lend rows after selecting one side', async () => {
            await renderBook();
            fireEvent.click(
                screen.getByRole('button', { name: 'Show Only Lend Orders' })
            );
            await expectDepth(30);
            await waitFor(() =>
                expect(screen.getAllByTestId('sellOrders-row')).toHaveLength(12)
            );
            expect(screen.queryAllByTestId('buyOrders-row')).toHaveLength(0);
        });

        it('requests greater depth for the selected aggregation', async () => {
            await renderBook();
            fireEvent.click(screen.getByRole('button', { name: '0.01' }));
            fireEvent.click(await screen.findByRole('menuitem', { name: '1' }));
            await expectDepth(1500);
            expect(
                await screen.findByRole('button', { name: '1' })
            ).toBeInTheDocument();
        }, 8000);
    });
});
