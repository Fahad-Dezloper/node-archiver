# Why: `sanitizePath` in `lib/utils.js`

```js
export function sanitizePath(filepath) {
  return normalizePath(filepath, false)
    .replace(/^\w+:/, "")
    .replace(/^(\.\.\/|\/)+/, "");
}
```

Tests: `test/keeper-utils-sanitize-path.js`, suite "utils sanitizePath (current behaviour)".
They record what the code does at commit 52d1d349dfa2. They do not say the behaviour is correct.

No commit message or pull request in the evidence gives a reason for any of these behaviours. Each one has an open question below.

## Behaviours

### normalizes-before-stripping
- **What it does:** The input goes through `normalizePath(filepath, false)` first. Both stripping replacements run on that normalized result, not on the raw input. So `"C:\\..\\a\\b\\"` becomes `"a/b/"` (backslashes turn into slashes and the trailing slash stays), and `"a//b/"` becomes `"a/b/"`.
- **Test:** "normalizes the input before stripping prefixes"
- **Reasons:** None recorded.

### strips-leading-word-colon-prefix
- **What it does:** A run of word characters followed by a colon is removed from the start, so `"C:/dir/file"` becomes `"dir/file"`.
- **Test:** "strips a leading drive prefix such as C:"
- **Reasons:** None recorded.

### strips-any-word-colon-prefix-not-only-drives
- **What it does:** The prefix can be any number of word characters, so `"notes:file.txt"` becomes `"file.txt"`.
- **Test:** "strips any leading word-colon prefix, not only drive letters"
- **Reasons:** None recorded.

### strips-only-one-colon-prefix
- **What it does:** Only the first word-colon prefix is removed, so `"C:D:/x"` becomes `"D:/x"`.
- **Test:** "strips only one leading colon prefix"
- **Reasons:** None recorded.

### strips-leading-parent-and-root-segments
- **What it does:** Any leading run of `../` and `/` is removed. `"../../a/b"`, `"/a/b"` and `"/../a/b"` all become `"a/b"`.
- **Test:** "strips leading ../ and / segments"
- **Reasons:** None recorded.

### colon-strip-runs-before-root-strip
- **What it does:** The colon prefix is removed before the leading-slash step, so `"C:/../a"` becomes `"a"`.
- **Test:** "strips the colon prefix before the leading-slash step"
- **Reasons:** None recorded.

### keeps-bare-leading-dotdot
- **What it does:** A leading `..` with no slash after it is not stripped. The path `".."` stays `".."`.
- **Test:** "keeps a bare leading .. with no slash after it"
- **Reasons:** None recorded.

### keeps-non-leading-parent-segments
- **What it does:** Only the start of the path is stripped. A `../` later in the path stays, so `"a/../b"` remains `"a/../b"`.
- **Test:** "keeps ../ segments that are not at the start"
- **Reasons:** None recorded.

## Questions for the main author

- **normalizes-before-stripping:** What does the second argument `false` to `normalizePath` control here, and why does `sanitizePath` need that mode rather than the default?
- **strips-leading-word-colon-prefix:** Was the word-colon stripping added to drop Windows drive letters, URL-style schemes, or both? The only linked change (an ESM migration) does not say.
- **strips-any-word-colon-prefix-not-only-drives:** Is it intended that multi-character prefixes such as `"notes:"` are stripped too, or should the rule only remove single-letter drive prefixes?
- **strips-only-one-colon-prefix:** Should repeated colon prefixes like `"C:D:/x"` be fully stripped, or is keeping the second one acceptable?
- **strips-leading-parent-and-root-segments:** Is stripping leading `"../"` and `"/"` meant to stop paths escaping an output directory (for example when extracting archives)? Which callers depend on it?
- **colon-strip-runs-before-root-strip:** Is the order of the two replacements deliberate, so that drive-rooted paths also lose their leading slash?
- **keeps-bare-leading-dotdot:** Does `normalizePath` ever return a bare `".."` (or a path starting with `".."` without a trailing slash), and if so should `sanitizePath` remove it as well?
- **keeps-non-leading-parent-segments:** Can `normalizePath(filepath, false)` ever leave `"../"` segments after the first segment, and if so is it safe that `sanitizePath` keeps them?

## Looks wrong, please confirm

The tests lock in each of these as it works today. Please confirm whether that is intended:

- **strips-any-word-colon-prefix-not-only-drives:** `"notes:file.txt"` loses `"notes:"`, not only a drive letter.
- **strips-only-one-colon-prefix:** `"C:D:/x"` keeps `"D:"`.
- **keeps-bare-leading-dotdot:** `".."` passes through unchanged.
- **keeps-non-leading-parent-segments:** `"a/../b"` passes through unchanged. Running `normalizePath("a/b/../../../c", false)` here also kept the `../` segments.
