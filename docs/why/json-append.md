# Why `Json.append` behaves as it does

`Json.append(source, data, callback)` in `lib/plugins/json.js` records an entry for the JSON test format.
All tests are in `test/keeper-json-append.js`, in the suite `keeper: Json.append`.

No reason was written down for any of these behaviours. One reason was offered for the first behaviour and then rejected (see the questions below), so none is listed here. The questions for the main author follow.

## Behaviours

### buffer-source-records-size-and-crc32

- **What it does:** When `data.sourceType` is `"buffer"`, append uses the source directly. It sets `data.size` to the buffer's length and `data.crc32` to the unsigned CRC32 of the buffer, pushes `data` onto `this.files` and calls `callback(null, data)`.
- **Test:** `records size and unsigned crc32 for a buffer source and calls back`
- **Reasons:** None recorded.

### stream-source-collected-before-recording

- **What it does:** When `data.sourceType` is `"stream"`, append first reads the whole stream into a buffer with `collectStream`. Then it records size and crc32, pushes `data` onto `this.files` and calls `callback(null, data)`.
- **Test:** `collects a stream source before recording size and crc32`
- **Reasons:** None recorded.

### stream-error-skips-recording

- **What it does:** If reading the stream fails, append calls only `callback(err)`. It does not push `data` onto `this.files`, and `data.crc32` stays `0`.
- **Test:** `calls back with only the error and records nothing when the stream fails`
- **Reasons:** None recorded.

### crc32-reset-before-processing

- **What it does:** append sets `data.crc32` to `0` synchronously, before it reads the source. This changes the caller's `data` object even when the source type is not handled or the stream fails.
- **Test:** `sets data.crc32 to 0 synchronously before reading the source`
- **Reasons:** None recorded.

### unknown-source-type-never-calls-back

- **What it does:** If `data.sourceType` is anything other than `"buffer"` or `"stream"` (for example a symlink or directory entry), append only sets `data.crc32` to `0`. It never calls the callback and never adds the entry to `this.files`.
- **Test:** `never calls back nor records an entry for an unknown source type`
- **Reasons:** None recorded.

### size-defaults-to-zero-without-length

- **What it does:** If the collected source has no truthy length, `data.size` is set to `0` (code: `sourceBuffer.length || 0`).
- **Test:** `sets data.size to 0 when the source has no truthy length`
- **Reasons:** None recorded.

### callback-receives-same-mutated-object

- **What it does:** The callback receives the same `data` object that was passed in, now with `size` and `crc32` set. The same object reference is stored in `this.files`.
- **Test:** `passes and stores the same mutated data object`
- **Reasons:** None recorded.

## Questions for the main author

- **buffer-source-records-size-and-crc32:** Is recording size and crc32 on each entry meant to let tests check entry contents without a real archive format? Are other fields expected too?
- **buffer-source-records-size-and-crc32:** Why does it behave like this: "When data.sourceType is "buffer", append uses the source directly: it sets data.size to the buffer's length, sets data.crc32 to the unsigned CRC32 of the buffer, pushes data onto this.files and calls callback(null, data)."? A reason was offered, but the Skeptic rejected it. The quote is a real part of the commit message, but the message "json: new module for archive independent testing." only says that a module was added. It does not explain why size and crc32 are recorded on each entry, so it is not a reason for the behaviour.
- **stream-source-collected-before-recording:** Was buffering the whole stream in memory with collectStream chosen on purpose, given that this plugin is only used for testing?
- **stream-error-skips-recording:** When a stream errors, should the entry still be left out of this.files, with crc32 left at 0 on the caller's data object?
- **crc32-reset-before-processing:** Why is data.crc32 set to 0 before the source is read? Is it a placeholder for consumers that read the entry before append finishes?
- **unknown-source-type-never-calls-back:** Should append call back, or report an error, for source types other than buffer and stream, such as the symlink entries added in the symlink support work? Today the callback is never called for them.
- **size-defaults-to-zero-without-length:** In which case can the collected source lack a length, so that the fallback to 0 for data.size is needed?
- **callback-receives-same-mutated-object:** Do callers rely on append changing and returning the very same data object, rather than a copy?

## Looks wrong, please confirm

- **unknown-source-type-never-calls-back:** For any `sourceType` other than `"buffer"` or `"stream"` (for example `"symlink"`), the callback is never called and the entry is never added to `this.files`. A caller that waits for the callback would wait forever. The test `never calls back nor records an entry for an unknown source type` locks in today's behaviour. Please confirm whether this is intended.
