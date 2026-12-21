# Why `Tar.on` behaves the way it does

`Tar.on` in `lib/plugins/tar.js` is a single line:

```js
on() {
  return this.engine.on.apply(this.engine, arguments);
}
```

`this.engine` is the tar-stream packer, created with `engine.pack(options)`. When `gzip` is set, `this.compressor` is a separate `zlib.createGzip(...)` stream.

The tests for these behaviours are in `test/keeper-tar-on.js`, under `describe("keeper: Tar.on")`.

## Behaviours

### delegates-to-engine

**What it does:** `Tar.on` forwards the call to `this.engine.on` with `this.engine` as the receiver. Listeners are registered on the underlying engine (the tar packer), not on the Tar wrapper itself.

**Test:** `registers listeners on the engine, not on the Tar wrapper`

**Reasons:** None recorded. See the questions below.

### forwards-all-arguments

**What it does:** `Tar.on` passes every argument it receives (event name, listener and any extra arguments) unchanged to `this.engine.on`, by calling `apply` with the `arguments` object.

**Test:** `forwards every argument unchanged to engine.on`

**Reasons:** None recorded. See the questions below.

### listener-on-engine-even-with-compressor

**What it does:** When a compressor such as gzip is in use, `Tar.on` still attaches the listener to the engine, not to the compressor stream. Events that only the compressor emits never reach listeners registered through `Tar.on`.

**Test:** `keeps listeners on the engine, not the compressor, when gzip is used`

**Reasons:** None recorded. See the questions below.

### returns-engine-not-tar

**What it does:** `Tar.on` returns whatever `this.engine.on` returns. For a Node.js EventEmitter that is the engine itself, not the Tar instance, so calls chained after `Tar.on` act on the engine.

**Test:** `returns the engine, not the Tar instance`

**Reasons:** None recorded. See the questions below.

## Questions for the main author

- **delegates-to-engine:** Why does Tar.on delegate to the engine instead of Tar handling events itself, for example by extending a stream class?
- **forwards-all-arguments:** Is using apply with the arguments object meant to support any extra arguments beyond event name and listener, or was it just the simplest way to forward the call?
- **listener-on-engine-even-with-compressor:** A commit changed Tar so event listeners would be hooked to the compressor stream when compression is used, and a later commit reverted it. Neither message says why the revert happened. Why should listeners stay on the engine and not on the compressor stream when gzip is enabled?
- **returns-engine-not-tar:** Is it intended that Tar.on returns the engine and not the Tar instance, so chained calls such as tar.on(...).on(...) or tar.on(...).pipe(...) act on the engine? Or should it return this?

## Looks wrong, please confirm

- **listener-on-engine-even-with-compressor:** With `gzip: true`, the output that `pipe` gives the destination comes from the compressor. Even so, `Tar.on` listens only on the engine, so compressor-only events never reach those listeners. Compressor errors are the exception: `_onCompressorError` re-emits them on the engine. The test locks in today's behaviour.
- **returns-engine-not-tar:** `tar.on(...)` returns the engine, not the Tar instance, so a chain like `tar.on(...).pipe(...)` calls the engine's own `pipe` and skips `Tar.pipe` and its compressor handling. The test locks in today's behaviour.
