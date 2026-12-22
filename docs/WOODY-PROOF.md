# WOODY Proof

Public, read-only `/proof` and `/proof?token=WOODY-5f9d9c`. Search by name or enter a full fungible ESDT ID. The website does not request wallet access, perform transactions, or depend on the Monitor worker.

- MultiversX API provides token properties, roles and protocol burn counters. The MultiversX Gateway supplies the balance at the documented dead address. An unknown response is not a zero; burns and dead-address balances are not added together.
- DEX Screener supplies up to 20 indexed market pairs, not complete liquidity or lock coverage. URLs are built from validated IDs, not third-party URLs.
- WOODY has a curated six-pool list based on WOODY Monitor registry. At implementation, OneDex's read-only pair views independently returned exact two-token and LP IDs for pairs 559, 952 and 1019. The OneDex router is shared; it is not shown as a specific pair's balance. At request time, the known LP ID and expected OneDex issuer (or xExchange pool's local mint role) must match. LP dead-address balances are shown separately; timed lock contracts are not decoded. Native LP burns may be routine withdrawals.
- WOODY activity takes up to five results per add/remove query across three xExchange pool addresses, confirms the decoded destination and transfer identifiers, keeps successful transactions and deduplicates by hash. No inferred OneDex or routed coverage. Each event links to its transaction.
- No alert, database, new smart contract, token, or reward changes. Builds with the existing site.

## Token Scanner quick path

On `/proof`, search a name or ticker, then select the exact ESDT ID. The scanner combines bounded direct name, ticker and broad lookups before ranking. Exact non-LP matches suppress fuzzy alternatives; distinct exact IDs remain selectable. LP candidates are omitted when supported by archived exact identity or contract issuer plus distinctive LP naming; this is not exhaustive classification or proof of authenticity. A full ID bypasses the search list for deliberate inspection, with identified LP-style tokens labeled in the report. It displays up to 12 results and signals partial or truncated results. The quick read shows indexed price and
holders, reported supply and the ten largest indexed account balances (including contracts and the dead address), the largest indexed pair with an estimate, and risk observations
from verified token permissions and active mint roles. Missing data is
shown explicitly, never treated as proof of safety.

## DEX catalog coverage

The quick quote-market table remains indexed. The separate direct-source
panel checks OneDex's pair catalog and the xExchange catalog and total count.
It does not add their figures to the indexed numbers, and shows the exact catalog match count. Pools appear in groups of 30 with a control to reveal the rest.
JEXchange shows dated historical pool identities from the 22 December 2026 archive; no current reserves or USD value are claimed or added to swap liquidity. AshSwap queries its V1/V2 official catalog directly for matching pool IDs and status; estimates and reserves are not shown until units are verified. Other venues are not yet checked directly. XOXNO
routing is not treated as an extra source of pool reserves. A missing
endpoint or incomplete xExchange response never implies zero liquidity.
