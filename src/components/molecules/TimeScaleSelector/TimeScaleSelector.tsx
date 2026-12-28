import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ExpandIndicator, TimeScaleCheckBox } from 'src/components/atoms';
import { formatTimeLabel, getColor, yieldTimeScales } from './constants';
export default function TimeScaleSelector({
    length,
    selected,
    setSelected,
    disabledIntervals,
}: {
    length: number;
    selected: { label: string; value: string }[];
    setSelected: React.Dispatch<
        React.SetStateAction<{ label: string; value: string }[]>
    >;
    disabledIntervals: Set<string>;
}) {
    const [isOpen, setIsOpen] = useState(false);
    const trigger = useRef<HTMLButtonElement>(null);
    const controls = useRef<HTMLDivElement>(null);
    const focusIndex = useRef<number | null>(null);
    const [compact, setCompact] = useState<boolean | null>(null);

    useEffect(() => {
        // Match the tablet, laptop and desktop breakpoints. Once hydrated,
        // keep the outgoing layout visible until we capture its focus.
        const syncLayout = () => {
            const width = window.innerWidth;
            const next = width < 768 || (width >= 1024 && width < 1440);
            if (next === compact) return;

            const active = document.activeElement;
            const root = controls.current;
            if (root && root.contains(active)) {
                focusIndex.current = Array.from(
                    root.querySelectorAll('input')
                ).findIndex(input => input === active);
            }
            setIsOpen(false);
            setCompact(next);
        };

        syncLayout();
        window.addEventListener('resize', syncLayout);
        return () => window.removeEventListener('resize', syncLayout);
    }, [compact]);

    useEffect(() => {
        const index = focusIndex.current;
        const root = controls.current;
        if (compact === null || index === null || !root) return;
        focusIndex.current = null;
        const active = document.activeElement;
        if (active !== document.body && !root.contains(active)) return;
        if (compact) {
            trigger.current?.focus();
            return;
        }
        const target = root.querySelectorAll('input')[index];
        if (target && !target.disabled) {
            target.focus();
        } else {
            (
                root.querySelector<HTMLInputElement>('input:enabled') ?? root
            ).focus();
        }
    }, [compact]);

    const closeDropdown = () => {
        setIsOpen(false);
        trigger.current?.focus();
    };

    const handleEscape = (event: React.KeyboardEvent) => {
        if (isOpen && event.key === 'Escape') {
            event.stopPropagation();
            closeDropdown();
        }
    };

    const handleCheckboxChange = (timePeriod: {
        label: string;
        value: string;
    }) => {
        setSelected(prevSelected => {
            const isAlreadySelected = prevSelected.some(
                item => item.value === timePeriod.value
            );
            const newSelected = isAlreadySelected
                ? prevSelected.filter(item => item.value !== timePeriod.value)
                : [...prevSelected, timePeriod];

            return newSelected.length <= 4 ? newSelected : prevSelected;
        });
    };

    const sortedSelected = useMemo(() => {
        return [
            selected[0],
            ...selected
                .slice(1)
                .sort((a, b) => Number(a.value) - Number(b.value)),
        ];
    }, [selected]);

    const renderDropdown = () => {
        return (
            <div className='relative'>
                <button
                    ref={trigger}
                    type='button'
                    aria-expanded={isOpen}
                    onKeyDown={handleEscape}
                    onClick={() => setIsOpen(!isOpen)}
                    className='h-32px w-32px'
                >
                    <div className='flex items-center gap-1 rounded-[32px] border border-primary-300 bg-neutral-700 p-2'>
                        <span className='text-sm font-bold text-neutral-300'>
                            Timescales
                        </span>
                        <ExpandIndicator expanded={isOpen} variant='solid' />
                    </div>
                </button>

                {isOpen && (
                    <div
                        role='group'
                        aria-label='Historical intervals'
                        className='w-30 absolute z-10 mt-2 rounded-md bg-gunMetal shadow-lg'
                    >
                        {yieldTimeScales
                            .slice(0, length)
                            .map((timePeriod, index) => (
                                <div
                                    key={index}
                                    className='bg-gray-100 flex items-center gap-2 p-2'
                                >
                                    <TimeScaleCheckBox
                                        label={timePeriod.label}
                                        isChecked={selected.some(
                                            item =>
                                                item.value === timePeriod.value
                                        )}
                                        onKeyDown={handleEscape}
                                        onChange={() => {
                                            handleCheckboxChange(timePeriod);
                                            closeDropdown();
                                        }}
                                        disabled={disabledIntervals.has(
                                            timePeriod.value
                                        )}
                                    />
                                </div>
                            ))}
                    </div>
                )}
            </div>
        );
    };

    return (
        <div
            ref={controls}
            role='group'
            aria-label='Timescales'
            tabIndex={-1}
            className='flex flex-col justify-between gap-4'
        >
            {compact !== false && (
                <div
                    className={
                        compact === null
                            ? 'w-[35px] tablet:hidden laptop:flex desktop:hidden'
                            : 'flex w-[35px]'
                    }
                >
                    {renderDropdown()}
                </div>
            )}

            {compact !== true && (
                <div
                    className={
                        compact === null
                            ? 'hidden flex-col gap-2 tablet:flex laptop:hidden desktop:flex'
                            : 'flex flex-col gap-2'
                    }
                >
                    <div className='flex gap-10 px-3 '>
                        {yieldTimeScales
                            .slice(0, length)
                            .map((timePeriod, index) => (
                                <div
                                    key={index}
                                    className='text-sm'
                                    style={{ color: '#94a3b8' }}
                                >
                                    <TimeScaleCheckBox
                                        label={timePeriod.label}
                                        isChecked={selected.some(
                                            item =>
                                                item.value === timePeriod.value
                                        )}
                                        onChange={() =>
                                            handleCheckboxChange(timePeriod)
                                        }
                                        disabled={disabledIntervals.has(
                                            timePeriod.value
                                        )}
                                    />
                                </div>
                            ))}
                    </div>
                </div>
            )}

            <div className='flex flex-col gap-1.5'>
                {selected.length > 0 && (
                    <ul className='flex gap-4'>
                        {sortedSelected.map((scale, index) => {
                            const originalIndex = selected.findIndex(
                                item => item.value === scale.value
                            );
                            return (
                                <li
                                    key={index}
                                    className='flex items-center gap-1'
                                >
                                    <span
                                        className='h-3 w-3 rounded-full'
                                        style={{
                                            backgroundColor: getColor(
                                                originalIndex,
                                                1
                                            ),
                                        }}
                                    />
                                    <span className='font-secondary text-xs text-neutral-300 tablet:text-sm laptop:text-xs desktop:text-sm'>
                                        {formatTimeLabel(scale.label)}{' '}
                                        {scale.label !== 'Current Yield'
                                            ? 'Ago'
                                            : ''}
                                    </span>
                                </li>
                            );
                        })}
                    </ul>
                )}
            </div>
        </div>
    );
}
