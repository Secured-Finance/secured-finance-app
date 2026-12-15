import { OrderSide } from '@secured-finance/sf-client';
import { mar23Fixture } from 'src/stories/mocks/fixtures';
import { mockRecentTradesTable } from 'src/stories/mocks/queries';
import { fireEvent, render, screen } from 'src/test-utils.js';
import { CurrencySymbol } from 'src/utils';
import { RecentTradesTable } from './RecentTradesTable';

jest.mock('src/hooks/useSecuredFinance', () => () => ({
    config: { chain: { id: 11155111 } },
}));

const { request, result } = mockRecentTradesTable[0];
const { maturity, to } = request.variables;
const nextMaturity = mar23Fixture.toNumber();
const notice = 'Only the last 100 trades are shown.';

const table = (market: number) => (
    <RecentTradesTable currency={CurrencySymbol.USDC} maturity={market} />
);

describe('Recent Trades market changes', () => {
    afterEach(() => {
        jest.restoreAllMocks();
    });

    it('clears the previous rows and uses a fresh cutoff on each switch', async () => {
        const now = jest.spyOn(Date, 'now').mockReturnValue(to * 1000);
        const emptyMarket = {
            request: {
                ...request,
                variables: {
                    ...request.variables,
                    maturity: nextMaturity,
                    to: to + 60,
                },
            },
            result: { data: { transactionHistory: [], lastTransaction: [] } },
        };
        const returnMarket = {
            request: {
                ...request,
                variables: { ...request.variables, to: to + 120 },
            },
            result,
        };
        const { rerender } = render(table(maturity), {
            apolloMocks: [{ request, result }, emptyMarket, returnMarket],
        });
        expect(await screen.findByText(notice)).toBeInTheDocument();

        const trades = screen.getAllByRole('link');
        now.mockReturnValue((to + 60) * 1000);
        rerender(table(nextMaturity));
        expect(screen.queryByRole('link')).not.toBeInTheDocument();
        expect(screen.queryByText(notice)).not.toBeInTheDocument();
        expect(screen.getByRole('alertdialog')).toBeInTheDocument();
        expect(
            await screen.findByText('No transactions found')
        ).toBeInTheDocument();

        now.mockReturnValue((to + 120) * 1000);
        rerender(table(maturity));
        expect(await screen.findByText(notice)).toBeInTheDocument();
        expect(screen.getAllByRole('link')).toHaveLength(trades.length);
    });

    it('keeps the selected side when switching maturities', async () => {
        const now = jest.spyOn(Date, 'now').mockReturnValue(to * 1000);
        const lendOnly = (market: number) => ({
            request: {
                ...request,
                variables: {
                    ...request.variables,
                    maturity: market,
                    sides: [OrderSide.LEND],
                    to: to + 60,
                },
            },
            result: {
                data: {
                    transactionHistory:
                        market === maturity
                            ? result.data.transactionHistory.filter(
                                  trade => trade.side === OrderSide.LEND
                              )
                            : [],
                    // The latest trade stays the same across side filters.
                    lastTransaction:
                        market === maturity ? result.data.lastTransaction : [],
                },
            },
        });
        const { rerender } = render(table(maturity), {
            apolloMocks: [
                { request, result },
                lendOnly(maturity),
                lendOnly(nextMaturity),
            ],
        });
        await screen.findByText(notice);
        const name = 'Show Only Lend Orders';
        now.mockReturnValue((to + 60) * 1000);
        fireEvent.click(screen.getByRole('button', { name }));
        expect(screen.queryByRole('link')).not.toBeInTheDocument();
        expect(await screen.findAllByRole('link')).toHaveLength(1);

        rerender(table(nextMaturity));
        expect(screen.getByRole('button', { name })).toHaveClass(
            'bg-neutral-700'
        );
        expect(
            await screen.findByText('No transactions found')
        ).toBeInTheDocument();
    });
});
