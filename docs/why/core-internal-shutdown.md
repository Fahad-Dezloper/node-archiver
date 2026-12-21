# Why: `Archiver._shutdown` (lib/core.js)

`_shutdown` is a private helper. Its whole body is:

```js
_shutdown() {
  this._moduleUnpipe();
  this.end();
}
```

It is called from `_abort` when the queue is idle, and from the queue task callback when `this._state.aborted` is set.

Tests: `test/keeper-core-internal-shutdown.js` (suite "keeper: Archiver._shutdown").

## Behaviours

### unpipes-module-before-ending

- **What it does:** `_shutdown` calls `this._moduleUnpipe()` first and then `this.end()`. The module is detached from the archiver before the archiver stream ends.
- **Test:** "unpipes the module before ending the archiver"
- **Reasons:** None recorded in the dossier. See the questions below.

### ends-archiver-stream

- **What it does:** `_shutdown` calls `this.end()` on the archiver itself. This ends its writable side so the stream can finish.
- **Test:** "ends the writable side of the archiver stream"
- **Reasons:** None recorded in the dossier. See the questions below.

### returns-undefined-without-state-changes

- **What it does:** `_shutdown` returns `undefined`. It does not set or check any state flag (`aborted`, `finalize`, `finalizing`, `finalized`) itself; it only calls `_moduleUnpipe` and `end`. (`_moduleUnpipe` sets `modulePiped` to `false`.)
- **Test:** "returns undefined and leaves the abort and finalize flags alone"
- **Reasons:** None recorded in the dossier. See the questions below.

## Questions for the main author

- **unpipes-module-before-ending:** Why does `_shutdown` unpipe the module before calling `end()`? Would ending first, or not unpiping, cause data from the module to be written after the archiver has ended?
- **ends-archiver-stream:** Why does `_shutdown` end the archiver stream itself rather than leaving that to the caller (for example finalize or abort)? Is it expected to be called only once?
- **returns-undefined-without-state-changes:** Is it intended that `_shutdown` does not update any state flags itself, relying on callers such as abort or the finalize path to set them, and is it safe if `_shutdown` runs when the module was never piped?

## Looks wrong, please confirm

None. No behaviour in the dossier is marked as looking wrong.
