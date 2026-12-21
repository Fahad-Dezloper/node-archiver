# Why `Archiver._onModuleError` (lib/core.js) behaves as it does

`_onModuleError(err)` is the listener that `_modulePipe()` attaches to the format module's `"error"` event (`this._module.on("error", this._onModuleError.bind(this))`). Its body is a single statement, `this.emit("error", err);`, and its JSDoc reads "Error listener that re-emits error on to our internal stream."

All tests are in `test/keeper-core-internal-on-module-error.js`, under `describe("core _onModuleError")`. They call the method on a bare `Archiver` instance.

## Behaviours

### re-emits-module-error-unchanged

- **What it does:** emits `"error"` on the Archiver instance and passes the exact error object it received. The error is not wrapped, prefixed or copied. It is not turned into an `ArchiverError`, and its `message` and other properties stay as they were.
- **Test:** `re-emits the exact module error object without wrapping it`
- **Reasons:** none recorded in the dossier. See the questions below.

### does-not-abort-or-change-state

- **What it does:** it only emits the event. It does not call `_abort`, `_finalize` or `_shutdown`, and it does not kill `_queue` or `_statQueue`. `_state` (`aborted`, `finalize`, `finalizing`, `finalized`, `modulePiped`) stays the same, and the stream is not destroyed.
- **Test:** `only emits error and does not abort, finalize or change state`
- **Reasons:** none recorded in the dossier. See the questions below.
- Marked looksWrong in the dossier. See "Looks wrong, please confirm".

### throws-without-error-listener

- **What it does:** when the Archiver instance has no `"error"` listener, the standard EventEmitter `emit` throws the received error synchronously out of `_onModuleError`.
- **Test:** `throws the received error when no error listener is attached`
- **Reasons:** none recorded in the dossier. See the questions below.
- **Observed while writing the tests (measured, not a reason):** on an instance built through `ZipArchive`, `TarArchive` or `JsonArchive`, `_modulePipe()` calls `this._module.pipe(this)`. The stream `pipe` then adds its own `"error"` listener to the Archiver, so `listenerCount("error")` is already 1 before user code attaches anything. In a quick check on a `JsonArchive` with no user listener, `_onModuleError` did not throw synchronously. The archive was destroyed, and the same error object came out later as an uncaught exception. The synchronous throw happens only when the instance has no listener at all, as with a bare `Archiver`.

## Questions for the main author

- **re-emits-module-error-unchanged:** Was the module's error object forwarded unchanged on purpose, so callers can inspect the original error, rather than wrapping it in an archiver-specific error?
- **does-not-abort-or-change-state:** Is it intended that an error from the format module only emits "error" and does not abort or mark the archive as failed? Should processing of queued entries stop after a module error?
- **throws-without-error-listener:** Should a module error without an attached "error" listener throw synchronously from the module's emit path? Or should archiver guard against that case?

## Looks wrong, please confirm

- **does-not-abort-or-change-state:** after a format module error, the archive is not aborted and its state flags are not changed. Queued entries could keep being processed, and `finalize` could still run. Please confirm whether this is intended.
