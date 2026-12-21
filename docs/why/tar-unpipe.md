# Why `Tar.unpipe` behaves as it does

`Tar.unpipe` in `lib/plugins/tar.js` is a small proxy: if a compressor is set
(`gzip: true`), it calls `this.compressor.unpipe.apply(this.compressor, arguments)`;
otherwise it calls `this.engine.unpipe.apply(this.engine, arguments)`. In both
cases it returns what the underlying call returns.

Tests live in `test/keeper-tar-unpipe.js`.

## Behaviours

### delegates-to-compressor-when-present

- **What it does:** When a compressor (e.g. gzip) is configured, `unpipe` forwards
  its arguments to the compressor's `unpipe` and returns the compressor's result.
  The engine's `unpipe` is not called.
- **Test:** `delegates unpipe to the compressor and returns its result when gzip is set`
- **Reasons:** None recorded in the dossier. See "Questions for the main author".

### delegates-to-engine-without-compressor

- **What it does:** When no compressor is configured, `unpipe` forwards its
  arguments to the tar engine's `unpipe` and returns the engine's result.
- **Test:** `delegates unpipe to the tar engine and returns its result without a compressor`
- **Reasons:** None recorded in the dossier. See "Questions for the main author".

### forwards-all-arguments-unchanged

- **What it does:** `unpipe` passes every argument it receives, unchanged and in
  order, to the underlying stream's `unpipe`, including calls with no arguments.
- **Test:** `forwards every argument unchanged and in order, including no arguments`
- **Reasons:** None recorded in the dossier. See "Questions for the main author".

## Questions for the main author

- **delegates-to-compressor-when-present:** When a compressor is set, unpipe goes
  only to the compressor and never to the engine. Is that because the engine is
  always piped into the compressor, so only the compressor's outgoing pipes are
  ever visible to callers?
- **delegates-to-engine-without-compressor:** Without a compressor, unpipe goes
  straight to the tar engine. Was this proxy added so Tar could act like a
  streams2-style readable stream without being one itself?
- **forwards-all-arguments-unchanged:** unpipe uses apply with arguments instead
  of a named destination parameter. Was that meant to keep the stream API's full
  signature, such as calling unpipe() with no destination to detach everything?

## Looks wrong, please confirm

No behaviour in the dossier is marked as looking wrong.
