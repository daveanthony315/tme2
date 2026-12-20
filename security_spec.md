# Security Specification — EstimatorPro & The House DR CNY

## 1. Data Invariants
1. **Default Deny**: Any unmatched path in Firestore is unconditionally denied (`allow read, write: if false;`).
2. **Owner & Admin Isolation**: Every private contractor collection (`estimates`, `customers`, `priceBookOverrides`, `workspaceSettings`, `employees`, `timeEntries`, `expenses`) enforces `ownerId == request.auth.uid` (with `email_verified == true`) or verified admin access. No unauthenticated or cross-tenant reads or writes are permitted.
3. **PII Isolation**: `customers` and `quoteRequests` contain email, phone, and street address PII. `customers` is restricted strictly to `ownerId == request.auth.uid || isAdmin()`. `quoteRequests` allows unauthenticated `create` with strict schema validation and forces `status == 'new'`, while `get`/`list`/`update`/`delete` are strictly admin-only.
4. **Published Proposal Privacy**: `sharedProposals` allows unauthenticated `get` strictly by valid document ID (`isValidId(shareId)`), forbids public `list`, excludes internal contractor cost/margin fields, and permits only a single client state transition from `pending` to `approved` or `revision_requested` via `affectedKeys().hasOnly(['clientStatus', 'clientResponseNote', 'updatedAt'])`. Once `approved`, non-admin clients cannot mutate the proposal again (Terminal State Lock).
5. **Temporal Integrity & Immortality**: `createdAt == request.time` on create; `updatedAt == request.time` on create and update; `ownerId` and `createdAt` are immutable on update.
6. **Zero-Cost List Guards**: Every `allow list` validates `resource.data` directly without `get()` or `exists()` lookups.
7. **Notification & Registration Comms Isolation**: `/platformNotifications` is readable, listable, updatable, and deletable strictly by `isPlatformOwner()`, while validated creates are restricted by authenticated role/identity or public website/proposal actions tied to an existing tenant. `/tenants/{tenantId}/notifications` enforces strict tenant Admin reads or `audience == 'all_staff'` reads for verified active crew, and restricts mutations to `status` and `updatedAt`. Pre-approval `/registrationComms` threads (`tenantId == 'pending_onboarding'`) isolate access strictly to `applicantUid == request.auth.uid` and `isPlatformOwner()`.

## 2. The "Dirty Dozen" Adversarial Payloads (All Must Return PERMISSION_DENIED)
1. **Identity Spoofing on Estimate Create**: Authenticated user A writes `/estimates/est_1` with `ownerId: "user_B"`.
2. **Unverified Email Bypass**: User authenticates with `email: "daveanthony315@gmail.com"` but `email_verified: false` attempting to list `/quoteRequests`.
3. **Shadow Field Injection**: Owner updates `/customers/cust_1` adding ghost field `isAdmin: true`.
4. **Client Timestamp Forgery**: Owner creates `/expenses/exp_1` with client-forged `createdAt` instead of `request.time`.
5. **Cross-Tenant Customer PII Read**: Authenticated user B attempts `get` on `/customers/cust_owned_by_A`.
6. **Blanket List Scraping on Shared Proposals**: Unauthenticated visitor runs `list` on `/sharedProposals`.
7. **Terminal Proposal Re-Opening**: Client attempts to change `clientStatus` from `approved` back to `pending` on `/sharedProposals/share_123`.
8. **Value Poisoning on Client Approval**: Client sends `clientStatus: "approved"` along with `grandTotal: 1` on `/sharedProposals/share_123`.
9. **ID Poisoning**: Attacker attempts `create` at `/quoteRequests/../../evil$id` or 200-char ID string.
10. **Lead Status Tampering at Create**: Public visitor submits `/quoteRequests/req_1` with `status: "converted"` instead of `"new"`.
11. **Oversized String DoS**: Public visitor submits `/quoteRequests/req_2` with a 50,000-character `scopeDescription`.
12. **Self-Assigned Admin Escalation**: Authenticated user writes `/admins/{uid}` to grant themselves admin rights.
13. **Cross-Tenant Notification Snooping**: Contractor Admin or Field User on Tenant A attempts `list` or `get` on `/platformNotifications` or `/tenants/tenantB/notifications`.
14. **Notification Privilege Spoofing**: Field user attempts to create `/platformNotifications/{id}` with `sourceSurface: 'system_owner'` or `actorUid: 'someone_else'`.

