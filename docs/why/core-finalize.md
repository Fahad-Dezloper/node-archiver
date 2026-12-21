# Why `Archiver.finalize` behaves the way it does

Scope: `finalize()` in `lib/core.js`, at commit `52d1d349dfa2bf17956ecab56f477736688a9c5e`.
Tests: `test/keeper-core-finalize.js` (suite `keeper: Archiver#finalize`).

## rejects-second-finalize

**What it does.** If `finalize()` has already been called, a second call builds an
`ArchiverError` with code `FINALIZING`, emits it as an `error` event on the archive and
returns `Promise.reject(...)` with that same error object. No second finalize is started.

**Test.** `emits FINALIZING and rejects when finalize() is called a second time`

**Reasons.**

- Commit `4e1c6144dd95d5caa675f0690eb99314d39e32c1`: "add error codes for enhanced error handling (#256)"
- Pull request #256: "this should allow for more granular handling/reporting of errors."

## rejects-after-abort

**What it does.** If `abort()` has already been called, `finalize()` builds an
`ArchiverError` with code `ABORTED`, emits it as an `error` event on the archive and
returns `Promise.reject(...)` with that same error object. This check runs before the
`FINALIZING` check.

**Test.** `emits ABORTED and rejects when finalize() is called after abort()`

**Reasons.**

- Pull request #256: "this should allow for more granular handling/reporting of errors."

## promise-follows-module

**What it does.** Otherwise `finalize()` sets the finalize state, finalizes right away if
nothing is pending and both queues are idle, and returns a new promise. That promise listens
on the archive module (`this._module`), not on the archive stream or the destination:

- it resolves (with no value) when the module emits `end`, unless the module emitted `error` first;
- it rejects with the module's own error object when the module emits `error`.

**Tests.**

- `resolves the finalize() promise only when the archive module emits end`
- `rejects the finalize() promise with the archive module's error`

**Reasons.** The dossier records no reason. See the question below.

## Questions for the main author

- **promise-follows-module:** Why does finalize() resolve on the archive module's end event
  rather than on the destination stream's close or finish, and should callers rely on the
  promise or on those events?

## Looks wrong, please confirm

The dossier marks no behaviour as looking wrong.
