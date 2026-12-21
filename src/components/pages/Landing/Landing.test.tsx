import { OrderSide } from '@secured-finance/sf-client';
import { composeStories } from '@storybook/react';
import { zeroRates } from 'src/hooks/useYieldCurveHistoricalRates/constant';
import { dec22Fixture, maturities } from 'src/stories/mocks/fixtures';
import { initialStore } from 'src/stories/mocks/mockStore';
import { mockUseSF } from 'src/stories/mocks/useSFMock';
import { fireEvent, render, screen, waitFor, within } from 'src/test-utils.js';
import { OrderType } from 'src/types';
import { CurrencySymbol } from 'src/utils';
import timemachine from 'timemachine';
import { WithBanner } from './Landing';
import * as stories from './Landing.stories';

const { Default, AdvancedViewConnected } = composeStories(stories);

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

const mock = mockUseSF();
jest.mock('src/hooks/useSecuredFinance', () => () => mock);
jest.mock('src/hooks/useYieldCurveHistoricalRates', () => ({
    useYieldCurveMarketRatesHistorical: jest.fn(() => ({
        historicalRates: zeroRates,
        loading: false,
    })),
}));

const preloadedState = {
    ...initialStore,
    wallet: { address: '0x1', balance: '0' },
};

const baseLendingMarkets = {
    [CurrencySymbol.aUSDC]: {
        [dec22Fixture.toNumber()]: maturities[dec22Fixture.toNumber()],
    },
} as Record<CurrencySymbol, Record<number, (typeof maturities)[number]>>;

const baseWithBannerProps = {
    ccy: CurrencySymbol.aUSDC,
    maturity: dec22Fixture.toNumber(),
    market: maturities[dec22Fixture.toNumber()],
    lendingMarkets: baseLendingMarkets,
    delistedCurrencySet: new Set<CurrencySymbol>(),
    children: <div>Banner Child Example</div>,
    isItayose: false,
    maximumOpenOrderLimit: undefined,
    preOrderDays: undefined,
};

beforeAll(() => {
    timemachine.reset();
    timemachine.config({
        dateString: '2021-12-01T11:00:00.00Z',
    });
});

describe('Landing Component', () => {
    let apolloWarnSpy: jest.SpyInstance | undefined;

    // Overlapping mocked `transactions` queries make Apollo warn that cache
    // data may be lost. Ignore only that warning so others still fail the test.
    const ignoreApolloCacheWarning = () => {
        // eslint-disable-next-line no-console
        const warn = console.warn;
        apolloWarnSpy = jest
            .spyOn(console, 'warn')
            .mockImplementation((...args: unknown[]) => {
                if (String(args[0]).includes('go.apollo.dev/c/err')) {
                    return;
                }
                warn(...args);
            });
    };

    afterEach(() => {
        apolloWarnSpy?.mockRestore();
        apolloWarnSpy = undefined;
    });

    const changeInputValue = (label: string, value: string) => {
        const input = screen.getByLabelText(label);
        fireEvent.change(input, { target: { value } });
        expect(input).toHaveValue(value);
    };

    const assertInputValue = (label: string, value: string) => {
        const input = screen.getByLabelText(label);
        expect(input).toHaveValue(value);
    };

    it.skip('should change the rate when the user changes the maturity', async () => {
        render(<Default />, {
            apolloMocks: Default.parameters?.apolloClient.mocks,
            preloadedState: {
                ...preloadedState,
                landingOrderForm: {
                    currency: CurrencySymbol.WFIL,
                    maturity: 1669852800,
                    side: OrderSide.BORROW,
                    amount: '500000000',
                    unitPrice: 9500,
                    orderType: OrderType.LIMIT,
                    marketPhase: 'Open',
                },
            },
        });
        expect(
            await within(screen.getByTestId('market-rate')).findByText('3.26%')
        ).toBeInTheDocument();

        fireEvent.click(screen.getByRole('button', { name: 'DEC2022' }));
        fireEvent.click(screen.getByText('MAR2023'));
        expect(screen.getByTestId('market-rate')).toHaveTextContent('2.62%');
    });

    it('should default to limit order type when the user goes to advanced mode', async () => {
        waitFor(() => {
            render(<AdvancedViewConnected />, {
                apolloMocks: Default.parameters?.apolloClient.mocks,
                preloadedState,
            });
        });

        expect(screen.getByRole('radio', { name: 'Limit' })).toBeChecked();
        expect(screen.getByRole('radio', { name: 'Market' })).not.toBeChecked();
    });

    it('should select the market order type when the user clicks on market tab', async () => {
        waitFor(() => {
            render(<AdvancedViewConnected />, {
                apolloMocks: Default.parameters?.apolloClient.mocks,
                preloadedState,
            });
        });

        expect(screen.getByRole('radio', { name: 'Limit' })).toBeChecked();

        fireEvent.click(screen.getByRole('radio', { name: 'Market' }));
        expect(screen.getByRole('radio', { name: 'Market' })).toBeChecked();
    });

    describe('Bond Price field', () => {
        it.skip('should display the best price as bond price when user gets to advanced mode', async () => {
            await waitFor(() => {
                render(<Default />, {
                    apolloMocks: Default.parameters?.apolloClient.mocks,
                    preloadedState,
                });
            });

            await waitFor(() =>
                expect(screen.getByText('DEC2022')).toBeInTheDocument()
            );
            assertInputValue('Amount', '');
            assertInputValue('Bond Price', '96.85');
        });

        it.skip('should reset bond price when user changes maturity', async () => {
            await waitFor(() => {
                render(<Default />, {
                    apolloMocks: Default.parameters?.apolloClient.mocks,
                    preloadedState,
                });
            });

            expect(await screen.findByText('DEC2022')).toBeInTheDocument();

            assertInputValue('Bond Price', '96.85');

            changeInputValue('Amount', '1');
            changeInputValue('Bond Price', '80');

            fireEvent.click(screen.getByRole('button', { name: 'DEC2022' }));
            fireEvent.click(screen.getByText('MAR2023'));
            expect(await screen.findByText('MAR2023')).toBeInTheDocument();

            assertInputValue('Amount', '1');
            assertInputValue('Bond Price', '96.83');
        });

        it.skip('should reset bond price to the best price when user changes currency', async () => {
            await waitFor(() => {
                render(<Default />, {
                    apolloMocks: Default.parameters?.apolloClient.mocks,
                    preloadedState,
                });
            });

            await waitFor(() =>
                expect(
                    screen.getByRole('button', { name: 'DEC2022' })
                ).toBeInTheDocument()
            );

            // ensure wallet is connected
            await waitFor(() => {
                expect(screen.getByLabelText('Bond Price')).toBeInTheDocument();
            });

            assertInputValue('Bond Price', '96.85');

            changeInputValue('Amount', '1');
            changeInputValue('Bond Price', '80');

            fireEvent.click(screen.getByRole('button', { name: 'WFIL' }));
            fireEvent.click(screen.getByRole('menuitem', { name: 'USDC' }));

            assertInputValue('Amount', '1');
            assertInputValue('Bond Price', '96.85');
        }, 8000);
    });

    it('lists open maturities but excludes the announced pre-order market', async () => {
        ignoreApolloCacheWarning();
        render(<Default />, {
            apolloMocks: Default.parameters?.apolloClient.mocks,
            preloadedState,
        });

        const selected = await screen.findByRole(
            'button',
            { name: 'DEC2022' },
            { timeout: 10000 }
        );
        fireEvent.click(selected);

        const menu = within(await screen.findByRole('menu'));
        expect(menu.getByText('MAR2023')).toBeInTheDocument();
        expect(menu.queryByText('DEC2024')).not.toBeInTheDocument();
        expect(
            menu.getAllByRole('menuitem').map(item => item.textContent)
        ).toEqual([
            'DEC2022',
            'MAR2023',
            'JUN2023',
            'SEP2023',
            'DEC2023',
            'MAR2024',
            'JUN2024',
            'SEP2024',
        ]);
    }, 20000);

    it.skip('should change the amount slider when amount input changes and user has balance', async () => {
        await waitFor(() => {
            render(<AdvancedViewConnected />, {
                apolloMocks: Default.parameters?.apolloClient.mocks,
                preloadedState,
            });
        });
        expect(await screen.findByText('DEC2022')).toBeInTheDocument();
        expect(screen.getByRole('slider')).toHaveValue('0');
        fireEvent.click(screen.getByRole('radio', { name: 'Lend' }));
        await waitFor(() =>
            fireEvent.input(screen.getByRole('textbox', { name: 'Size' }), {
                target: { value: '1000' },
            })
        );
        expect(screen.getByRole('slider')).toHaveValue('10');
        await waitFor(() =>
            fireEvent.input(screen.getByRole('textbox', { name: 'Size' }), {
                target: { value: '5000' },
            })
        );
        await waitFor(() =>
            expect(screen.getByRole('slider')).toHaveValue('50')
        );
    });

    it.skip('should not change the amount slider when amount input changes and user do not have balance', async () => {
        await waitFor(() => {
            render(<AdvancedViewConnected />, {
                apolloMocks: Default.parameters?.apolloClient.mocks,
                preloadedState,
            });
        });
        expect(await screen.findByText('DEC2022')).toBeInTheDocument();
        expect(screen.getByRole('slider')).toHaveValue('0');
        waitFor(() => {
            fireEvent.change(screen.getByRole('textbox', { name: 'Size' }), {
                target: { value: '100' },
            });
        });

        expect(screen.getByRole('slider')).toHaveValue('0');
    });

    it.skip('should show delisting disclaimer if a currency is being delisted', async () => {
        await waitFor(() => {
            render(<Default />, {
                apolloMocks: Default.parameters?.apolloClient.mocks,
                preloadedState,
            });
        });

        await waitFor(() => {
            expect(
                screen.getByText(
                    'Please note that USDC will be delisted on Secured Finance.'
                )
            ).toBeInTheDocument();
        });
    });

    it.skip('should not show delisting disclaimer if no currency is being delisted', async () => {
        // This test fails sometimes only when all test suites are run.
        jest.spyOn(mock, 'currencyExists').mockResolvedValue(true);
        await waitFor(() => {
            render(<Default />, {
                apolloMocks: Default.parameters?.apolloClient.mocks,
                preloadedState,
            });
        });

        await waitFor(() => {
            expect(
                screen.queryByText(
                    'Please note that USDC will be delisted on Secured Finance.'
                )
            ).not.toBeInTheDocument();
        });
    });

    it('announces the WFIL pre-order market and its UTC cutoff', async () => {
        ignoreApolloCacheWarning();
        render(<Default />, {
            apolloMocks: Default.parameters?.apolloClient.mocks,
            preloadedState,
        });

        const banner = await screen.findByText(
            'Market WFIL-DEC2024 is open for pre-orders now until May 31, 2023 23:00 (UTC)',
            {},
            { timeout: 10000 }
        );
        expect(banner).toBeInTheDocument();
        expect(within(banner).getByText('Place Order Now')).toBeInTheDocument();
    }, 20000);

    it('should render the welcome message alert', () => {
        render(<Default />, {
            apolloMocks: Default.parameters?.apolloClient.mocks,
            preloadedState,
        });

        expect(
            screen.getByText('Welcome! Please deposit funds to enable trading.')
        ).toBeInTheDocument();
    });

    it('shows warning when maximumOpenOrderLimit is true', () => {
        render(
            <WithBanner {...baseWithBannerProps} maximumOpenOrderLimit={true} />
        );
        expect(
            screen.getByText(
                /you currently have the maximum number of 20 orders/i
            )
        ).toBeInTheDocument();
    });

    it('shows info when isItayose and preOrderDays are set', () => {
        render(
            <WithBanner
                {...baseWithBannerProps}
                isItayose={true}
                preOrderDays={5}
            />
        );
        expect(
            screen.getByText(
                /secure your market position by placing limit orders up to 5 days before trading begins/i
            )
        ).toBeInTheDocument();
        expect(screen.getByText(/Secured Finance Docs/)).toBeInTheDocument();
    });

    it('shows info when market is open for pre-orders and not itayose', () => {
        render(<WithBanner {...baseWithBannerProps} isItayose={false} />);
        expect(
            screen.getByText(/Market aUSDC-.*is open for pre-orders now until/i)
        ).toBeInTheDocument();
        expect(screen.getByText(/Place Order Now/)).toBeInTheDocument();
    });

    describe('Auto-roll banner', () => {
        const AUTO_ROLL_TEXT =
            /When this order book reaches maturity, any open positions will/i;

        it('shows banner when within 7 days', () => {
            const maturity = Math.floor(Date.now() / 1000) + 5 * 24 * 60 * 60;
            const lendingMarkets: Partial<
                Record<
                    CurrencySymbol,
                    Record<number, (typeof maturities)[number]>
                >
            > = {
                [CurrencySymbol.aUSDC]: {
                    [maturity]: {
                        ...maturities[dec22Fixture.toNumber()],
                        maturity,
                    },
                },
            };

            render(
                <WithBanner
                    {...baseWithBannerProps}
                    maturity={maturity}
                    market={undefined}
                    lendingMarkets={
                        lendingMarkets as Record<
                            CurrencySymbol,
                            Record<number, (typeof maturities)[number]>
                        >
                    }
                />
            );

            expect(screen.getByText(AUTO_ROLL_TEXT)).toBeInTheDocument();
        });

        it('does not show when more than 7 days away', () => {
            const maturity = Math.floor(Date.now() / 1000) + 10 * 24 * 60 * 60;
            const lendingMarkets: Partial<
                Record<
                    CurrencySymbol,
                    Record<number, (typeof maturities)[number]>
                >
            > = {
                [CurrencySymbol.aUSDC]: {
                    [maturity]: {
                        ...maturities[dec22Fixture.toNumber()],
                        maturity,
                    },
                },
            };

            render(
                <WithBanner
                    {...baseWithBannerProps}
                    maturity={maturity}
                    market={undefined}
                    lendingMarkets={
                        lendingMarkets as Record<
                            CurrencySymbol,
                            Record<number, (typeof maturities)[number]>
                        >
                    }
                />
            );

            expect(screen.queryByText(AUTO_ROLL_TEXT)).not.toBeInTheDocument();
        });

        it('shows for all currencies', () => {
            const maturity = Math.floor(Date.now() / 1000) + 5 * 24 * 60 * 60;
            const lendingMarkets: Partial<
                Record<
                    CurrencySymbol,
                    Record<number, (typeof maturities)[number]>
                >
            > = {
                [CurrencySymbol.ETH]: {
                    [maturity]: {
                        ...maturities[dec22Fixture.toNumber()],
                        maturity,
                    },
                },
            };

            render(
                <WithBanner
                    {...baseWithBannerProps}
                    ccy={CurrencySymbol.ETH}
                    maturity={maturity}
                    market={undefined}
                    lendingMarkets={
                        lendingMarkets as Record<
                            CurrencySymbol,
                            Record<number, (typeof maturities)[number]>
                        >
                    }
                />
            );

            expect(screen.getByText(AUTO_ROLL_TEXT)).toBeInTheDocument();
        });
    });
});
