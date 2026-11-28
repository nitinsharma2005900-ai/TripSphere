# Incident review

The inherited application used process-local maps even after opening PostgreSQL transactions. Successful tests therefore did not prove persistent booking safety. The repaired unit of work serializes replicas through PostgreSQL, writes changed records atomically, and sends success only after commit.

1. Double booking: duplicate confirmation could reuse the active hold after an asynchronous payment. Confirmation now serializes the entire operation; a unique hold constraint prevents a second reservation. Real simultaneous requests across two processes are tested.
2. Stale inventory: support could reactivate expired holds without restoring capacity. Expired/released holds cannot be extended; expiry sweeps release inventory exactly once.
3. Payment mismatch: payment records were not linked to reservations and idempotency keys could be reused for different amounts. Payments are bound to a reservation, amounts are checked, and signed sandbox callbacks reconcile existing settlements.
4. Cancellation failure: duplicate refunds and support overrides could leave booked inventory allocated. Cancellation restores inventory once, records refund state, honors non-refundable plans and bounds cumulative refunds to settled funds.
5. Provider failure: the UI showed invented prices and confirmations during service failures. Production quote calculation now fails safely when FastAPI is unavailable; booking/voucher pages show errors instead of fabricated success.

Payment and hotel providers remain sandbox/synthetic. These regressions verify the implemented sandbox contract and do not certify a real bank integration.
