import { Currency, getUTCMonthYear } from '@secured-finance/sf-core';
import { composeStories } from '@storybook/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { QueryKeys } from 'src/hooks/queries';
import { mar23Fixture, preloadedBalance } from 'src/stories/mocks/fixtures';
import { mockUseSF } from 'src/stories/mocks/useSFMock';
import { act, render, screen, waitFor, within } from 'src/test-utils.js';
import { CurrencySymbol } from 'src/utils';
import * as stories from './PortfolioManagement.stories';

const { Default, ConnectedToWallet } = composeStories(stories);

jest.mock('next/router', () => ({
    useRouter: jest.fn(() => ({
        pathname: '/',
        push: jest.fn(),
    })),
}));

jest.mock(
    'next/link',
    () =>
        ({ children }: { children: React.ReactNode }) =>
            children
);

let mock: ReturnType<typeof mockUseSF>;
jest.mock('src/hooks/useSecuredFinance', () => () => mock);

const dismissalKey = 'DELISTED_CURRENCIES_KEY';
const footer = 'Delisting Contracts';
const usdcWarning =
    'Please note that your contracts for USDC will be delisted at maturity on Secured Finance.';

async function renderConnected() {
    const client = new QueryClient({
        defaultOptions: { queries: { retry: false } },
    });
    render(
        <QueryClientProvider client={client}>
            <ConnectedToWallet />
        </QueryClientProvider>,
        {
            apolloMocks: ConnectedToWallet.parameters?.apolloClient.mocks,
            preloadedState: preloadedBalance,
        }
    );

    // The footer needs both the position and delisting data, even after dismissal.
    expect(
        await screen.findByText(footer, {}, { timeout: 3000 })
    ).toBeInTheDocument();
    return client;
}

function expectUsdcPosition() {
    const table = screen.getByTestId('active-trade-table');
    const contract = `USDC-${getUTCMonthYear(mar23Fixture.toNumber(), true)}`;
    const row = within(table).getByText(contract).closest('tr');
    expect(row).toHaveTextContent('Borrow');
}

async function refreshDelisting(delisted?: CurrencySymbol) {
    const client = await renderConnected();
    expect(screen.getByText(usdcWarning)).toBeInTheDocument();

    // Dropping the position would also clear the warning and footer.
    expectUsdcPosition();
    mock.currencyExists.mockClear();
    mock.currencyExists.mockImplementation(
        async (currency: Currency) => currency.symbol !== delisted
    );
    await act(async () => {
        await client.refetchQueries(
            { queryKey: [QueryKeys.CURRENCY_EXISTS], type: 'active' },
            { throwOnError: true }
        );
    });
    expect(mock.currencyExists).toHaveBeenCalledWith(
        expect.objectContaining({ symbol: delisted ?? CurrencySymbol.USDC })
    );
    await waitFor(() =>
        expect(screen.queryByText(footer)).not.toBeInTheDocument()
    );
    expectUsdcPosition();
    expect(
        screen.queryByText(/Please note that your contracts for/)
    ).not.toBeInTheDocument();
}

describe('PortfolioManagement component', () => {
    beforeEach(() => {
        mock = mockUseSF();
        localStorage.removeItem(dismissalKey);
    });

    afterEach(() => {
        localStorage.removeItem(dismissalKey);
    });

    it('should render PortfolioManagement', async () => {
        await waitFor(() =>
            render(<Default />, {
                apolloMocks: Default.parameters?.apolloClient.mocks,
                preloadedState: preloadedBalance,
            })
        );
    });

    it('should show delisting disclaimer if a user has active contracts in currency being delisted', async () => {
        await renderConnected();
        expect(screen.getByText(usdcWarning)).toBeInTheDocument();
    });

    it('should not show delisting disclaimer if user has previously closed the disclaimer', async () => {
        localStorage.setItem(dismissalKey, 'USDC');
        await renderConnected();
        expect(screen.queryByText(usdcWarning)).not.toBeInTheDocument();
    });

    it('should not show delisting disclaimer if no currency is being delisted', async () => {
        await refreshDelisting();
        expect(screen.queryByText(usdcWarning)).not.toBeInTheDocument();
    });

    it('should not show delisting disclaimer if user does not have active contracts in currency being delisted', async () => {
        await refreshDelisting(CurrencySymbol.WBTC);
        expect(
            screen.queryByText(
                'Please note that your contracts for WBTC will be delisted at maturity on Secured Finance.'
            )
        ).not.toBeInTheDocument();
    });
});
