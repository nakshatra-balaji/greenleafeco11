# Implementation Plan: Audit Log

**Status:** Not started, and not yet a full plan. It was split out of the [admin and volunteering plan](admin-volunteering-plan.md) on 2026-11-15 by the project owner's decision: the audit log is planned and built last, once the database that plan produces is settled and it's clear what has to be tracked. This page holds what's known so far.

## Goal

Every change to user or farm data is recorded, and an administrator can look through what happened: who did what, to which record, and when (user-flows Flow 18).

## What the specs say today

- **The table** is specified in the [data model](../data-model.md#audit_log): append-only, in its own schema that the API can't read, written by a trigger on every table that holds user or farm data.
- **Access:** never through the public API; administrators read it only through a separate restricted interface ([api.md](../api.md) §4 and §8, [security.md](../security.md)).
- **The screens** are designed: the admin's Audit log tab and Log Detail, with search, a type filter, and a date range. The admin home's Recent activity and `See audit log` belong to this plan too.
- **Event types in the design:** Evidence Review, Badge Change, Token Transaction, and Volunteer Approval.

## Decided

- **Timing (2026-11-15):** last, after the admin and volunteering work. The log only records what happens after it exists, so nothing done before then will appear in it. Until then, the records that matter most are kept on the rows themselves: who approved a farm and when, who hid a farm and when, and the reason for a revoked badge.

## To decide when this plan is written

Each has a recommendation from the 2026-11-15 discussion; none is agreed.

- **Rows or events.** The data model logs raw row changes; the designed screen shows readable events. Recommended: keep the row log as specified, and add an administrator-only function that turns it into events for the screen, so the screen never reads raw rows.
- **Event types.** Recommended: the four designed ones, plus Farm Approval (including hiding a farm) and Criteria Change. Review the list against the final tables.
- **Changes to the table as specified.** Recommended:
  - allow a row with no user, for changes made by SQL or by scheduled jobs such as evidence cleanup;
  - record which row changed, not only which table, so everything that happened to one farm or badge can be listed;
  - store the old and new values as structured data, not text, so the event function can read them.
- **What's logged and kept.** Recommended: every table, as specified, kept indefinitely. Frequent saves, such as draft answers, are stored but not shown as events.
- **Private data.** The log will hold private evidence answers and contact details. Recommended: only the event function reads it, and it returns summaries, never answers or file paths.
- **Deleted accounts.** Recommended: their events stay, shown as "Deleted user".
- **Where events link to:** the admin's farm page, the submission, and the member's ledger page, all from the admin and volunteering plan.

## Steps, in outline

To be detailed when the plan is written.

1. **The log and its triggers.** The table, in its own schema, and a trigger on every table that holds user or farm data. Tests: every table writes a row; rows can't be changed or deleted; no role can read the schema through the API.
2. **Reading events.** The administrator-only function and its service, with search, a type filter, a date range, and paging.
3. **Audit log tab, log detail, and Recent activity.** From the Figma frames. The admin home's Recent activity and `See audit log` use the same function.
4. **Docs and final check.** [data-model.md](../data-model.md), [api.md](../api.md), [security.md](../security.md), user-flows Flow 18, and a by-hand check that each action in the admin and volunteering plan's checklist appears in the log.
