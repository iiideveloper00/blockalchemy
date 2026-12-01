The patch can cause an older client to overwrite player progress, and cross-version rematches can be ranked incorrectly. Event-loading failures and trial navigation also leave reproducible paths to a blank screen or an unusable action.

Full review comments:

- [P1] Protect new saves from older clients — E:\claude_1000\遊戲\blockalchemy\src\core\profile.ts:161-161
  The patch persists `vibration` as a string but still writes save version 5. If a cached pre-patch client starts after the new client has written both save slots, its journal expects a boolean, rejects both slots as corrupt, and writes a fresh profile on startup. Bump the save format so the existing newer-save guard protects it, or retain a backward-readable representation for vibration. This matters for the [versioned local saves](docs/GDD.md#L158), independently of `RULES_VERSION`.

- [P2] Keep cross-version replies unranked on the sender’s device — E:\claude_1000\遊戲\blockalchemy\src\main.ts:973-975
  If a v2 player sends an invitation to a v3 player, the guest correctly sees an exhibition, but this assignment labels the guest’s reply as v2. Back on the sender’s v2 client, `verdict()` sees its own rules version and reports a win, loss, or draw. Encode the exhibition status independently of the original rules version and test the return trip on the originating version, as required by [AGENTS.md:30](AGENTS.md#L30).

- [P2] Let the workshop open when an event chunk fails to load — E:\claude_1000\遊戲\blockalchemy\src\workshop.ts:67-69
  During an active festival, or after the player has bought any festival item, startup awaits every matching program before creating the home UI. A failed request for even an old event’s chunk rejects the entry module and leaves the whole game blank, with no retry control. Let the workshop render with its default appearance and handle or retry failed program loads only where the event data is needed.

- [P2] Reject malformed trial IDs before requesting their catalog — E:\claude_1000\遊戲\blockalchemy\src\ui\lazyTrials.ts:8-10
  A damaged save with a trial ID such as the string `"1000"` prevents startup even if the backup is valid. `scheduleForTrial()` coerces the string in its range comparisons, so `trialAt()` throws `TrialRulesPending`; `savedIds()` excludes the non-integer, so the retry never loads that catalog and throws again instead of recovering the backup. Reject non-integer IDs before the deferred-load check so the journal treats them as invalid save data.

- [P2] Restore a retry path after a trial duel ends — E:\claude_1000\遊戲\blockalchemy\src\ui\challenge.ts:59-62
  After finishing a friend’s trial, the result offers only a return letter or the atlas. Selecting the same puzzle in the atlas replays the saved terminal moves with the same `opponent`, so it opens this result again instead of letting the player retry for more stars. Offer `trialReset` here or start a normal attempt when the player re-enters the completed puzzle from the atlas.

- [P3] Remove the inactive retry action when a festival closes — E:\claude_1000\遊戲\blockalchemy\src\ui\modes.ts:156-157
  If a player keeps a non-duel festival trial open across the closing time, the result still offers Retry, but the `trialReset` handler returns without feedback because the event is no longer active. Refresh the trial controls at expiry and hide the unavailable action or direct the player to the closed event page; keep retries available for friend invitations.