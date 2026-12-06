# M06 Order Lifecycle Consumer Contract

## 1. Status

Proposed cross-module integration contract.
This document does not activate any event consumer.

## 2. Producer

M06 owns order lifecycle transitions, order history,
and lifecycle event persistence.

Lifecycle events are stored in EventOutbox within
the same database transaction as the order transition.

Supported lifecycle events:

- OrderCancelled
- OrderStatusChanged
- OrderDelivered (includes `deliveredAt`, the confirmed source timestamp as ISO 8601)

Aggregate type: Order.
Aggregate ID: canonical local order ID as a string.

Existing payload fields:

- orderId
- previousVersion
- version
- fromStatus
- toStatus
- deliveryStatus
- source
- reason

The current payload is not proof of payment finality,
inventory reconciliation, promotion release,
or physical return receipt verification.

## 3. Delivery semantics

Consumers must assume at-least-once delivery,
duplicate delivery, retries, and out-of-order delivery.

A durable consumer implementation must be agreed
before production activation.

Proposed consumer deduplication identity:

consumerName + EventOutbox.id

Proposed business event identity:

aggregateType + aggregateId + version + eventType

Business identity is not currently enforced by a
database uniqueness constraint.

Consumers must use durable idempotency records
or equivalent module-owned ledger protections.

An in-memory deduplication set is insufficient.

## 4. Inventory ownership - M03

OrderCancelled is not an inventory release command.

For verified local-only payment expiry, the guarded
M06 payment transaction invokes the M03 adapter.

Consumers must not independently repeat stock release.

Before any inventory reconciliation, M03 must verify:

- Order state and version.
- Original stock deduction.
- Existing inventory release movement.
- Pending stock effect state.
- External source and reconciliation evidence.

Existing ledger idempotency rules remain authoritative.

Unknown or KiotViet source disposition requires
reconciliation rather than automatic stock release.

For unsuccessful delivery, verified physical receipt
and resalable quantity are required.

A delivery status alone does not authorize stock release.

## 5. Payment ownership - M07

M07 owns provider verification and payment finality.

OrderCancelled does not prove that no money was collected.

OrderCancelled does not authorize an automatic refund.

Pending, unknown, successful, inconsistent, or unresolved
payment attempts require the appropriate M07 handling.

Payment writers must coordinate with the order locking
protocol before automatic payment expiry is enabled.

A trusted M07 evidence provider is required.

## 6. KiotViet ownership - M08

M08 owns source authentication and source status mapping.

Source snapshots require verified identity, branch,
mapping, timestamp, and operation-specific evidence.

Source inspection alone does not authorize a transition.

Unknown mapping must not advance a successful
processing watermark.

The M08 status job fetches the current source order by its
link and delegates to the M06 status service. M06 keeps
the order update, history, events and source watermark in
one transaction. A verified forward jump records one
history entry with the reconciliation reason.

Operational cancellation requires an explicit verified
reason. The current KiotViet lookup adapter does not
provide it. The M06 boundary accepts verified failure or
returning details separately from the order status;
transport-return finalization additionally revalidates
an identified receipt saved in the database.

## 7. Membership ownership - M09

OrderCancelled is not a birthday release command.

The guarded local payment expiry transaction may
invoke MembershipBenefitsService.releaseBirthday.

Consumers must not repeat an already applied release.

BirthdayUsage state and module-owned constraints
must be checked before any effect.

Unknown or externally sourced cancellations require review.

Membership revenue recognition is not authorized
by a cancellation event.

## 8. Notification ownership - M13

Notifications require a durable consumer identity.

Duplicate delivery must not cause duplicate notifications.

Event delivery does not itself authorize payment,
inventory, or membership writes.

Notification recipients and templates must follow
the notification module contract.

## 9. Atomicity and failure handling

The guarded payment expiry transaction coordinates:

- Replay claim
- Local payment eligibility
- Order cancellation
- Order history
- EventOutbox persistence
- Inventory release
- Promotion handling
- Replay completion

A failure must abort the transaction.

Events must not be published from uncommitted writes.

A dispatcher and durable per-consumer processing
strategy must be agreed before enabling delivery.

A single global processed status is insufficient
to demonstrate independent delivery to all consumers.

## 10. Replay compatibility

Legacy lifecycle responses use schemaVersion 1.

Guarded payment expiry responses use schemaVersion 2.

The guarded transaction rejects incompatible
legacy replay responses.

A legacy response is not evidence that inventory
or promotion effects have been applied.

Existing lifecycle replay identity must be preserved
to prevent independent processing of the same event.

## 11. Production activation gates

The following dependencies remain unresolved:

- Real trusted M07 payment evidence provider.
- Payment finality and shared writer locking protocol.
- Trusted M08 operation-specific evidence provider.
- Verified physical return receipt ingestion.
- Durable consumer delivery and acknowledgement.
- Cross-module acceptance and reconciliation procedures.

Default evidence verification remains fail-closed.

Legacy transaction owners are not registered
as OrdersModule providers.

Direct construction of legacy classes is not prevented
by dependency injection removal alone.

Do not add a public cancellation endpoint, scheduler,
or event consumer that bypasses the trusted boundary.

## 12. Verification requirements

Before production activation, verify:

- Successful atomic local payment expiry.
- Duplicate event replay without repeated effects.
- Inventory failure rolls back all writes.
- Promotion failure rolls back all writes.
- Replay completion failure rolls back all writes.
- Unresolved payment blocks cancellation.
- External source traces block local stock release.
- Concurrent processing does not duplicate effects.
- Independent consumer retries are idempotent.

Live integration tests must use the isolated M06
test database, never the development database.

