# Why `onGlobMatch` in `lib/core.js` behaves the way it does

`onGlobMatch` is the `match` handler that `Archiver#directory` registers on its
`readdir-glob` globber (it is bound to the archiver with
`onGlobMatch.bind(this)`). It runs once for each file or directory the walk finds.

All tests below live in `test/keeper-core-on-glob-match.js`. They replace
`_append` on the archive instance so they can inspect what `onGlobMatch` hands
over. Each test checks the behaviour as it is today.

No reasons were recorded for any of these behaviours. The dossier has no commit
message or pull request quote that explains them, so this note gives none. The
open questions are listed below.

## Behaviours

### pauses-globber-per-match

- **What it does:** On each match, `globber.pause()` runs first, and
  `entryData.callback` is set to `globber.resume.bind(globber)`. The next match
  only arrives after the entry has been processed and that callback has been called.
- **Test:** `pauses the globber on each match and resumes it only through the entry callback`
- **Reasons:** None recorded.

### copies-shared-data-per-entry

- **What it does:** Each match gets `Object.assign({}, data)`, a shallow copy of
  the shared data object. `name` is set to `match.relative`, `prefix` to
  `destpath` and `stats` to `match.stat`. The shared object itself is not
  changed. Nested objects are still shared by reference.
- **Test:** `gives each match a shallow copy of the shared data with name, prefix and stats set`
- **Reasons:** None recorded.

### skips-entry-when-data-function-returns-false

- **What it does:** When a data function is given and returns `false`, the match
  is not appended and `globber.resume()` is called right away.
- **Test:** `skips a match and resumes the globber when the data function returns false`
- **Reasons:** None recorded.

### rejects-non-object-data-with-error-code

- **What it does:** When the data function returns a value that is neither
  `false` nor of type `object`, an `ArchiverError` with code
  `DIRECTORYFUNCTIONINVALIDDATA` and data `{ dirpath }` is thrown inside the
  `try` block and emitted as an `'error'` event. The match is not appended.
- **Test:** `emits DIRECTORYFUNCTIONINVALIDDATA with the dirpath when the data function returns a non-object`
- **Reasons:** None accepted. A quote from PR 256 was offered but was rejected
  as a reason, because it describes adding error codes in general, not this check.
  See the question below.

### emits-data-function-exceptions

- **What it does:** Any exception thrown by the data function is caught and
  emitted as an `'error'` event on `this` (the archiver) instead of being thrown.
  The match is not appended.
- **Test:** `emits an exception thrown by the data function as an error event`
- **Reasons:** None recorded.

### globber-stays-paused-after-error

- **What it does:** After the `catch` block emits the error, it runs `return`
  without calling `globber.resume()`. The glob stays paused, so no further
  matches arrive, `onGlobEnd` never runs and `_pending` is not decremented.
- **Test:** `leaves the globber paused after the data function throws`
- **Reasons:** None recorded.

### accepts-null-from-data-function

- **What it does:** `typeof null` is `'object'`, so a `null` return value passes
  the check and is passed to `_append` as the entry data.
- **Test:** `passes a null return value from the data function to _append`
- **Reasons:** None recorded.

### appends-absolute-path

- **What it does:** When the match is not ignored, it is appended with
  `this._append(match.absolute, entryData)`. When there is a data function,
  `entryData` is that function's return value, which is passed through as is.
- **Test:** `appends the match's absolute path with the data function's return value`
- **Reasons:** None recorded.

## Questions for the main author

- **pauses-globber-per-match:** Why does each match pause the globber and leave
  resuming to the entry callback? Is it meant to limit how many files are open
  or queued at once?
- **copies-shared-data-per-entry:** Is a shallow copy of the shared data enough
  here, or should nested objects in data also be kept separate per entry?
- **skips-entry-when-data-function-returns-false:** Is returning false from the
  data function the intended, documented way to leave a matched file out of the
  archive?
- **emits-data-function-exceptions:** Why are exceptions from the data function
  emitted as 'error' events instead of thrown? Does onGlobMatch always run with
  this bound to the archiver, so that this.emit works?
- **globber-stays-paused-after-error:** After an error is emitted, the globber
  is never resumed. Is the directory walk meant to stop for good at that point,
  or should it resume or be cleaned up?
- **accepts-null-from-data-function:** typeof null is 'object', so a null return
  value is passed to _append. Should null be rejected with
  DIRECTORYFUNCTIONINVALIDDATA like other non-object values?
- **appends-absolute-path:** When the data function returns a new object instead
  of changing the one it received, the callback, name, prefix and stats fields
  can be lost. Is the data function expected to always keep those fields?
- **rejects-non-object-data-with-error-code:** Why does a data function result
  that is neither false nor of type object lead to an ArchiverError with code
  DIRECTORYFUNCTIONINVALIDDATA and the dirpath being emitted as an 'error' event,
  with the match not appended? A quote from PR 256 was offered as the reason,
  but it was rejected: it only describes the general purpose of adding error
  codes (more granular error handling and reporting), not why this code rejects
  non-object data function results.

## Looks wrong, please confirm

- **globber-stays-paused-after-error:** After an invalid return value or an
  exception from the data function, the globber is never resumed. The rest of
  the directory is not walked, `onGlobEnd` does not run, and `_pending` stays
  raised, so `_maybeFinalize` is never called from this directory walk. Is this
  intended?
- **accepts-null-from-data-function:** A `null` return value gets past the
  `typeof entryData !== "object"` check and reaches `_append` as the entry data,
  while other non-object values are rejected with `DIRECTORYFUNCTIONINVALIDDATA`.
  Is this intended?
