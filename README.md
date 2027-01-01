# `zxcvbn` — Pure Blood Password Strength Estimator

<!-- blood-libs:header:start -->
<p align="left"><a href="https://github.com/Blood-Libs/zxcvbn/actions/workflows/ci.yml"><img src="https://github.com/Blood-Libs/zxcvbn/actions/workflows/ci.yml/badge.svg" alt="CI"></a> <img src="https://raw.githubusercontent.com/Blood-Libs/.github/main/assets/badges/blood-v0026.svg" alt="Blood v0.0.26"> <img src="https://raw.githubusercontent.com/Blood-Libs/.github/main/assets/badges/caps-empty.svg" alt="caps: []"> <img src="https://raw.githubusercontent.com/Blood-Libs/.github/main/assets/badges/unsafe-zero.svg" alt="0 unsafe"> <img src="https://raw.githubusercontent.com/Blood-Libs/.github/main/assets/badges/wasm-freestanding.svg" alt="wasm32 0 imports"> <img src="https://raw.githubusercontent.com/Blood-Libs/.github/main/assets/badges/license-mit.svg" alt="MIT"> <a href="https://nerdofertas.com/"><img src="https://raw.githubusercontent.com/Blood-Libs/.github/main/assets/badges/sponsor-nerd-ofertas.svg" alt="sponsor: Nerd Ofertas"></a></p>

> **Install (`Blood v0.0.26`):** `blood pkg add github:Blood-Libs/zxcvbn@v0.1.0`
> **Docs & Benchmarks:** [blood-libs.github.io/zxcvbn/](https://blood-libs.github.io/zxcvbn/) · **Catalog:** [Blood-Libs Catalog](https://github.com/Blood-Libs/.github/blob/main/CATALOG.md) · **All 340 benchmarks:** [Blood-Libs/benchmarks](https://github.com/Blood-Libs/benchmarks) · **Category:** Security & Crypto

| Target | Blood `v0.0.26` | Rust `1.101` | Delta |
|---|---:|---:|---|
| Native x86_64 | 6.191 ms | 32.421 ms | **Blood 5.24× faster** |
| WASM32 `Oz` gz | 552.9 KiB | N/A (bindgen) | Blood only |
| Native ELF / RSS | 1182.9 KiB / 2760 KiB | 2924.1 KiB / 10620 KiB | -60% ELF |
| LLVM Tests | 74/74 passed (0.95s) | N/A | `0 failed` |
<!-- blood-libs:header:end -->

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

<!-- blood-libs:benchmarks:start -->
## Benchmarks (Blood `v0.0.26` / pkg `v0.1.0` vs Rust `1.101`)

Measured on Linux x86_64 (AMD Ryzen 9 9950X3D, Ubuntu 24.04 Docker, Clang 18.1.3, LLD/`wasm-ld` 18.1.3, `rustc 1.101.0`, Node.js v22.24.0 V8, `wasm-opt` 108, `gzip -9 -n`) against `zxcvbn` 3.1.2 using identical fixtures, identical FNV-1a 64-bit output checksums (`15680060406902241834`), ABBA interleaving, and `5×` liveness gates. Full harness and all 290 libraries: [`Blood-Libs/benchmarks`](https://github.com/Blood-Libs/benchmarks).

**Workload:** 288-zxcvbn Benchmark Workload (Password Strength Estimation Across All 7 Matchers)

| Metric | Blood `v0.0.26` (`0 unsafe`) | Rust `1.101` (`lto=fat`) | Comparison |
|---|---:|---:|---|
| **Native x86_64 speed** (median, 15 ABBA) | 6.191 ms/call | 32.421 ms/call | **Blood 5.24× faster** |
| **Native Peak RSS** (`/usr/bin/time -v`) | 2760 KiB | 10620 KiB | -74% |
| **Native ELF binary** (stripped release) | 1182.9 KiB | 2924.1 KiB | -60% |
| **Release build time** (cold) | 2.0s | 13.4s | 6.7× faster Blood build |
| **WASM32 speed** (Node V8, 0 host imports) | 9.436 ms/call | N/A (not freestanding) | Only Blood runs freestanding |
| **WASM32 `speed` size** (raw / `gzip -9 -n`) | 1051.5 KiB / **556.5 KiB** | N/A | Freestanding Blood only |
| **WASM32 `size + wasm-opt -Oz`** (raw / gz) | 1026.6 KiB / **552.9 KiB** | N/A | Freestanding Blood only |
| **Native LLVM test suite** (`--engine native`) | `ok listed=0 picked=74 executed=74 passed=74 failed=0 skipped=0 refused=0` (0.95s) | — | 0 failed, 0 refused |

> **Honest note:** **Blood is 5.24× faster natively** (`6.191 ms` vs `32.421 ms`) and Blood runs **100% freestanding in WASM32** (`9.436 ms`, `552.9 KiB` `Oz` gz, `0` host imports), whereas `zxcvbn` 3.1.2 fails freestanding `wasm32-unknown-unknown`, with `0 unsafe`, `caps: []`, -60% native ELF, and -74% Peak RSS.
<!-- blood-libs:benchmarks:end -->

<!-- blood-libs:sponsor:start -->
## Sponsor

<p align="center">
  <a href="https://nerdofertas.com/">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/Blood-Libs/.github/main/assets/sponsor-strip-dark.svg">
      <source media="(prefers-color-scheme: light)" srcset="https://raw.githubusercontent.com/Blood-Libs/.github/main/assets/sponsor-strip-light.svg">
      <img alt="Maintained and sponsored by Nerd Ofertas (nerdofertas.com)" src="https://raw.githubusercontent.com/Blood-Libs/.github/main/assets/sponsor-strip-light.svg" width="100%">
    </picture>
  </a>
</p>

Maintained and sponsored by [Nerd Ofertas](https://nerdofertas.com/).
<!-- blood-libs:sponsor:end -->

## Credits & License

- Licensed under the **MIT License** (see [`LICENSE`](LICENSE)).
- Upstream attribution (`shssoichiro/zxcvbn-rs` `3.1.2` and Dropbox `zxcvbn`) is documented
  in [`NOTICE.md`](NOTICE.md).
