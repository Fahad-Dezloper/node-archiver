# Why: `onGlobError` in `lib/core.js`

`lib/core.js` defines `onGlobError` twice, once inside `Archiver#directory()` and once inside `Archiver#glob()`. Both copies have the same body:

```js
function onGlobError(err) {
  this.emit("error", err);
}
```

Both methods attach it to their readdir-glob stream with `globber.on("error", onGlobError.bind(this));`.

The tests are in `test/keeper-core-on-glob-error-2.js`. They replace `ReaddirGlob.prototype._next` with a stub so the glob stream emits a known error.

## Behaviours

### re-emits-glob-error-as-error-event

**What it does:** When it gets an error, `onGlobError` emits an `"error"` event on the object it is bound to (`this`). The error is the only argument of that event. The archiver does not emit a `"warning"` for it.

**Tests that lock it in:**
- `glob(): re-emits a glob error as an 'error' event with the error as the only argument`
- `directory(): re-emits a glob error as an 'error' event with the error as the only argument`

**Reasons:** The dossier gives no written reason for this behaviour. See "Questions for the main author".

### passes-glob-error-unwrapped

**What it does:** `onGlobError` passes the glob error object on unchanged. It does not wrap it in an `ArchiverError`, and it adds no message, `code` or `data`. Listeners get the same object the glob stream emitted.

**Test that locks it in:** `glob(): forwards the glob error object unchanged, without an archiver code, message or data`

**Reasons:** The dossier gives no written reason for this behaviour. See "Questions for the main author" and "Looks wrong, please confirm".

### depends-on-this-binding

**What it does:** `onGlobError` emits on `this`, not on a captured archiver instance. It reaches the archiver's listeners only because `glob()` attaches it as `onGlobError.bind(this)`. The listener on the glob stream is a bound function named `bound onGlobError`. If you call it with some other `this`, it still emits on the archiver.

**Test that locks it in:** `glob(): attaches onGlobError to the glob stream bound to the archiver, so the call-site this is ignored`

**Reasons:** The dossier gives no written reason for this behaviour. See "Questions for the main author".

## Questions for the main author

- **re-emits-glob-error-as-error-event:** Why are glob errors emitted as a fatal "error" event and not as a "warning" event, which some other non-fatal problems may use? Was stopping the archive on any glob failure intended?
- **passes-glob-error-unwrapped:** The error codes change was meant to "allow for more granular handling/reporting of errors". Why does onGlobError pass the raw glob error through and not wrap it in an error with a code? Should callers expect glob errors to have no archiver error code?
- **depends-on-this-binding:** onGlobError relies on being called with `this` bound to the archiver instance. Is binding it, for example with .bind(this) when it is attached to the glob stream, the only intended way to use it, and should a test lock that in?

## Looks wrong, please confirm

- **passes-glob-error-unwrapped:** Other archiver failures are raised as `ArchiverError` objects, which have a `code` from `lib/error.js`. Glob errors reach `"error"` listeners as raw errors with no archiver code. Please confirm whether this is intended.
