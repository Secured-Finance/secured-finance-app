import * as analytics from '@amplitude/analytics-browser';
import { composeStories } from '@storybook/react';
import userEvent from '@testing-library/user-event';
import { setMaturity } from 'src/store/landingOrderForm';
import {
    dec22Fixture,
    mar23Fixture,
    maturitiesMockFromContract,
    tradesUSDC,
    usdcBytes32,
} from 'src/stories/mocks/fixtures';
import { initialStore } from 'src/stories/mocks/mockStore';
import { mockUseSF } from 'src/stories/mocks/useSFMock';
import {
    act,
    fireEvent,
    render,
    screen,
    waitFor,
    within,
} from 'src/test-utils.js';
import { ButtonEvents, ButtonProperties, CurrencySymbol } from 'src/utils';

import * as stories from './AdvancedLending.stories';

const { Default, ConnectedToWallet, Delisted, OpenOrdersConnectedToWallet } =
    composeStories(stories);

const mockSecuredFinance = mockUseSF();
jest.mock('src/hooks/useSecuredFinance', () => () => mockSecuredFinance);

jest.mock('src/hooks/useGraphClientHook', () => ({
    useGraphClientHook: jest.fn(
        jest.requireActual('src/hooks/useGraphClientHook').useGraphClientHook
    ),
}));

describe('Advanced Lending selected market and orderbook depth', () => {
    beforeEach(() => {
        mockSecuredFinance.getBorrowOrderBook.mockClear();
        mockSecuredFinance.getLendOrderBook.mockClear();
        render(<Default />, {
            apolloMocks: Default.parameters?.apolloClient.mocks,
        });
    });

    it('displays the selected maturity as a date', async () => {
        const btn = await screen.findAllByRole('button', {
            name: 'WFIL-DEC2022',
        });
        expect(btn[0]).toBeInTheDocument();
        expect(
            await screen.findByText('Maturity Dec 1, 2022')
        ).toBeInTheDocument();
    });

    const expectDepth = async (depth: number) => {
        await waitFor(() => {
            for (const fetchOrders of [
                mockSecuredFinance.getBorrowOrderBook,
                mockSecuredFinance.getLendOrderBook,
            ]) {
                expect(fetchOrders).toHaveBeenLastCalledWith(
                    expect.anything(),
                    dec22Fixture.toNumber(),
                    expect.anything(),
                    depth
                );
            }
        });
    };

    it('doubles the requested depth when switching to lend only', async () => {
        await expectDepth(15);
        expect(await screen.findAllByTestId('buyOrders-row')).toHaveLength(6);
        fireEvent.click(
            screen.getByRole('button', { name: 'Show Only Lend Orders' })
        );
        await expectDepth(30);
        await waitFor(() =>
            expect(screen.getAllByTestId('sellOrders-row')).toHaveLength(12)
        );
        expect(screen.queryAllByTestId('buyOrders-row')).toHaveLength(0);
    });

    it('requests 100 times the depth for aggregation 1 instead of 0.01', async () => {
        await expectDepth(15);
        fireEvent.click(await screen.findByRole('button', { name: '0.01' }));
        fireEvent.click(await screen.findByRole('menuitem', { name: '1' }));
        await expectDepth(1500);
        expect(
            await screen.findByRole('button', { name: '1' })
        ).toBeInTheDocument();
    });
});

it('replaces displayed borrow prices when the maturity changes', async () => {
    const fetchBorrowOrders = mockSecuredFinance.getBorrowOrderBook;
    const defaultBorrowOrders = fetchBorrowOrders.getMockImplementation();
    if (!defaultBorrowOrders) {
        throw new Error('getBorrowOrderBook mock implementation is missing');
    }

    fetchBorrowOrders.mockImplementation(async (...args) => {
        const book = await defaultBorrowOrders(...args);
        if (args[1] !== mar23Fixture.toNumber()) {
            return book;
        }

        return {
            ...book,
            unitPrices: book.unitPrices.map(price =>
                price === BigInt(0) ? price : price + BigInt(20)
            ),
        };
    });

    const displayedBorrowPrices = () =>
        screen
            .queryAllByTestId('buyOrders-row')
            .map(row => row.children[0].textContent);

    try {
        const { store } = render(<Default />, {
            apolloMocks: Default.parameters?.apolloClient.mocks,
        });

        await waitFor(() => {
            expect(displayedBorrowPrices()).toContain('96.90');
            expect(displayedBorrowPrices()).not.toContain('97.10');
        });

        expect(store.getState().landingOrderForm.maturity).toBe(
            dec22Fixture.toNumber()
        );
        act(() => {
            store.dispatch(setMaturity(mar23Fixture.toNumber()));
        });

        expect(
            await screen.findByText('Maturity Mar 1, 2023')
        ).toBeInTheDocument();
        await waitFor(() => {
            expect(displayedBorrowPrices()).toContain('97.10');
            expect(displayedBorrowPrices()).not.toContain('96.90');
        });
    } finally {
        fetchBorrowOrders.mockImplementation(defaultBorrowOrders);
    }
});

describe('Advanced Lending top bar', () => {
    const graph = jest.requireMock('src/hooks/useGraphClientHook');
    const { useGraphClientHook: readGraph } = jest.requireActual(
        'src/hooks/useGraphClientHook'
    );
    const details = mockSecuredFinance.getOrderBookDetails;
    const originalDetails = details.getMockImplementation();

    afterEach(() => {
        graph.useGraphClientHook.mockImplementation(readGraph);
        if (originalDetails) details.mockImplementation(originalDetails);
    });

    // Only the last trade is supplied at the graph hook boundary. The 24h
    // history is a separate query and must not supply the last price.
    const renderMarket = async (trades: typeof tradesUSDC) => {
        const latest = jest.fn<
            { data: typeof tradesUSDC; loading: boolean },
            [unknown]
        >(() => ({ data: trades, loading: false }));
        graph.useGraphClientHook.mockImplementation((...args: unknown[]) => {
            const [variables, , entity, skip] = args;
            if (entity === 'lastTransaction') {
                return skip ? { data: undefined } : latest(variables);
            }
            return readGraph(...args);
        });
        render(<Default />, {
            preloadedState: {
                ...initialStore,
                landingOrderForm: {
                    ...initialStore.landingOrderForm,
                    currency: CurrencySymbol.USDC,
                    maturity: dec22Fixture.toNumber(),
                },
            },
            apolloMocks: Default.parameters?.apolloClient.mocks,
        });
        expect(
            await screen.findByText('Maturity Dec 1, 2022')
        ).toBeInTheDocument();
        await waitFor(() =>
            expect(latest).toHaveBeenLastCalledWith(
                expect.objectContaining({
                    currency: usdcBytes32,
                    maturity: dec22Fixture.toNumber(),
                    from: -1,
                })
            )
        );
        // The active trades table also has a Mark Price header.
        const lastPrice = screen.getByRole('region', { name: 'Last Price' });
        const priceGroup = lastPrice.parentElement?.parentElement;
        if (!priceGroup) throw new Error('Missing top bar price group');
        return {
            last: within(lastPrice),
            mark: within(priceGroup).getByText('Mark Price').nextElementSibling,
        };
    };

    it('shows the last execution separately from the market price', async () => {
        const { last, mark } = await renderMarket([tradesUSDC[0]]);
        expect(last.getByText('80.00')).toBeInTheDocument();
        expect(mark).toHaveTextContent(/^98\.01$/);
    });

    it('falls back to the opening mark without inventing a last trade', async () => {
        if (!originalDetails) throw new Error('Missing market fixture');
        details.mockImplementation(async () => {
            const markets = await originalDetails();
            const rows: ReturnType<typeof maturitiesMockFromContract> = markets;
            const selected = rows.find(
                row =>
                    row.ccy === usdcBytes32 &&
                    row.maturity === BigInt(dec22Fixture.toString())
            );
            if (!selected) throw new Error('Missing USDC December fixture');
            selected.marketUnitPrice = BigInt(0);
            return markets;
        });
        const { last, mark } = await renderMarket([]);
        expect(mark).toHaveTextContent(/^97\.10$/);
        expect(last.getByText('--.--')).toBeInTheDocument();
    });
});

describe.skip('Advanced Lending Component', () => {
    it.skip('should convert the amount to new currency and track CURRENCY_CHANGE when the user change the currency', async () => {
        const track = jest.spyOn(analytics, 'track');
        const { store } = await waitFor(() =>
            render(<ConnectedToWallet />, {
                apolloMocks: Default.parameters?.apolloClient.mocks,
            })
        );
        expect(store.getState().landingOrderForm.amount).toEqual('');
        await waitFor(() =>
            fireEvent.input(screen.getByRole('textbox', { name: 'Size' }), {
                target: { value: '1' },
            })
        );
        expect(store.getState().landingOrderForm.amount).toEqual('1');

        fireEvent.click(screen.getByRole('button', { name: 'WFIL-DEC2022' }));
        fireEvent.click(screen.getByRole('row', { name: 'WFIL-SEP2023' }));
        expect(track).toHaveBeenCalledWith(ButtonEvents.CURRENCY_CHANGE, {
            [ButtonProperties.CURRENCY]: 'WFIL',
        });
        await waitFor(() => {
            expect(store.getState().landingOrderForm.amount).toEqual('1');
            expect(screen.getByRole('textbox', { name: 'Size' })).toHaveValue(
                '1'
            );
        });
    }, 8000);

    it.skip('should not reset the amount and emit TERM_CHANGE event when the user change the maturity', async () => {
        const track = jest.spyOn(analytics, 'track');
        const { store } = await waitFor(() =>
            render(<ConnectedToWallet />, {
                apolloMocks: Default.parameters?.apolloClient.mocks,
            })
        );
        expect(store.getState().landingOrderForm.amount).toEqual('');
        await waitFor(() =>
            fireEvent.input(screen.getByRole('textbox', { name: 'Size' }), {
                target: { value: '1' },
            })
        );
        expect(store.getState().landingOrderForm.amount).toEqual('1');
        fireEvent.click(screen.getByRole('button', { name: 'WFIL-DEC2022' }));
        fireEvent.click(screen.getByText('WFIL-MAR2023'));
        expect(track).toHaveBeenCalledWith(ButtonEvents.TERM_CHANGE, {
            [ButtonProperties.TERM]: 'MAR2023',
        });
        await waitFor(() => {
            expect(store.getState().landingOrderForm.amount).toEqual('1');
            expect(screen.getByRole('textbox', { name: 'Size' })).toHaveValue(
                '1'
            );
        });
    });

    it('should only show the orders of the user related to orderbook', async () => {
        await waitFor(() =>
            render(<ConnectedToWallet />, {
                apolloMocks: Default.parameters?.apolloClient.mocks,
            })
        );
        fireEvent.click(screen.getByRole('tab', { name: 'Open Orders' }));
        expect(
            await screen.findAllByTestId('open-order-table-row')
        ).toHaveLength(1);
    });

    it.skip('should display disclaimer if a currency is being delisted', () => {
        render(<Delisted />, {
            apolloMocks: Default.parameters?.apolloClient.mocks,
        });
        expect(screen.getByText('WFIL will be delisted')).toBeInTheDocument();
    });

    it('should show disclaimer and tooltip for maximum open order limit if user has 20 open orders', async () => {
        await waitFor(() =>
            render(<OpenOrdersConnectedToWallet />, {
                apolloMocks: Default.parameters?.apolloClient.mocks,
            })
        );
        expect(
            await screen.findByText(
                'You will not be able to place additional orders as you currently have the maximum number of 20 orders. Please wait for your order to be filled or cancel existing orders before adding more.'
            )
        ).toBeInTheDocument();
        const tooltipTrigger = await screen.findByTestId('Open Orders-tooltip');

        await userEvent.unhover(tooltipTrigger);
        await userEvent.hover(tooltipTrigger);
        const tooltip = await screen.findByText(
            'You have too many open orders. Please ensure that you have fewer than 20 orders to place more orders.'
        );
        expect(tooltip).toBeInTheDocument();
    });
});

describe.skip('Advance Lending with Itayose', () => {
    it('should not display disclaimer if no currency is being delisted', () => {
        render(<Default />, {
            apolloMocks: Default.parameters?.apolloClient.mocks,
        });
        expect(
            screen.queryByText('WFIL will be delisted')
        ).not.toBeInTheDocument();
    });

    it('should not show disclaimer for maximum open order limit if user has less than 20 open orders', async () => {
        await waitFor(() =>
            render(<OpenOrdersConnectedToWallet />, {
                apolloMocks: Default.parameters?.apolloClient.mocks,
            })
        );
        const btn = screen.getAllByRole('button', { name: 'WFIL-DEC2022' });
        fireEvent.click(btn[0]);

        await waitFor(() => {
            expect(
                screen.getByRole('row', { name: 'USDC-DEC2022' })
            ).toBeInTheDocument();
        });

        fireEvent.click(screen.getByRole('row', { name: 'USDC-DEC2022' }));

        await waitFor(() =>
            expect(
                screen.queryByText(
                    'You will not be able to place additional orders as you currently have the maximum number of 20 orders. Please wait for your order to be filled or cancel existing orders before adding more.'
                )
            ).not.toBeInTheDocument()
        );
    }, 8000);
});
