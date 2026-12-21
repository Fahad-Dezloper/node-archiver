# Why `Tar.constructor` (lib/plugins/tar.js) behaves as it does

This note records how the constructor works at commit `52d1d349dfa2`, and the evidence for why.
Each behaviour has a test in `test/keeper-tar-constructor.js` (suite "keeper: Tar.constructor").

No behaviour below has an accepted written reason. The questions for the main author are listed further down.

## Behaviours

### defaults-gzip-to-false
- **What it does:** If `options` is left out or has no `gzip` key, `this.options.gzip` is `false` and no compressor is created (`this.compressor === false`).
- **Test:** "defaults gzip to false and creates no compressor when options is omitted or has no gzip key"
- **Reasons:** None recorded.

### copies-options-without-mutating-input
- **What it does:** `this.options` is a new object, made by spreading the caller's options over the defaults. Later changes, such as filling in `gzipOptions`, do not touch the caller's object.
- **Test:** "copies options into a new object and does not mutate the caller's options"
- **Reasons:** None recorded.

### replaces-non-object-gzip-options
- **What it does:** If `options.gzipOptions` is not of type `'object'` (for example `undefined`, a string or a number), `this.options.gzipOptions` becomes `{}`.
- **Test:** "replaces non-object gzipOptions with an empty object"
- **Reasons:** None recorded.

### keeps-null-gzip-options (looks wrong)
- **What it does:** `typeof null` is `'object'`, so a `gzipOptions` of `null` stays `null`. When gzip is on, it is passed as-is to `zlib.createGzip`.
- **Test:** "keeps a null gzipOptions as null and passes it to zlib.createGzip"
- **Reasons:** None recorded.

### passes-all-options-to-tar-stream-pack
- **What it does:** `this.engine` is created by calling tar-stream's `pack()` with the full merged options object, including `gzip` and `gzipOptions`.
- **Test:** "passes the full merged options object to tar-stream pack()"
- **Reasons:** None accepted. A quote from commit 59f391ea was offered and rejected. It explains why tar-stream replaced the old tar code, not why the full options object is passed to `pack()`.

### creates-gzip-compressor-when-gzip-truthy
- **What it does:** When `options.gzip` is truthy (not only `true`), `this.compressor` is a zlib Gzip stream created with `options.gzipOptions`.
- **Test:** "creates a zlib Gzip compressor with gzipOptions for any truthy gzip value"
- **Reasons:** None accepted. A quote from commit d95e0c11 was offered and rejected. It only says that a `gzipOptions` option was added, not why any truthy `gzip` value turns on compression.

### binds-compressor-error-handler
- **What it does:** When a compressor is created, its `'error'` event is handled by `this._onCompressorError`, bound to the Tar instance. That handler re-emits the error on `this.engine`.
- **Test:** "routes compressor errors through _onCompressorError bound to the Tar instance"
- **Reasons:** None recorded.

## Questions for the main author

- **defaults-gzip-to-false:** Was gzip off by default to keep plain tar output unchanged for existing users when the gzip helper was added, or for another reason?
- **copies-options-without-mutating-input:** Is it intended that the caller's options object is never changed, and can tests rely on that?
- **replaces-non-object-gzip-options:** Why are non-object gzipOptions silently replaced with {} instead of raising an error?
- **keeps-null-gzip-options:** The typeof check lets null through to zlib.createGzip. Is passing null intended, or should null also become {}?
- **passes-all-options-to-tar-stream-pack:** Is it intended that archiver-only keys such as gzip and gzipOptions are passed on to tar-stream's pack()?
- **passes-all-options-to-tar-stream-pack:** Why does it behave like this: "this.engine is created by calling the tar-stream engine's pack() with the full merged options object, including gzip and gzipOptions."? The reason offered (commit 59f391ea) was rejected: it explains why tar-stream replaced the old tar code, not why the full merged options object is passed to pack().
- **creates-gzip-compressor-when-gzip-truthy:** Should any truthy gzip value turn on compression, or only the boolean true?
- **creates-gzip-compressor-when-gzip-truthy:** Why does it behave like this: "When options.gzip is truthy (not only true), this.compressor is a zlib Gzip stream created with options.gzipOptions."? The reason offered (commit d95e0c11) was rejected: it only says what was added (a gzipOptions option), not why any truthy gzip value turns on compression.
- **binds-compressor-error-handler:** Why are compressor errors routed through _onCompressorError on the Tar instance rather than left on the zlib stream?

## Looks wrong, please confirm

- **keeps-null-gzip-options:** The check `typeof options.gzipOptions !== "object"` does not catch `null`, because `typeof null` is `'object'`. So `gzipOptions: null` is kept, and with gzip on it reaches `zlib.createGzip(null)`. In Node.js v22.20.0, the version measured here, that call still returns a Gzip stream. The test locks in today's behaviour. Please confirm whether `null` should become `{}` instead.
