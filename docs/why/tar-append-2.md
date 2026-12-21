# Why `append` in `lib/plugins/tar.js` behaves as it does

These notes cover the inner `append(err, sourceBuffer)` helper inside `Tar.prototype.append`. It runs for `sourceType: "buffer"` sources, and for `sourceType: "stream"` sources that have no `stats` (through `collectStream`). All tests are in `test/keeper-tar-append-2.js`.

## forwards-source-error

**What it does:** When `append` is called with an error, for example because the source stream emitted `error` while it was being collected, it calls `callback` with only that error and returns. No entry is added to the tar engine.

**Test:** `forwards a source error to callback alone and adds no entry`

**Reasons:** No reason was written down. See the questions below.

## adds-entry-via-engine

**What it does:** When `append` is called without an error, it calls `self.engine.entry(data, sourceBuffer, cb)` with the entry data and the collected source buffer, so the tar-stream engine writes the entry.

**Test:** `passes the entry data and the source buffer to engine.entry`

**Reasons:** No accepted reason was written down. See the questions below.

## callback-gets-error-and-data

**What it does:** When the engine has finished the entry, `append` calls `callback(err, data)` with the engine's error (or `undefined`) and the entry data. The data is passed even when the engine reports an error.

**Test:** `calls back with the engine error and the entry data, or undefined and the data`

**Reasons:** No reason was written down. See the questions below.

## Questions for the main author

- **forwards-source-error:** When reading the source fails, append calls callback with only the error and adds no entry. Was this early return chosen so a failed source never adds a partial entry to the archive?
- **callback-gets-error-and-data:** The entry's data is passed to callback even when engine.entry reports an error. Do callers rely on getting the data together with the error, or could the data be left out when there is an error?
- **adds-entry-via-engine:** Why does it behave like this: "When append is called without an error, it calls self.engine.entry with the entry data and the collected source buffer, so the tar-stream engine writes the entry."? A reason was offered, but a reviewer rejected it. The quote was part of the message of commit 59f391ea. It only names the change (replacing the tar implementation with tar-stream) and does not explain why append passes the data and source buffer to engine.entry.

## Looks wrong, please confirm

No behaviour in this note is marked as looking wrong.
