# Why `Archiver.finalize` behaves the way it does

Scope: `finalize()` in `lib/core.js`, at commit `52d1d349dfa2bf17956ecab56f477736688a9c5e`.
Tests: `test/keeper-core-finalize.js` (suite `keeper: Archiver#finalize`).

The dossier records no reason for any of these behaviours, so the reasons for each one
are open questions for the main author (see below).

## rejects-after-abort

**What it does.** If the archiver has been aborted, `finalize()` builds an `ArchiverError`
with code `ABORTED`, emits it as an `error` event and returns `Promise.reject(...)` with that
same error. It returns before `this._state.finalize` is set, so the flag stays `false`.

**Test.** `emits ABORTED and rejects with the same error after abort(), without setting the finalize state`

**Reasons.** None recorded in the dossier.

## rejects-when-already-finalizing

**What it does.** If `finalize()` has already been called (`this._state.finalize` is true),
a further call builds an `ArchiverError` with code `FINALIZING`, emits it as an `error` event
and returns `Promise.reject(...)` with that same error.

**Test.** `emits FINALIZING and rejects with the same error when finalize() is called again`

**Reasons.** None recorded in the dossier.

## emits-error-and-rejects (looks wrong)

**What it does.** On the `ABORTED` and `FINALIZING` paths, `finalize()` both emits `error`
on the archiver and returns a rejected promise. If no `error` listener is attached, the
emit throws synchronously, so `finalize()` throws instead of returning the promise. A caller
who handles only the promise still gets the error thrown.

**Test.** `throws the FINALIZING error from the emitted 'error' event when no error listener is attached`

**Reasons.** None recorded in the dossier.

## sets-finalize-flag

**What it does.** On a valid call, `finalize()` sets `this._state.finalize = true` before it
checks whether work is pending, so the flag is already true when `_finalize()` runs. It is
also set when finalization is deferred.

**Test.** `sets the finalize flag before _finalize() is called`

**Reasons.** None recorded in the dossier.

## finalizes-immediately-when-idle

**What it does.** When `this._pending === 0`, `this._queue.idle()` and
`this._statQueue.idle()` are all true, `finalize()` calls `this._finalize()` synchronously,
before it returns the promise.

**Test.** `calls _finalize() synchronously when nothing is pending and both queues are idle`

**Reasons.** None recorded in the dossier.

## defers-finalize-when-busy

**What it does.** When entries are pending or either queue is not idle, `finalize()` does not
call `this._finalize()`. It only sets the finalize flag and returns the promise.

**Test.** `does not call _finalize() when entries are pending or a queue is busy`

**Reasons.** None recorded in the dossier.

## resolves-on-module-end

**What it does.** The returned promise listens on the format module (`this._module`). It
resolves with no value when the module emits `end`, as long as the module has not emitted
`error` first.

**Test.** `resolves the finalize() promise with no value when the format module emits end`

**Reasons.** None recorded in the dossier.

## rejects-on-module-error

**What it does.** The returned promise rejects with the error the format module emits on
`error`. A later `end` from the module does not resolve it: the `errored` guard skips
`resolve()`, and the promise has already settled anyway.

**Test.** `rejects the finalize() promise with the format module's error, and a later end does not resolve it`

**Reasons.** None recorded in the dossier.

## listeners-attached-after-sync-finalize (looks wrong)

**What it does.** `finalize()` may call `this._finalize()` synchronously before it attaches
the `end` and `error` listeners to the format module. If the module emits `end` synchronously
during that call, the listener is not there yet and the promise never settles.

**Test.** `never settles the finalize() promise when the module emits end synchronously during finalize`

**Reasons.** None recorded in the dossier.

## Questions for the main author

- **emits-error-and-rejects:** Is it intended that finalize() both emits an 'error' event and
  returns a rejected promise for ABORTED and FINALIZING, given that an unlistened 'error' event
  throws even when the caller handles the promise?
- **sets-finalize-flag:** Why is the finalize flag set before checking the queues, and is any
  other code relying on it being set even when finalization is deferred?
- **finalizes-immediately-when-idle:** Why does finalize() require both the entry queue and the
  stat queue to be idle and _pending to be 0 before calling _finalize() directly?
- **defers-finalize-when-busy:** When finalization is deferred because work is pending, which
  code path is expected to call _finalize() later once the queues drain?
- **resolves-on-module-end:** Why does the promise resolve on the format module's 'end' event
  rather than on the archiver's own 'end' or 'finish' event?
- **rejects-on-module-error:** Is the errored guard meant to cover modules that emit 'end' after
  'error', and should errors emitted on the archiver itself (not the module) also reject this
  promise?
- **listeners-attached-after-sync-finalize:** Can the format module ever emit 'end'
  synchronously inside _finalize()? If so, should the listeners be attached before _finalize()
  is called?
- **rejects-after-abort:** Why does it behave like this: "When the archiver has been aborted,
  finalize() emits an 'error' event with an ArchiverError whose code is ABORTED and returns a
  promise rejected with that same error, without setting the finalize state."? A reason was
  offered, but the Skeptic rejected it: The quote is in PR 256, but it only says error codes
  allow more granular error reporting. It does not explain why finalize() rejects after an
  abort, or why it both emits an error and rejects. It describes the PR's goal, not this
  behaviour.
- **rejects-when-already-finalizing:** Why does it behave like this: "When finalize() has
  already been called, a further call emits an 'error' event with an ArchiverError whose code
  is FINALIZING and returns a promise rejected with that same error."? A reason was offered,
  but the Skeptic rejected it: The quote is in PR 256, but it is a general statement about
  error codes. It does not explain why a second finalize() call emits an error and returns a
  rejected promise. It does not explain the FINALIZING check.

## Looks wrong, please confirm

- **emits-error-and-rejects:** With no `error` listener, the `ABORTED` and `FINALIZING` paths
  throw from `finalize()` instead of only rejecting the returned promise. Locked in by
  `throws the FINALIZING error from the emitted 'error' event when no error listener is attached`.
- **listeners-attached-after-sync-finalize:** If the format module emits `end` synchronously
  inside `_finalize()`, the promise never settles, because the listeners are attached
  afterwards. Locked in by
  `never settles the finalize() promise when the module emits end synchronously during finalize`.
