# Why `Archiver._updateQueueTaskWithStats` behaves as it does

Scope: `Archiver._updateQueueTaskWithStats(task, stats)` in `lib/core.js`, as of commit
52d1d349dfa2. It gets called from `_append` (when the caller passes `data.stats`) and from the stat queue
worker, once the stats for a queued entry are known.

All the tests are in `test/keeper-core-internal-update-queue-task-with-stats.js`, inside the
`describe("keeper: Archiver._updateQueueTaskWithStats")` block.

No written reason survived review for any of the behaviours below. One reason was offered for the three
"warns and skips" behaviours, but it was rejected because it does not explain them. So none is cited here;
see "Questions for the main author".

## Behaviours

### file-gets-lazy-stream-source

- **What it does:** When `stats.isFile()` is true, `task.data.type` becomes `"file"` and
  `task.data.sourceType` becomes `"stream"`. `task.source` becomes a `lazystream` `Readable` that calls
  `createReadStream(task.filepath)` only when it is first read, so the file is not opened straight away.
- **Test:** `gives files type file, sourceType stream and a lazy Readable source`
- **Reasons:** None recorded.

### directory-gets-trailing-slash-and-empty-buffer

- **What it does:** When `stats.isDirectory()` is true and `this._supportsDirectory` is truthy,
  `task.data.name` gets a trailing slash, and so does `task.data.sourcePath` (built from `task.filepath`).
  `type` becomes `"directory"`, `sourceType` becomes `"buffer"`, and `task.source` becomes an empty `Buffer`.
- **Test:** `adds trailing slashes and an empty buffer source for supported directories`
- **Reasons:** None recorded.

### symlink-linkname-relative-to-link-dir

- **What it does:** When `stats.isSymbolicLink()` is true and `this._supportsSymlink` is truthy, the
  target is read with `readlinkSync` and resolved against the link's own directory. It is then stored in
  `task.data.linkname` relative to that directory, so an absolute target becomes a relative path.
  `type` becomes `"symlink"`, `sourceType` becomes `"buffer"`, and `task.source` becomes an empty `Buffer`.
  If `readlinkSync` fails, the error is thrown out of the function. No `warning` or `error` event is emitted.
- **Test:** `stores symlink linkname relative to the link directory and throws readlink errors`
- **Reasons:** None recorded.

### unsupported-directory-warns-and-skips

- **What it does:** For a directory when `this._supportsDirectory` is falsy, the archiver emits
  `"warning"` with an `ArchiverError` whose code is `DIRECTORYNOTSUPPORTED` and whose `data` is `task.data`.
  The function returns `null`. No `"error"` event is emitted.
- **Test:** `warns DIRECTORYNOTSUPPORTED and returns null for unsupported directories`
- **Reasons:** None accepted. See the questions below.

### unsupported-symlink-warns-and-skips

- **What it does:** For a symbolic link when `this._supportsSymlink` is falsy, the archiver emits
  `"warning"` with an `ArchiverError` whose code is `SYMLINKNOTSUPPORTED` and whose `data` is `task.data`.
  The function returns `null`.
- **Test:** `warns SYMLINKNOTSUPPORTED and returns null for unsupported symlinks`
- **Reasons:** None accepted. See the questions below.

### other-entry-types-warn-and-skip

- **What it does:** For any other kind of entry (socket, FIFO, device, ...), the archiver emits
  `"warning"` with an `ArchiverError` whose code is `ENTRYNOTSUPPORTED` and whose `data` is `task.data`.
  The function returns `null`.
- **Test:** `warns ENTRYNOTSUPPORTED and returns null for other entry types`
- **Reasons:** None accepted. See the questions below.

### file-check-takes-precedence

- **What it does:** The checks always run in this order: file, then supported directory, then supported
  symlink. Whether a symlink is treated as a symlink therefore depends on the stats passed in. With
  `lstat`-style stats it becomes a `"symlink"` entry. With `stat`-style stats (the link followed), a
  symlink to a file is archived as a regular file.
- **Test:** `checks file before symlink, so followed stats archive a symlink as a file`
- **Reasons:** None recorded.

### normalizes-data-and-returns-task

- **What it does:** For supported entries, `task.data` is replaced by
  `this._normalizeEntryData(task.data, stats)`. This sets `stats`, `mode` and `date` from the stats and
  sanitizes `name`. The same `task` object, changed in place, is returned.
- **Test:** `replaces task.data with normalized data and returns the same task`
- **Reasons:** None recorded.

## Questions for the main author

- **file-gets-lazy-stream-source:** Was the file source wrapped in a lazy Readable so that file
  descriptors are only opened when the entry is actually processed, for example to avoid running out of
  file handles on large directory trees?
- **directory-gets-trailing-slash-and-empty-buffer:** Why are directory entries given a trailing slash on
  both name and sourcePath and an empty Buffer as source? Is the trailing slash required by the zip/tar
  formats to mark directories?
- **symlink-linkname-relative-to-link-dir:** Why is the symlink target always converted to a path relative
  to the link's directory, even when the original target was absolute? Is it intended that readlinkSync
  errors are thrown rather than emitted as warnings or errors?
- **unsupported-directory-warns-and-skips:** Why is an unsupported directory reported as a warning and
  skipped, rather than raised as an error that aborts the archive?
- **unsupported-symlink-warns-and-skips:** Why is an unsupported symlink skipped with a warning instead of
  being followed and archived as the file it points to?
- **other-entry-types-warn-and-skip:** Is skipping sockets, FIFOs and devices with an ENTRYNOTSUPPORTED
  warning the intended contract, or should some of these types ever be archived?
- **file-check-takes-precedence:** Which stat call (lstat or stat) is expected to produce the stats passed
  here? Is it intended that a symlink to a file can end up archived as a regular file depending on that
  choice?
- **normalizes-data-and-returns-task:** Why is _normalizeEntryData applied here, after the type-specific
  fields are set, rather than when the entry is first queued?
- **unsupported-directory-warns-and-skips:** A reason from PR 256 was offered but rejected. It only says
  that error codes allow more granular handling and reporting. It does not explain why an unsupported
  directory is a warning that skips the entry instead of an error that aborts the archive. What is the
  reason?
- **unsupported-symlink-warns-and-skips:** A reason from PR 256 was offered but rejected as a general
  remark about error codes. It does not explain why an unsupported symlink is skipped with a warning
  instead of being followed and archived as a file. What is the reason?
- **other-entry-types-warn-and-skip:** A reason from PR 256 was offered but rejected. It describes the
  benefit of error codes in general, not why sockets, FIFOs and devices are skipped with an
  ENTRYNOTSUPPORTED warning. What is the reason?

## Looks wrong, please confirm

None of the behaviours is marked as looking wrong.
