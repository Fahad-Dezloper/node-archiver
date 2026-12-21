import { assert } from "chai";
import Archiver from "../lib/core.js";

var win32 = process.platform === "win32";

function normalize(archiver, data, stats) {
  return archiver._normalizeEntryData(data, stats);
}

describe("keeper: Archiver._normalizeEntryData", function () {
  var archive;
  // An Archiver loaded as if running on Windows, so the win32 branches run
  // on every platform. lib/core.js reads process.platform once at load time.
  var winArchive;
  var posixArchive;

  before(async function () {
    archive = new Archiver();
    var realPlatform = Object.getOwnPropertyDescriptor(process, "platform");
    try {
      Object.defineProperty(process, "platform", { value: "win32" });
      var WinArchiver = (await import("../lib/core.js?keeper-win32")).default;
      winArchive = new WinArchiver();
      Object.defineProperty(process, "platform", { value: "linux" });
      var PosixArchiver = (await import("../lib/core.js?keeper-posix")).default;
      posixArchive = new PosixArchiver();
    } finally {
      Object.defineProperty(process, "platform", realPlatform);
    }
  });

  it("fills missing fields with defaults and lets given fields override them", function () {
    var result = normalize(archive, {});
    assert.strictEqual(result.type, "file");
    assert.strictEqual(result.name, null);
    assert.strictEqual(result.prefix, null);
    assert.strictEqual(result.sourcePath, null);
    assert.strictEqual(result.stats, false);
    assert.strictEqual(result.mode, 420);
    assert.instanceOf(result.date, Date);

    var date = new Date("Jan 03 2013 14:26:38 GMT");
    var overridden = normalize(archive, {
      type: "symlink",
      name: "link.txt",
      date: date,
      mode: 511,
      sourcePath: "src/link.txt",
      custom: "kept",
    });
    assert.strictEqual(overridden.type, "symlink");
    assert.strictEqual(overridden.name, "link.txt");
    assert.strictEqual(overridden.date, date);
    assert.strictEqual(overridden.mode, 511);
    assert.strictEqual(overridden.sourcePath, "src/link.txt");
    assert.strictEqual(overridden.stats, false);
    assert.strictEqual(overridden.custom, "kept");
  });

  it("sets sourcePath to null when missing and passes a given sourcePath through", function () {
    var missing = normalize(archive, { name: "a.txt" });
    assert.property(missing, "sourcePath");
    assert.strictEqual(missing.sourcePath, null);

    var given = normalize(archive, {
      name: "a.txt",
      sourcePath: "C:\\some\\..\\raw/path.txt",
    });
    assert.strictEqual(given.sourcePath, "C:\\some\\..\\raw/path.txt");
  });

  it("uses the stats argument only when data.stats is false or missing", function () {
    var statsArg = { mode: 33188, mtime: new Date(0), size: 1 };
    var dataStats = { mode: 33261, mtime: new Date(1000), size: 2 };

    var missing = normalize(archive, { name: "a.txt" }, statsArg);
    assert.strictEqual(missing.stats, statsArg);

    var explicitFalse = normalize(
      archive,
      { name: "a.txt", stats: false },
      statsArg,
    );
    assert.strictEqual(explicitFalse.stats, statsArg);

    var kept = normalize(
      archive,
      { name: "a.txt", stats: dataStats },
      statsArg,
    );
    assert.strictEqual(kept.stats, dataStats);
  });

  it("joins a non-empty string prefix to the name and clears prefix", function () {
    var result = normalize(archive, { name: "b.txt", prefix: "a" });
    assert.strictEqual(result.name, "a/b.txt");
    assert.strictEqual(result.prefix, null);
  });

  it("leaves an empty or non-string prefix unjoined and unchanged", function () {
    var empty = normalize(archive, { name: "b.txt", prefix: "" });
    assert.strictEqual(empty.name, "b.txt");
    assert.strictEqual(empty.prefix, "");

    var numeric = normalize(archive, { name: "b.txt", prefix: 5 });
    assert.strictEqual(numeric.name, "b.txt");
    assert.strictEqual(numeric.prefix, 5);

    var obj = { dir: "x" };
    var objectPrefix = normalize(archive, { name: "b.txt", prefix: obj });
    assert.strictEqual(objectPrefix.name, "b.txt");
    assert.strictEqual(objectPrefix.prefix, obj);
  });

  it("keeps prefix and skips sanitizing when name is null or empty", function () {
    var empty = normalize(archive, { name: "", prefix: "pre" });
    assert.strictEqual(empty.name, "");
    assert.strictEqual(empty.prefix, "pre");
    assert.strictEqual(empty.type, "file");

    var nullName = normalize(archive, { name: null, prefix: "/pre/" });
    assert.strictEqual(nullName.name, null);
    assert.strictEqual(nullName.prefix, "/pre/");
    assert.strictEqual(nullName.type, "file");
  });

  it("passes a truthy name through sanitizePath after the prefix join", function () {
    var drive = normalize(archive, { name: "C:\\foo\\bar.txt" });
    assert.strictEqual(drive.name, "foo/bar.txt");

    var parent = normalize(archive, { name: "../../x.txt" });
    assert.strictEqual(parent.name, "x.txt");

    var prefixed = normalize(archive, { name: "a.txt", prefix: "/root" });
    assert.strictEqual(prefixed.name, "root/a.txt");
  });

  it("turns a name ending in a slash into a directory unless type is symlink", function () {
    var dir = normalize(archive, { name: "dir/", type: "file" });
    assert.strictEqual(dir.type, "directory");
    assert.strictEqual(dir.name, "dir/");
    assert.strictEqual(dir.mode, 493);

    var link = normalize(archive, { name: "link/", type: "symlink" });
    assert.strictEqual(link.type, "symlink");
    assert.strictEqual(link.name, "link/");
    assert.strictEqual(link.mode, 420);
  });

  it("appends a slash to a directory name that lacks one", function () {
    var result = normalize(archive, { name: "dir", type: "directory" });
    assert.strictEqual(result.type, "directory");
    assert.strictEqual(result.name, "dir/");
  });

  it("masks a numeric mode with 4095, or with 511 on Windows", function () {
    var mine = normalize(archive, { name: "a.txt", mode: 65535 });
    assert.strictEqual(mine.mode, win32 ? 511 : 4095);

    assert.strictEqual(
      normalize(posixArchive, { name: "a.txt", mode: 65535 }).mode,
      4095,
    );
    assert.strictEqual(
      normalize(posixArchive, { name: "a.txt", mode: 33261 }).mode,
      493,
    );
    assert.strictEqual(
      normalize(winArchive, { name: "a.txt", mode: 65535 }).mode,
      511,
    );
  });

  it("takes a null mode from stats.mode masked with 4095, or 511 on Windows", function () {
    var stats = { mode: 36333, mtime: new Date(0) }; // 0o106755: setuid + 0755
    assert.strictEqual(
      normalize(posixArchive, { name: "a.txt" }, stats).mode,
      36333 & 4095,
    );
    assert.strictEqual(
      normalize(winArchive, { name: "a.txt" }, stats).mode,
      36333 & 511,
    );
    assert.strictEqual(
      normalize(archive, { name: "a.txt" }, stats).mode,
      36333 & (win32 ? 511 : 4095),
    );
  });

  it("forces mode 493 for directories with stats on Windows", function () {
    var stats = { mode: 16832, mtime: new Date(0) }; // 0o40700
    var win = normalize(winArchive, { name: "dir", type: "directory" }, stats);
    assert.strictEqual(win.mode, 493);

    var winSlash = normalize(winArchive, { name: "dir/" }, stats);
    assert.strictEqual(winSlash.mode, 493);

    var posix = normalize(
      posixArchive,
      { name: "dir", type: "directory" },
      stats,
    );
    assert.strictEqual(posix.mode, 448);

    var winFile = normalize(winArchive, { name: "a.txt" }, stats);
    assert.strictEqual(winFile.mode, 448);
  });

  it("defaults mode to 493 for directories and 420 otherwise when no stats", function () {
    assert.strictEqual(normalize(archive, { name: "dir/" }).mode, 493);
    assert.strictEqual(
      normalize(archive, { name: "d", type: "directory" }).mode,
      493,
    );
    assert.strictEqual(normalize(archive, { name: "a.txt" }).mode, 420);
    assert.strictEqual(
      normalize(archive, { name: "l", type: "symlink" }).mode,
      420,
    );
    assert.strictEqual(normalize(archive, {}).mode, 420);
  });

  it("passes a mode that is neither a number nor null through unchanged", function () {
    var stats = { mode: 33188, mtime: new Date(0) };
    var withStats = normalize(archive, { name: "a.txt", mode: "0755" }, stats);
    assert.strictEqual(withStats.mode, "0755");

    var noStats = normalize(archive, { name: "a.txt", mode: "0755" });
    assert.strictEqual(noStats.mode, "0755");

    var undef = normalize(archive, { name: "a.txt", mode: undefined }, stats);
    assert.strictEqual(undef.mode, undefined);
  });

  it("uses stats.mtime as-is for a null date without dateify", function () {
    var mtime = "2013-01-03T14:26:38.000Z";
    var result = normalize(archive, { name: "a.txt" }, { mode: 33188, mtime });
    assert.strictEqual(result.date, mtime);

    var dateMtime = new Date(0);
    var dated = normalize(
      archive,
      { name: "a.txt" },
      { mode: 33188, mtime: dateMtime },
    );
    assert.strictEqual(dated.date, dateMtime);
  });

  it("runs a given date, or a null date without stats, through dateify", function () {
    var stringDate = normalize(archive, {
      name: "a.txt",
      date: "Jan 03 2013 14:26:38 GMT",
    });
    assert.instanceOf(stringDate.date, Date);
    assert.strictEqual(
      stringDate.date.getTime(),
      new Date("Jan 03 2013 14:26:38 GMT").getTime(),
    );

    var withStats = normalize(
      archive,
      { name: "a.txt", date: "Jan 03 2013 14:26:38 GMT" },
      { mode: 33188, mtime: new Date(0) },
    );
    assert.instanceOf(withStats.date, Date);

    var before = Date.now();
    var nullDate = normalize(archive, { name: "a.txt" });
    assert.instanceOf(nullDate.date, Date);
    assert.isAtLeast(nullDate.date.getTime(), before);

    var numeric = normalize(archive, { name: "a.txt", date: 12345 });
    assert.instanceOf(numeric.date, Date);
    assert.notStrictEqual(numeric.date.getTime(), 12345);
  });

  it("does not modify the caller's data object", function () {
    var input = {
      name: "b",
      prefix: "a",
      type: "directory",
      mode: 65535,
      date: "Jan 03 2013 14:26:38 GMT",
    };
    var snapshot = { ...input };
    var result = normalize(archive, input, { mode: 33188, mtime: new Date(0) });
    assert.notStrictEqual(result, input);
    assert.deepEqual(input, snapshot);
    assert.notProperty(input, "stats");
    assert.notProperty(input, "sourcePath");
  });
});
