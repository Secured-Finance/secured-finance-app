import { fireEvent, render, screen } from 'src/test-utils.js';
import { HorizontalTabTable } from './HorizontalTabTable';

const renderTable = (tabTitles: string[], onTabChange: jest.Mock) => (
    <HorizontalTabTable tabTitles={tabTitles} onTabChange={onTabChange}>
        <div>First Content</div>
        <div>Second Content</div>
        <div>Third Content</div>
    </HorizontalTabTable>
);

describe('HorizontalTabTable Component', () => {
    it('should fall back to the first tab when the selected tab is removed', () => {
        const onTabChange = jest.fn();
        const { rerender } = render(
            renderTable(['First', 'Second', 'Third'], onTabChange)
        );

        fireEvent.click(screen.getByTestId('Third'));
        expect(onTabChange).toHaveBeenLastCalledWith(2);
        expect(screen.getByText('Third Content')).toBeInTheDocument();

        rerender(renderTable(['First', 'Second'], onTabChange));

        expect(onTabChange).toHaveBeenLastCalledWith(0);
        expect(screen.getByText('First Content')).toBeInTheDocument();
        expect(screen.getByRole('tab', { selected: true })).toHaveTextContent(
            'First'
        );
        // Mobile view: the dropdown follows the reset too
        expect(
            screen.getByRole('button', { name: 'First' })
        ).toBeInTheDocument();
    });

    it('should keep the selected tab when it is still available', () => {
        const onTabChange = jest.fn();
        const { rerender } = render(
            renderTable(['First', 'Second', 'Third'], onTabChange)
        );

        fireEvent.click(screen.getByTestId('Second'));
        rerender(renderTable(['First', 'Second'], onTabChange));

        expect(onTabChange).toHaveBeenLastCalledWith(1);
        expect(screen.getByText('Second Content')).toBeInTheDocument();
    });
});
