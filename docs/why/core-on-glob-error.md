# Why: `onGlobError` in `lib/core.js`

`lib/core.js` defines `onGlobError` twice with the same body, once inside
`directory()` and once inside `glob()`:

```js
function onGlobError(err) {
  this.emit("error", err);
}
```

Both copies are attached with `globber.on("error", onGlobError.bind(this))`.
The tests in `test/keeper-core-on-glob-error.js` start a real glob error by
pointing the walker at a regular file (`test/fixtures/test.txt`). readdir-glob
then fails with `ENOTDIR` and emits `"error"`.

## Behaviours

### emits-error-event-on-glob-error

**What it does:** When the glob walker reports an error, `onGlobError` emits an
`"error"` event on the archiver instance. The error is the only argument.

**Locked in by:**
- `core onGlobError directory() emits an error event on the archiver with the glob error as the only argument`
- `core onGlobError glob() emits an error event on the archiver when glob() walks a non-directory cwd`

**Reasons:** The dossier gives no reason for this behaviour. See
"Questions for the main author".

### forwards-glob-error-unwrapped

**What it does:** The glob error is passed on exactly as received. It is not
wrapped in an `ArchiverError` and gets no archiver error code. Other errors in
`lib/core.js` are created with one (for example
`new ArchiverError("QUEUECLOSED")`). In
the tests the error still has `code: "ENOTDIR"` (and `syscall: "scandir"` for
`directory()`).

**Locked in by:**
- `core onGlobError directory() forwards the glob error unwrapped, without an ArchiverError code`
- `core onGlobError glob() forwards the glob() error unwrapped, without an ArchiverError code`

**Reasons:** The dossier gives no reason for this behaviour. See
"Questions for the main author" and "Looks wrong, please confirm".

### does-not-stop-archive-on-glob-error

**What it does:** `onGlobError` only emits the event. It does not call
`abort()`, does not end the glob walk and does not change internal state. When
the error is emitted, `_state.aborted`, `_state.finalize`, `_state.finalizing`
and `_state.finalized` are all still `false`. `_pending` still holds the
increment from `directory()`, because only `onGlobEnd` decrements it. What
happens next depends on the listeners and on the glob walker. (readdir-glob 3.0.0
calls its own `abort()` before it emits `"error"`.)

**Locked in by:**
- `core onGlobError directory() does not abort the archive or change internal state when the glob errors`

**Reasons:** The dossier gives no reason for this behaviour. See
"Questions for the main author".

### requires-archiver-this-binding

**What it does:** `onGlobError` calls `this.emit`, so it only works when `this`
is the archiver instance. Both call sites make sure of this with
`onGlobError.bind(this)`. The test checks that the `"error"` emit is called with
`this` set to the archiver.

**Locked in by:**
- `core onGlobError directory() calls emit with this bound to the archiver instance`

**Reasons:** The dossier gives no reason for this behaviour. See
"Questions for the main author".

## Questions for the main author

- **emits-error-event-on-glob-error:** Why are glob errors surfaced as an
  "error" event on the archiver instance instead of being skipped or reported
  as a warning, the way some filesystem problems are treated elsewhere?
- **forwards-glob-error-unwrapped:** When error codes were added for more
  granular error handling, glob errors were left unwrapped and have no
  ArchiverError code. Was that intentional, or should they get a dedicated code?
- **does-not-stop-archive-on-glob-error:** After a glob error is emitted, is the
  archive expected to keep going, or should it abort? Is that left to the caller
  on purpose?
- **requires-archiver-this-binding:** Is onGlobError always attached with `this`
  bound to the archiver instance, and is there a test that relies on that
  binding?

## Looks wrong, please confirm

- **forwards-glob-error-unwrapped:** Many errors in `lib/core.js` are created
  as an `ArchiverError` with a code (for example `QUEUECLOSED` and
  `DIRECTORYDIRPATHREQUIRED`). Glob errors are passed on as the raw filesystem
  error, with no `ArchiverError` code. Please confirm whether this is intended.
  `test/keeper-core-on-glob-error.js` locks in today's behaviour, so those tests
  must be updated if this changes.
