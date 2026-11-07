# Green Leaf UI Spec

**Status:** Mid-Level Draft
**Last updated:** 2026-10-28
**Source:** Figma files:
- Prototype: (https://www.figma.com/design/71eciBQGwqJCFIfHGeeJ85/Mid-Level-Prototype)
- Style guide: (https://www.figma.com/design/jAOutCAV51Q10SjvNykIWZ/Style-Guide)

---

## 0. Disclaimer

This is not a final design. We are currently in the mid-fidelity prototype stage.

General rules:
- Structure, content, and key states are **Decided**.
- Colors, fonts, type sizes, spacing, grid, and core component specs come from the Green Leaf Style Guidelines. They are **Decided**, except values marked `TBD`.
- Radii, page shells, and anything the style guide does not cover are **Provisional**.
- Sample data in the prototype (names, counts, dates) is placeholder content. It is not a data requirement.

---

## 1. Platform and layout

- **Mobile-first.** Every screen is designed at phone width. The prototype uses about 390px. The style guide's mobile grid frame is 320px. See Section 9.
- Page padding is about 16–24px. Content sits in white cards.
- Detail screens use a `← Back` control. Top-level screens use the role's navigation (Section 3.8).

### Three visual contexts

The prototype uses three slightly different page shells. This is **Provisional**. The style guide does not define them. See Section 9.

| Context | Roles | Page background | Header |
|---|---|---|---|
| Staff | Admin, Reviewer | `#EDF2F7` (grey-blue) | Logo, "Green Leaf", role tag (`ADMIN` or `REVIEWER`) |
| Farm | Farm owner | `#EEF5EF` (pale green) | Logo, "Green Leaf", `FARMER` tag. Detail screens use a back button, title, and farm name subtitle. |
| Public | Community, badge verification | White (auth), `#F7FAF7` (verify) | Logo and tagline, or a "Community badge verification" subtitle |

Authentication screens (landing, login, register) use a white background with a centered logo.

### Grid

| Frame | Width | Columns | Column width | Gutter |
|---|---|---|---|---|
| Desktop HD | 1440 | 12 | 65px | 30px |
| Desktop | 1024 | 12 | 50px | 30px |
| Tablet | 768 | 6 | 88px | 30px |
| Mobile | 320 | 2 | 130px | 30px |

---

## 2. Design tokens

Source: Green Leaf Style Guidelines.

### Color

Brand

| Token | Value | Use |
|---|---|---|
| `color.primary` (Ink) | `TBD` (green) | Primary buttons, active tab, links, headings, selected chips |
| `color.accent` (Accent) | `TBD` (lime) | Secondary buttons, table action buttons, banner buttons, tooltips |

State

| Token | Value | Use |
|---|---|---|
| `color.info` | `#2F80ED` | "Resubmitted" pill, Image Upload pill, Evidence Review dot, Info tag |
| `color.success` | `TBD` (guide label: `#27AE60`) | Valid and success states, Approved, "Active" |
| `color.warning` | `#E2B93B` | Draft, Needs more info, Clarification, Expired, "Action" |
| `color.danger` | `#EB5757` | Reject, Delete, validation errors |

Neutral

| Token | Value | Use |
|---|---|---|
| `color.black-1` | `#000000` | |
| `color.black-2` | `#1D1D1D` | Headings, body on light cards |
| `color.black-3` | `#282828` | |
| `color.white` | `#FFFFFF` | Cards, modals, text on primary |
| `color.gray-1` | `#333333` | Body text |
| `color.gray-2` | `#4F4F4F` | |
| `color.gray-3` | `#828282` | Helper text, metadata |
| `color.gray-4` | `#BDBDBD` | Borders, placeholder |
| `color.gray-5` | `#E0E0E0` | Disabled fills, dividers, progress tracks |

Button state colors: hover is dark navy, active is slate, disabled uses `gray-5`. Exact hex values for hover and active are `TBD`.

Tints (pale fills for success, warning, danger, and info boxes) are not in the style guide. They are **Provisional**. Derive them from the state colors.

### Typography

**Headings: Manrope** (Google Fonts). Line height is 1.1 × font size.

| Style | Size | Line height |
|---|---|---|
| Heading 1 | 56px | 61.6px |
| Heading 2 | 48px | 52.8px |
| Heading 3 | 40px | 44px |
| Heading 4 | 32px | 35.2px |
| Heading 5 | 24px | 26.4px |
| Heading 6 | 20px | 22px |

**Body: IBM Plex Mono** (Google Fonts). Line height is 1.4 × font size. Each size has a Bold and a Regular style.

| Style | Size | Line height |
|---|---|---|
| Large | 20px | 28px |
| Medium | 18px | 25.2px |
| Normal | 16px | 22.5px |
| Small | 14px | 19.6px |

Usage:
- **Page title:** Manrope heading. Dark on staff screens, primary green on auth screens and User Management.
- **Section label:** small, uppercase, bold, muted (`KEY METRICS`).
- **Field label:** IBM Plex Mono bold.
- **Button label:** IBM Plex Mono bold. Uppercase on most buttons. Sentence case on Farm screens ("Submit evidence", "Post a volunteer opportunity"). Provisional.
- **Helper text:** small, regular, muted.

Heading sizes above 32px are for desktop. On mobile, use Heading 4 to Heading 6 for page and section titles.

### Spacing

Scale: 8, 16, 24, 32, 40, 56, 72, 80, 96, 120px.

### Iconography

- Two sets: outline and fill.
- Full size 24px. Live area 20px. Safe area 2px.
- Icon-only buttons need an accessible name (Section 5).

### Shape

**Provisional.** The style guide does not define radii.
- Cards about 12px radius.
- Buttons about 8px.
- Pills and chips fully rounded.

Define these as design tokens in code. Do not hard-code hex values in components.

---

## 3. Core components

### 3.1 Buttons

**Rules (Decided):**
- Padding left and right: 5 × font size. Padding top and bottom: 1 × font size.
- Full-width buttons: width is set by the device. Padding top and bottom: 1 × font size.

**Sizes:** Small, Normal, Medium, Large.

**Variants:** Normal, Outline, Icon Text, Icon (circular).

**States:** Default, Hover, Active, Disabled. Every variant has all four.
- Default: primary green.
- Hover: dark navy.
- Active: slate.
- Disabled: `gray-5` fill, light grey label.

**Colors:**
- Primary: solid `color.primary`, white label.
- Secondary: solid `color.accent` (lime), dark label.

| Use | Look | Examples |
|---|---|---|
| Primary | Solid green, white label, full width | `CREATE ACCOUNT`, `SEND INVITE`, `Verify`, `Submit for review` |
| Primary (disabled) | Grey fill, grey label | `CREATE ACCOUNT` before form is valid |
| Secondary | Lime fill, dark label | `Add` in tables, `Learn More` in tooltips, `Call to Action` in banners |
| Outline | White, green border and label | `EXPORT REPORT`, `+ Add Evidence Field` |
| Icon Text | Solid green with leading `+` | `+ Button Sample` |
| Warning (Provisional) | Solid `color.warning` | `SEND REQUEST` (clarification) |
| Destructive (Provisional) | Solid `color.danger` (or outline) | `CONFIRM REJECTION`, `Delete`, `Delete Criterion` |
| Cancel in modals | Outline variant, grey border | `Cancel` |
| Text link | Green or grey, underlined for back/cancel | `← Back`, `Cancel`, `See more`, `Log in`, `Forgot password?` |
| Small action | Small size, pale pill with icon | `Manage` on volunteer rows |

Warning and Destructive are not in the style guide. They reuse its state colors and the same size, padding, and state rules.

### 3.2 Form fields

**Rules (Decided):**
- Padding left: 2 × font size. Padding top and bottom: 1 × font size. Padding right (icon): 2 × font size.
- Full 1px border on all sides. Radius is Provisional.

**Structure:**
- Label above the field, bold (IBM Plex Mono).
- Placeholder inside, muted.
- Status text below the field. Optional.
- Leading or trailing icon where relevant (person, mail, lock).
- Password fields have a green `SHOW` toggle on the right.
- Locked fields (reviewer invitation) show a lock icon on the right and muted text.
- Optional or required markers sit beside the label: `(Optional)` in muted grey, `(Required)` in warning or danger color.

**Input states (Decided):**
- Default: grey border.
- Success: green border. Green status text below. Green check icon at the right of the field.
- Warning: yellow border. Yellow status text below.
- Error: red border. Red status text below with a warning icon.
- Pale red field fill on error is used in the prototype. Provisional.

**Account forms (Decided, 2026-10-28):** the prototype draws the same form three ways (Community register, Farm register, Create Admin Account). Every account form uses the Farm register look:
- 48px field, pale fill, leading icon, 4px radius.
- Error: red label, border, and pale red fill, with the message below in bold red after a warning icon.
- Success: green border and pale green fill, with a green check icon on non-password fields. No status text (the Community frames' "✓ Looks good" is not used).
- A field shows its error only after the person leaves it, so a form never opens in an error state.
- The submit button stays disabled until every field is valid, and the consent box is checked where there is one. Some empty-state frames show it enabled.
- Login keeps its own field look.

**Messages shown in the prototype:**
- "Name must be at least 2 characters"
- "Please enter a valid email address"
- "Password must be at least 8 characters"
- "Passwords don't match"
- "Incorrect email or password. Please try again." (login, shown in a grey box with a red warning icon, not under a field)

**Other fields:**
- **Consent checkbox:** the checkbox text, link, and disclosure text for each role are in [consent-disclosures.md](consent-disclosures.md). The link opens a Disclosures screen showing that role's disclosures (screen layout `TODO(design)`).
- **Textarea:** used for Description, Approval Rubric, Decision Notes, Clarification Request, Rejection Reason, Short Bio.
- **Search field:** magnifier icon with placeholder text.
- **Dropdown / select:** closed chevron field. Open state shows a list of options. The highlighted option has a solid green fill with white text. Option descriptions (a bold name plus a one-line description) are used in the prototype. Provisional.
- **Checkbox:** checked, unchecked, disabled.
- **Radio button:** selected, unselected, disabled.
- **Toggle:** on (green) and off (grey). Used for Criterion status (Draft / Active).
- **Date picker:** month calendar with the selected day in a green circle. Farm screens show Date, Starts, Ends, and Repeats as fields with a calendar icon or a dropdown. The picker UI in the prototype is Not designed.
- **File upload (Decided):**
  - Idle: "No file selected" with a green `Browse` button.
  - Uploading: file name with a progress bar and a spinner.
  - Done: file name with a green check.
  - Drag-and-drop zone: dashed border, "Drag n Drop here or Browse", disabled `Upload Now` button until a file is chosen.
  - The prototype shows a thumbnail, file name, "Photo uploaded • 2.4 MB", and a green check. The upload action itself is Not designed.

### 3.3 Chips and tags

- **Filter chips:** rounded outline pills with `▾` (Roles, Statuses, Types, Date Range, All Criteria, Newest First).
- **Range chips:** one selected (green outline and tint). Used on Reports.
- **Selectable product chips:** outline green when off, solid green with white text when on. Multi-select.
- **Tags (Decided):** Primary, Secondary, Success, Info, Danger, Warning, Light, Dark. Small rounded rectangles with a text label.
- **Badges (count and icon):** small circles for icon or count (`99+`).

### 3.4 Status pills and badges

Status pills use the tag styles from 3.3 and the state colors from Section 2.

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

Orange and purple are not in the style guide palette. Provisional.

### 3.5 Cards

**Style guide card types (Decided):**
- **Image card:** photo on top, title (Manrope, green), body text (IBM Plex Mono), optional `Link` button.
- **Overlay card:** full-bleed image, title and body over a dark gradient, lime `Read More` button.
- **Primary card:** solid green with header strip, title, and body in white.
- **Outline primary card:** white with green border and green text.
- **Plain card:** title, subtitle, body, optional `Link` button.
- **Carousel:** large image with headline, body, lime call-to-action button, arrows, and dots.

**App cards:**
- **Metric card:** big number, small label. Variants: green value (`83%`), with a flag (`✓ Ready`, `⚠ Action`).
- **List item card:** title, secondary text, status pill, and chevron or `•••`.
- **Grouped list card:** rows split by hairline dividers with right-aligned relative time.
- **Summary card:** key/value rows (Farm, Criterion, Badge ID, Issue date).
- **Farm card (public):** logo, name, city, product tags, "Badges earned" with empty dashed circles.
- **Evidence summary box:** pale green (valid) or pale amber (inactive) with an icon and one sentence.

### 3.6 Badge icons

- Farm dashboard shows a row of six circular badge icons: earned (solid green with white icon) and not earned (outline). Labels: Soil Health, Cover Cropping, No-Till, Water Care, Biodiversity, Community. Names need to align with criteria names. See Section 9.
- Use the outline and fill icon sets from Section 2.

### 3.7 Modals and confirmation screens

- **Modal:** white card, dimmed backdrop, `×` at top right. The style guide modal has an icon area, title, body text, and one primary button.
  - Invite User, Invite Sent, Delete Criterion.
- **Full-screen confirmation (not a modal):** Reviewer decisions use a full screen with a context card (Farm, Criterion), an icon and title, explanation text, a notes field, a primary action, and `Cancel`.
  - Confirm Approval: green check, optional notes, green button.
  - Request Clarification: amber `?` icon, required text, amber button.
  - Confirm Rejection: red `×` icon, required text, red button.
- **Success/welcome screen:** large circle with leaf icon and double-check badge, title, one or two lines, small decorative leaves, one primary action. Used after registering.
- **Banner (Decided):** solid green block with title, body, and a lime button.
- **Tooltip (Decided):** small green rounded label. Larger tooltips are green with body text and a lime `Learn More` button. A pointer sits on any edge.

### 3.8 Navigation

Every role uses a bottom tab bar with icons, as in the Figma home frames (team decision, 2026-11-04).

| Role | Bottom bar |
|---|---|
| Farm | Home, Badges, Farm settings |
| Community | Home, Farms, Volunteer, Wallet |
| Reviewer | Home, History, Criteria, Profile |
| Admin | Home, Users, Criteria, Audit log, More |

- Active item is green.
- An item whose screen doesn't exist yet is shown disabled (§3.1).
- Inside a home, sections can still use their own tabs. The reviewer home's Queue and History use a two-tab segmented control under a stats strip, with a green underline on the active tab.
- Detail screens replace tabs with `← Back to {parent}`.
- **Breadcrumbs (Decided):** Home icon, then levels separated by `>`. Current level is green.
- **Pagination (Decided):** numbered squares. Current page is solid green. Others are outline.

### 3.9 Stepper

Used in farm setup: three steps (Contact, Location, Profile). The prototype's Products step moved to the farm dashboard (team decision, 2026-11-03).
- Completed: green circle with a check.
- Current: outlined circle with number, green label.
- Upcoming: grey circle with number.
- A green progress bar sits under the stepper.
- `Back` (text link) on the left, `NEXT STEP →` (solid green) on the right. Last step shows `FINISH SETUP →`.

### 3.10 Lists, tables, and charts

- **Progress bar (Decided):** green fill on a `gray-5` track. Label inside the bar (`50 %`) and a caption below (`5 of 10 Progress`).
- **Circular progress (Decided):** full or half ring with a percentage and a caption.
- **Step progress (Decided):** line with three labeled nodes.
- **Horizontal bar chart:** label, count, green bar on a grey track. Used for "Badges issued by criterion".
- **Timeline/feed:** rows with text and relative time (`2h ago`).
- **Table (Decided):** green header row with column names and sort chevrons. Body rows alternate white and light grey. A lime `Add` button sits at the end of a row. Pagination sits below.
- **Accordion (Decided):** collapse groups as stacked rows. The open group has a green header and a grey body. Two styles: bordered and elevated.
- **Image gallery (Decided):** row of image tiles with titles. A grey "No Image" tile is the empty state.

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

### 4.4 Role selection (Decided, 2026-10-28)
The prototype's role-selection screen has four cards. How people join each role is set in [api.md §3](../api.md).
- **I'm a Farm** and **I'm a Community Member** open Register for that role.
- **Administrator registration** is never shown on role selection. The screen shows three cards. While no administrator exists, the app opens straight to first-run setup instead of role selection (see [API specification](../api.md) §3).
- **I'm a Reviewer** is shown but disabled until the invitation backend exists. Reviewers join only through an invitation link.
- No tagline under the logo. The prototype's "Grow trust. Earn recognition." was removed (Decided, 2026-10-28).

---

## 5. Accessibility

Not yet specified by our team. Adopt these as general requirements:
- Text contrast of at least 4.5:1.
  - Check white text on `color.primary`, `color.success`, `color.warning`, and `color.danger`.
  - Lime (`color.accent`) needs dark text. Do not use white on it.
  - `color.warning` (`#E2B93B`) needs dark text.
  - Check the muted `gray-3` and `gray-4` text on white. Placeholder and disabled text may fail. Disabled text is exempt. Helper text is not.
- Touch targets at least 44×44px. This applies to the Small button size and to pagination squares.
- Every input has a visible label and an accessible name.
- Status never relies on color alone. Pills and dots always carry text or an icon.
- Error messages are tied to their field (`aria-describedby`) and announced to screen readers.
- Modals trap focus, close on Escape, and return focus to the trigger.
- Tabs expose the selected state to assistive tech.
- Icon-only buttons (`×`, `•••`, scan icon, back arrow, circular Icon button) need accessible names.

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
| Badge verify | Decided | n/a | Not designed | Provisional (see Section 9) | Decided (Valid, Expired) |
| Admin: Users, Criteria, Audit, Reports | Decided | Partial | Not designed | Not designed | Decided |

The style guide covers an upload-in-progress state (spinner and progress bar). Use it for file uploads.

---

## 7. Rules for the agent

1. Build from `screens.md` and Figma. Do not invent screens, fields, or copy.
2. Use tokens and shared components. Do not hard-code colors.
3. Reuse patterns from Section 4 for anything similar.
4. **Not designed** items: use the fallback below and add `TODO(design)`.
5. If two sources disagree, stop and ask. Do not pick one.
6. Do not add roles, statuses, or navigation items that are not listed here.
7. Values marked `TBD` are not final. Do not guess a hex. Use the token name and add `TODO(design)`.

## 8. Fallbacks for undesigned states

| State | Use |
|---|---|
| Loading | Plain "Loading…" text in the card area. No skeletons. |
| Empty list | One line of muted text in the list area. No illustration. |
| Server or network error | Same grey box with red warning icon used for login errors. Plain message. |
| Success after an action | Return to the previous screen. Keep the change visible. |
| Desktop width | Center the mobile layout. Max width about 480px. |

---

## 9. Open questions

1. **Brand hex values.** `color.primary`, `color.accent`, and `color.success` hex codes are `TBD`. The labels in the style guide do not match the swatches. Confirm in Figma.
2. **Button hover and active hex.** Hover is dark navy and active is slate in the guide. Hex is `TBD`.
3. **Mobile width.** The prototype is about 390px. The style guide's mobile frame is 320px. Confirm which is the design width and which is the minimum.
4. **Page shells.** Staff, Farm, and Public backgrounds are not in the style guide. Keep, or move to the guide's white and grey?
5. **Warning and Destructive buttons.** Not in the style guide. Kept as Provisional.
6. **Radii and tints.** Not in the style guide. Kept as Provisional.
7. **Badge names.** The six farm badge icon labels need to match criteria names.
8. **Account form look in the prototype.** The Community register and Create Admin Account frames still use their own field styles. Update them to the Farm register look (Section 3.2).
9. **Contrast on account screens.** White on the "Account Created!" pill (`#6FD44D`) fails 4.5:1. The "Pre-filled from invitation" helper text uses `gray-4` in the prototype, which also fails; the app uses `gray-3`.
10. **Button label case.** The register, admin, invitation, and community welcome frames use sentence case ("Create Account"). The app uses the uppercase labels from [user-flows.md](user-flows.md) (`CREATE ACCOUNT`). Update the frames.
11. **Not yet designed for sign-up:** the Contact step's validation messages, the "invalid or expired invitation" state, and the "someone else became administrator first" state on Create Admin Account.

### Farm setup implementation alignment (2026-10-30)

After farm registration and Welcome, setup follows Contact → Location → Profile, based on the supplied prototype screenshots. The prototype's Products step is not part of setup: farms manage priced products from the dashboard instead (team decision, 2026-11-03; [API §6.1](../api.md#61-onboarding)). Profile previews name, city/state, and empty badge placeholders, followed by an optional bio and Finish Setup; the card's product tags come from the farm's products once it adds some. Finishing opens Home, which shows the farm dashboard for farm accounts. The optional map pin is deferred by agreement; Location collects address fields only. Back returns to saved details, and Next saves the current step. Contact retains the provisional Sign out link.

### Implemented mobile layout convention

Screens use a fluid, centered content column capped at 480px, with 24px page
padding, matching the existing authentication and farm-setup screens. Larger
browser windows keep this same content width. Farm bottom navigation follows the
same column width; practice categories scroll horizontally rather than wrapping.
Farm form fields stack vertically to stay usable on narrow phones. Primary buttons
have a minimum height of 55px and grow for wrapped labels; farm back and tab
controls have a minimum 48px touch target. These provisional layout values live
in `MobileLayout` and `Sizes` in `src/constants/theme.ts`.

### Farm badges and public verification UI (2026-11-03)

The farm dashboard’s Badges tab implements the supplied earned-badge cards,
practice progress bars, summary ring, and icon navigation. Until badge services
exist, the default state shows unavailable records; an explicit sample preview
shows the supplied three-of-six example. The six practice names and sample
criterion counts remain design examples, not persisted criteria or awards.
Practice cards open the evidence criterion-selection preview.

`/verify-badge` is accessible signed in or signed out and implements the supplied
entry, Valid, and Expired layouts. Result examples are explicitly labeled sample
data and opened only with preview actions. Verify validates a nonempty input and
reports that the service is unavailable; QR scanning is disabled. Integration must
follow [API §5.2](../api.md#52-public-badge-verification), including UUID public IDs
rather than the prototype’s human-readable IDs. Expiration behavior requires an
agreed model change: [badge status](../data-model.md#badge_status-enum) currently
contains only `valid` and `invalid` and defines no expiration date. No live expiry
or verification behavior is implemented by these previews.

Farm settings keeps the wireframe's card layout but shows only what the farm
record stores (decision, 2026-11-04): Farm profile (name, contact person, phone,
contact email), Location (street, city, a US-state dropdown, ZIP), and About your
farm (the optional bio, with a character count). Save changes is enabled once
something has changed and every field is valid. It saves all of them at once and
then shows "Changes saved." The wireframe's land area units and notification
switches are left out because nothing stores them (`TODO(design)`). Public
listing remains a read-only switch, controlled by administrators according to the
[security specification](../security.md). Sign out stays at the bottom of this tab.

### Farm products section (2026-11-04)

The farm dashboard's Home tab ends with **Your products**, below the volunteer
opportunities. It isn't in the prototype, so it is built from the dashboard's own
cards, fields, and buttons (`TODO(design)`). Each product shows its name, its
category, and its token value ("Honey · 3 tokens"), sorted by name. **＋ Add a
product** opens a form card with the name, a category dropdown, and the token
value; Edit opens the same card filled in. Remove asks for confirmation inline
before deleting; §4.2 calls for a confirmation modal, which remains
`TODO(design)`. The section covers loading, empty, and load-failure (with Try
again) states, and shows the server's field errors under each field. The rules
are in the [data model](../data-model.md#products).

### Community, reviewer, and admin homes UI (2026-11-04)

`/home` shows each role's home from the Figma `community-home`, `reviewer-home`,
and `admin-home` frames, chosen by the role on the signed-in profile. These are
UI only. Apart from the account name, every number and list comes from
`src/hooks/use-role-home-data.ts`. That file returns labeled sample data in
development builds (`SHOW_SAMPLE_HOME_DATA`) and a "not connected yet" state in
production builds, until the services exist. Screens render loading, error,
empty, and not-connected states from the same hook.

- **Working:** Verify a badge (`/verify-badge`), Invite user (`/invite`), and
  Sign out. Sign out sits at the end of each page because the frames have no
  account section (`TODO(design)`).
- **Disabled until their screens exist:** Find volunteer opportunities, Start
  review, View criteria rubrics, Manage criteria, See audit log, the Needs
  attention and Pilot feedback rows, notifications, and every bottom-nav item
  except Home. Disabled buttons use the §3.1 disabled look.
- **Navigation:** every role uses the bottom bar from the frames, now the rule in
  §3.8 (team decision, 2026-11-04).
- **New provisional tokens:** `canvas`, `mist`, `forest`, and `navShadow`
  colors; `Radii.homeStaff` and `Radii.homeCommunity`; Manrope body styles in
  `Typography`; and `HomeLayout` spacing, all in `src/constants/theme.ts`. Web
  now loads Manrope 400 and 500 as well as 700.
- The community home's presentation (`community-home-view.tsx`) is kept apart
  from its data so the planned restyle doesn't touch data loading.

### Evidence submission frontend preview (GLE-138, 2026-11-07)

The farm dashboard offers an explicit sample-submissions preview for draft,
awaiting review, needs more info, approved, and rejected states. Criterion choice,
photo/PDF sample controls, captions, clarification, rejection, and extra dashboard
rows use existing farm cards/fields/buttons with `TODO(design)` pending final frames.
Real upload/view and submit/resubmit controls are disabled until services land;
separate, labeled sample-file actions exercise counts and removal confirmation.
Removal currently confirms inline (`TODO(design)` for the §4.2 modal).
The prototype's photo/date/text examples and the optional PDF are sample field
definitions, not program requirements. All edits are local to the open form.


### Farmer reference refresh (2026-11-07)

The supplied farmer screenshots supersede the earlier farmer presentation: a
centered outlined sprout logo, white page, Manrope headings and IBM Plex Mono
form labels/body text, rounded green primary actions, pale amber clarification
rows, and lime badge summary and valid-verification panels. Shared presentation
lives in `FarmBrand`, `FarmButton`, and `ui` in
`src/components/farm-dashboard-ui.tsx`; these controls are scoped to farmer and
badge-verification screens. The fluid 480px content column and minimum touch
targets still apply. The tab label is **Settings**, with the page heading
**Farm settings**.

**Preview boundaries:** Home offers an explicit sample dashboard toggle for the
pictured practice circles, evidence statuses, and volunteer cards. Sample Manage
controls are disabled. Evidence rows open GLE-138's local status previews; they
still use its single sample Cover Cropping rubric, rather than implying that
practice-to-criterion mappings exist. Badge progress and verification results
remain explicit examples. Verification also offers a labeled not-found preview;
entering an ID clears that preview, and Verify still reports the unavailable
service. No example reports a real submission, award, upload, or verification.

The screenshot refresh preserves the previously agreed stored settings fields,
read-only administrator-controlled listing, product management, criterion
selection, optional evidence documents and captions, and local sample-file
removal. Notification preferences, land units, recurring opportunities, and QR
scanning remain deferred; this presentation change adds no service or schema.
