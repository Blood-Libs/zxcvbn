# NOTICE

`zxcvbn` (`Blood-Libs/zxcvbn`) is an independent, pure Blood implementation of the
Dropbox `zxcvbn` password strength estimation algorithm with full semantic parity
against `zxcvbn` `3.1.2`.

## Upstream References & Data Attribution

- **Rust Reference Port:** `shssoichiro/zxcvbn-rs` (crate `zxcvbn` `3.1.2`, 15.1M+ downloads on crates.io)
  - **Repository:** <https://github.com/shssoichiro/zxcvbn-rs>
  - **Crates.io `zxcvbn 3.1.2` VCS SHA (`.cargo_vcs_info.json`):** `a2e19b2e6aed8e2278dd47e817e40cb503977bad`
  - **Original Author / Copyright:** Joshua Holmer (`<jholmer.in@gmail.com>`) and `zxcvbn-rs` contributors
  - **Original License:** MIT License (`MIT`)
- **Original Algorithm & Frequency / Adjacency Data:** Dropbox `zxcvbn`
  - **Repository:** <https://github.com/dropbox/zxcvbn>
  - **Original Author / Copyright:** Dan Wheeler / Dropbox, Inc.
  - **Original License:** MIT License (`MIT`)

## Derived Data Tables

- `dict_data.blood` encodes the 6 official `zxcvbn` frequency word lists (`passwords`,
  `english_wikipedia`, `female_names`, `male_names`, `surnames`, `us_tv_and_film` —
  93,855 unique words total) from `zxcvbn 3.1.2` (`src/frequency_lists.rs`) in a compact,
  sorted, zero-allocation static binary-search table with a 2-character prefix index.
- `graphs.blood` encodes the 4 official keyboard/keypad adjacency graphs (`qwerty`,
  `dvorak`, `keypad`, `mac_keypad`) from `zxcvbn 3.1.2` (`src/adjacency_graphs.rs`) as
  direct-indexed static tables.

All Blood implementation source code (`types.blood`, `matching.blood`, `scoring.blood`,
`time_estimates.blood`, `feedback.blood`, `lib.blood`, and tests) is written from scratch
in Blood `v0.0.26` and licensed under the MIT License (see [`LICENSE`](LICENSE)).
