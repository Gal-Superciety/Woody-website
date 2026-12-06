# Forest Adventure competition rollout

## Current foundation
- Forest Adventure remains playable, unchanged in scoring or game physics.
- Weekly and all-time leaderboard UI and read API, backed by the same PostgreSQL database as player profiles.
- Forest Adventure profile form: a unique 3–20 character game name is stored alongside the wallet address supplied by the connected wallet session. Saving a name does not request a signature or transaction. The server cannot cryptographically verify wallet ownership without a signed proof, so this association is not suitable for prize eligibility.
- PostgreSQL schema for players, seasons, and individually verified runs. The old challenge table is retained for migration compatibility; its endpoint is removed.
- A **casual, unverified** leaderboard now reads `forest_casual_runs` (weekly UTC / all-time). Verified prize competitions remain disabled and separate in `forest_runs`.
- Finished games are saved to `forest_casual_runs` with a unique run ID; progress is merged into `forest_progress`, backed up to the wallet-linked profile, and retried from an offline queue. Browser game scores remain client-controlled and MUST NOT count toward prizes.
- No paid entry, ads, automated prizes, or on-chain transactions.

## Activation prerequisites
1. Provision dedicated PostgreSQL and run `db/forest-competition.sql`.
2. Set server-only `FOREST_DATABASE_URL` in the deployment environment; never use a `NEXT_PUBLIC_` prefix. Until this is configured, profile registration and leaderboard reads return unavailable.
3. Configure `NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID` and test the standard xPortal connection approval on a real mobile device.
4. Implement authoritative score validation (deterministic replay or server-controlled game state) and signed wallet ownership verification before enabling **prize-eligible** score submission. Casual user-supplied score saving is not authoritative; browser `g.score` and localStorage are untrusted.
5. For future verified competitions, create UTC Monday 00:00–next Monday 00:00 seasons, freeze Sunday results, review anomalies, then finalize and publish results. The casual weekly display already uses UTC calendar weeks without prize seasons.
6. Write contest terms, jurisdiction eligibility and manual prize distribution policy before announcing a prize competition.

**Do not represent the leaderboard as a live competition until steps 1–6 are done.**

## Profile login integration
- WalletConnect session approval supplies the address to the browser. No Native Auth login message or blockchain transaction is requested for profile creation.
- Because the server receives the address from the browser, users can claim another address when creating a profile. Do not use this profile association to authorize access to assets or distribute prizes.
- Existing names are fetched by the connected wallet address when the player returns.
- Verify xPortal connection, immediate name creation, reload, disconnect/reconnect and duplicate name rejection on a real phone.
- Casual scores and progression are synchronized after each finished game. Do not activate prize competitions based on browser-provided scores or unsigned wallet addresses.

## Casual weekly challenge and local recovery
- Anyone can browse the public weekly and all-time boards without connecting a wallet. Weekly UTC scores use an exclusive Monday-to-Monday range, and optional challenge goals rotate every Monday without affecting scores, game rules, or the all-time board. Challenges are for fun only; the community scores remain ineligible for prizes.
- Finished games stay in the local retry queue until confirmed by the progress API. The browser's cached progress is isolated per wallet. Unlinked legacy records are never sent automatically. Players can explicitly import them from Forest Adventure to one wallet per browser; this merges best records only and does not create historical leaderboard rows.

## Five-chapter casual campaign
- New databases are set up with `db/forest-competition.sql`. For an existing three-chapter database, apply `db/migrations/forest-five-chapters.sql` before releasing the updated casual game. It only widens the two chapter constraints; it does not rewrite existing data or change permissions.
- Previously saved Chapter 3 completion times qualify the player to begin Chapter 4. Chapter 4 completion unlocks the finale. The historic Shadow WOODY win counter still means Chapter 3 wins, and Chapter 5 completion is reflected in the saved Chapter 5 best time.
- The bonus stage is unranked and does not create a saved run. Verified competition tables and eligibility rules remain untouched.
