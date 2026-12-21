# Why `Archiver._normalizeEntryData` behaves the way it does

`_normalizeEntryData(data, stats)` in `lib/core.js` fills in entry data before an
entry is queued. `append` calls it, and so does `_updateQueueTaskWithStats`
(which also passes the `stats` it looked up).

All tests are in `test/keeper-core-internal-normalize-entry-data.js`. They pin
today's behaviour, including behaviour that may be wrong. The Windows branches
run on every platform: the test file loads a second copy of `lib/core.js` with
`process.platform` set to `"win32"`, because `lib/core.js` reads the platform
once, at load time.

Only one behaviour has a recorded reason in the evidence. Questions for the
others are listed further down.

## Behaviours

### fills-default-fields
**What it does:** Returns a new object. Missing fields get defaults: `type`
`"file"`; `name`, `date`, `mode`, `prefix` and `sourcePath` `null`; `stats`
`false`. Fields given in `data` override these defaults.
**Test:** "fills missing fields with defaults and lets given fields override them"
**Reasons:** None recorded.

### source-path-defaults-null
**What it does:** If `data` has no `sourcePath`, the result's `sourcePath` is
`null`. A given `sourcePath` is passed through unchanged.
**Test:** "sets sourcePath to null when missing and passes a given sourcePath through"
**Reasons:**
- "store filepaths as sourcePath when available. mainly for debugging purposes."
  (commit 8f0155ca6f0ff79aa084bd3a884ee042c2ca57ca)

### uses-stats-arg-when-data-stats-unset
**What it does:** If a `stats` argument is given and `data.stats` is `false` or
missing, `data.stats` becomes the argument. If `data` already has a stats
object, that object is kept and the argument is ignored.
**Test:** "uses the stats argument only when data.stats is false or missing"
**Reasons:** None recorded.

### joins-prefix-to-name
**What it does:** If `name` is truthy and `prefix` is a non-empty string, `name`
becomes `prefix + "/" + name` and `prefix` is set to `null`.
**Test:** "joins a non-empty string prefix to the name and clears prefix"
**Reasons:** None recorded.

### ignores-empty-or-non-string-prefix
**What it does:** A prefix that is an empty string, or is not a string, is not
joined to the name. It stays unchanged in the result.
**Test:** "leaves an empty or non-string prefix unjoined and unchanged"
**Reasons:** None recorded.

### keeps-prefix-when-name-empty
**What it does:** If `name` is `null` or empty, the prefix is not joined and not
cleared, and the name is not sanitized.
**Test:** "keeps prefix and skips sanitizing when name is null or empty"
**Reasons:** None recorded. Flagged as possibly wrong (see below).

### sanitizes-name
**What it does:** If `name` is truthy, the name is passed through
`sanitizePath`, after any prefix join.
**Test:** "passes a truthy name through sanitizePath after the prefix join"
**Reasons:** None recorded.

### trailing-slash-makes-directory
**What it does:** If the sanitized name ends with `/` and `type` is not
`"symlink"`, `type` is set to `"directory"`. The entry then gets the directory
mode defaults.
**Test:** "turns a name ending in a slash into a directory unless type is symlink"
**Reasons:** None recorded.

### directory-name-gets-trailing-slash
**What it does:** If `type` is `"directory"` and the sanitized name does not end
with `/`, a `/` is appended.
**Test:** "appends a slash to a directory name that lacks one"
**Reasons:** None recorded.

### masks-numeric-mode
**What it does:** A numeric `mode` is masked with `4095` on non-Windows
platforms and with `511` on Windows.
**Test:** "masks a numeric mode with 4095, or with 511 on Windows"
**Reasons:** None recorded.

### mode-from-stats-when-null
**What it does:** If `mode` is `null` and stats are present, `mode` is
`stats.mode` masked with `4095` on non-Windows platforms and with `511` on
Windows.
**Test:** "takes a null mode from stats.mode masked with 4095, or 511 on Windows"
**Reasons:** None recorded.

### windows-directory-mode-forced-493
**What it does:** On Windows, if `mode` is `null` and stats are present,
directories get mode `493` whatever `stats.mode` says. The code has the comment
"stat isn't reliable on windows; force 0755 for dir", but no commit or pull
request in the evidence gives a reason.
**Test:** "forces mode 493 for directories with stats on Windows"
**Reasons:** None recorded.

### default-mode-without-stats
**What it does:** If `mode` is `null` and there are no stats, `mode` defaults to
`493` for directories and `420` for everything else.
**Test:** "defaults mode to 493 for directories and 420 otherwise when no stats"
**Reasons:** None recorded.

### non-numeric-mode-passed-through
**What it does:** A `mode` that is neither a number nor `null` (for example a
string) is returned unchanged. It is not masked, and stats or a default do not
replace it.
**Test:** "passes a mode that is neither a number nor null through unchanged"
**Reasons:** None recorded. Flagged as possibly wrong (see below).

### date-from-stats-mtime
**What it does:** If stats are present and `date` is `null`, `date` is set to
`stats.mtime` as-is, without going through `dateify`.
**Test:** "uses stats.mtime as-is for a null date without dateify"
**Reasons:** None recorded.

### date-dateified-otherwise
**What it does:** If `date` is given, or there are no stats, `date` is set to
`dateify(date)`. That includes a `null` date with no stats.
**Test:** "runs a given date, or a null date without stats, through dateify"
**Reasons:** None recorded.

### does-not-mutate-input
**What it does:** The caller's `data` object is not changed. All changes go to
a new spread copy.
**Test:** "does not modify the caller's data object"
**Reasons:** None recorded.

## Questions for the main author

- **fills-default-fields:** Which callers rely on stats defaulting to false rather than null or undefined, and is that distinction intentional?
- **uses-stats-arg-when-data-stats-unset:** Why does a stats object already in data take priority over the stats argument from the internal stat lookup?
- **joins-prefix-to-name:** Why is prefix cleared to null after it is joined to the name, rather than kept on the entry?
- **ignores-empty-or-non-string-prefix:** Is leaving a non-string prefix untouched in the result intended, or should it be cleared or rejected?
- **keeps-prefix-when-name-empty:** When name is empty, the prefix is neither applied nor cleared and the name is not sanitized. Is that intended, given that later code may validate a missing name?
- **sanitizes-name:** What path problems is sanitizePath meant to prevent here, and must it run after the prefix join rather than before?
- **trailing-slash-makes-directory:** Why is symlink excluded from the trailing-slash rule, and why is a trailing slash allowed to override an explicit type such as "file"?
- **directory-name-gets-trailing-slash:** Do the archive formats require directory names to end with "/", and is that why the slash is appended here?
- **masks-numeric-mode:** Why are numeric modes masked with 511 on Windows, dropping setuid, setgid and sticky bits, while 4095 is used elsewhere?
- **mode-from-stats-when-null:** What made stats.mode the preferred source over the fixed defaults when no mode is given?
- **windows-directory-mode-forced-493:** The code comment says stat isn't reliable on windows; which issue or case led to forcing 493 for directories, and why are files on Windows not given a fixed mode too?
- **default-mode-without-stats:** Why were 493 for directories and 420 for files chosen as defaults when neither mode nor stats is given?
- **non-numeric-mode-passed-through:** A mode that is neither a number nor null (such as an octal string) passes through unchanged. Is that intended, or should it be parsed or rejected?
- **date-from-stats-mtime:** Why is stats.mtime used directly without dateify, while user-supplied dates always go through dateify?
- **date-dateified-otherwise:** When there are no stats and date is null, what does dateify(null) produce, and is relying on that default intended?
- **does-not-mutate-input:** Is copying data into a new object here meant to prevent shared data objects being reused across entries, like the bulk data corruption fixed earlier?

## Looks wrong, please confirm

- **keeps-prefix-when-name-empty:** With a `null` or empty name, the prefix is
  neither joined nor cleared, and the name is not sanitized. The test pins this:
  `{ name: "", prefix: "pre" }` comes back with name `""`, prefix `"pre"` and
  type `"file"`.
- **non-numeric-mode-passed-through:** A string mode such as `"0755"` comes back
  as the same string, with or without stats. It is not masked and does not fall
  back to `stats.mode` or a default. A `mode` of `undefined` is likewise kept as
  `undefined`.
