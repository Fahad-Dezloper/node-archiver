# Why `trailingSlashIt` (lib/utils.js) behaves as it does

Today's code:

```js
export function trailingSlashIt(str) {
  return str.slice(-1) !== "/" ? str + "/" : str;
}
```

Tests: `test/keeper-utils-trailing-slash-it.js` (suite `utils trailingSlashIt`).

No commit message or pull request in the dossier gives a reason for any of
these behaviours. So no reasons are quoted below. The open points are listed
under "Questions for the main author".

## Behaviours

### appends-slash-when-missing

- **What it does:** If the string does not end with `"/"`, it returns the string with one `"/"` added (`"foo"` → `"foo/"`).
- **Test:** `appends a single slash when the string does not end with one`
- **Reasons:** None recorded.

### keeps-existing-trailing-slash

- **What it does:** If the string already ends with `"/"`, it returns the string unchanged (`"foo/"` stays `"foo/"`).
- **Test:** `returns the string unchanged when it already ends with a slash`
- **Reasons:** None recorded.

### empty-string-becomes-slash

- **What it does:** An empty string comes back as `"/"`, because its last character is not `"/"`.
- **Test:** `turns an empty string into a single slash`
- **Reasons:** None recorded.

### does-not-collapse-multiple-slashes

- **What it does:** A string ending in several slashes (`"foo//"`) comes back unchanged. Only the last character is checked, and extra slashes are not removed.
- **Test:** `does not collapse multiple trailing slashes`
- **Reasons:** None recorded.

### backslash-not-treated-as-slash

- **What it does:** A string ending in a backslash (`"foo\\"`) does not count as having a trailing slash, so `"/"` is added after the backslash.
- **Test:** `does not treat a trailing backslash as a slash and appends one after it`
- **Reasons:** None recorded.

### throws-on-null-or-undefined

- **What it does:** Passing `undefined` or `null` throws a `TypeError`, because `.slice` is called on the argument without any check.
- **Test:** `throws a TypeError when given undefined or null`
- **Reasons:** None recorded.

## Questions for the main author

- **appends-slash-when-missing:** What are the main callers of trailingSlashIt (URLs, file paths, or both), and is appending exactly one "/" the intended contract?
- **empty-string-becomes-slash:** Is turning an empty string into "/" intended, for example to mean a root path, or should an empty input stay empty?
- **does-not-collapse-multiple-slashes:** Should inputs ending in more than one slash be normalised to a single trailing slash, or is leaving them as they are deliberate?
- **backslash-not-treated-as-slash:** Is this function ever given Windows-style paths ending in a backslash? If so, should a backslash count as a trailing separator?
- **throws-on-null-or-undefined:** Can trailingSlashIt receive undefined or null (for example from a missing config value)? Should it throw, as it does today, or handle that case?
- **keeps-existing-trailing-slash:** Why does it behave like this: "When the string already ends with "/", trailingSlashIt returns it unchanged (e.g. "foo/" stays "foo/")."? No source explains it.

## Looks wrong, please confirm

- **backslash-not-treated-as-slash:** `"foo\\"` becomes `"foo\\/"`. A trailing backslash is not treated as a separator.
- **throws-on-null-or-undefined:** `trailingSlashIt(undefined)` and `trailingSlashIt(null)` throw a `TypeError` instead of being handled.

The tests lock in today's behaviour for both. If either is changed on purpose, its test must be updated.
