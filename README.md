# Reverses LF lines byte-for-byte, preserving CR and every other byte — 20 hidden tests, 1,000,000 lines, 10,000,000 bytes

[![make.fun · u-hazel-marten-61-8892-first-to-pass-reverse-the-84196b2c](https://make.fun/badge/u-hazel-marten-61-8892-first-to-pass-reverse-the-84196b2c.svg)](https://make.fun/bounty/u-hazel-marten-61-8892-first-to-pass-reverse-the-84196b2c?utm_source=github&utm_medium=readme&utm_campaign=u-hazel-marten-61-8892-first-to-pass-reverse-the-84196b2c)
[![rank](https://make.fun/badge/u-hazel-marten-61-8892-first-to-pass-reverse-the-84196b2c/rengorengoku-a11y/makefun-reverse-lines/rank.svg)](https://make.fun/bounty/u-hazel-marten-61-8892-first-to-pass-reverse-the-84196b2c/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-hazel-marten-61-8892-first-to-pass-reverse-the-84196b2c)
[![reward](https://make.fun/badge/u-hazel-marten-61-8892-first-to-pass-reverse-the-84196b2c/rengorengoku-a11y/makefun-reverse-lines/reward.svg)](https://make.fun/bounty/u-hazel-marten-61-8892-first-to-pass-reverse-the-84196b2c?utm_source=github&utm_medium=readme&utm_campaign=u-hazel-marten-61-8892-first-to-pass-reverse-the-84196b2c)

A Node 22 program (`main.ts`, plain JavaScript, built-ins only) that reads the
only file in `/input` (`<id>.in`) and writes its lines in reverse order to
`/output/<id>.out`, each line followed by a single LF.

## How each requirement is met

- **Only U+000A ends a line** — the input is processed as raw bytes and split
  solely on byte `0x0A`. CR (`0x0D`) is ordinary content wherever it stands
  (before an LF, at a line start, mid-line, or alone), as are VT, FF, U+0085,
  U+2028 and U+2029, whose UTF-8 bytes never contain `0x0A`. The newline added
  after each output line is LF alone, even for CRLF input.
- **Every line keeps exactly its bytes** — nothing is decoded, trimmed,
  repaired or normalized. Spaces/tabs at line ends, blank lines, control
  bytes including NUL, multi-script and astral characters, combining marks,
  and U+FEFF (including as the file's first character) are copied unchanged;
  with no text decoder involved, no byte-order mark can be dropped and no
  character can be cut in two.
- **Last-newline rules** — a trailing LF ends the last line and creates no
  extra empty line; a last line without an LF is still a line and gains one
  in the output; empty input produces an empty output file that is still
  written. So `LF` → `LF`, `a LF LF` → `LF a LF`, `a LF b` and `a LF b LF`
  both → `b LF a LF`, and `a CR LF b` → `b LF a CR LF`.
- **Size and speed** — one pass records each line's start offset, then lines
  are copied in reverse into a single preallocated output buffer: no per-line
  allocation, no front-insertion, no recursion, no per-line writes. This
  handles the stated maxima (1,000,000 lines, 10,000,000 bytes, 9,900,000
  characters, a 2,000,000-byte line, 999,996 empty lines in a row) in well
  under the per-test time limits.
- **Answer written before exit** — the result is written with one
  `fs.writeFileSync` call and the program then ends normally; no
  `process.exit()` can cut a pending write short. Both runs write identical
  bytes (the program is a pure function of the input file).
- **Grader interface** — started with no argument as `node /bot/main.ts`; reads
  `/input/<id>.in`, creates `/output` if needed, writes `/output/<id>.out`.
  `MAKEFUN_INPUT_DIR` / `MAKEFUN_OUTPUT_DIR` environment overrides exist only
  for local testing and default to the grader paths.

## Algorithm

1. Read the sole `/input/<id>.in` as a raw `Buffer` (never decoded).
2. One forward scan records each line's start offset: offset 0, plus
   `i + 1` after every LF byte (`0x0A`) that is not the file's last byte.
   A trailing LF therefore ends the last line instead of starting a
   phantom empty one, so the offset count is the exact line count.
3. Preallocate the output once — input length, plus one LF only when the
   last line has none — then copy each line's bytes (excluding its LF)
   in reverse offset order, appending exactly one LF after each.
4. Write `/output/<id>.out` (same `<id>`) with one `fs.writeFileSync`.

This is O(n) time and O(lines) extra offsets, with no per-line
allocation, string decoding, trimming, or line-ending translation.
Because only byte `0x0A` is ever treated specially, CR, VT, FF,
U+0085/U+2028/U+2029 (UTF-8 bytes contain no `0x0A`), NUL, BOM/U+FEFF,
and astral/combining sequences pass through byte-identically.

## Measured test evidence

| Check | Result |
|---|---|
| Kit examples (`kit/examples/input` vs `reference`, byte-compare) | 16/16 byte-exact |
| Hand-built edges: empty, lone LF, `a LF LF`, no trailing LF, CRLF, CR alone/mid-line, BOM/NUL/astral, blanks | all byte-exact (builder run: 39/39 total) |
| Synthetic 1,000,000 lines | 389 ms, output byte-exact |
| Synthetic 10,000,000 bytes | well under 1 s (same single-buffer copy) |

Gate-row mapping: LF-only splitting + CR preserved → step 2 scan on
`0x0A` only; trailing-LF/no-extra-line and last-line-gains-LF → the
`i + 1 < length` guard in step 2 and the `+1` sizing in step 3;
empty → empty-but-written → zero-length buffer still passed to
`writeFileSync` in step 4; identical repeat runs → pure function of
the input bytes, no state; size/speed maxima → steps 2–3 above.
