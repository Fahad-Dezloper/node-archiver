# Why `Zip.unpipe` behaves as it does

Source: `lib/plugins/zip.js`

```js
unpipe() {
  return this.engine.unpipe.apply(this.engine, arguments);
}
```

Tests: `test/keeper-zip-unpipe.js`

## Behaviours

### delegates-unpipe-to-engine

- **What it does:** `Zip.unpipe` forwards the call to `this.engine.unpipe`, invoking it with `this.engine` as the receiver so the engine's own stream state is used.
- **Test:** `calls engine.unpipe with the engine as receiver`
- **Reasons:** none recorded. See "Questions for the main author".

### forwards-all-arguments

- **What it does:** `Zip.unpipe` passes every argument it receives, unchanged and in order, to `this.engine.unpipe` via `apply` (for example a destination stream, or no argument to unpipe all destinations).
- **Test:** `forwards every argument unchanged and in order to engine.unpipe`
- **Reasons:** none recorded. See "Questions for the main author".

### returns-engine-result

- **What it does:** `Zip.unpipe` returns whatever `this.engine.unpipe` returns (typically the engine stream), not the `Zip` instance itself.
- **Test:** `returns the value engine.unpipe returns, not the Zip instance`
- **Reasons:** none recorded. See "Questions for the main author".

## Questions for the main author

- **delegates-unpipe-to-engine:** Why does the Zip plugin forward unpipe to the underlying engine rather than having the plugin itself be or extend a stream? The commit messages only describe passing pipe and on calls to the engine, not why.
- **forwards-all-arguments:** Was apply with the full arguments list chosen so that both unpipe(dest) and unpipe() with no destination keep working, or for another reason?
- **returns-engine-result:** Is it intended that unpipe returns the engine's return value (the engine stream) rather than the Zip instance, so chained calls continue on the engine instead of the plugin?

## Looks wrong, please confirm

- **returns-engine-result:** `Zip.unpipe` returns the engine's return value rather than the `Zip` instance, so a chained call after `unpipe()` acts on the engine, not on the plugin. The JSDoc says `@return this.engine`. The test locks in today's behaviour. Please confirm whether it is intended.
