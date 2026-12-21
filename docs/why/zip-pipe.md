# Why `Zip.pipe` behaves as it does

`Zip.pipe` in `lib/plugins/zip.js` is one line:

```js
pipe() {
  return this.engine.pipe.apply(this.engine, arguments);
}
```

`this.engine` is the `zip-stream` instance made in the constructor. The tests are in
`test/keeper-zip-pipe.js`, under `describe("keeper: Zip.pipe")`.

## Behaviours

### delegates-pipe-to-engine

- **What it does:** `Zip.pipe` calls `pipe` on `this.engine` with `this.engine` as the
  receiver. The engine stream, not the `Zip` object, is the source of the piped data.
- **Test:** `calls pipe on the engine with the engine as receiver`
- **Reasons:** None recorded in the dossier. See the questions below.

### forwards-all-arguments

- **What it does:** `Zip.pipe` passes every argument it gets, in order and unchanged, to
  `this.engine.pipe`, for example a destination stream and a pipe options object.
- **Test:** `forwards every argument to engine.pipe in order and unchanged`
- **Reasons:** None recorded in the dossier. See the questions below.

### returns-engine-pipe-result

- **What it does:** `Zip.pipe` returns whatever `this.engine.pipe` returns. For a Node
  stream engine, that is the destination stream, not the `Zip` instance.
- **Test:** `returns the engine pipe result (the destination stream), not the Zip instance`
- **Reasons:** None recorded in the dossier. See the questions below.

## Questions for the main author

- **delegates-pipe-to-engine:** Why does Zip.pipe hand piping straight to the underlying
  engine instead of the Zip object being a stream itself? Is the engine meant to be the
  only readable source?
- **forwards-all-arguments:** The switch to apply for pipe calls is recorded, but not the
  reason. Was it so callers could pass pipe options (such as end: false) through to the
  engine, and should that stay supported?
- **returns-engine-pipe-result:** Should callers rely on Zip.pipe returning the
  destination stream, so they can chain calls as with a normal Node stream pipe, or is
  the return value incidental?

## Looks wrong, please confirm

None. The dossier marks no behaviour as looking wrong.
