# Why `Archiver.append` (lib/core.js) behaves as it does

This note describes how `append(source, data)` in `lib/core.js` behaves at commit
`52d1d349dfa2`. Each behaviour is covered by a test in
`test/keeper-core-append.js`. The tests build a bare core `Archiver`, swap its
internal queue for one that only records pushed tasks, and collect `'error'`
events.

None of the behaviours below has a reason backed by evidence. Each reason that
was offered got rejected in review, so no reasons are listed. The open
questions are in "Questions for the main author".

## Behaviours

### rejects-after-finalize-or-abort

- **What it does:** If the archive has already been finalized or aborted
  (`this._state.finalize || this._state.aborted`), append emits an `'error'`
  event with an `ArchiverError` of code `QUEUECLOSED`. It does not queue the
  entry, does not increment `_entriesCount`, and returns the archiver instance.
- **Test:** `rejects with QUEUECLOSED after finalize or abort without queueing or counting`
- **Reasons:** None recorded.

### errors-emitted-not-thrown

- **What it does:** Every validation failure in append is reported by emitting
  `'error'` on the archiver, not by throwing. Append still returns the archiver
  instance, so calls stay chainable.
- **Test:** `emits validation errors instead of throwing and still returns the archiver`
- **Reasons:** None recorded.

### requires-non-empty-entry-name

- **What it does:** After `_normalizeEntryData`, if `data.name` is not a string
  or is an empty string, append emits `'error'` with an `ArchiverError` of code
  `ENTRYNAMEREQUIRED` and queues nothing.
- **Test:** `rejects a missing, non-string or empty entry name with ENTRYNAMEREQUIRED`
- **Reasons:** None recorded.
- **Observed while testing:** A non-string name that is truthy, such as a
  number, never reaches this check. `_normalizeEntryData` passes it to
  `sanitizePath`, which throws `TypeError: expected path to be a string`. The
  test therefore covers only missing, `null`, `false` and empty-string names.

### rejects-directory-when-unsupported

- **What it does:** If `data.type` is `'directory'` and `_supportsDirectory` is
  false, append emits `'error'` with an `ArchiverError` of code
  `DIRECTORYNOTSUPPORTED`. The error data holds the entry name (after
  normalization, which adds a trailing slash, e.g. `{ name: "dir/" }`). Nothing
  is queued.
- **Test:** `rejects a directory entry with DIRECTORYNOTSUPPORTED carrying the name when the format lacks directory support`
- **Reasons:** None recorded.

### directory-check-before-source-check

- **What it does:** The checks run in this order: queue state, name, directory
  support, then source. An unsupported directory entry with an invalid source
  reports `DIRECTORYNOTSUPPORTED`, not `INPUTSTEAMBUFFERREQUIRED`. A closed
  queue reports `QUEUECLOSED` before any other check.
- **Test:** `checks queue state first and directory support before the source`
- **Reasons:** None recorded.

### rejects-non-buffer-non-stream-source

- **What it does:** After `normalizeInputSource`, if the source is neither a
  Buffer nor a stream, append emits `'error'` with an `ArchiverError` of code
  `INPUTSTEAMBUFFERREQUIRED` (spelled without the R in STREAM). The error data
  holds the entry name. Nothing is queued.
- **Test:** `rejects a source that is neither Buffer nor stream with INPUTSTEAMBUFFERREQUIRED carrying the name`
- **Reasons:** None recorded.

### sets-source-type

- **What it does:** For a valid entry, append sets `data.sourceType` to
  `'buffer'` when the normalized source is a Buffer and to `'stream'` when it is
  a stream. `normalizeInputSource` (lib/utils.js) turns `null` and strings into
  Buffers, so those also get `'buffer'`.
- **Test:** `sets sourceType to buffer for Buffer sources and stream for stream sources`
- **Reasons:** None recorded.

### queues-valid-entry-and-counts-it

- **What it does:** For a valid entry, append increments `_entriesCount` by one,
  pushes `{ data, source }` (normalized data and normalized source) onto
  `_queue`, and returns the archiver instance.
- **Test:** `counts a valid entry and queues its normalized data and source`
- **Reasons:** None recorded.

## Questions for the main author

- **rejects-directory-when-unsupported:** Which formats leave _supportsDirectory
  false, and was emitting DIRECTORYNOTSUPPORTED (rather than silently skipping
  the directory entry) a deliberate choice?
- **directory-check-before-source-check:** Is the order of checks in append
  (queue state, name, directory support, then source type) intentional, and
  should tests rely on which error is reported when several apply?
- **rejects-non-buffer-non-stream-source:** The error code is spelled
  INPUTSTEAMBUFFERREQUIRED. Is this spelling kept on purpose for compatibility
  with callers that match on the code?
- **sets-source-type:** What does normalizeInputSource convert (for example
  strings or null) into a Buffer or stream, and why is that done in append
  rather than left to the caller?
- **queues-valid-entry-and-counts-it:** Why is _entriesCount incremented at
  queue time rather than when the entry is actually processed, and how is that
  count used later?
- **rejects-after-finalize-or-abort:** Why does append, once the archive has
  been finalized or aborted, emit an 'error' event with an ArchiverError of
  code QUEUECLOSED, skip queueing and counting the entry, and return the
  archiver instance? (The reason offered was rejected: it was a general remark
  about error codes allowing granular reporting, not an explanation of this
  behaviour.)
- **errors-emitted-not-thrown:** Why are validation failures in append emitted
  as 'error' events rather than thrown, with append still returning the
  archiver instance? (The reason offered was rejected: the quote was not word
  for word, and it does not say what "consistency" means.)
- **requires-non-empty-entry-name:** Why does append reject an entry whose
  normalized data.name is not a string or is empty, with ENTRYNAMEREQUIRED?
  (The reason offered was rejected: it was a generic statement about granular
  error reporting, not an explanation of why a name is required.)

## Looks wrong, please confirm

The dossier marks none of these behaviours as looking wrong.
