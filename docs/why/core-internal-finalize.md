# Why `Archiver._finalize` behaves as it does

`Archiver._finalize` in `lib/core.js` is the internal step behind `finalize()`.
It returns early if any of `this._state.finalizing`, `this._state.finalized`
or `this._state.aborted` is set. Otherwise it sets `finalizing`, calls
`this._moduleFinalize()`, then clears `finalizing` and sets `finalized`.

All tests below are in `test/keeper-core-internal-finalize.js`.

## Behaviours

### skips-when-aborted

- **What it does:** When `this._state.aborted` is true, `_finalize` returns
  at once. It does not call `_moduleFinalize` and does not change the
  `finalizing` or `finalized` flags.
- **Test:** `returns without calling _moduleFinalize when aborted`
- **Reasons:**
  - "internal methods shouldn't emit errors when aborted as its irrelevant."
    (commit `e8c0245db989ae9d509ec76b19c2f9d8632f575f`)

### skips-when-already-finalized

- **What it does:** When `this._state.finalized` is true, `_finalize` returns
  at once and does not call `_moduleFinalize` again.
- **Test:** `does not call _moduleFinalize again when already finalized`
- **Reasons:** None written down. See the questions below.

### skips-while-finalizing

- **What it does:** When `this._state.finalizing` is true, for example on a
  re-entrant call from inside `_moduleFinalize`, `_finalize` returns at once
  and does not call `_moduleFinalize` a second time.
- **Test:** `ignores a re-entrant call made while finalizing`
- **Reasons:** None written down. See the questions below.

### calls-module-finalize-with-finalizing-set

- **What it does:** When none of `finalizing`, `finalized` or `aborted` is
  set, `_finalize` sets `this._state.finalizing` to true. It then calls
  `this._moduleFinalize()` exactly once, with no arguments, while
  `finalizing` is true.
- **Test:** `calls _moduleFinalize once with no arguments while finalizing is true`
- **Reasons:** None written down. See the questions below.

### marks-finalized-after-sync-return

- **What it does:** As soon as `_moduleFinalize` returns synchronously,
  `_finalize` sets `this._state.finalizing` to false and
  `this._state.finalized` to true. It does not wait for any asynchronous
  work the module may still be doing.
- **Test:** `marks finalized as soon as _moduleFinalize returns, without waiting for async work`
- **Reasons:** None written down. See the questions below.

### stuck-finalizing-if-module-throws

- **What it does:** If `_moduleFinalize` throws, the error propagates out of
  `_finalize`. `this._state.finalizing` stays true and
  `this._state.finalized` stays false, so every later call to `_finalize`
  does nothing and raises no error.
- **Test:** `stays stuck in finalizing when _moduleFinalize throws`
- **Reasons:** None written down. See the questions below.

## Questions for the main author

- **skips-when-already-finalized:** Was the early return on
  `this._state.finalized` meant to make repeated finalize calls safe, and
  should a second call stay silent rather than raise an error?
- **skips-while-finalizing:** Is the finalizing guard there to stop
  re-entrant calls from inside `_moduleFinalize`, or for some other caller
  path?
- **calls-module-finalize-with-finalizing-set:** Do any modules rely on
  `this._state.finalizing` being true while their `_moduleFinalize` runs?
- **marks-finalized-after-sync-return:** Is it intended that `finalized`
  becomes true as soon as `_moduleFinalize` returns, even if the module is
  still writing output asynchronously?
- **stuck-finalizing-if-module-throws:** If `_moduleFinalize` throws,
  `finalizing` is left true and later finalize calls do nothing. Is this
  intended, or should the flag be reset or the error be emitted instead?

## Looks wrong, please confirm

- **stuck-finalizing-if-module-throws:** After `_moduleFinalize` throws, the
  archiver stays in the `finalizing` state for good. Later `_finalize` calls
  return without doing anything and without raising an error. The test
  `stays stuck in finalizing when _moduleFinalize throws` locks this in as it
  works today. Please confirm whether this is intended.
