/** Return a whole percentage from 0 to 100, with 0 for an empty list. */
export function completionPercent(items: readonly boolean[]): number {
    const completed = items.filter(Boolean).length;
    return Math.round((completed / items.length) * 100);
}

export function completionLabel(items: readonly boolean[] = []): string {
    return `${completionPercent(items)}% complete`;
}
