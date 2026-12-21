# Why: `onGlobEnd` in `lib/core.js`

`onGlobEnd` is the `end` listener that `Archiver#glob` puts on its `ReaddirGlob` walker:

```js
function onGlobEnd() {
  this._pending--;
  this._maybeFinalize();
}
```

`glob()` calls `this._pending++` before it builds the walker. `Archiver#directory` has its own `onGlobEnd` with the same body. The tests below cover the one in `glob()`.

Tests: `test/keeper-core-on-glob-end.js`. Each test runs a glob with a pattern that matches nothing in `test/fixtures`. It catches the `end` listener that `glob()` registers on `ReaddirGlob` and checks the archiver's state once the walk ends.

## Behaviours

### decrements-pending-on-glob-end

- **What it does:** When the glob walk ends, `onGlobEnd` reduces the archiver's `_pending` counter by one. This releases the hold that `glob()` placed on finalization with `this._pending++`.
- **Test:** `decrements _pending by one when the glob walk ends`
- **Reasons:** None recorded in the dossier. See "Questions for the main author".

### attempts-finalize-after-glob-end

- **What it does:** After decrementing `_pending`, `onGlobEnd` always calls `_maybeFinalize()`. If `finalize()` was already requested and nothing else is pending (`_pending === 0`, both queues idle), the archive finalizes as soon as the glob ends.
- **Test:** `finalizes a pending finalize() as soon as the glob ends`
- **Reasons:** None recorded in the dossier. See "Questions for the main author".

### no-guard-against-repeat-end

- **What it does:** `onGlobEnd` does not check whether it has already run, or whether `_pending` is above zero. Each call decrements `_pending` again, so repeated end events can push `_pending` below zero. The test calls the captured listener again after the real end and sees `-1`, then `-2`.
- **Test:** `decrements _pending again on a repeated end event, going below zero`
- **Reasons:** None recorded in the dossier. See "Questions for the main author" and "Looks wrong, please confirm".

## Questions for the main author

1. **decrements-pending-on-glob-end:** What does the `_pending` counter track for a glob operation, and where is the matching increment made, so a test can check that the counts stay balanced?
2. **attempts-finalize-after-glob-end:** Why does the end of a glob call `_maybeFinalize` directly? Is the intent that a `finalize()` requested while a glob is still running should be completed automatically once the glob ends?
3. **no-guard-against-repeat-end:** Can the glob's end event fire more than once, or after an error or abort? If it can, should `onGlobEnd` protect `_pending` from going below zero, or is the missing guard deliberate?

## Looks wrong, please confirm

- **no-guard-against-repeat-end:** Nothing stops `_pending` from going below zero if `end` fires more than once. `_maybeFinalize()` and `finalize()` check for `_pending === 0`, so a negative count would never match that check. The test locks in today's behaviour: the counter keeps going down. Please confirm whether this is intended.
