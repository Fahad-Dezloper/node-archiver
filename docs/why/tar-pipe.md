# Why `Tar.pipe` behaves the way it does

Source: `lib/plugins/tar.js`, method `pipe(destination, options)`.
Tests: `test/keeper-tar-pipe.js` (suite "keeper: Tar.pipe").

## Behaviours

### pipes-through-compressor-when-set

- **What it does:** When `this.compressor` is set (the `gzip` option is on), `pipe()` pipes `this.engine` into `this.compressor`, then pipes the compressor into the destination with the given options, and returns the result of that final pipe call (the destination stream), not the Tar or archiver instance.
- **Test:** "pipes engine into compressor, then compressor into destination with options, returning the destination"
- **Reasons:** None recorded in the commit history or pull requests. See the questions below.

### compressor-pipe-ignores-options

- **What it does:** When `this.compressor` is set, the `options` argument is not passed to the engine-to-compressor pipe call (`this.engine.pipe.apply(this.engine, [this.compressor])`). It is only passed to the compressor-to-destination pipe call.
- **Test:** "does not pass options to the engine-to-compressor pipe when compressing"
- **Reasons:** None recorded in the commit history or pull requests. See the questions below.

### forwards-all-arguments-without-compressor

- **What it does:** When `this.compressor` is not set, `pipe()` calls `this.engine.pipe.apply(this.engine, arguments)`. That passes every argument it received, including any after `destination` and `options`, and returns that call's result.
- **Test:** "forwards every argument to engine.pipe and returns its result without a compressor"
- **Reasons:** None recorded in the commit history or pull requests. See the questions below.

## Questions for the main author

- **pipes-through-compressor-when-set:** Why does pipe() chain engine into compressor into destination, and return the destination instead of the archiver or tar instance? Do callers rely on getting the destination back for further chaining?
- **compressor-pipe-ignores-options:** When compression is on, options such as { end: false } apply only to the compressor-to-destination pipe, and the engine-to-compressor pipe always uses defaults. Is that intended, or should the options apply to both pipes?
- **forwards-all-arguments-without-compressor:** Without a compressor, pipe() forwards the raw arguments object, but with a compressor it passes only destination and options. Was the difference intentional, for example to keep any extra arguments the engine's pipe accepts?

## Looks wrong, please confirm

The dossier marks none of these behaviours as looking wrong.
