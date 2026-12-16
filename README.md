# MASKAN — Developer documentation pack — v2.0

Start with `PRD.md` (10 phases, Firebase first), then `ARCHITECTURE.md` (system design, data model, APIs, security), `DATA_FLOW_DIAGRAM.md` (context, level 1, level 2 and payment sequence) and `context.md` (living handoff). SVGs are visual companions and Mermaid source is embedded in Markdown. English main text; Roman Urdu explanations included for key concepts and every phase.

## Recommended build order

1. Firebase foundation, security, developer console skeleton and shared web/mobile contracts
2. Student registration
3. Housing and vehicle operations
4. Rent, receipts and deposits
5. Mess and QR
6. Requests, rules and announcements
7. Staff and finance; developer operations completion
8. Optional AI and chat; redacted developer AI telemetry
9. Optional 3D and safety check-in
10. QA and release (also gate MVP after phase 7); independent mobile release gate

Place PRD, architecture, DFD and diagrams in `docs/`, with `context.md` at repository root. Give these to your coding agent, ask it to execute only Phase 1, and require it to update context after tests. Review the proposed decisions before implementing live features. The package does not contain application source or deployed Firebase resources.

## v2: Where developers work

- Firebase / Google Cloud Console: named IAM identities, dev/staging development, restricted production monitoring and approved exceptional access.
- Maskan developer web: scoped product operations, tenant status, system errors, audit and AI usage. No shared super-admin or routine private data access.
- Web and future mobile clients: same backend per environment; use PRD 1I–1J, architecture 7A/12 and `developer_mobile_flow.svg`. Mobile platform registration, signing and QA remain necessary.

Roman Urdu: Pehle web MVP aur shared backend banao; phir Android/iOS ka UI usi Firebase project aur API se connect karo. Developer console ka access hostel owner se alag hoga. Yeh proposed documentation hai, working app nahi.
