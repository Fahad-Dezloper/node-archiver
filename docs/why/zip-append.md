# Why `Zip.append` behaves as it does

Scope: `Zip.append(source, data, callback)` in `lib/plugins/zip.js`, at commit
`52d1d349dfa2bf17956ecab56f477736688a9c5e`. Its whole body is:

```js
append(source, data, callback) {
  this.engine.entry(source, data, callback);
}
```

`this.engine` is a `zip-stream` instance created in the constructor.

The tests are in `test/keeper-zip-append.js`, under `describe("keeper: Zip.append")`.

## Behaviours

### delegates-to-engine-entry

**What it does:** `Zip.append` passes `source`, `data` and `callback` to
`this.engine.entry` unchanged and in the same order. It does no archive
formatting of its own.

**Test:** `forwards source and data unchanged and in order to engine.entry`

**Reasons:**

- "zip logic has moved to zip-stream module" (commit
  `21b9f7aa7d290d2c599d851eb12ab2382272c7d6`)

### forwards-callback-unwrapped

**What it does:** `Zip.append` passes the caller's callback to the engine as it
is, without wrapping it. The engine alone decides when the callback runs and
what it receives, errors included. For example, an entry of type `fifo` makes
the engine call the callback with one argument: an `Error` whose message is
"fifo entries not currently supported".

**Test:** `passes the caller's callback to engine.entry without wrapping it`

**Reasons:** none recorded. See the questions below.

### no-own-validation

**What it does:** `Zip.append` does not check or normalize `source` or `data`.
For example, `append(42, null, cb)` does not throw in the plugin and still
reaches the engine. Bad input, such as an unsupported entry type, is rejected
by the engine.

**Test:** `does no validation of its own and leaves rejection to the engine`

**Reasons:** none recorded. See the questions below.

### returns-undefined

**What it does:** `Zip.append` returns `undefined` and throws away whatever
`this.engine.entry` returns. The installed `zip-stream`'s `entry` returns the
result of `super.entry(...)`, which is the stream itself on success, but
`Zip.append` does not pass that value on.

**Test:** `returns undefined and drops the value returned by engine.entry`

**Reasons:** none recorded. See the questions below.

## Questions for the main author

- **forwards-callback-unwrapped:** Should the callback given to `Zip.append` be
  passed to `engine.entry` exactly as is? Does the core rely on the engine's
  callback signature, for example `(err, entry)`?
- **no-own-validation:** Is it intended that `Zip.append` leaves all
  validation of `source` and `data` to the engine and the core, rather than
  checking anything in the plugin?
- **returns-undefined:** Is it intended that `Zip.append` does not return the
  value of `this.engine.entry`, or does no caller ever depend on a return value
  from a plugin's `append`?
- **delegates-to-engine-entry:** Is `Zip.append` meant to stay a pure
  pass-through to the zip-stream engine's `entry` method, or is there any
  zip-specific handling that should live in the plugin instead?

## Looks wrong, please confirm

None. The dossier marks no behaviour as `looksWrong`.
