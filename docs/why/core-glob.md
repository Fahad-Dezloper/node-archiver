# Why `Archiver.glob` (lib/core.js) behaves as it does

This note records how `Archiver.glob` in `lib/core.js` behaves at commit
`52d1d349dfa2`. Each behaviour is locked in by a test in
`test/keeper-core-glob.js`, inside `describe("keeper: core #glob")`.

No commit message or pull request in the dossier gives a reason for any of
these behaviours. Each behaviour below therefore says "No recorded reason", and
its open question is listed under "Questions for the main author".

## Behaviours

### returns-this-for-chaining

- **What it does:** `glob` returns the Archiver instance at once, before any
  match is found, so calls can be chained.
- **Test:** `returns the archiver instance synchronously before any match`
- **Reasons:** No recorded reason.

### holds-finalize-until-glob-end

- **What it does:** `glob` adds one to `_pending` when called. It only takes one
  away, and then calls `_maybeFinalize`, when the globber emits `end`. So
  `finalize` waits until the glob has finished.
- **Tests:** `increments pending on call and decrements it with _maybeFinalize only on end`,
  `finalize waits for the glob to end before finishing`
- **Reasons:** No recorded reason.

### stat-defaults-to-true

- **What it does:** The globber gets `stat: true` unless the caller's options set
  `stat`. If the caller passes `stat: false`, each entry gets `stats` from
  `match.stat`, which is then `undefined`.
- **Test:** `passes stat true to the globber by default and stat false through`
- **Reasons:** No recorded reason.

### options-pattern-overrides-argument

- **What it does:** The caller's options are spread after the defaults
  (`{ stat: true, pattern: pattern, ...options }`). If options has a `pattern`
  key, it replaces the `pattern` argument passed to `glob`.
- **Test:** `lets a pattern key in options override the pattern argument`
- **Reasons:** No recorded reason.

### cwd-defaults-to-current-dir

- **What it does:** The glob searches from `options.cwd`. If `cwd` is not set or
  is falsy, it searches from `"."` (`options.cwd || "."`).
- **Test:** `searches from the current directory when cwd is missing or falsy`
- **Reasons:** No recorded reason.

### pauses-globber-per-match

- **What it does:** On each match the globber is paused. It only resumes when the
  callback for that appended entry is called, so matches are appended one at a
  time.
- **Test:** `pauses the globber on each match until the entry callback is called`
- **Reasons:** No recorded reason.

### entry-name-is-relative-path

- **What it does:** Each matched file is appended from its absolute path
  (`match.absolute`). The entry name in the archive is the match's path relative
  to `cwd` (`match.relative`).
- **Test:** `appends each match from its absolute path named relative to cwd`
- **Reasons:** No recorded reason.

### copies-data-and-overrides-fields

- **What it does:** Each match gets a shallow copy of the `data` argument
  (`Object.assign({}, data)`). Any `callback`, `stats` or `name` the caller put
  in `data` is overwritten by the globber's resume callback, the match stat and
  the relative path. Other fields, such as `prefix`, are kept.
- **Test:** `copies data per match and overwrites callback, stats and name`
- **Reasons:** No recorded reason.

### forwards-glob-errors-without-code

- **What it does:** Errors from the globber are emitted on the Archiver as they
  are, not wrapped in an `ArchiverError` with a code. The error handler does not
  change `_pending`.
- **Test:** `forwards globber errors unchanged and leaves pending as is`
- **Reasons:** No recorded reason.

## Questions for the main author

- **options-pattern-overrides-argument:** Is it on purpose that a pattern key in
  options overrides the pattern argument, or should the argument win?
- **forwards-glob-errors-without-code:** Should glob errors be wrapped in an
  ArchiverError with a code, like other errors? And if the globber errors without
  emitting end, should pending still be decremented so finalize does not wait
  forever?
- **stat-defaults-to-true:** Why does glob ask for stat by default? Is it
  supported for a caller to pass stat: false, given that entries then get no
  stats?
- **pauses-globber-per-match:** Why is the globber paused on each match until the
  entry is appended? Was it to limit open files or memory?
- **copies-data-and-overrides-fields:** Should a callback, stats or name the
  caller gives in data be silently overwritten for globbed entries?
- **holds-finalize-until-glob-end:** Is finalize meant to wait for every glob
  started before it is called? What should happen when glob is called after
  finalize?
- **returns-this-for-chaining:** Why does it behave like this: "glob returns the
  Archiver instance at once, before any match is found, so calls can be
  chained."? No source explains it.
- **cwd-defaults-to-current-dir:** Why does it behave like this: "The glob
  searches from options.cwd. If cwd is not set or is falsy, it searches from
  "."."? No source explains it.
- **entry-name-is-relative-path:** Why does it behave like this: "Each matched
  file is appended from its absolute path. The entry name in the archive is the
  match's path relative to cwd."? No source explains it.

## Looks wrong, please confirm

- **options-pattern-overrides-argument:** A `pattern` key in `options` silently
  replaces the `pattern` argument. The test locks in today's behaviour, where the
  options key wins.
- **forwards-glob-errors-without-code:** Globber errors reach the Archiver's
  `error` event unwrapped and with no `code`. `_pending` is left as it was, so if
  the globber never emits `end` after an error, `finalize` may never complete.
  The test locks in today's behaviour.
