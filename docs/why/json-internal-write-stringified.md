# Why `Json._writeStringified` behaves as it does

`Json._writeStringified` in `lib/plugins/json.js` is called by `finalize()` before `end()`. Its body is:

```js
var fileString = JSON.stringify(this.files);
this.write(fileString);
```

The tests are in `test/keeper-json-internal-write-stringified.js`, under `describe("keeper: Json._writeStringified")`.

## Behaviours

### writes-compact-json

- **What it does:** It serializes `this.files` with `JSON.stringify` and passes no replacer or indentation. The output is compact JSON with no extra whitespace or line breaks.
- **Test:** `writes compact JSON with no indentation or line breaks`
- **Reasons:** None recorded in the dossier.

### writes-single-chunk

- **What it does:** It passes the whole serialized file list to `this.write` in one call, as one string chunk. It does not write one chunk per entry.
- **Test:** `passes the whole file list to write in a single string chunk`
- **Reasons:** None recorded in the dossier.

### serializes-files-list-as-is

- **What it does:** The written string is exactly `JSON.stringify(this.files)`. That is the full list of collected entries, in the order they were appended, with no filtering, no reordering and no wrapper object.
- **Test:** `writes exactly JSON.stringify(this.files) as a bare array in append order`
- **Reasons:** None recorded in the dossier.

### no-trailing-newline

- **What it does:** It adds no newline or other terminator after the JSON string before writing it.
- **Test:** `adds no trailing newline or terminator after the JSON string`
- **Reasons:** None recorded in the dossier.

## Questions for the main author

- **writes-compact-json:** Was compact JSON with no indentation a deliberate choice for the JSON plugin's output, for example so tests can parse or compare it exactly, or would pretty-printed output be acceptable?
- **writes-single-chunk:** Is writing the whole file list as one chunk at finalize time intended, rather than streaming each entry as it is appended? Do any consumers rely on getting a single chunk?
- **serializes-files-list-as-is:** Is the output meant to be a bare array of every collected entry with all its fields, so that tests can check archive behaviour without depending on any archive format? Should any entry fields be left out?
- **no-trailing-newline:** Is leaving out a trailing newline after the JSON output intentional, or just never needed?

## Looks wrong, please confirm

The dossier marks none of these behaviours as looking wrong.
