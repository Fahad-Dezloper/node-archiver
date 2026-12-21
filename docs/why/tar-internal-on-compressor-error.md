# Why `Tar._onCompressorError` behaves as it does

`lib/plugins/tar.js`: when the plugin is built with `gzip: true`, the constructor creates a gzip compressor and binds `_onCompressorError` to its `"error"` event. The method body is `this.engine.emit("error", err);`.

Tests: `test/keeper-tar-internal-on-compressor-error.js`.

## Behaviours

### forwards-compressor-error-to-engine

- **What it does:** When called with an error from the compressor, `_onCompressorError` emits an `"error"` event on `this.engine`, so listeners on the tar engine receive the compressor's failure.
- **Test:** `emits the compressor error on the tar engine`
- **Reasons:** None recorded. A reason was offered but rejected because it only described what commit 8d80679 changed, not why the error is re-emitted on the engine. See the questions below.

### passes-error-object-unchanged

- **What it does:** The error is emitted as-is. The same object reaches the engine's `"error"` listeners, with no wrapping, no extra context and no change to its message.
- **Test:** `passes the same error object to engine listeners without changing it`
- **Reasons:** None recorded.

### does-not-emit-on-compressor-or-plugin

- **What it does:** It emits only on `this.engine`. It emits nothing on the compressor or on the Tar plugin object, and it does not stop, unpipe or destroy the compressor or the engine.
- **Test:** `emits nothing on the compressor or plugin and leaves both streams alive`
- **Reasons:** None recorded.

### throws-without-engine-error-listener

- **What it does:** It uses EventEmitter `emit("error", ...)`. If `this.engine` has no `"error"` listener, the call throws the given error synchronously instead of returning.
- **Test:** `throws the given error synchronously when the engine has no error listener`
- **Reasons:** None recorded.

## Questions for the main author

- **forwards-compressor-error-to-engine:** Why are compressor errors re-emitted on the tar engine rather than on the plugin or the compressor itself? Is the engine's "error" event the path by which archiver users are meant to see gzip failures?
- **forwards-compressor-error-to-engine:** Why does it behave like this: "When called with an error from the compressor, _onCompressorError emits an "error" event on this.engine, so listeners on the tar engine receive the compressor's failure."? A reason was offered, but the Skeptic rejected it: The quote is word for word in commit 8d80679, but it only says what the commit changed (catch compressor errors and bubble them up). It gives no reason for re-emitting on the engine rather than elsewhere, so it becomes a question for the main author.
- **passes-error-object-unchanged:** Is it intended that the compressor's error is forwarded without being wrapped or labelled, so callers cannot tell a compression failure from a tar packing failure?
- **does-not-emit-on-compressor-or-plugin:** Is it intended that the compressor and the engine are left running (not destroyed or unpiped) after a compressor error is forwarded, or is cleanup expected to happen elsewhere?
- **throws-without-engine-error-listener:** Is it always guaranteed that something listens for "error" on the tar engine before compression starts, so that forwarding a compressor error never throws?

## Looks wrong, please confirm

None. The dossier marks no behaviour as looking wrong.
