# Why `Archiver.directory` (lib/core.js) behaves as it does

This note records how `Archiver.directory` behaves today. The tests in
`test/keeper-core-directory.js` (suite `keeper: Archiver#directory`) lock it in.

The dossier gives no accepted reason for any of these behaviours. No commit
message or pull request quote explains them. Each section says this, and the
open questions are listed under "Questions for the main author".

## Behaviours

### rejects-after-finalize-or-abort

- **What it does:** If `finalize` has been called or the archive was aborted, `directory` emits an `'error'` event with an `ArchiverError` of code `QUEUECLOSED`, queues nothing, and returns the archiver instance.
- **Test:** `emits QUEUECLOSED, queues nothing and returns this after finalize or abort`
- **Reasons:** None recorded. A quote from PR 256 was offered and rejected, because it speaks only generally of granular error reporting.

### requires-nonempty-string-dirpath

- **What it does:** If `dirpath` is not a string or is an empty string, `directory` emits an `'error'` event with an `ArchiverError` of code `DIRECTORYDIRPATHREQUIRED`, queues nothing, and returns the archiver instance.
- **Test:** `emits DIRECTORYDIRPATHREQUIRED for a non-string or empty dirpath`
- **Reasons:** None recorded. A quote from PR 256 was offered and rejected, because it gives only a general goal of granular error handling.

### destpath-false-places-at-root

- **What it does:** When `destpath` is exactly `false`, entries get an empty prefix, so the directory's contents are placed at the archive root.
- **Test:** `places entries at the archive root when destpath is exactly false`
- **Reasons:** None recorded.

### destpath-defaults-to-dirpath

- **What it does:** When `destpath` is not a string and not `false` (for example `undefined` or a number), every entry uses `dirpath` itself as its prefix.
- **Test:** `uses dirpath as prefix when destpath is not a string and not false`
- **Reasons:** None recorded.

### non-object-data-replaced-with-empty

- **What it does:** When `data` is neither a function nor of type `'object'`, it is replaced with `{}`. Each entry gets a shallow copy of `data` with these fields set:
  - `name`: the path relative to `dirpath`
  - `prefix`: `destpath`
  - `stats`: the file's stat
  - `callback`: a function that resumes the directory walk
- **Test:** `replaces non-object data with {} and gives each entry a shallow copy with name, prefix, stats and callback`
- **Reasons:** None recorded.

### data-function-false-skips-entry

- **What it does:** When `data` is a function, it is called with each entry's data. If it returns `false`, the entry is skipped and the walk continues. If it returns an object, that object is used as the entry data.
- **Test:** `skips entries when the data function returns false and uses a returned object`
- **Reasons:** None recorded.

### data-function-invalid-return-stalls (looks wrong)

- **What it does:** Suppose the data function throws, or returns a value that is neither `false` nor of type `'object'`. Then `directory` emits an `'error'` event (`DIRECTORYFUNCTIONINVALIDDATA` for a bad return value) and does not resume the paused walk. The pending counter is never decremented, so the archive cannot finalize on its own.
- **Test:** `stalls the walk and never releases pending when the data function returns invalid data or throws`
- **Reasons:** None recorded. A quote from PR 256 was offered and rejected, because it describes error reporting only in general.

### includes-dotfiles

- **What it does:** The walk includes files and directories whose names start with a dot.
- **Test:** `includes dotfiles and dot directories`
- **Reasons:** None recorded.
- **Observation from the code:** `globOptions` sets `dot: true`, but `directory` passes no pattern to `readdir-glob`. Without a pattern every entry matches, so dotfiles are included whatever that option says.

### walk-errors-emitted

- **What it does:** Errors raised by the directory walk are re-emitted as `'error'` events on the archiver. Nothing extra is done with the pending counter.
- **Test:** `re-emits walk errors as archiver errors without touching pending` (the test makes an unreadable directory to trigger the error, and is skipped on Windows and when running as root)
- **Reasons:** None recorded.
- **Observation from the dependency source:** `readdir-glob` aborts and emits `'error'` without emitting `'end'`. The test sees that pending is still held after an `EACCES` walk error.

### pending-released-on-walk-end

- **What it does:** `directory` increments the pending counter before walking. When the walk ends it decrements the counter and checks whether the archive can finalize. So a `finalize` called earlier completes only after the walk finishes.
- **Test:** `holds pending during the walk so an earlier finalize completes after the walk`
- **Reasons:** None recorded.

### returns-this

- **What it does:** `directory` always returns the archiver instance synchronously, so calls can be chained. Entries are added asynchronously.
- **Test:** `returns this synchronously and adds entries asynchronously`
- **Reasons:** None recorded.

## Questions for the main author

- **destpath-false-places-at-root:** Why is only the exact value `false` treated as 'place at archive root', rather than also accepting an empty string or `null`?
- **destpath-defaults-to-dirpath:** Why does a missing `destpath` default to the full `dirpath` (which may be absolute or contain `..`) rather than the directory's base name?
- **non-object-data-replaced-with-empty:** Was it intended that `null` passes the `typeof 'object'` check and is used as data, and why is `callback` exposed on entry data for resuming the walk?
- **data-function-false-skips-entry:** What use case led to letting the data function return `false` to filter out entries?
- **data-function-invalid-return-stalls:** When the data function throws or returns invalid data, the walk stays paused and the pending count is never released; is it intended that the archive then never finalizes?
- **includes-dotfiles:** Why are dotfiles included by default, and was an option to exclude them ever considered?
- **walk-errors-emitted:** If the directory walk emits an error, is it guaranteed to still emit 'end' so the pending count is released, or can a walk error leave finalize waiting?
- **pending-released-on-walk-end:** Why is pending released when the walk ends rather than when the last queued entry has been appended?
- **returns-this:** Is the synchronous return of the instance (with asynchronous entry addition) part of the intended public contract?
- **rejects-after-finalize-or-abort:** Why does `directory` emit `QUEUECLOSED`, queue nothing, and return the instance once `finalize` has been called or the archive was aborted? A quote from PR 256 was offered but rejected: it speaks only generally of granular error reporting.
- **requires-nonempty-string-dirpath:** Why does `directory` emit `DIRECTORYDIRPATHREQUIRED`, queue nothing, and return the instance when `dirpath` is not a non-empty string? A quote from PR 256 was offered but rejected: it gives only a general goal of granular error handling.
- **data-function-invalid-return-stalls:** Why does an invalid or throwing data function leave the walk paused and the pending counter unreleased? A quote from PR 256 was offered but rejected: it describes error reporting only in general.

## Looks wrong, please confirm

- **data-function-invalid-return-stalls:** When the data function throws or returns a value that is neither `false` nor an object, `directory` emits an `'error'` event and returns from the match handler. It never calls `globber.resume()`. The walk stays paused and `_pending` is never decremented, so a pending `finalize()` never completes. The test locks this in by checking that `_pending` stays at `1` and the archive is not finalized after the error. Please confirm whether this is intended.
