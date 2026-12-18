import { composeStories } from '@storybook/react';
import {
    dec22Fixture,
    jun23Fixture,
    mar23Fixture,
} from 'src/stories/mocks/fixtures';
import { account } from 'src/stories/mocks/mockWallet';
import { mockUseSF } from 'src/stories/mocks/useSFMock';
import { fireEvent, render, screen, waitFor, within } from 'src/test-utils.js';
import * as stories from './CurrencyMaturityDropdown.stories';

const mockSecuredFinance = mockUseSF();
jest.mock('src/hooks/useSecuredFinance', () => () => mockSecuredFinance);

const { Default } = composeStories(stories);

const openDropdown = () => {
    const button = screen.getByRole('button', { name: 'WBTC-DEC2022' });
    fireEvent.click(button);
};

describe('CurrencyMaturityDropdown', () => {
    it('should render a selected market', () => {
        render(<Default />, {
            apolloMocks: Default.parameters?.apolloClient.mocks,
        });

        expect(screen.getByText('WBTC-DEC2022')).toBeInTheDocument();
    });

    it('should show the dropdown when the button is clicked', () => {
        render(<Default />, {
            apolloMocks: Default.parameters?.apolloClient.mocks,
        });
        openDropdown();

        expect(
            screen.getByLabelText('Currency Maturity Dropdown')
        ).toBeInTheDocument();
    });

    it('should only show associated markets when user selects on currency filter', async () => {
        render(<Default />, {
            apolloMocks: Default.parameters?.apolloClient.mocks,
        });
        openDropdown();

        await waitFor(() => {
            const currencyFilterBtn = screen.getByLabelText('WBTC-filter-btn');
            fireEvent.click(currencyFilterBtn);
        });

        expect(screen.queryByText('ETH-DEC2022')).not.toBeInTheDocument();
    });

    it('should filter markets based on search input', async () => {
        render(<Default />, {
            apolloMocks: Default.parameters?.apolloClient.mocks,
        });

        openDropdown();

        const searchInput = screen.getByRole('textbox');
        fireEvent.change(searchInput, { target: { value: 'ETH' } });
        expect(searchInput.getAttribute('value')).toBe('ETH');

        expect(screen.queryByText('WBTC-JUN2023')).not.toBeInTheDocument();

        fireEvent.change(searchInput, { target: { value: 'WBTC' } });
        expect(searchInput.getAttribute('value')).toBe('WBTC');

        await waitFor(() => {
            expect(screen.getByText('WBTC-JUN2023')).toBeInTheDocument();
        });
    });

    it('should render relevant message when no products are found', async () => {
        render(<Default />, {
            apolloMocks: Default.parameters?.apolloClient.mocks,
        });

        const button = screen.getByRole('button', { name: 'WBTC-DEC2022' });
        fireEvent.click(button);

        const searchInput = screen.getByRole('textbox');
        fireEvent.change(searchInput, { target: { value: 'Something' } });
        expect(searchInput.getAttribute('value')).toBe('Something');

        expect(
            await screen.findByText('No products found')
        ).toBeInTheDocument();
    });

    it('should add the selected market to favorites', async () => {
        const toggle = jest.fn();
        render(<Default handleFavouriteToggle={toggle} savedMarkets={[]} />, {
            apolloMocks: Default.parameters?.apolloClient.mocks,
        });
        openDropdown();

        fireEvent.click(
            await screen.findByLabelText('Add WBTC-DEC2022 to favorites')
        );
        expect(toggle).toHaveBeenCalledTimes(1);
        expect(toggle).toHaveBeenCalledWith('WBTC-DEC2022');
    });

    it('should remove a saved market from favorites', async () => {
        const toggle = jest.fn();
        const savedMarkets = [
            {
                market: 'WBTC-DEC2022',
                address: account.address,
                chainId: mockSecuredFinance.config.chain.id,
            },
        ];
        render(
            <Default
                handleFavouriteToggle={toggle}
                savedMarkets={savedMarkets}
            />,
            {
                apolloMocks: Default.parameters?.apolloClient.mocks,
            }
        );
        openDropdown();

        fireEvent.click(
            await screen.findByLabelText('Remove WBTC-DEC2022 from favorites')
        );
        expect(toggle).toHaveBeenCalledTimes(1);
        expect(toggle).toHaveBeenCalledWith('WBTC-DEC2022');
    });

    const markets = () =>
        within(screen.getByRole('grid')).getAllByRole('heading', { level: 3 });

    it('sorts the displayed markets in both directions by APR', async () => {
        render(<Default />, {
            apolloMocks: Default.parameters?.apolloClient.mocks,
        });
        openDropdown();
        await screen.findByText('WBTC-SEP2024');
        expect(markets()[0]).toHaveTextContent('WBTC-DEC2022');

        const apr = screen.getByRole('columnheader', { name: 'APR' });
        fireEvent.click(apr);
        expect(apr).toHaveAttribute('aria-sort', 'ascending');
        expect(markets()[0]).toHaveTextContent('WBTC-DEC2022');

        fireEvent.click(apr);
        expect(apr).toHaveAttribute('aria-sort', 'descending');
        const descending = markets();
        expect(descending[0]).toHaveTextContent('WBTC-SEP2024');
        expect(descending[1]).toHaveTextContent('ETH-SEP2024');

        fireEvent.click(apr);
        expect(markets()[0]).toHaveTextContent('WBTC-DEC2022');
    }, 8000);

    it('sorts markets by volume even when compact labels use different units', async () => {
        // The SDK fixture quotes WBTC at $50,000. March has $3,942,000 in volume.
        const volumePerMarket = {
            [`WBTC-${dec22Fixture}`]: 1,
            [`WBTC-${mar23Fixture}`]: 78.84,
            [`WBTC-${jun23Fixture}`]: 9,
        };
        render(<Default volumePerMarket={volumePerMarket} />, {
            apolloMocks: Default.parameters?.apolloClient.mocks,
        });
        openDropdown();

        const largest = await screen.findByText('$3.94M');
        expect(largest.closest('tr')).toHaveTextContent('WBTC-MAR2023');
        expect(markets()[0]).toHaveTextContent('WBTC-DEC2022');

        const volume = screen.getByRole('columnheader', { name: 'Volume' });
        fireEvent.click(volume);
        expect(volume).toHaveAttribute('aria-sort', 'ascending');
        const ascending = markets().slice(-3);
        expect(ascending[0]).toHaveTextContent('WBTC-DEC2022');
        expect(ascending[1]).toHaveTextContent('WBTC-JUN2023');
        expect(ascending[2]).toHaveTextContent('WBTC-MAR2023');

        fireEvent.click(volume);
        expect(volume).toHaveAttribute('aria-sort', 'descending');
        const descending = markets();
        expect(descending[0].closest('tr')).toHaveTextContent('$3.94M');
        expect(descending[0]).toHaveTextContent('WBTC-MAR2023');
        expect(descending[1]).toHaveTextContent('WBTC-JUN2023');
        expect(descending[2]).toHaveTextContent('WBTC-DEC2022');
    }, 8000);
});
