# Why `Json._transform` behaves as it does

Scope: `Json._transform(chunk, encoding, callback)` in `lib/plugins/json.js`. Its whole body is:

```js
_transform(chunk, encoding, callback) {
  callback(null, chunk);
}
```

Tests: `test/keeper-json-internal-transform.js` (suite "keeper: Json._transform"). Each test checks how the code behaves today.

## Behaviours

### passes-chunk-through-unchanged

- **What it does:** It pushes each incoming chunk to the readable side exactly as received. It does no parsing, buffering or changes.
- **Test:** "passes each chunk through unchanged"
- **Reasons:** The dossier records no reason.

### never-reports-error

- **What it does:** It always calls the callback with `null` as the error, so it never emits a stream error for any chunk.
- **Test:** "always calls back with null as the error"
- **Reasons:** The dossier records no reason.

### ignores-encoding

- **What it does:** It ignores the `encoding` argument and forwards the chunk without converting it.
- **Test:** "ignores the encoding argument"
- **Reasons:** The dossier records no reason.

### calls-callback-synchronously

- **What it does:** It calls the callback synchronously, before `_transform` returns.
- **Test:** "calls the callback synchronously before returning"
- **Reasons:** The dossier records no reason.

## Questions for the main author

- **passes-chunk-through-unchanged:** Why does the Json plugin's _transform pass chunks through unchanged? Is the JSON output meant to be produced only at finalize time from collected entry metadata, with chunk data intentionally forwarded as-is?
- **never-reports-error:** Is it intended that _transform never reports an error, for example for unexpected chunk types, or should validation happen elsewhere?
- **ignores-encoding:** Is ignoring the encoding argument in _transform deliberate, for example because the stream only ever receives buffers?
- **calls-callback-synchronously:** Does anything depend on _transform calling its callback synchronously, or could it be made asynchronous without affecting callers or tests?

## Looks wrong, please confirm

The dossier marks none of these behaviours as looking wrong.
