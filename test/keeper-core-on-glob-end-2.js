import { assert } from "chai";
import readdirGlob from "readdir-glob";
import { JsonArchive } from "../index.js";

const { ReaddirGlob } = readdirGlob;

// Captures the "end" listener that Archiver#glob registers on its ReaddirGlob,
// so the bound onGlobEnd can be invoked directly.
function captureGlobEnd(fn) {
  const proto = ReaddirGlob.prototype;
  const hadOwn = Object.prototype.hasOwnProperty.call(proto, "on");
  const ownDescriptor = Object.getOwnPropertyDescriptor(proto, "on");
  const originalOn = proto.on;
  const captured = [];
  proto.on = function (event, listener) {
    if (event === "end") {
      captured.push(listener);
    }
    return originalOn.call(this, event, listener);
  };
  try {
    fn();
  } finally {
    if (hadOwn) {
      Object.defineProperty(proto, "on", ownDescriptor);
    } else {
      delete proto.on;
    }
  }
  return captured;
}

// Polls until predicate() holds, then calls done(); stops polling after a
// deadline so a failing case does not keep the process alive.
function waitFor(predicate, done, fail) {
  const deadline = Date.now() + 1000;
  (function check() {
    if (predicate()) {
      done();
    } else if (Date.now() > deadline) {
      fail(new Error("condition not reached before deadline"));
    } else {
      setTimeout(check, 5);
    }
  })();
}

const NO_MATCH = "keeper-no-such-file-*.none";
const CWD = "test/fixtures";

describe("core onGlobEnd", function () {
  it("decrements _pending by one when the glob ends", function (done) {
    const archive = new JsonArchive();
    archive.glob(NO_MATCH, { cwd: CWD });
    assert.equal(archive._pending, 1);
    waitFor(
      () => archive._pending !== 1,
      () => {
        assert.equal(archive._pending, 0);
        done();
      },
      done,
    );
  });

  it("calls _maybeFinalize after decrementing _pending on glob end", function (done) {
    const archive = new JsonArchive();
    const pendingAtCall = [];
    const original = archive._maybeFinalize;
    archive._maybeFinalize = function () {
      pendingAtCall.push(this._pending);
      return original.apply(this, arguments);
    };
    archive.glob(NO_MATCH, { cwd: CWD });
    const timer = setTimeout(function () {
      done(new Error("archive did not finalize after glob end"));
    }, 1000);
    archive.finalize().then(function () {
      clearTimeout(timer);
      assert.deepEqual(pendingAtCall, [0]);
      assert.isTrue(archive._state.finalized);
      done();
    }).catch(done);
    archive.resume();
  });

  it("decrements _pending without an underflow or error guard", function (done) {
    const archive = new JsonArchive();
    const listeners = captureGlobEnd(() => {
      archive.glob(NO_MATCH, { cwd: CWD });
    });
    assert.lengthOf(listeners, 1);
    const onGlobEnd = listeners[0];
    waitFor(
      () => archive._pending === 0,
      () => {
        // A second end for the same glob drops _pending below zero.
        onGlobEnd();
        assert.equal(archive._pending, -1);
        // Being handed an error does not stop the decrement either.
        onGlobEnd(new Error("glob failed"));
        assert.equal(archive._pending, -2);
        done();
      },
      done,
    );
  });
});
