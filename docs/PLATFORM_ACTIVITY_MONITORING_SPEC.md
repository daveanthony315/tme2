# Platform Activity & Monitoring — Product and Technical Specification

**Product:** The Mindless Estimator (TME)  
**Status:** Approved planning specification; implementation not yet started  
**Repository baseline:** `main` at `ce18a68be432b0f0789caefc405b070515c058c3` (reviewed 2026-12-09)  
**Scope of this change:** Documentation only. This document does not implement tracking, change Firestore rules, configure Firebase services, or deploy anything.

---

## 1. Purpose

Provide a reliable, searchable record of meaningful activity across the TME website, customer portal, contractor workspace, field experience, and Platform Owner console.

The system must answer:

- Who registered, signed in, or was invited?
- Which tenant and role does an account belong to?
- When did a customer open an estimate or proposal?
- Which employee or administrator changed a business-critical record?
- What did a user do, when did it happen, and which record was affected?
- Are there unusual access attempts, permission changes, or other security events?
- Are anonymous visitors using public pages and the public estimator?

The system has two distinct purposes that must not be conflated:

1. **Product analytics:** aggregated visitor, page, and feature-use trends.
2. **Operational audit trail:** attributable, tamper-resistant records of important actions and access events.

Google Analytics (GA4), if enabled, is for product analytics. It is not the authoritative security or business audit log.

## 2. Product and authorization requirements

### 2.1 Roles and visibility

| Role | Required visibility |
|---|---|
| Public visitor | No access to internal activity records. Public analytics must not expose another visitor's identity or private business data. |
| Public customer | May see only their own customer-facing project activity and permitted communications. Must not see internal contractor or platform audit events. |
| Contractor Admin | May view activity for their own tenant only, subject to permissions. |
| Contractor Field User / Employee | No general audit-log access by default. Their own permitted task/project activity may be visible where the product requires it. |
| Platform Owner | May view platform-wide activity and tenant activity for support, security, and operations. Access to sensitive details must be permissioned and itself audited. |

Platform Owner authority is global. Contractor administrators remain tenant-scoped. A tenant identifier supplied by a client must never, by itself, grant access to that tenant's events.

### 2.2 Owner control and customer portal

- The contractor/platform owner retains control over project records, estimates, proposals, pricing, permissions, and customer-visible content.
- Customers may access only their own projects and the specific records shared with them.
- All customer communications must occur through the TME website/app platform. Do not design workflows that rely on off-platform messaging as the system of record.
- Record when a customer opens/views a shared estimate or proposal and notify the responsible owner/admin according to tenant notification settings.
- Customer-facing activity must not disclose internal notes, costs, margins, employee-only data, or other tenants' information.

### 2.3 Account and role lifecycle

Record registration, invitation, invitation claim, role assignment/change, account disablement, and relevant access changes. Distinguish an employee directory record from an authenticated login account: an employee record alone is not proof that the person can sign in.

## 3. Current baseline from the repository review

The following are observations from the source reviewed, not a live inspection of Firebase production data:

- Firebase Authentication and Google sign-in are present.
- Tenant membership, invitations, employee records, quote requests, and shared proposals already exist in the application model.
- Firebase Authentication can show account creation and latest sign-in metadata in its console. Latest sign-in is not a complete historical login ledger.
- No application-level Firebase Analytics initialization or event logging was found in the reviewed source.
- No central application audit/activity event collection or Platform Owner activity dashboard was found in the reviewed source.
- Existing proposal sharing supports public retrieval by share ID. The reviewed source did not show an associated view-event write. The existing public read path therefore needs a deliberate migration/design before proposal-view auditing can be considered reliable.
- The repository has a security specification requiring default-deny behavior and tenant isolation. Any implementation must preserve and extend those guarantees rather than weakening them.

These findings should be rechecked against the current branch before implementation because the repository may change.

## 4. Event coverage

Use a controlled event catalog. Event names below are proposed canonical identifiers; implementation may add version suffixes or metadata fields without changing their meaning.

### 4.1 Identity and access

- `auth.account_registered`
- `auth.login_succeeded`
- `auth.logout` (best-effort client event; do not treat it as proof of session termination)
- `auth.login_failed` (record only where a trusted source can capture it safely)
- `auth.invite_created`
- `auth.invite_claimed`
- `auth.member_role_changed`
- `auth.member_disabled`
- `auth.member_reenabled`
- `auth.permission_denied` (where safe and operationally useful)

### 4.2 Website and product use

- `web.page_view`
- `web.public_estimator_started`
- `web.public_estimator_completed`
- `web.account_registration_started`
- `web.account_registration_completed`

Anonymous visitor analytics should be aggregated or pseudonymous, with privacy/consent controls appropriate to the deployment and applicable law. Do not turn anonymous browsing into an identity-tracking system by default.

### 4.3 Customer, estimate, proposal, and project activity

- `customer.quote_request_created`
- `customer.portal_opened`
- `customer.project_opened`
- `estimate.created`
- `estimate.updated`
- `estimate.shared`
- `estimate.viewed_by_customer`
- `proposal.created`
- `proposal.shared`
- `proposal.viewed_by_customer`
- `proposal.response_submitted`
- `project.created`
- `project.updated`
- `project.status_changed`
- `customer.message_sent`
- `customer.message_read`

Message events should normally record sender, recipient/context, message ID, and timestamps—not duplicate the full message body into the audit log.

### 4.4 Administrative and commercial changes

- `admin.tenant_created`
- `admin.tenant_settings_changed`
- `admin.pricebook_changed`
- `admin.template_changed`
- `admin.domain_changed`
- `admin.license_changed`
- `admin.plan_changed`
- `admin.data_exported`
- `admin.sensitive_record_accessed` (only for explicitly defined sensitive access paths)

### 4.5 System and security operations

- `security.suspicious_access`
- `security.authorization_failure`
- `system.notification_delivery_failed`
- `system.background_job_failed`

Avoid logging every low-value UI click. Prioritize actions that affect customer data, money, permissions, shared records, security, or business operations.

## 5. Event record schema

Use a versioned, structured event document. Suggested logical shape:

```ts
type ActivityEvent = {
  schemaVersion: 1;
  eventId: string;
  eventName: string;
  occurredAt: Timestamp;       // trusted server timestamp
  receivedAt: Timestamp;       // trusted server timestamp
  actor: {
    uid: string | null;
    role: "platform_owner" | "contractor_admin" |
          "contractor_field" | "public" | "system";
    displayLabel?: string;      // minimal, non-sensitive display value
    authenticationState: "authenticated" | "anonymous" | "system";
  };
  tenantId: string | null;      // null only for genuinely platform-wide events
  surface: "website" | "customer_portal" | "contractor_workspace" |
           "field_app" | "platform_owner" | "backend";
  entity: {
    type: string;
    id: string;
  } | null;
  outcome: "success" | "denied" | "failure";
  correlationId?: string;
  sessionId?: string;           // opaque, short-lived identifier
  metadata?: Record<string, string | number | boolean | null>;
};
```

Schema rules:

- Server code derives actor UID, verified claims, role, tenant membership, event time, and outcome from trusted authentication and authorization context.
- Never trust a client-provided role, tenant ID, email, timestamp, or actor identity as authoritative.
- Metadata is allowlisted per event type and size-limited. Do not accept arbitrary client objects.
- Do not store passwords, access tokens, refresh tokens, raw payment data, full message bodies, or unnecessary personal information.
- Prefer opaque IDs over names, email addresses, and addresses in event metadata.
- Keep event schema versioned so readers can handle future changes.

## 6. Storage and trusted event ingestion

### 6.1 Logical storage layout

Recommended initial layout:

- `tenants/{tenantId}/activityEvents/{eventId}` — tenant-scoped business and user activity.
- `platformActivityEvents/{eventId}` — platform-wide events that are not naturally owned by one tenant, such as tenant creation or global plan changes.

A platform-wide query may combine tenant and platform streams through a trusted backend query layer. Do not make a broad, client-readable global collection.

### 6.2 Write authority and immutability

- Browser/mobile clients must not be able to create, update, or delete authoritative audit records directly.
- Trusted backend functions/endpoints create events after validating Firebase ID tokens, claims, tenant membership, permissions, and the action being recorded.
- Firestore rules must deny client writes and deletes to audit collections.
- Audit records are append-only. Corrections should be represented by a new compensating event, not mutation/deletion of the original.
- Use server timestamps and validate event-specific fields on the trusted backend.
- Admin SDK writes bypass Firestore Security Rules; backend authorization must therefore be explicit and tested.
- Add rate limits, input size limits, abuse controls, and idempotency where appropriate.

### 6.3 Suggested backend boundary

Use the existing server/backend architecture where practical, or Firebase Cloud Functions if the deployment supports them. Select one trusted ingestion boundary and document it; do not create competing writers with inconsistent authorization rules.

For each event-producing operation, prefer this sequence:

1. Authenticate request or verify the public share capability.
2. Resolve actor, tenant, role, and permissions from trusted sources.
3. Perform or verify the business action.
4. Write the audit event using a server timestamp.
5. Trigger owner notification when required.
6. Return only the customer/user-facing result.

For critical actions, define failure behavior explicitly. A failed audit write must not silently create an untraceable high-impact action. Where atomicity is needed, use a transaction or outbox pattern.

## 7. Estimate and proposal view tracking

This is a mandatory customer-facing requirement and a high-priority security design item.

### 7.1 Required behavior

- Record each qualifying customer open/view of an estimate or proposal.
- Capture the record ID, tenant ID, timestamp, access method, and authenticated customer identity when available.
- For a public share link, record the access as an anonymous link-view unless the viewer authenticates or otherwise proves identity.
- Distinguish a real customer view from an internal admin preview, automated link scanner, crawler, or preview fetch where technically possible.
- Apply deduplication/throttling for repeated refreshes and link-preview bots, while retaining enough detail to avoid hiding meaningful customer activity.
- Notify the responsible contractor admin/owner when a qualifying customer view occurs. Support tenant-level notification preferences and prevent notification storms.
- Show view history and notification delivery status in the authorized activity interface.

### 7.2 Required architecture decision

The current public share retrieval path must not remain a direct, uninstrumented Firestore read if reliable view auditing is required. Evaluate moving public retrieval through a trusted callable/HTTP backend or another secure server-mediated flow that:

- validates an opaque, revocable share capability;
- confirms the share is active and not expired/revoked;
- returns only customer-safe fields;
- records the view event server-side;
- rate-limits and handles automated previews;
- preserves the existing one-way client response rules and proposal terminal-state protections.

Do not expose a service account or privileged backend credentials to the browser/mobile client.

## 8. Registration and login tracking

- Capture account creation from a trusted Firebase Authentication user-created trigger or equivalent trusted identity event.
- Firebase Auth's latest sign-in metadata is useful for a last-seen display but is not a complete login history.
- A successful login event may be submitted after sign-in to a trusted backend that verifies the Firebase ID token and records the authenticated UID and server receipt time. Clearly label this as an application-observed login event.
- Do not claim that client logout events prove a session ended; browsers close unexpectedly and events can be blocked.
- Failed-login tracking should use a supported trusted identity/security log source if available. Do not build a password collection or log credentials.
- Maintain account lifecycle history separately from the current user profile so that role changes and deactivation do not erase the audit trail.

## 9. Product analytics for anonymous visitors

Use GA4 or an equivalent privacy-reviewed analytics provider for aggregated product analytics such as:

- page views and landing pages;
- public estimator starts/completions;
- registration funnel;
- feature adoption;
- device category and broad traffic source.

Do not use GA4 as the authoritative record for estimate/proposal access, role changes, financial actions, or administrative actions. Do not send customer names, email addresses, phone numbers, addresses, estimate line items, proposal content, or other direct identifiers/PII to analytics.

Before enabling analytics in production, define the privacy notice, consent behavior where required, retention settings, data-sharing settings, and opt-out behavior. Keep analytics provider configuration separate from audit-log configuration.

## 10. Activity Center user interface

Add a Platform Owner navigation section named **Activity & Monitoring**.

### 10.1 Platform Owner views

1. **Overview**
   - registrations and active accounts over selected periods;
   - sign-in activity;
   - visitor and estimator activity (aggregated analytics);
   - customer estimate/proposal views;
   - invitations pending/claimed;
   - recent security and system alerts.

2. **User Registry**
   - account UID and minimal display identity;
   - registration date and latest known sign-in;
   - tenant memberships and roles;
   - account status and invitation history;
   - filters by tenant, role, status, and date.

3. **Customer Activity**
   - customer/project activity;
   - estimate and proposal views;
   - responses and platform messages;
   - notification status;
   - tenant and date filters.

4. **Audit Log**
   - actor, role, tenant, event, entity, timestamp, outcome, and source surface;
   - filters by actor, tenant, event category, entity, outcome, and time;
   - event detail drawer with allowlisted metadata;
   - export with explicit permission and an export audit event.

5. **Security & System**
   - permission denials and suspicious access;
   - role/permission changes;
   - failed notifications and backend jobs;
   - alert acknowledgement and resolution history.

### 10.2 Contractor Admin views

Contractor admins receive a tenant-scoped view only. It should show their team's relevant actions, customer activity, project/estimate/proposal events, and tenant-level notifications. They must not see Platform Owner events or another tenant's data.

### 10.3 Employee and customer views

Do not expose the full audit log to field users or customers. Show only the activity timeline necessary to perform their role or understand their own project. Internal notes, pricing internals, security events, and staff-only actions remain hidden.

### 10.4 Dashboard usability

- Date range presets and custom date filtering.
- Search and category filters.
- Pagination/cursor-based queries; no unbounded collection reads.
- Clear timezone display and consistent timestamp formatting.
- Empty, loading, and error states.
- Accessible labels and keyboard navigation.
- Export must be permission-checked, rate-limited, and logged.

## 11. Notifications and alert rules

Required notification triggers:

- customer opens a shared estimate;
- customer opens a shared proposal;
- customer submits a proposal response;
- customer sends a platform message;
- invitation is claimed or expires;
- member role or access status changes;
- high-severity suspicious access or authorization pattern is detected.

Notifications should include only the minimum necessary information and link to an authenticated, permission-checked record. Notification delivery must not itself grant access. Store delivery state and retry transient failures without duplicate notifications.

Support configurable channels and preferences, but keep customer communication and project correspondence inside the TME platform. External notification channels, if later approved, are alerts pointing back into the platform—not substitutes for the platform message history.

## 12. Security, privacy, and retention

- Preserve default-deny Firestore rules and tenant isolation.
- Platform Owner access must be enforced server-side, not merely by hiding UI controls.
- Contractor Admin queries must be constrained to the authenticated tenant membership.
- Public share capabilities must be high-entropy, revocable, scoped, and safe to expose; never use sequential or guessable identifiers as authorization.
- Audit event writes and reads must be separately authorized and monitored.
- Log access to sensitive audit data and exports.
- Use least privilege for service accounts and backend services.
- Do not store raw IP addresses by default. If abuse/security needs justify network metadata, document purpose, minimization, access controls, retention, and disclosure before enabling it.
- Define retention periods by event category and business/legal need before production rollout. Do not silently delete records required for active disputes, compliance, or security investigations.
- Document privacy notice and applicable consent requirements before enabling visitor analytics.
- Provide a documented process for data access/correction requests that does not allow users to rewrite immutable security history. Any legally required redaction should be controlled, logged, and narrowly scoped.

## 13. Implementation phases

### Phase 0 — Confirm design and current baseline
- Recheck current repository, Firestore rules, hosting/runtime, Firebase project configuration, and existing customer portal behavior.
- Confirm whether event ingestion belongs in the existing Express server, Cloud Functions, or another supported backend.
- Confirm GA4 availability and privacy/consent requirements.
- Finalize event catalog, retention, permissions, and notification preferences.

### Phase 1 — Audit foundation
- Add versioned event types and server-side event writer.
- Add tenant and platform event storage.
- Add immutable/default-deny rules and backend authorization.
- Add tests for spoofed actor, tenant, role, timestamp, metadata, unauthorized reads/writes, and cross-tenant access.
- Instrument registration, invitation lifecycle, role changes, and critical admin actions.

### Phase 2 — Customer view tracking and notifications
- Replace or mediate direct public proposal reads with a secure tracked access flow.
- Add estimate/proposal view events and customer response events.
- Add owner/admin notification delivery, deduplication, retry, and delivery history.
- Verify customer-facing responses reveal no internal fields.

### Phase 3 — Activity Center
- Build Platform Owner overview, user registry, customer activity, audit log, and security/system views.
- Build tenant-scoped Contractor Admin activity views.
- Add filters, pagination, event details, and audited exports.

### Phase 4 — Visitor analytics and operational hardening
- Add GA4 or approved analytics integration with privacy controls.
- Add alerts, monitoring, retention jobs, and operational dashboards.
- Run end-to-end tests across public visitor, customer, contractor admin, field user, and Platform Owner roles.
- Verify production configuration and rollout plan before enabling.

Each phase must be independently reviewable. Do not combine this documentation task with implementation or deployment.

## 14. Acceptance criteria

The feature is not complete until all applicable criteria pass:

### Identity and role coverage
- [ ] A new registration produces one trusted account-registration event.
- [ ] A successful authenticated sign-in produces a correctly attributed application-observed event.
- [ ] Invitation creation and claim are recorded with inviter/claimant context.
- [ ] Role changes, disabling, and re-enabling access are recorded.
- [ ] Employee directory records are not misrepresented as authenticated accounts.

### Activity and customer access
- [ ] Page/estimator analytics are available in the approved analytics provider without sending PII.
- [ ] A customer opening a shared estimate creates a view event.
- [ ] A customer opening a shared proposal creates a view event.
- [ ] Authenticated views are attributed to the correct user; anonymous share views are explicitly labeled anonymous.
- [ ] Internal previews and automated link previews are distinguished or appropriately qualified.
- [ ] Customer responses and platform messages create corresponding activity events.
- [ ] Required owner/admin notifications are delivered and delivery status is visible.

### Authorization and integrity
- [ ] Public users cannot read internal activity events.
- [ ] Customers cannot read other customers' or tenants' activity.
- [ ] Contractor Admins cannot query another tenant's events, including by changing tenant IDs in requests.
- [ ] Field users cannot access full audit logs unless explicitly granted a narrow permission.
- [ ] Platform Owner access is verified server-side and all sensitive audit access is itself logged.
- [ ] Clients cannot write, modify, or delete authoritative audit records.
- [ ] Actor, role, tenant, timestamp, and outcome cannot be forged by client payloads.
- [ ] Existing tenant isolation and proposal response protections remain intact.

### Operations and usability
- [ ] Activity Center supports filtering, pagination, and timezone-aware timestamps.
- [ ] High-impact events and failed notification delivery are visible to authorized operators.
- [ ] Export is permissioned and audited.
- [ ] Retention, privacy notice, and analytics consent behavior are documented.
- [ ] Tests cover all roles and adversarial cross-tenant/identity-spoofing cases.

## 15. Decisions still required before implementation

1. **Backend event writer:** existing Express server versus Firebase Cloud Functions. Choose based on actual hosting/runtime and operational support.
2. **Analytics provider:** confirm GA4 or another approved provider; confirm consent and privacy requirements.
3. **Retention:** set retention periods for audit, security, customer activity, and analytics data.
4. **Notification preferences:** define default owner/admin recipients, quiet hours, deduplication window, and supported notification channels.
5. **Public share identity:** decide whether anonymous view links remain available, require optional customer sign-in, or support both.
6. **Field-user visibility:** decide whether employees see their own activity history or only project/task timelines.
7. **Audit export:** define which roles may export, which fields may be included, and any approval requirement.

No paid integration should be introduced without explicit approval. Prefer existing Firebase/hosting capabilities where they meet security and operational requirements.

---

## 16. Delivery boundary

This specification defines the intended feature and implementation sequence. It does **not** authorize or perform:

- changes to application source code;
- Firestore schema or security-rule changes;
- Firebase console configuration;
- creation of analytics or notification accounts;
- production data migration;
- build, release, publishing, or deployment.

Those actions require a separate implementation scope and verification plan.
