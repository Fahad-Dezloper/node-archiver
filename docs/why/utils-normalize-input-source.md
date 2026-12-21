# Why: `normalizeInputSource` in `lib/utils.js`

This note records how `normalizeInputSource(source)` behaves at commit
`52d1d349dfa2bf17956ecab56f477736688a9c5e`. The tests live in
`test/keeper-utils-normalize-input-source.js`.

No commit message or pull request in the dossier gives a reason for any of
these behaviours. The only written context is the inline comment in the
source above the stream branch, quoted below as code, not as a recorded reason.

## Behaviours

### null-becomes-empty-buffer

- **What it does:** When `source` is exactly `null`, the function returns a new
  zero-length Buffer (`Buffer.alloc(0)`).
- **Test:** `returns a new zero-length Buffer for a null source`
- **Reasons:** None recorded. See "Questions for the main author".

### string-becomes-buffer

- **What it does:** When `source` is a string, the function returns
  `Buffer.from(source)`, which uses the default UTF-8 encoding.
- **Test:** `converts a string source to a UTF-8 Buffer`
- **Reasons:** None recorded. See "Questions for the main author".

### stream-piped-through-passthrough

- **What it does:** When `isStream(source)` is true, the function returns a new
  `PassThrough` stream that `source` is piped into. It does not return the
  original stream object.
- **Test:** `pipes a stream source into a new PassThrough stream`
- **Reasons:** No commit or pull request reason is recorded. The source has
  this inline comment (`lib/utils.js`):
  > Always pipe through a PassThrough stream to guarantee pausing the stream if it's already flowing, since it will only be processed in a (distant) future iteration of the event loop, and will lose data if already flowing now.

### undefined-returned-unchanged

- **What it does:** When `source` is `undefined`, the function returns
  `undefined` unchanged. Only the strict check `source === null` turns a
  missing input into an empty Buffer.
- **Test:** `returns undefined unchanged for an undefined source`
- **Reasons:** None recorded. See "Questions for the main author" and
  "Looks wrong, please confirm".

### other-values-returned-unchanged

- **What it does:** Any other value, such as a Buffer, a number or a plain
  object that is not a stream, is returned as the same value with no
  conversion or validation.
- **Test:** `returns other values unchanged without conversion`
- **Reasons:** None recorded. See "Questions for the main author".

## Questions for the main author

- **null-becomes-empty-buffer:** Why does a null source become an empty Buffer
  instead of raising an error? Which callers pass null on purpose?
- **string-becomes-buffer:** Is relying on Buffer.from's default UTF-8 encoding
  for string sources intended? Should callers ever be able to choose a
  different encoding?
- **stream-piped-through-passthrough:** The inline comment says streams are
  always piped through a PassThrough so data is not lost when the stream is
  already flowing. Is there a commit, PR or issue (for example a data-loss bug
  report) that records why this was added?
- **undefined-returned-unchanged:** The check is strictly `source === null`, so
  undefined is passed through as-is instead of becoming an empty Buffer. Is
  that intended, or should undefined be handled the same way as null?
- **other-values-returned-unchanged:** Values that are not null, strings or
  streams are returned with no validation. Is the function meant to accept
  only Buffers here, with any other type left for later code to reject?

## Looks wrong, please confirm

- **undefined-returned-unchanged:** `normalizeInputSource(undefined)` returns
  `undefined`, while `normalizeInputSource(null)` returns an empty Buffer. The
  test locks in today's behaviour; please confirm whether `undefined` should
  be treated like `null`.
