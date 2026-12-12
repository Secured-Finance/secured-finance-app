# Review smoke test

Temporary documentation fixture for the review workflow. Close without merging.

The following example should display the percentage of completed items, or zero when the list is empty.

```ts
function completionPercent(completed: number, total: number): number {
    return (completed / total) * 100;
}
```
