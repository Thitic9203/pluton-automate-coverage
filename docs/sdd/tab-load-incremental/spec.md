# Spec: OLS and Pyrite tabs read only what changed (tab-load-incremental)

Source: owner 23 Dec 2026: "บอร์ดโหลดช้าแบบนี้เป็นไร OLS, Pyrite แต่ Mica ปกติ", then "เขียนสเปกเลย" after the cause was reported.
Amends tab-load-5s (R4, R7) and ma-tabs R38. Counting rules (pyrite-latest-any-run P1-P3, live-qase-tabs R4, status-follows-automation,
automate-yes-only) do not change: this spec changes how results are read, never what is counted.

## Measured 23 Dec 2026 (production, cold edge cache)

| Tab | Requests | Seconds until live numbers |
|---|---|---|
| MA | 18 | 7.4 |
| OLS | 33 | 10.0 |
| Pyrite | 65 | 13.6 |

- Pyrite reads 39 result pages (3831 results of 128 runs) and 20 case pages on every open; result pages grow with every run
  (29 pages on 22 Dec). At 8 in flight and 1.3-1.7 s per request, the queue is the time.
- `/api/pyrite-tickets` took up to 6.9 s and `renderLive` awaits that card before painting live numbers (`await card`).
- The empty "Loading Qase Pyrite…" screen of 11:50: another Claude session had removed `pluton-pyrite-overview-six` and reloaded at 11:50:47
  (the clear-the-keys step of pluton-ai-agent board-coverage-parity R6b.1). With that key present, the last numbers paint at once.
- Qase facts checked: `/result/{code}?from_end_time=YYYY-MM-DD HH:mm:ss` filters, and the same answer still carries the project-wide `total`;
  3831 results have 3831 unique hashes, none without `end_time`; for 128 of 128 runs `stats.statuses` in the run list equals the newest
  status per case computed from that run's results; a compact per-run copy of all results is 145 KB.
- Request set of the design below, timed from the Mac, two rounds each, no 429:

| Tab | Requests | 8 in flight | 16 in flight |
|---|---|---|---|
| Pyrite | 24 | 8.2 / 9.0 s | 5.1 / 7.0 s |
| OLS | 12 | 6.3 / 6.6 s | 4.8 / 5.3 s |

## Definitions

- **Result store**: per project, in this browser's `localStorage`, for each run: its signature, its number of results, and its newest result per
  case (case id, status, `end_time`); plus the newest `end_time` seen and the time of the last full read. No titles, comments or people.
- **Run signature**: `status`, `end_time` and `stats.statuses` of the run in Qase's run list.
- **Full read**: today's reading of every needed result page.

## Rules

- **I1** When a tab opens with a valid Result store, it must read cases and runs in full, and results only for what changed (I2, I3).
- **I2** Pyrite: it must read the results with `end_time` at or after the newest one stored, and must read again (`?run=<id>`) every stored run
  whose signature changed. A run that left the run list must leave the store.
- **I3** OLS: a completed run needed by the live-qase-tabs R4 walk must be read again only when it is not stored or its signature changed.
- **I4** Pyrite: after I2 the number of stored results must equal the `total` Qase reports. If it differs, the tab must do a Full read in the same
  load. It must never show numbers from a store that failed this check.
- **I5** A Full read must happen when the store is missing, unreadable or of another version, when its last Full read is more than 24 h old, when more
  than 8 stored runs changed, or when the page is opened with `?fresh=1`.
- **I6** The numbers from the incremental path must equal those of a Full read on the same Qase data, for every field of the overview except `measuredAt`.
- **I7** The store must be written only after the whole computation succeeded. A failed page rejects the load as today (P4) and leaves the store as it was.
- **I8** `localStorage` full or blocked must not fail the tab: it does a Full read each time.
- **I9** The live numbers must not wait for the Jira ticket card: they paint when ready and the card fills its own slot when it answers.
- **I10** The suite list must be requested together with cases and runs, not after them.
- **I11** (owner decision O1) On the incremental path up to 16 requests may be in flight; a Full read keeps 8. The path must stay under Qase's
  50 requests per 10 s (24 and 12 today); 429 handling stays (live-qase-tabs R12).
- **I12** Without a store passed in, the builders in `ma-progress-core.mjs` must do a Full read, so the PwqZ parity build keeps reading everything.
- **I13** The live read-back of board-coverage-parity (pluton-ai-agent) must open `?fresh=1` and wait for a `measuredAt` later than the start of the
  read. It must no longer remove the `*-overview-six` keys, so the owner's next open still paints at once.
- **I14** MA stays as it is.

## Edge cases

- Result uploaded late with an old `end_time`, or a deleted result: the I4 count differs, so Full read.
- Old result edited in Qase: the run's signature changes, so the run is read again. Two opposite edits inside one run keep the signature and the
  count; the 24 h Full read (I5) corrects them. This is the one known way the numbers can be stale, for at most 24 h.
- A run listed as changed that also has new results: read once by run; its results are not counted twice.
- Two tabs open: the last writer wins; each store is complete by itself.
- Equal `end_time` for one case: the later one in Qase's list order wins, as in P1; the store keeps what is needed to decide this the same way.

## Not covered

- Case pages (20 for Pyrite, 10 for OLS) are still read in full: they are what is left of the time, and no way to read only changed cases was checked.
- One click once started two loads of a tab in a long-open page; it did not happen again after a reload and its cause is unknown. T7 looks for it.

## Open question for the owner

- **O1** 16 in flight on the incremental path (I11)? Recommended: yes, measured 5.1-7.0 s against 8.2-9.0 s for Pyrite, no 429. If no, I11 is
  dropped and Pyrite stays above 8 s.

## Done when

- Unit tests written first cover I2-I10 and I12, including I6 on fixtures with a new, an edited, a late and a deleted result.
- On production, second open with a cold edge cache, three rounds, medians written in tasks.md: OLS at most 6 s, Pyrite at most 7 s (at most 10 s if O1 is no),
  no 429. The 5 s target of tab-load-5s is not promised for Pyrite.
- On production, incremental numbers equal a `?fresh=1` read taken right after.
- Visual and axe suite green; the board parity build passes.
