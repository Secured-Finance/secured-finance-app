import { composeStories } from '@storybook/react';
import { render, screen } from 'src/test-utils.js';
import * as stories from './RecentTradesTable.stories';

const { Default } = composeStories(stories);
const mockHistory = jest.fn();

jest.mock('src/hooks/useGraphClientHook', () => ({
    useGraphClientHook: () => mockHistory(),
}));

describe('Recent Trades request status', () => {
    it('distinguishes an unavailable feed from a successful empty response', () => {
        mockHistory.mockReturnValue({ loading: true });
        const { rerender } = render(<Default />);
        expect(
            screen.getByRole('alertdialog', { name: 'Loading' })
        ).toBeInTheDocument();
        expect(
            screen.queryByText('No transactions found')
        ).not.toBeInTheDocument();

        mockHistory.mockReturnValue({
            loading: false,
            error: new Error('HTTP 503'),
        });
        rerender(<Default />);
        expect(screen.getByRole('alert')).toHaveTextContent(
            'Recent trades unavailable. Please try again.'
        );
        expect(
            screen.queryByText('No transactions found')
        ).not.toBeInTheDocument();
        expect(screen.queryByText('HTTP 503')).not.toBeInTheDocument();
        expect(screen.queryByRole('link')).not.toBeInTheDocument();

        mockHistory.mockReturnValue({ loading: false, data: [] });
        rerender(<Default />);
        expect(screen.getByText('No transactions found')).toBeInTheDocument();
        expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    });
});
