# Why `Archiver.append` (lib/core.js) behaves as it does

This note records how `Archiver.append` in `lib/core.js` behaves today and the
reasons on record for it. The tests in `test/keeper-core-append.js` lock in each
behaviour.

The dossier has no accepted reason for any of these behaviours, so every one of
them is listed under "Questions for the main author".

## Behaviours

### rejects-after-finalize-or-abort

**What it does:** Once the archive has been finalized or aborted
(`this._state.finalize || this._state.aborted`), `append` emits an `'error'`
event with an `ArchiverError` of code `QUEUECLOSED`, queues nothing, does not
increment `_entriesCount`, and returns the archiver instance.

**Tests:**
- `emits QUEUECLOSED and queues nothing after finalize`
- `emits QUEUECLOSED and queues nothing after abort`

**Reasons:** None on record.

### emits-errors-instead-of-throwing

**What it does:** Every validation failure in `append` is reported by emitting
an `'error'` event on the archiver, not by throwing. `append` then returns early.

**Test:** `reports validation failures as error events instead of throwing`

**Reasons:** None on record.

### errors-carry-codes

**What it does:** The errors that `append` emits are `ArchiverError` instances
identified by a code: `QUEUECLOSED`, `ENTRYNAMEREQUIRED`,
`DIRECTORYNOTSUPPORTED` or `INPUTSTEAMBUFFERREQUIRED`. The
`DIRECTORYNOTSUPPORTED` and `INPUTSTEAMBUFFERREQUIRED` errors also carry
`{ name: data.name }` as their data.

**Test:** `emits ArchiverError instances with codes, and the entry name for directory and source errors`

**Reasons:** None on record.

### requires-non-empty-string-name

**What it does:** After `_normalizeEntryData`, if `data.name` is not a string or
is an empty string, `append` emits an `ENTRYNAMEREQUIRED` error and returns the
archiver instance without queueing anything.

**Test:** `emits ENTRYNAMEREQUIRED for a missing or empty name and queues nothing`

**Reasons:** None on record.

### rejects-directory-when-unsupported

**What it does:** If the entry type is `'directory'` and `_supportsDirectory` is
falsy (it is `false` on the base `Archiver` class), `append` emits a
`DIRECTORYNOTSUPPORTED` error carrying the entry name and returns without
queueing anything. The name in the error is the normalized name, which ends in
`/` for a directory.

**Test:** `emits DIRECTORYNOTSUPPORTED when _supportsDirectory is falsy and queues nothing`

**Reasons:** None on record.

### requires-buffer-or-stream-source

**What it does:** After `normalizeInputSource`, if the source is neither a
Buffer nor a stream, `append` emits an error whose code is spelled
`INPUTSTEAMBUFFERREQUIRED` (`STEAM`, not `STREAM`) and returns without queueing
anything.

**Test:** `emits INPUTSTEAMBUFFERREQUIRED for a source that is neither Buffer nor stream`

**Reasons:** None on record.

### sets-source-type

**What it does:** On success, `append` sets `data.sourceType` to `'buffer'` when
the normalized source is a Buffer and to `'stream'` when it is a stream. A
string source is turned into a Buffer by `normalizeInputSource`, so it gets
`'buffer'`.

**Test:** `sets data.sourceType to buffer for Buffer sources and to stream for stream sources`

**Reasons:** None on record.

### counts-and-queues-entry

**What it does:** On success, `append` increments `_entriesCount` by one and
pushes `{ data, source }`, holding the normalized data and source, onto the
internal queue (`this._queue`).

**Test:** `increments _entriesCount by one and pushes { data, source } onto the queue`

**Reasons:** None on record.

### returns-this-for-chaining

**What it does:** `append` returns the archiver instance on every path, both
after an error and after a successful queue push, so calls can be chained.

**Test:** `returns the archiver instance after errors and after a successful push`

**Reasons:** None on record.

### validation-order

**What it does:** `append` checks in this order: closed queue, entry name,
directory support, then source type. Only the first check that fails emits an
error.

**Test:** `checks closed queue, then name, then directory support, then source, emitting only the first failure`

**Reasons:** None on record.

## Questions for the main author

- **rejects-after-finalize-or-abort:** Why does appending after finalize or abort emit QUEUECLOSED as an error event rather than being silently ignored or throwing synchronously?
- **requires-non-empty-string-name:** Why is the name checked after _normalizeEntryData rather than before, and should a name made only of whitespace also be rejected?
- **rejects-directory-when-unsupported:** Which formats leave _supportsDirectory false, and why is a directory entry an error there instead of being skipped?
- **requires-buffer-or-stream-source:** Is the spelling INPUTSTEAMBUFFERREQUIRED intentional, and is it kept for compatibility with callers who match on the code?
- **counts-and-queues-entry:** Why is the entries count incremented when the entry is queued rather than when it has been processed?
- **returns-this-for-chaining:** Is returning the instance on error paths meant to keep chained calls working after a failed append?
- **validation-order:** Is the order of the checks in append deliberate, for example so a closed queue is reported before any input problems?
- **emits-errors-instead-of-throwing:** Why does it behave like this: "Every validation failure in append is reported by emitting an 'error' event on the archiver rather than throwing, and append then returns early."? A reason was offered but rejected on review: the quote in commit d8021ad is actually "core: switch to events to ensure consistency.", so the quoted words appear in the source. But it is vague: it does not say what consistency is meant, nor that validation failures in append should be emitted rather than thrown.
- **errors-carry-codes:** Why does it behave like this: "The errors emitted by append are ArchiverError instances identified by a code (QUEUECLOSED, ENTRYNAMEREQUIRED, DIRECTORYNOTSUPPORTED, INPUTSTEAMBUFFERREQUIRED); DIRECTORYNOTSUPPORTED and INPUTSTEAMBUFFERREQUIRED also carry the entry name in their data."? A reason was offered but rejected on review: the quote is word for word in a comment on PR 256, but it is a hopeful remark about what error codes should allow, written on a work-in-progress PR. It says nothing about why these specific codes, the names in data, or the append checks exist.
- **sets-source-type:** Why does it behave like this: "On success, append sets data.sourceType to 'buffer' when the normalized source is a Buffer and to 'stream' when it is a stream."? No source explains it.

## Looks wrong, please confirm

No behaviour in the dossier is marked as looking wrong.
