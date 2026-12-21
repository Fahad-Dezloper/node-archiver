# Why `Archiver.abort` behaves as it does

Scope: `abort()` in `lib/core.js`, at commit `52d1d349dfa2`. The tests are in `test/keeper-core-abort.js`.

Today's code:

```js
abort() {
  if (this._state.aborted || this._state.finalized) {
    return this;
  }
  this._abort();
  return this;
}
```

None of the behaviours below has a written reason in the evidence collected (commit messages and pull requests). The open questions are listed further down.

## Behaviours

### noop-when-already-aborted

- **What it does:** If the archiver has already been aborted, `abort()` does not call `_abort()` again. It just returns the archiver instance.
- **Test:** `does not call _abort again when already aborted and returns the instance`
- **Reasons:** None recorded.

### noop-after-finalize

- **What it does:** If the archiver has already been finalized (`_state.finalized` is true), `abort()` does nothing. It does not call `_abort()`, and it returns the archiver instance.
- **Test:** `does nothing after finalize and returns the instance`
- **Reasons:** None recorded.

### calls-internal-abort

- **What it does:** If the archiver is neither aborted nor finalized, `abort()` calls the internal `_abort()` method once.
- **Test:** `calls _abort once when neither aborted nor finalized`
- **Reasons:** None recorded.

### returns-this-for-chaining

- **What it does:** `abort()` always returns the archiver instance itself, on both no-op paths and on the abort path, so calls can be chained.
- **Test:** `returns the instance on the no-op paths and the abort path`
- **Reasons:** None recorded.

## Questions for the main author

- **noop-when-already-aborted:** Is the early return on an already-aborted archiver meant to make abort() safe to call more than once, and should a second call stay silent rather than emit a warning or error?
- **noop-after-finalize:** Why does abort() quietly do nothing once finalize() has been called? Should a caller be able to abort an archive whose finalize is still in progress (for example while queued entries are still being written), or should this case at least report that the abort was ignored?
- **calls-internal-abort:** The commit that added this reads only as initial abort support. What exactly should _abort() guarantee to callers (for example: queue cleared, streams ended, specific events emitted), so a test can lock that in?
- **returns-this-for-chaining:** Is returning the instance from every path a deliberate part of the public API for chaining, matching the other public methods?

## Looks wrong, please confirm

- **noop-after-finalize:** Once the archive is finalized, `abort()` is silently ignored. It raises no error and emits no event. The guard checks `_state.finalized`, which `_finalize()` sets. It does not check `_state.finalize`, which `finalize()` sets as soon as it is called. So `abort()` still works while a finalize is waiting for queued entries to drain, and it only becomes a no-op later. Please confirm this is intended. The test locks in today's behaviour for now.
