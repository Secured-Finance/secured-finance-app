// TimeScaleSelector.test.tsx
import { composeStories } from '@storybook/react';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import * as stories from './TimeScaleSelector.stories';

const { Default, Interactive } = composeStories(stories);

describe('TimeScaleSelector (Storybook Testing)', () => {
    test('renders Default story', () => {
        render(<Default />);
        expect(screen.getByText('Timescales')).toBeInTheDocument();
    });

    test('keeps focus through keyboard opening and interval selection', async () => {
        const user = userEvent.setup();
        render(<Interactive />);
        const trigger = screen.getByRole('button', { name: 'Timescales' });
        await user.tab();
        expect(trigger).toHaveFocus();
        await user.keyboard('{Enter}');
        expect(trigger).toHaveFocus();
        expect(trigger).toHaveAttribute('aria-expanded', 'true');

        await user.tab();
        const intervals = within(
            screen.getByRole('group', { name: 'Historical intervals' })
        );
        expect(intervals.getAllByRole('checkbox')[0]).toHaveFocus();
        await user.keyboard(' ');
        expect(trigger).toHaveFocus();
        expect(trigger).toHaveAttribute('aria-expanded', 'false');
        expect(screen.getByText('30 Minutes Ago')).toBeInTheDocument();
        expect(
            screen.queryByRole('group', { name: 'Historical intervals' })
        ).not.toBeInTheDocument();
    });

    test('Escape returns focus without selecting an interval', async () => {
        const user = userEvent.setup();
        render(<Interactive />);
        const trigger = screen.getByRole('button', { name: 'Timescales' });
        await user.click(trigger);
        await user.tab();
        expect(screen.getAllByRole('checkbox')[0]).toHaveFocus();
        await user.keyboard('{Escape}');
        expect(trigger).toHaveFocus();
        expect(trigger).toHaveAttribute('aria-expanded', 'false');
        screen
            .getAllByRole('checkbox')
            .forEach(box => expect(box).not.toBeChecked());
    });
});
