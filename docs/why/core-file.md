# Why `Archiver.file` behaves the way it does

Scope: `Archiver.prototype.file(filepath, data)` in `lib/core.js`, at commit `52d1d349dfa2`.
Tests: `test/keeper-core-file.js` (suite "keeper: Archiver#file").

Today's code:

```js
file(filepath, data) {
  if (this._state.finalize || this._state.aborted) {
    this.emit("error", new ArchiverError("QUEUECLOSED"));
    return this;
  }
  if (typeof filepath !== "string" || filepath.length === 0) {
    this.emit("error", new ArchiverError("FILEFILEPATHREQUIRED"));
    return this;
  }
  this._append(filepath, data);
  return this;
}
```

## Behaviours

### rejects-after-finalize

- **What it does:** When the archive has been finalized (`this._state.finalize` is truthy), `file()` emits an `'error'` event with an `ArchiverError` of code `QUEUECLOSED`, appends nothing, and returns the archiver instance.
- **Test:** "emits QUEUECLOSED and appends nothing after finalize"
- **Reasons:** None recorded. One reason was offered and rejected (see the questions below).

### rejects-after-abort

- **What it does:** When the archive has been aborted (`this._state.aborted` is truthy), `file()` emits an `'error'` event with an `ArchiverError` of code `QUEUECLOSED`, appends nothing, and returns the archiver instance.
- **Test:** "emits QUEUECLOSED and appends nothing after abort"
- **Reasons:** None recorded. One reason was offered and rejected (see the questions below).

### queue-closed-checked-before-filepath

- **What it does:** The closed-queue check runs before filepath validation. If you call `file()` with an invalid filepath after finalize or abort, it emits `QUEUECLOSED`, not `FILEFILEPATHREQUIRED`.
- **Test:** "checks the closed queue before validating filepath"
- **Reasons:** None recorded.

### requires-nonempty-string-filepath

- **What it does:** When `filepath` is not a string, or is an empty string, `file()` emits an `'error'` event with an `ArchiverError` of code `FILEFILEPATHREQUIRED`, appends nothing, and returns the archiver instance.
- **Test:** "emits FILEFILEPATHREQUIRED for a missing, empty or non-string filepath"
- **Reasons:** None recorded. One reason was offered and rejected (see the questions below).

### errors-emitted-not-thrown

- **What it does:** Invalid calls to `file()` never throw. Errors are reported only through the `'error'` event, and the method still returns the archiver instance.
- **Test:** "reports invalid calls through the error event without throwing"
- **Reasons:** None recorded.

### appends-filepath-and-data

- **What it does:** When the queue is open and `filepath` is a non-empty string, `file()` calls `this._append(filepath, data)`. It passes `data` through unchanged without validating it, then returns the archiver instance so calls can be chained.
- **Test:** "passes filepath and data unchanged to _append and returns this"
- **Reasons:** None recorded.

## Questions for the main author

- **queue-closed-checked-before-filepath:** Is it intended that the closed-queue check takes priority over filepath validation, so callers see QUEUECLOSED even when the filepath is also invalid?
- **errors-emitted-not-thrown:** Why does file() report invalid arguments by emitting an 'error' event and returning this, rather than throwing synchronously?
- **appends-filepath-and-data:** file() passes data to _append without checking it. Is validation of data deliberately left to _append, and what should happen if data is missing or not an object?
- **rejects-after-finalize:** Why does it behave like this: "When the archive has been finalized (this._state.finalize is truthy), file() emits an 'error' event with an ArchiverError of code QUEUECLOSED, does not append anything, and returns the archiver instance."? A reason was offered but rejected on review. The quote is in PR 256, but it only says the error codes should allow more granular error reporting. It does not explain why file() rejects calls after finalize or why it uses QUEUECLOSED.
- **rejects-after-abort:** Why does it behave like this: "When the archive has been aborted (this._state.aborted is truthy), file() emits an 'error' event with an ArchiverError of code QUEUECLOSED, does not append anything, and returns the archiver instance."? A reason was offered but rejected on review. The quote is in PR 256, but it is a general remark about error reporting. It does not explain why file() rejects calls after an abort.
- **requires-nonempty-string-filepath:** Why does it behave like this: "When filepath is not a string or is an empty string, file() emits an 'error' event with an ArchiverError of code FILEFILEPATHREQUIRED, does not append anything, and returns the archiver instance."? A reason was offered but rejected on review. The quote is in PR 256, but it does not say why filepath must be a non-empty string or why FILEFILEPATHREQUIRED is emitted. It only describes the purpose of error codes in general.

## Looks wrong, please confirm

None. The dossier marks no behaviour as looking wrong.
