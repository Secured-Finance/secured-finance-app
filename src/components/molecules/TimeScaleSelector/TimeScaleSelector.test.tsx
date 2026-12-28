// TimeScaleSelector.test.tsx
import { composeStories } from '@storybook/react';
import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { yieldTimeScales } from './constants';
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
        expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
        await user.keyboard('{Enter}');
        screen
            .getAllByRole('checkbox')
            .forEach(box => expect(box).not.toBeChecked());
    });

    describe('switching layouts', () => {
        const originalWidth = window.innerWidth;
        const resize = (width: number) => {
            window.innerWidth = width;
            fireEvent.resize(window);
        };

        afterEach(() => {
            window.innerWidth = originalWidth;
        });

        test.each([
            [767, 768],
            [1024, 1023],
            [1439, 1440],
        ])(
            'preserves keyboard focus and selection at %i and %i px',
            async (compact, inline) => {
                const user = userEvent.setup();
                resize(compact);
                render(<Interactive />);
                const button = () =>
                    screen.getByRole('button', { name: 'Timescales' });
                await user.click(button());
                screen.getAllByRole('checkbox')[2].focus();

                resize(inline);
                const interval = screen.getAllByRole('checkbox')[2];
                expect(interval).toHaveFocus();
                expect(interval).not.toBeChecked();
                await user.keyboard(' ');
                expect(interval).toHaveFocus();
                expect(interval).toBeChecked();

                resize(compact);
                expect(button()).toHaveFocus();
                expect(button()).toHaveAttribute('aria-expanded', 'false');
                expect(screen.getByText('4 Hours Ago')).toBeInTheDocument();
            }
        );

        test('keeps focus in the visible group when all intervals are disabled', () => {
            resize(1024);
            render(
                <Default
                    disabledIntervals={
                        new Set(yieldTimeScales.map(item => item.value))
                    }
                />
            );
            screen.getByRole('button', { name: 'Timescales' }).focus();
            resize(1023);
            expect(
                screen.getByRole('group', { name: 'Timescales' })
            ).toHaveFocus();
            screen
                .getAllByRole('checkbox')
                .forEach(box => expect(box).toBeDisabled());
            resize(1024);
            expect(
                screen.getByRole('button', { name: 'Timescales' })
            ).toHaveFocus();
        });

        test('closes the panel without stealing outside focus', async () => {
            const user = userEvent.setup();
            resize(1024);
            render(
                <>
                    <Interactive />
                    <button type='button'>Outside</button>
                </>
            );
            const button = () =>
                screen.getByRole('button', { name: 'Timescales' });
            await user.click(button());
            const outside = screen.getByRole('button', { name: 'Outside' });
            outside.focus();
            resize(1023);
            resize(1024);
            expect(outside).toHaveFocus();
            expect(button()).toHaveAttribute('aria-expanded', 'false');
        });
    });
});
