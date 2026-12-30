// Reverse the lines of a file, byte for byte.
//
// The grader starts this program with no argument: the input is the only
// file in /input (named <id>.in) and the answer goes to /output/<id>.out.
// For local testing the directories can be overridden with the
// MAKEFUN_INPUT_DIR / MAKEFUN_OUTPUT_DIR environment variables; without
// them the grader paths are used exactly.
//
// Everything is done on raw bytes, never decoded as text. That is the
// whole correctness story:
//   - Only the byte 0x0A (LF, U+000A) ends a line. A CR (0x0D) is ordinary
//     content wherever it stands, and so are VT, FF, U+0085, U+2028 and
//     U+2029 (their UTF-8 bytes contain no 0x0A, so they never split).
//   - Every other byte is copied unchanged: spaces and tabs at line ends,
//     blank lines, control bytes including NUL, multi-byte and astral
//     characters, combining marks, and U+FEFF even as the first character
//     (no decoder is involved, so no byte-order mark can be dropped).
//   - A trailing LF ends the last line; it does not create an extra empty
//     line after it. A last line without an LF is still a line and gains
//     one in the output. Empty input produces an empty (but written) file.
//
// Performance: one pass records each line's start offset, then the lines
// are copied in reverse order into a single preallocated output buffer.
// No per-line allocation, no front-insertion, one synchronous write, so
// 1,000,000 lines / 10,000,000 bytes run in well under a second.

const fs = require("node:fs");
const path = require("node:path");

const inputDir = process.env.MAKEFUN_INPUT_DIR || "/input";
const outputDir = process.env.MAKEFUN_OUTPUT_DIR || "/output";

// The input directory holds exactly one file, <id>.in.
const entries = fs.readdirSync(inputDir).filter((name) => name.endsWith(".in"));
entries.sort();
const inputName = entries[0];
const id = inputName.slice(0, -3);

const data = fs.readFileSync(path.join(inputDir, inputName));

let out;
if (data.length === 0) {
  // Empty input: empty output, still written below.
  out = Buffer.alloc(0);
} else {
  // Record the start offset of every line. A line starts at 0 and right
  // after each LF, except that an LF at the very end of the file ends the
  // last line instead of starting a new empty one.
  const starts = [0];
  for (let i = 0; i < data.length; i++) {
    if (data[i] === 0x0a && i + 1 < data.length) {
      starts.push(i + 1);
    }
  }

  // Output length: every input byte, plus one LF if the last line had
  // none. (If the input ends with LF, each line already carries its LF
  // and the total is unchanged; the LF bytes are re-emitted per line.)
  const endsWithLf = data[data.length - 1] === 0x0a;
  out = Buffer.alloc(data.length + (endsWithLf ? 0 : 1));

  // Copy lines in reverse order, each followed by a single LF.
  // Invariant: starts.length is the exact line count (no phantom line
  // after a trailing LF), so the loop emits exactly that many LFs and
  // pos ends at out.length.
  let pos = 0;
  for (let k = starts.length - 1; k >= 0; k--) {
    const start = starts[k];
    // The line's content ends at its LF, or at end of file for a last
    // line without one.
    let end;
    if (k + 1 < starts.length) {
      end = starts[k + 1] - 1; // exclude the LF that ends this line
    } else {
      end = endsWithLf ? data.length - 1 : data.length;
    }
    if (end > start) {
      data.copy(out, pos, start, end);
      pos += end - start;
    }
    out[pos] = 0x0a;
    pos += 1;
  }
}

fs.mkdirSync(outputDir, { recursive: true });
fs.writeFileSync(path.join(outputDir, id + ".out"), out);
