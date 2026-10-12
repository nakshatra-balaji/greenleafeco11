# Green Leaf UI Spec

**Status:** Mid-Level Draft
**Last updated:** 2026-10-11
**Source:** Figma file:(https://www.figma.com/design/71eciBQGwqJCFIfHGeeJ85/Mid-Level-Prototype)

---

## 0. Disclaimer

This is not a final design. We are currently in the mid-fidelity prototype stage.

General rules:
- Structure, content, and key states are **Decided**.
- Exact colors, spacing, radii, and fonts are **Provisional**. Items marked **[CONFIRM]** were read from screenshots. Verify them in Figma.
- Sample data in the prototype (names, counts, dates) is placeholder content. It is not a data requirement.

---

## 1. Platform and layout

- **Mobile-first.** Every screen is designed at phone width (about 390px).
- Page padding is about 16–24px. Content sits in white cards.
- Detail screens use a `← Back` control. Top-level screens use the role's navigation (Section 3.8).

### Three visual contexts

The prototype uses three slightly different page shells. This is **Provisional**. See Open Questions.

| Context | Roles | Page background | Header |
|---|---|---|---|
| Staff | Admin, Reviewer | `#EDF2F7` (grey-blue) | Logo, "Green Leaf", role tag (`ADMIN` or `REVIEWER`) |
| Farm | Farm owner | `#EEF5EF` (pale green) | Logo, "Green Leaf", `FARMER` tag. Detail screens use a back button, title, and farm name subtitle. |
| Public | Community, badge verification | White (auth), `#F7FAF7` (verify) | Logo and tagline, or a "Community badge verification" subtitle |

Authentication screens (landing, login, register) use a white background with a centered logo.

---

## 2. Design tokens

| Token | Value | Use |
|---|---|---|
| `color.primary` | `#4CAF50` | Primary buttons, active tab, links, selected chips, page titles on auth screens |
| `color.primary-dark` | `#2F7D35` | "Valid" badge result |
| `color.bg.staff` | `#EDF2F7` | Admin and Reviewer screens |
| `color.bg.farm` | `#EEF5EF` | Farm screens |
| `color.bg.public` | `#F7FAF7` | Badge verification |
| `color.bg.auth` | `#FFFFFF` | Landing, login, register |
| `color.surface` | `#FFFFFF` | Cards, modals |
| `color.success-tint` | Pale green. **[CONFIRM]** | "Active", "Approved", success boxes |
| `color.warning` | Amber/orange, about `#D97706`. **[CONFIRM]** | Draft, Needs more info, Clarification, Expired, "Action" |
| `color.warning-tint` | Pale amber. **[CONFIRM]** | Warning boxes, warning pills |
| `color.danger` | Red, about `#DC2626`. **[CONFIRM]** | Reject, Delete, validation errors |
| `color.danger-tint` | Pale red/pink. **[CONFIRM]** | Invalid field background, error boxes |
| `color.info` | Blue. **[CONFIRM]** | "Resubmitted" pill, Image Upload pill, Evidence Review dot |
| `color.text` | Near-black navy. **[CONFIRM]** | Body, headings |
| `color.text-muted` | Grey. **[CONFIRM]** | Helper text, metadata |
| `color.disabled` | Light grey fill, grey text | Disabled buttons |

**Typography.** Inter (or close)
- **Page title:** large, bold. Navy on staff screens, green on auth screens and User Management.
- **Section label:** small, uppercase, bold, muted (`KEY METRICS`).
- **Field label:** small, uppercase, bold.
- **Button label:** bold. Uppercase on most buttons. Sentence case on Farm screens ("Submit evidence", "Post a volunteer opportunity"). Provisional.
- **Helper text:** small, italic or regular, muted.

**Shape.** Cards about 12px radius. Buttons about 8px. Pills and chips fully rounded. Inputs have a thicker bottom border. **[CONFIRM]**

Define these as design tokens in code. Do not hard-code hex values in components.

---

## 3. Core components

### 3.1 Buttons
| Variant | Look | Examples |
|---|---|---|
| Primary | Solid green, white label, full width | `CREATE ACCOUNT`, `SEND INVITE`, `Verify`, `Submit for review` |
| Primary (disabled) | Light grey fill, grey label | `CREATE ACCOUNT` before form is valid |
| Outline | White, green border and label | `EXPORT REPORT`, `+ Add Evidence Field` |
| Warning | Solid amber | `SEND REQUEST` (clarification) |
| Destructive | Solid red (or red outline) | `CONFIRM REJECTION`, `Delete`, `Delete Criterion` |
| Secondary | White, grey border | `Cancel` in modals |
| Text link | Green or grey, underlined for back/cancel | `← Back`, `Cancel`, `See more`, `Log in`, `Forgot password?` |
| Small action | Pale pill with icon | `Manage` on volunteer rows |

### 3.2 Form fields
- Uppercase label above a grey field with a thicker bottom border.
- Leading icon where relevant (person, mail, lock).
- Password fields have a green `SHOW` toggle on the right.
- Locked fields (reviewer invitation) show a lock icon on the right and muted text.
- Optional or required markers sit beside the label: `(Optional)` in muted grey, `(Required)` in orange or red.
- **Validation states (Decided, Community and Farm register):**
  - Default: grey field.
  - Valid: green check icon at the right of the field.
  - Invalid: red border, pale red fill, red field icon, and a red message with a warning icon under the field.
- **Messages shown in the prototype:**
  - "Name must be at least 2 characters"
  - "Please enter a valid email address"
  - "Password must be at least 8 characters"
  - "Passwords don't match"
  - "Incorrect email or password. Please try again." (login, shown in a grey box with a red warning icon, not under a field)
- **Consent checkbox:** "I agree to participate in the Green Leaf pilot data collection program" with a link "Learn what this covers in our Pilot Program Disclosures →".
- **Textarea:** used for Description, Approval Rubric, Decision Notes, Clarification Request, Rejection Reason, Short Bio.
- **Search field:** magnifier icon with placeholder text.
- **Dropdown / select:** closed chevron field. Open state shows options with a bold name and a one-line description. Highlighted option has a pale green fill.
- **Toggle:** Criterion status (Draft / Active).
- **Date and time pickers:** shown as fields with a calendar icon or a dropdown (Farm: Date, Starts, Ends, Repeats). The picker UI itself is Not designed.
- **File/photo upload:** a row showing a thumbnail, file name, "Photo uploaded • 2.4 MB", and a green check. The upload action is Not designed.

### 3.3 Chips
- **Filter chips:** rounded outline pills with `▾` (Roles, Statuses, Types, Date Range, All Criteria, Newest First).
- **Range chips:** one selected (green outline and tint). Used on Reports.
- **Selectable product chips:** outline green when off, solid green with white text when on. Multi-select.

### 3.4 Status pills and badges

| Where | Value | Look |
|---|---|---|
| User | Active | Green |
| Criterion | Active | Green |
| Criterion | Draft | Amber |
| Submission (reviewer queue) | Awaiting Review | Grey |
| Submission | Resubmitted | Blue |
| Review history | Approved | Green |
| Review history | Clarification Requested | Yellow/amber |
| Review history | Rejected | Red/pink |
| Farm dashboard row | awaiting review | Neutral row with clock icon |
| Farm dashboard row | needs more info | Amber row with warning icon |
| Volunteer opportunity | Active | Green |
| Volunteer opportunity | Full | Grey |
| Evidence field type | Image Upload / Date / File Upload / Text | Blue / Orange / Purple / Grey |
| Audit event type | Evidence Review / Badge Change / Token Transaction / Volunteer Approval | Blue / Green / Purple / Orange dot |
| Role | Authorized Reviewer | Solid green pill |
| Role | Administrator (locked) | Grey chip with lock icon |

### 3.5 Cards
- **Metric card:** big number, small label. Variants: green value (`83%`), with a flag (`✓ Ready`, `⚠ Action`).
- **List item card:** title, secondary text, status pill, and chevron or `•••`.
- **Grouped list card:** rows split by hairline dividers with right-aligned relative time.
- **Summary card:** key/value rows (Farm, Criterion, Badge ID, Issue date).
- **Farm card (public):** logo, name, city, product tags, "Badges earned" with empty dashed circles.
- **Evidence summary box:** pale green (valid) or pale amber (inactive) with an icon and one sentence.

### 3.6 Badge icons
- Farm dashboard shows a row of six circular badge icons: earned (solid green with white icon) and not earned (outline). Labels: Soil Health, Cover Cropping, No-Till, Water Care, Biodiversity, Community. Names need to align with criteria names. See Open Questions.

### 3.7 Modals and confirmation screens
- **Modal:** white card, dimmed backdrop, `×` at top right.
  - Invite User, Invite Sent, Delete Criterion.
- **Full-screen confirmation (not a modal):** Reviewer decisions use a full screen with a context card (Farm, Criterion), an icon and title, explanation text, a notes field, a primary action, and `Cancel`.
  - Confirm Approval: green check, optional notes, green button.
  - Request Clarification: amber `?` icon, required text, amber button.
  - Confirm Rejection: red `×` icon, required text, red button.
- **Success/welcome screen:** large circle with leaf icon and double-check badge, title, one or two lines, small decorative leaves, one primary action. Used after registering.

### 3.8 Navigation

| Role | Navigation | Pattern |
|---|---|---|
| Admin | Dashboard, Users, Criteria, Audit, Reports | Top tab bar, scrolls horizontally |
| Reviewer | Queue, History | Two-tab segmented control under a stats strip |
| Farm | Home, Badges, Farm settings | Bottom tab bar with icons |
| Community | In progress | Only the badge verify screens exist |

- Active item is green. Admin and Reviewer tabs also get a green underline.
- Detail screens replace tabs with `← Back to {parent}`.

### 3.9 Stepper
Used in farm setup: four steps (Contact, Location, Products, Profile).
- Completed: green circle with a check.
- Current: outlined circle with number, green label.
- Upcoming: grey circle with number.
- A green progress bar sits under the stepper.
- `Back` (text link) on the left, `NEXT STEP →` (solid green) on the right. Last step shows `FINISH SETUP →`.

### 3.10 Lists and charts
- **Horizontal bar chart:** label, count, green bar on a grey track. Used for "Badges issued by criterion".
- **Timeline/feed:** rows with text and relative time (`2h ago`).

---

## 4. Patterns

### 4.1 Review decisions
- **Approve:** triggers badge issuance and token credit to the farm. Notes optional. Notes are visible in the audit trail.
- **Request clarification:** returns the submission to the farm. The submission stays open. It is not rejected. Message required.
- **Reject:** reason required. Visible to the farm owner. The farm may resubmit.

### 4.2 Destructive actions
- Always confirm in a modal.
- State what will happen in plain language.
- If the action affects other records, show a red warning box with the count (Delete Criterion).

### 4.3 Public data
Badge verification shows public details only. A footer with a lock icon states this. Do not show private farm or evidence data there beyond a one-sentence evidence summary.

---

## 5. Accessibility

Not yet specified by our team. Adopt these as general requirements:
- Text contrast of at least 4.5:1. Check white text on `#4CAF50` and `#D97706`. **[CONFIRM]**
- Touch targets at least 44×44px.
- Every input has a visible label and an accessible name.
- Status never relies on color alone. Pills and dots always carry text or an icon.
- Error messages are tied to their field (`aria-describedby`) and announced to screen readers.
- Modals trap focus, close on Escape, and return focus to the trigger.
- Tabs expose the selected state to assistive tech.
- Icon-only buttons (`×`, `•••`, scan icon, back arrow) need accessible names.

---

## 6. State coverage

| Area | Default | Empty | Loading | Error | Success |
|---|---|---|---|---|---|
| Login | Decided | n/a | Not designed | Decided (wrong credentials) | Not designed |
| Register (all roles) | Decided | n/a | Not designed | Decided (field validation) | Decided (welcome screen) |
| Farm setup | Decided | n/a | Not designed | Not designed | Decided (profile preview) |
| Farm dashboard | Decided | Partial (empty badge circles) | Not designed | Not designed | Decided |
| Submit evidence | Decided | Not designed | Not designed | Not designed | Not designed |
| Create opportunity | Decided (partial) | n/a | Not designed | Not designed | Not designed |
| Reviewer queue | Decided | Not designed | Not designed | Not designed | n/a |
| Review decisions | Decided | n/a | Not designed | Not designed | Not designed |
| Badge verify | Decided | n/a | Not designed | Provisional (see Open Questions) | Decided (Valid, Expired) |
| Admin: Users, Criteria, Audit, Reports | Decided | Partial | Not designed | Not designed | Decided |

---

## 7. Rules for the agent

1. Build from `screens.md` and Figma. Do not invent screens, fields, or copy.
2. Use tokens and shared components. Do not hard-code colors.
3. Reuse patterns from Section 4 for anything similar.
4. **Not designed** items: use the fallback below and add `TODO(design)`.
5. If two sources disagree, stop and ask. Do not pick one.
6. Do not add roles, statuses, or navigation items that are not listed here.

## 8. Fallbacks for undesigned states

| State | Use |
|---|---|
| Loading | Plain "Loading…" text in the card area. No skeletons. |
| Empty list | One line of muted text in the list area. No illustration. |
| Server or network error | Same grey box with red warning icon used for login errors. Plain message. |
| Success after an action | Return to the previous screen. Keep the change visible. |
| Desktop width | Center the mobile layout. Max width about 480px. |
