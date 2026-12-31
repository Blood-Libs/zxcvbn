# Changelog

All notable changes to `zxcvbn` (`Blood-Libs/zxcvbn`) are documented here.

## [0.1.0] - 2026-12-31

### Added
- **Compact Zero-Alloc Static Dictionaries (`dict_data.blood`):** All 93,855 unique words
  across all 6 official `zxcvbn 3.1.2` frequency lists (`passwords`, `english_wikipedia`,
  `female_names`, `male_names`, `surnames`, `us_tv_and_film`) packed into immutable
  `const str` tables (`DICT_WORDS`, 17-bit packed `DICT_META`, 2-char prefix index
  `DICT_PREFIX_IDX` for `L = 3..=12`, and `PREFIX2_MAX_LEN` early-rejection table) with
  zero runtime initialization and `@budget(max_heap_allocs: 0)` lookup.
- **Direct-Indexed Static Adjacency Graphs (`graphs.blood`):** All 4 official keyboard
  and keypad graphs (`qwerty`, `dvorak`, `keypad`, `mac_keypad`) in 2,544 bytes of
  direct-indexed `const str` tables with exact `SHIFTED_CHARS` and integer average-degree
  constants (`94/4` keyboard, `15/5` keypad).
- **All 8 Matcher Passes (`matching.blood`):** `dictionary`, `reverse_dictionary`, `l33t`,
  `spatial`, `repeat` (exact regex-free equivalent of `(.+)\1+` / `(.+?)\1+` / `^(.+?)\1+$`),
  `sequence`, `regex` (`recent_year`), `date` (with and without separators + substring
  filtering), `user_inputs`, and `omnimatch` (with 100-char Unicode scalar cap).
- **Exact Optimal-Path DP & Scoring (`scoring.blood`):** Single-allocation flat DP table
  (`most_guessable_match_sequence`), saturating `u64` combinatorics (`factorial`, `n_ck`)
  paired with unsaturated `f64` `guesses_log10` preservation past `u64.MAX`, deterministic
  reference-year API (`DEFAULT_REFERENCE_YEAR = 2026`, `zxcvbn_with_reference_year`), and
  all 7 pattern estimators.
- **Crack Times & Verbal Feedback (`time_estimates.blood`, `feedback.blood`):** All 4
  official attack-rate scenarios (`online_throttling_100_per_hour`,
  `online_no_throttling_10_per_second`, `offline_slow_hashing_1e4_per_second`,
  `offline_fast_hashing_1e10_per_second`), human-readable formatting, exact score bands
  (`0..=4`), all 14 `Warning` and 13 `Suggestion` variants with official English display
  messages.
- **Public API (`lib.blood`):** `zxcvbn`, `zxcvbn_with_reference_year`, `zxcvbn_bytes`,
  `zxcvbn_bytes_with_reference_year`, `estimate_score`, `estimate_score_with_reference_year`,
  `estimate_score_bytes`, `score_only`, and `score_only_bytes`.
- **Verification Suite:** 74 tests across `zxcvbn_tests.blood` and `property_tests.blood`
  porting every upstream `zxcvbn 3.1.2` unit/regression test, 2 `@budget(max_heap_allocs: 0)`
  proofs, 5 `std.Tape` property tests, and 2 zero-trap fuzz suites.
