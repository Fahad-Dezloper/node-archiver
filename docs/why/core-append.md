# Why `Archiver.append` (lib/core.js) behaves as it does

This note records how `Archiver.append` in `lib/core.js` behaves today and the
reasons on record for it. The behaviours are locked in by tests in
`test/keeper-core-append.js`.

No reason was accepted for any of these behaviours. All of them are listed
under "Questions for the main author".

## Behaviours

### rejects-after-finalize-or-abort

**What it does:** Once the archive has been finalized or aborted, `append` emits
an `'error'` event with an `ArchiverError` of code `QUEUECLOSED`, returns the
archiver instance, and does not queue the entry or increase the entry count.

**Tests:**
- `emits QUEUECLOSED and queues nothing after finalize`
- `emits QUEUECLOSED and queues nothing after abort`

**Reasons:** None on record.

### requires-entry-name

**What it does:** After `_normalizeEntryData`, if `data.name` is not a string or
is an empty string, `append` emits an `'error'` event with an `ArchiverError` of
code `ENTRYNAMEREQUIRED`, returns the archiver instance, and queues nothing. This
check runs before the source is checked, so an entry with no name and an invalid
source reports only `ENTRYNAMEREQUIRED`.

**Test:** `emits ENTRYNAMEREQUIRED for a missing or empty name, before checking the source`

**Reasons:** None on record.

### rejects-directory-when-unsupported

**What it does:** If `data.type` is `'directory'` and `_supportsDirectory` is
falsy (the default on the base `Archiver` class), `append` emits an `'error'`
event with an `ArchiverError` of code `DIRECTORYNOTSUPPORTED`. The error's `data`
is `{ name: data.name }`, holding the normalized name with a trailing `/`.
`append` returns the archiver instance and queues nothing.

**Test:** `emits DIRECTORYNOTSUPPORTED with the entry name when _supportsDirectory is falsy`

**Reasons:** None on record.

### requires-buffer-or-stream-source

**What it does:** After `normalizeInputSource` (which turns `null` into an empty
Buffer and a string into a Buffer, and pipes a stream through a `PassThrough`),
if the source is neither a Buffer nor a stream, `append` emits an `'error'`
event with an `ArchiverError` of code `INPUTSTEAMBUFFERREQUIRED` (with no `R` in
`STEAM`) and data `{ name: data.name }`. It returns the archiver instance and
queues nothing.

**Test:** `emits INPUTSTEAMBUFFERREQUIRED with the entry name for a source that is neither Buffer nor stream`

**Reasons:** None on record.

### sets-source-type

**What it does:** `append` sets `data.sourceType` to `'buffer'` when the
normalized source is a Buffer, and to `'stream'` when it is a stream. The Buffer
check comes first. String and `null` sources become Buffers, so they get
`'buffer'`.

**Test:** `sets data.sourceType to buffer for Buffer, string and null sources and to stream for streams`

**Reasons:** None on record.

### emits-errors-instead-of-throwing

**What it does:** `append` does not throw for invalid input or a closed queue.
It reports each problem by emitting an `'error'` event on the archiver and
returning the archiver instance. (The test attaches an `'error'` listener, as a
caller of an event emitter would.)

**Test:** `does not throw for invalid input or a closed queue and emits error events instead`

**Reasons:** None on record.

### queues-entry-and-counts

**What it does:** For a valid entry, `append` increments `_entriesCount` and
pushes an object `{ data, source }` onto the internal queue (`this._queue`). It
does not process the entry right away.

**Test:** `increments _entriesCount and pushes { data, source } onto the queue`

**Reasons:** None on record.

### returns-this-for-chaining

**What it does:** `append` returns the archiver instance on every path, success
and error alike, so calls can be chained even after one of them emits an error.

**Test:** `returns the archiver instance on success and error paths so calls chain`

**Reasons:** None on record.

## Questions for the main author

- **rejects-after-finalize-or-abort:** Why does append also refuse entries after an abort, emitting the same QUEUECLOSED code as after finalize, rather than a separate code or silently ignoring them?
- **requires-buffer-or-stream-source:** Is the spelling of the error code INPUTSTEAMBUFFERREQUIRED intentional, and should it be kept as-is because callers may match on it?
- **sets-source-type:** Why is the source type recorded on data.sourceType here, and why is a Buffer checked before a stream?
- **returns-this-for-chaining:** Is returning the archiver instance even on error paths a deliberate part of the API so that chained append calls keep working after an emitted error?
- **requires-entry-name:** Why is the entry name validated before the source, so that an entry with both a missing name and an invalid source reports only ENTRYNAMEREQUIRED?
- **rejects-after-finalize-or-abort:** Why does it behave like this: "When the archive has been finalized or aborted, append emits an 'error' event with an ArchiverError of code QUEUECLOSED, returns the archiver instance, and does not queue the entry or increase the entry count."? A reason was offered but rejected on review: the quote is in PR 256, but it is a general statement about error codes. It does not explain why append refuses entries after finalize or abort, or why both share the QUEUECLOSED code.
- **requires-entry-name:** Why does it behave like this: "After normalizing the entry data, if data.name is not a string or is an empty string, append emits an 'error' event with an ArchiverError of code ENTRYNAMEREQUIRED, returns the archiver instance, and queues nothing. This check runs before the source is validated."? A reason was offered but rejected on review: the quote is real and in PR 256, but it only says error codes allow more granular reporting. It does not explain why an entry name is required or why this check comes before the source check.
- **rejects-directory-when-unsupported:** Why does it behave like this: "If data.type is 'directory' and the archiver does not support directories (_supportsDirectory is falsy), append emits an 'error' event with an ArchiverError of code DIRECTORYNOTSUPPORTED carrying the entry name, returns the archiver instance, and queues nothing."? A reason was offered but rejected on review: the quote is a generic remark about error codes in PR 256. It says nothing about why directory entries are refused when the archiver does not support them.
- **requires-buffer-or-stream-source:** Why does it behave like this: "After normalizeInputSource, if the source is neither a Buffer nor a stream, append emits an 'error' event with an ArchiverError of code INPUTSTEAMBUFFERREQUIRED (spelled without the 'R' in STREAM) carrying the entry name, returns the archiver instance, and queues nothing."? A reason was offered but rejected on review: the quote is a generic remark about error codes. It does not explain why only a Buffer or stream is accepted as a source, nor the spelling of the error code.
- **emits-errors-instead-of-throwing:** Why does it behave like this: "append never throws for invalid input or a closed queue; it reports every such problem by emitting an 'error' event on the archiver and returning the archiver instance."? A reason was offered but rejected on review: the quoted commit message fragment is vague. It does not say which inconsistency was meant, and it does not show that the change concerned append's error reporting rather than other code in core.
- **queues-entry-and-counts:** Why does it behave like this: "For a valid entry, append increments _entriesCount and pushes an object { data, source } onto the internal queue instead of processing the entry synchronously."? A reason was offered but rejected on review: the quote explains the switch to the async module for the queue in general. It does not explain why append counts entries and pushes an object with data and source onto the queue.

## Looks wrong, please confirm

- **requires-buffer-or-stream-source:** The error code is spelled
  `INPUTSTEAMBUFFERREQUIRED`, with no `R` in `STREAM`, both in `lib/core.js` and
  in the `ERROR_CODES` table in `lib/error.js`. The test locks in this spelling
  as it is today. Please confirm whether the spelling is intended, and whether it
  must stay as it is because callers may match on it.
