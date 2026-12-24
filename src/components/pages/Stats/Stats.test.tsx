import { composeStories } from '@storybook/react';
import { preloadedBalance } from 'src/stories/mocks/fixtures';
import { mockUseSF } from 'src/stories/mocks/useSFMock';
import { render, screen, waitFor, within } from 'src/test-utils.js';
import * as stories from './Stats.stories';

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

const mock = mockUseSF();
jest.mock('src/hooks/useSecuredFinance', () => () => mock);

const renderDefault = async () => {
    await waitFor(() =>
        render(<Default />, {
            apolloMocks: Default.parameters?.apolloClient.mocks,
            preloadedState: {
                ...preloadedBalance,
            },
        })
    );
};

const renderConnected = async () => {
    await waitFor(() =>
        render(<ConnectedToWallet />, {
            apolloMocks: ConnectedToWallet.parameters?.apolloClient.mocks,
            preloadedState: {
                ...preloadedBalance,
            },
        })
    );
};

describe('MarketDashboard Component', () => {
    it('should render MarketDashboard', async () => {
        await renderDefault();
    });

    it('should render the total users', async () => {
        await renderDefault();
        const users = screen.getByRole('gridcell', { name: /Total Users/ });
        // The story returns 12,145 users and the counter animates for two seconds.
        expect(
            await within(users).findByText('12.15K', {}, { timeout: 6000 })
        ).toBeInTheDocument();
    }, 8000);

    it('should show the yield curves', async () => {
        await renderDefault();
        await waitFor(
            () => {
                const chips = screen.getAllByTestId('curve-chip');
                expect(chips).toHaveLength(4);
                expect(chips.map(chip => chip.textContent).sort()).toEqual([
                    'ETH',
                    'USDC',
                    'WBTC',
                    'WFIL',
                ]);
            },
            { timeout: 3000 }
        );
    });

    it('should render the collateral widget when connected', async () => {
        await renderConnected();
        expect(
            await screen.findByText('My Collateral', {}, { timeout: 3000 })
        ).toBeInTheDocument();
        expect(screen.getByText('Collateral Utilization')).toBeInTheDocument();
    }, 10000);

    it('should show delisting disclaimer if a currency is being delisted', async () => {
        await renderDefault();
        await waitFor(() => {
            expect(
                screen.getByText(
                    'Please note that USDC will be delisted on Secured Finance.'
                )
            ).toBeInTheDocument();
        });
    }, 8000);

    it('should not show delisting disclaimer if no currency is being delisted', async () => {
        jest.spyOn(mock, 'currencyExists').mockResolvedValue(true);
        await renderDefault();
        await waitFor(() => {
            expect(
                screen.queryByText(
                    'Please note that USDC will be delisted on Secured Finance.'
                )
            ).not.toBeInTheDocument();
        });
    });
});
