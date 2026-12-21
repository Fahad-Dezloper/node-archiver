# Why `Tar.append` behaves the way it does

`Tar.append(source, data, callback)` in `lib/plugins/tar.js` adds one entry to
the tar-stream pack engine. Each behaviour below is locked in by a test in
`test/keeper-tar-append.js` (suite "keeper: Tar.append"). The tests swap
`tar.engine` for a recorder so they can see what is passed to `engine.entry`.

## Behaviours

### sets-mtime-from-date

**What it does:** Before writing any entry, `append` copies `data.date` into
`data.mtime`, changing the `data` object the caller passed in. If `data.date` is
missing, `data.mtime` becomes `undefined`.

**Test:** "copies data.date into data.mtime on the caller's object, undefined when date is missing"

**Reasons:**

- "mtime is required for tar-stream." (commit c17ef49c07e27446f0bd1b8789942e0a246571a5)

### buffer-source-written-directly

**What it does:** When `data.sourceType` is `"buffer"`, the source is passed
straight to `engine.entry` as the entry body. The callback is called with the
entry error (if any) and the `data` object once the entry is written.

**Test:** "passes a buffer source straight to engine.entry and calls back with error and data"

**Reasons:** None recorded. See "Questions for the main author".

### stream-with-stats-pipes-into-entry

**What it does:** When `data.sourceType` is `"stream"` and `data.stats` is set,
`data.size` is overwritten with `data.stats.size`. The source stream is then
piped into an entry stream from `engine.entry` without buffering. The callback
is called with the error and `data` when that entry finishes.

**Test:** "pipes a stream with stats into an entry stream and overwrites data.size with stats.size"

**Reasons:** None recorded. See "Questions for the main author".

### stream-without-stats-is-buffered

**What it does:** When `data.sourceType` is `"stream"` and `data.stats` is not
set, the whole stream is collected into memory with `collectStream`. The
resulting buffer is then written as the entry body.

**Test:** "buffers a stream without stats with collectStream and writes the buffer as the entry body"

**Reasons:** None recorded. See "Questions for the main author".

### collect-error-skips-entry

**What it does:** If collecting a stream without stats fails, the callback is
called with only the error (no `data` argument), and no entry is written.

**Test:** "calls back with only the error and writes no entry when collecting a stream fails"

**Reasons:** None recorded. See "Questions for the main author".

### unknown-source-type-never-calls-back

**What it does:** If `data.sourceType` is neither `"buffer"` nor `"stream"`,
`append` writes nothing and never calls the callback.

**Test:** "writes nothing and never calls back for an unknown sourceType"

**Reasons:** None recorded. See "Questions for the main author" and "Looks
wrong, please confirm".

## Questions for the main author

- **buffer-source-written-directly:** Why does the callback receive the data
  object as its second argument after the entry is written? What do callers
  rely on it for?
- **stream-with-stats-pipes-into-entry:** Is data.stats.size used to set
  data.size because tar-stream needs the size up front to stream an entry?
  Should a size given by the caller ever take priority over stats.size?
- **stream-without-stats-is-buffered:** Is the whole stream buffered when stats
  are missing because the entry size must be known before writing the header?
  Was the memory cost for large streams considered acceptable?
- **collect-error-skips-entry:** Is it intended that the callback gets no data
  argument when collecting the stream fails, unlike the other error paths?
- **unknown-source-type-never-calls-back:** Is it guaranteed upstream that
  sourceType is always "buffer" or "stream"? Or should append call back with an
  error for other values instead of never calling back?

## Looks wrong, please confirm

- **unknown-source-type-never-calls-back:** For any `sourceType` other than
  `"buffer"` or `"stream"`, `append` returns without writing an entry and
  without calling the callback, so a caller waiting on that callback would wait
  forever. The test locks in today's behaviour. Please confirm whether this is
  intended or whether `append` should call back with an error.
