# `zxcvbn` — Pure Blood Password Strength Estimator

<!-- blood-libs:install:start -->
> **Install (Blood `v0.0.26`):** `blood pkg add github:Blood-Libs/zxcvbn@v0.1.0 --name zxcvbn` · Pure Blood (`caps: []`, `0 unsafe`, native + freestanding `wasm32-unknown-unknown`).
<!-- blood-libs:install:end -->

Pure **Blood `v0.0.26`** implementation of the Dropbox **`zxcvbn`** entropy-based password
strength estimator with full semantic parity against
[`shssoichiro/zxcvbn-rs`](https://github.com/shssoichiro/zxcvbn-rs) (`zxcvbn` `3.1.2`,
15.1M+ downloads, `MIT`) and Dropbox's original [`zxcvbn`](https://github.com/dropbox/zxcvbn).

## Architecture & Highlights

- **Zero-Alloc Static Dictionaries (`dict_data.blood`):** All **93,855** unique words across
  the 6 official frequency lists (`passwords`, `english_wikipedia`, `female_names`,
  `male_names`, `surnames`, `us_tv_and_film`) are globally disjoint and pure lowercase ASCII.
  Instead of lazily allocating 6 giant `HashMap`s at startup, they are compiled into a single
  immutable `const str` word table + 17-bit packed metadata + a 2-character prefix index
  (`L = 3..=12`) + a 1.3 KiB `PREFIX2_MAX_LEN` early-rejection table. Lookups run in O(1) on
  impossible prefixes and ~4 register-width (`u32`/`u64` big-endian) binary-search probes on
  candidates, proven under `@budget(max_heap_allocs: 0)`.
- **Direct-Indexed Static Adjacency Graphs (`graphs.blood`):** All 4 official layouts
  (`qwerty`, `dvorak`, `keypad`, `mac_keypad`) fit in 2,544 bytes of direct-indexed `const str`
  tables with O(1) neighbor lookup and zero allocations.
- **Regex-Free Matchers & Single-Allocation Flat DP (`matching.blood`, `scoring.blood`):**
  All 8 matcher passes (`dictionary`, `reverse_dictionary`, `l33t`, `spatial`, `repeat`,
  `sequence`, `regex`/`recent_year`, `date`) operate on stack-resident decoded buffers
  (`<= 100` Unicode scalars) and feed a flat single-allocation DP table instead of `5 * n`
  `HashMap`s. Only the final winning sequence is materialized into public `Match` values.
- **Pure & Freestanding `wasm32-unknown-unknown`:** `caps: []`, `0 unsafe`, `0 extern service`,
  **0 external dependencies** (`std` only), and **zero clock syscalls** (unlike upstream Rust
  `zxcvbn 3.1.2`, which requires `wasm-bindgen`/`web-sys` or a custom host import on `wasm32`).

## Installation

Add `zxcvbn` to your `package.blood`:

```blood
Package {
    name: "my_app"
    src: "."
    deps: [
        Dep { name: "zxcvbn", git: "https://github.com/Blood-Libs/zxcvbn", tag: "v0.1.0", caps: [] }
    ]
    caps: []
}
```

## Quick Start

### Full Entropy, Crack Times & Verbal Feedback

```blood
let e: zxcvbn.Entropy = zxcvbn.zxcvbn("password123", [])
assert e.score() == .Zero
assert e.guesses() == 596u64
assert e.crack_times().online_throttling_100_per_hour().to_display_str() == "5 hours"
assert e.crack_times().online_no_throttling_10_per_second().to_display_str() == "59 seconds"
assert e.feedback().is_some()

let strong: zxcvbn.Entropy = zxcvbn.zxcvbn("correcthorsebatterystaple", [])
assert strong.score() == .Four
assert strong.guesses() == 273_500_327_700_640u64
assert strong.feedback().is_none()
```

### User Inputs & Fast Score APIs

```blood
let personal: zxcvbn.Entropy = zxcvbn.zxcvbn("bejeebus", ["bejeebus"])
assert personal.score() == .Zero
assert personal.guesses() == 2u64

// Lightweight evaluation without materializing match tokens or feedback
let summary: zxcvbn.ScoreSummary = zxcvbn.estimate_score("TestMeNow!", [])
assert summary.score == .Three
assert summary.guesses == 372_010_000u64

// Direct UTF-8 byte-slice API (fails std.Malformed on invalid UTF-8)
let sc: zxcvbn.Score = zxcvbn.score_only_bytes("hey<123", [])?
assert sc == .Two
```

### Explicit Reference Year

```blood
// Pure and deterministic: pass an explicit reference year when needed
let e: zxcvbn.Entropy = zxcvbn.zxcvbn_with_reference_year("1972-05-14", [], 2026i32)
```

## Parity & Coverage vs Upstream `zxcvbn 3.1.2`

| Capability | Upstream `zxcvbn 3.1.2` | `zxcvbn` `v0.1.0` |
|---|---|---|
| All 6 official frequency dictionaries (93,855 words) | Yes (`6` runtime `HashMap`s) | Yes (compact zero-alloc `const` tables) |
| `user_inputs` (lowercased, Unicode, last-rank dedup) | Yes | Yes |
| All 8 matcher passes (`dict`, `rev`, `l33t`, `spatial`, `repeat`, `seq`, `regex`, `date`) | Yes (`fancy-regex` + `regex`) | Yes (pure Blood, 0 external deps) |
| All 4 keyboard graphs (`qwerty`, `dvorak`, `keypad`, `mac_keypad`) | Yes (`4` runtime `HashMap`s) | Yes (2.5 KiB direct-indexed `const` tables) |
| Optimal-path DP (`most_guessable_match_sequence`) | Yes (`5n` `HashMap`s) | Yes (single flat `Vec`, 100% deterministic) |
| Saturating `u64` guesses + unsaturated `f64` `guesses_log10` | Yes | Yes |
| `Score` (`0..=4`), `CrackTimes` (4 attack scenarios + display) | Yes | Yes |
| `Feedback` (all 14 `Warning`s + 13 `Suggestion`s + display) | Yes | Yes |
| Fast lightweight `estimate_score` / `score_only` / `*_bytes` APIs | No | Yes |
| Freestanding `wasm32-unknown-unknown` (`0` host imports) | No (requires host clock import) | **Yes (`caps: []`, 0 host imports)** |
| `calc_time` wall-clock measurement & optional `serde`/`builder` | Yes / optional features | Omitted by design (pure `caps: []`, 0 deps) |

## Known Limitations

- **Deterministic reference year:** Because `zxcvbn` has `caps: []` and performs no OS clock
  syscalls, `zxcvbn()` uses `DEFAULT_REFERENCE_YEAR = 2026`. Callers requiring a specific
  calendar year should call `zxcvbn_with_reference_year(password, user_inputs, year)`.
- **`calc_time` omitted:** Wall-clock execution timing (`Entropy::calculation_time()`) is
  intentionally omitted to preserve purity (`caps: []`), determinism, and freestanding
  0-import `wasm32-unknown-unknown` support.
- **Unicode case folding:** Uses Blood `std.text` simple 1-to-1 Unicode lowercase mapping
  (`Unicode 18.0.0`), which matches Rust across ASCII, Latin, Greek, Cyrillic, CJK, and
  supplementary planes while never shifting scalar indices on multi-scalar expansions such
  as `U+0130` (`İ`).
- **Optional Rust ecosystem features (`serde`, `derive_builder`):** Omitted to keep zero
  external dependencies.

## Credits & License

- Licensed under the **MIT License** (see [`LICENSE`](LICENSE)).
- Upstream attribution (`shssoichiro/zxcvbn-rs` `3.1.2` and Dropbox `zxcvbn`) is documented
  in [`NOTICE.md`](NOTICE.md).
