# Wundergrow UI Spec

**Status:** Mid-Level Draft
**Last updated:** 2026-11-07
**Source:** Figma files:
- Prototype: (https://www.figma.com/design/71eciBQGwqJCFIfHGeeJ85/Mid-Level-Prototype?node-id=11-2&t=Yow1n0sa3SkwkVE3-1)
- Style guide: (https://www.figma.com/design/71eciBQGwqJCFIfHGeeJ85/Mid-Level-Prototype?node-id=0-1&t=0vra3ritJ4A2SijL-1), revised 2026-11-07

### Revision notes (2026-11-07)

- The style guide was reworked. One brand, two modes: **Playful** (Farm, Community) and **Calm** (Admin, Reviewer).
- Typography: Manrope for all UI text. IBM Plex Mono is only for badge IDs, timestamps, and codes.
- Colors now have hex values: Leaf, Lime, Forest, Mist, and Canvas. Ink now means primary text (`#1D1D1D`), not the brand green. Button hover and active use Forest tints, not navy and slate. Success is Leaf.
- Shape is set by mode: Playful cards 24px with pill controls, Calm cards and controls 12px. Buttons are 56px tall. Spacing is a 4px rhythm.
- New components, in Section 3.11 and where they fit in 3.4, 3.6, 3.7, 3.8, and 3.10: floating pill nav, segmented toggle, streak calendar, progress ring, stat pill, badge medals, status chips, bottom sheet, toast, empty state, top app bar.
- The frames restyled so far are `community-home`, `reviewer-home`, and `admin-home`. The farm and shared sign-in entry screens follow the December farm design notes below.
- Section 9 lists contrast problems in the new palette and a conflict inside the guide about the Calm header.

---

## 0. Disclaimer

This is not a final design. We are currently in the mid-fidelity prototype stage.

General rules:
- Structure, content, and key states are **Decided**.
- Colors, fonts, type sizes, spacing, grid, shape, and core component specs come from the Wundergrow Style Guidelines (revised 2026-11-07). They are **Decided**, except values marked `TBD`.
- Page shells for public and auth screens, state tints, input radius, and anything the style guide does not cover are **Provisional**.
- Sample data in the prototype (names, counts, dates) is placeholder content. It is not a data requirement.
- Screens that predate the revision may still show the previous look. See Section 9.

---

## 1. Platform and layout

- **Mobile-first.** Every screen is designed at phone width. **Design width is 390px (Decided).**
- Page insets are 24px. Keep 16px between related elements and 40px between topics. Content sits in white cards.
- Detail screens use a `← Back` control. Top-level screens use the role's navigation (Section 3.8).

### Two modes

The style guide defines one brand in two modes. The mode follows the role.

| Mode | Roles | Page background | Header | Shape |
|---|---|---|---|---|
| Playful | Farm, Community | Canvas | Mist-to-white gradient. Logo, "Wundergrow", a Lime role tag (`Farmer` or `Community`), a bell, a "Welcome back" line, and the farm or member name. | Pill controls. Cards 24px radius. |
| Calm | Admin, Reviewer | Canvas | Flat Mist header. Logo, "Wundergrow", a Leaf role tag (`Reviewer` or `Admin`), a bell, a "Your workspace" line, and the page title. See Section 9, item 9. | Cards 12px radius. Controls 12px radius. Quiet surfaces. No streaks, medals, rings, or display numerals. |

- Farm detail screens use a back button, title, and farm name subtitle.
- Community screens use the December design's headers instead: a greeting with Profile and bell icons on Home, a large title on the other tabs, and `← Back to {parent}`, a title, and a subtitle on inner pages ([December community design update](#december-community-design-update)).
- Controls, toggles, and navigation inherit the mode radius. Use a floating shadow only for elevated navigation and transient feedback (toasts).
- **Auth and public screens** (landing, login, register, badge verification) are not covered by the style guide yet. They keep the previous shell until a mode is chosen: white background with a centered logo for auth, `#F7FAF7` with a "Community badge verification" subtitle for verify. See Section 9.

### Grid

| Frame | Width | Columns | Column width | Gutter |
|---|---|---|---|---|
| Desktop HD | 1440 | 12 | 65px | 30px |
| Desktop | 1024 | 12 | 50px | 30px |
| Tablet | 768 | 6 | 88px | 30px |
| Mobile | 390 | 2 | 165px (**Provisional**: the guide's 320px frame used 130px) | 30px |

---

## 2. Design tokens

Source: Wundergrow Style Guidelines (revised 2026-11-07).

### Color

Brand

| Token | Value | Use |
|---|---|---|
| `color.primary` (Leaf) | `#62A12F` | Primary buttons, links, active tab, earned medals, progress fill, active streak days, selected chips |
| `color.accent` (Lime) | `#C4F548` | Secondary buttons, stat pills, milestone marks, role tags on Playful screens, table action buttons, banner buttons, tooltips. Used as a fill. Text on it is Forest. |
| `color.forest` | `#0F2318` | Selected states (nav item, segmented toggle), splash background, success toast, text on Lime |
| `color.mist` | `#EAF3E5` | Tinted surfaces: header gradient, Calm header, segmented toggle track, summary cards, ring track |
| `color.canvas` | `#FAF9F4` | App background |

State

| Token | Value | Use |
|---|---|---|
| `color.info` | `#2F80ED` | "Resubmitted" pill, Image Upload pill, Evidence Review dot, Info tag, invitations, refresh |
| `color.success` | `#62A12F` (aliases Leaf) | Valid and success states, Approved, "Active" |
| `color.warning` | `#E2B93B` | Draft, Needs info, Clarification, Expired, "Action" |
| `color.danger` (Error in the guide) | `#EB5757` | Reject, Delete, validation errors, failed actions |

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

The revised guide names three neutrals. Ink (`#1D1D1D`) is primary text and has the same value as `black-2`. Text secondary (`#4F4F4F`) is supporting text and matches `gray-2`. Border (`#E0E0E0`) is for surface edges and matches `gray-5`. Ink no longer means the brand green. The other steps in the table are carried over from the previous spec.

Button state colors: Default is Leaf. Hover is `#274335` and Active is `#193326` (Forest tints). Disabled uses `gray-5`. Never use navy or slate for button states.

Tints (pale fills for success, warning, danger, and info boxes) are not in the style guide. They are **Provisional**. Derive them from the state colors.

### Typography

**All UI text: Manrope** (Google Fonts).

| Style | Weight | Size | Line height |
|---|---|---|---|
| Display | Light | 44px | 48px |
| Heading 1 | Bold | 32px | 40px |
| Heading 2 | Bold | 24px | 32px |
| Heading 3 | Bold | 20px | 28px |
| Body | Regular | 16px | 24px |
| Small | Regular | 14px | 20px |
| Caption | Regular | 12px | 16px |
| Code | Regular | 12px | 16px |

Code uses **IBM Plex Mono** (Google Fonts). It is only for badge IDs, timestamps, and codes (for example `GL-SOIL-024 · 09:41`). Everything else is Manrope. Labels and buttons use Bold.

Usage:
- **Key numbers (Playful):** Display. Balances and counts, like "40 tokens".
- **Page title:** Manrope heading. Dark. Auth screens and User Management still use primary green until restyled.
- **Section title:** On the home screens, a sentence-case heading ("Needs attention", "My volunteering"). Older screens use a small, uppercase, bold, muted section label (`KEY METRICS`).
- **Field label:** Manrope bold.
- **Button label:** Manrope bold. The style guide uses sentence case ("Submit evidence", "View my badges"). Older auth and setup screens use uppercase. See Section 9, item 7.
- **Helper text:** Small, regular, muted.
- **Timestamps and IDs:** the Code style.

The scale is mobile-first. Display is for key numbers and large titles only.

### Spacing

A 4px rhythm. Scale: 4, 8, 12, 16, 24, 32, 40, 48px. Page insets are 24px, related elements are 16px apart, and topics are 40px apart. The larger steps from the previous spec (56 to 120px) are not in the mobile guide.

### Iconography

- Two sets: outline and fill.
- Full size 24px. Live area 20px. Safe area 2px.
- Outline family: rounded ends, 1.8px stroke at 24px. Keep the leaf mark intact.
- Icon-only buttons need an accessible name (Section 5).

### Shape

- **Playful (Decided):** full-pill controls (buttons, segmented toggles, chips, nav). Cards 24px.
- **Calm (Decided):** cards 12px, controls 12px.
- Controls, toggles, and navigation inherit the mode radius.
- Use a floating shadow only for elevated navigation and transient feedback.
- Input fields: **Provisional**. Account forms use 4px (Section 3.2).

### Effects and pattern

- **Header gradient (Playful):** from Mist to white. Calm uses a flat Mist header.
- **Nav shadow:** a soft shadow under the floating bar. Value `TBD`.
- **Pattern:** editable dots that form a square and a circle. A quiet brand signature, never behind essential UI text. Leaf and Lime on white, and Lime on Forest for the splash screen. Other placements are `TBD`.

Define these as design tokens in code. Do not hard-code hex values in components.

---

## 3. Core components

### 3.1 Buttons

**Rules (Decided):**
- Padding left and right: 5 × font size. Padding top and bottom: 1 × font size.
- Full-width buttons: width is set by the device. Padding top and bottom: 1 × font size.
- Height: 56px on mobile, with generous hit areas.
- Shape follows the mode: pill in Playful, 12px radius in Calm.

**Sizes:** Small, Normal, Medium, Large.

**Variants:** Normal, Outline, Icon Text, Icon (circular).

**States:** Default, Hover, Active, Disabled. Every variant has all four.
- Default: Leaf (`#62A12F`).
- Hover: `#274335`. Active: `#193326`.
- Disabled: `gray-5` fill, light grey label.

**Colors:**
- Primary: solid `color.primary`, white label.
- Secondary: solid `color.accent` (lime), Forest label. Lime always takes dark text.

| Use | Look | Examples |
|---|---|---|
| Primary | Solid green, white label, full width | `CREATE ACCOUNT`, `SEND INVITE`, `Verify`, `Submit for review`, `Verify a badge`, `Start review`, `Invite user` |
| Primary (disabled) | Grey fill, grey label | `CREATE ACCOUNT` before form is valid |
| Secondary | Lime fill, Forest label | `Add` in tables, `Learn More` in tooltips, `Call to Action` in banners, `View my badges`, `Find volunteer opportunities`, `Manage criteria`, `Add a field note` |
| Outline | White, green border and label | `EXPORT REPORT`, `+ Add Evidence Field` |
| Icon Text | Solid green with leading `+` | `+ Button Sample` |
| Warning (Provisional) | Solid `color.warning` | `SEND REQUEST` (clarification) |
| Destructive (Provisional) | Solid `color.danger` (or outline) | `CONFIRM REJECTION`, `Delete`, `Delete Criterion` |
| Cancel in modals | Outline variant, grey border | `Cancel` |
| Text link | Green or grey, underlined for back/cancel | `← Back`, `Cancel`, `See more`, `Log in`, `Forgot password?`, `Keep editing` |
| Small action | Small size, pale pill with icon | `Manage` on volunteer rows |

Warning and Destructive are not in the style guide. They reuse its state colors and the same size, padding, and state rules.

### 3.2 Form fields

**Rules (Decided):**
- Padding left: 2 × font size. Padding top and bottom: 1 × font size. Padding right (icon): 2 × font size.
- Full 1px border on all sides. Radius is Provisional.

**Structure:**
- Label above the field, bold (Manrope).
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

Status pills use the tag styles from 3.3 and the state colors from Section 2. Playful screens use the status chip in 3.11, which adds an icon. Keep review status (chips) distinct from criterion achievement (medals).

| Where | Value | Look |
|---|---|---|
| User | Active | Green |
| Criterion | Active | Green |
| Criterion | Draft | Amber |
| Submission (reviewer queue) | Awaiting Review | Grey |
| Submission | Resubmitted | Blue |
| Submission (reviewer queue) | In review by {name} | Not designed. Built as a disabled card with a lock, or "In review by you" with Continue (Section 9, item 14) |
| Review history | Approved | Green |
| Review history | Clarification Requested | Yellow/amber |
| Review history | Rejected | Red/pink |
| Farm dashboard row | Awaiting review | Status chip (3.11): Mist, clock icon |
| Farm dashboard row | Needs info | Status chip: pale amber, alert icon |
| Farm dashboard row | Approved | Status chip: Mist, check icon |
| Volunteer opportunity | Active | Green |
| Volunteer opportunity | Full | Grey |
| Evidence field type | Image Upload / Date / File Upload / Text | Blue / Orange / Purple / Grey |
| Audit event type | Evidence Review / Badge Change / Token Transaction / Volunteering | Blue / Green / Purple / Orange dot, as in the frame (#2196F3, #62A12F, #9C27B0, #E2B93B). Volunteering is the frame's Volunteer Approval |
| Audit event type, added 2026-11-17 | Evidence / Criteria and badge types | A ring in its pair's color: blue for Evidence, green for Criteria and badge types |
| Audit event type, added 2026-11-17 | Farms / Products | Warning text amber (#CA7816): a dot for Farms, a ring for Products |
| Audit event type, added 2026-11-17 | Accounts / Invitations | Gray 3 (#828282): a dot for Accounts, a ring for Invitations |
| Role | Authorized Reviewer | Solid green pill |
| Role | Administrator (locked) | Grey chip with lock icon |

Orange and purple are not in the style guide palette. Provisional.

### 3.5 Cards

**Style guide card types (Decided):**
- **Image card:** photo on top, title (Manrope, green), body text, optional `Link` button.
- **Overlay card:** full-bleed image, title and body over a dark gradient, lime `Read More` button.
- **Primary card:** solid green with header strip, title, and body in white.
- **Outline primary card:** white with green border and green text.
- **Plain card:** title, subtitle, body, optional `Link` button.
- **Carousel:** large image with headline, body, lime call-to-action button, arrows, and dots.

**App cards:**
- **Metric card:** big number, small label. Variants: green value (`83%`), with a flag (`✓ Ready`, `⚠ Action`).
- **List item card:** title, secondary text, status pill, and chevron or `•••`.
- **Next-step row (Playful):** icon tile, title, one line of secondary text, and a chevron. See 3.11.
- **Grouped list card:** rows split by hairline dividers with right-aligned relative time.
- **Summary card:** key/value rows (Farm, Criterion, Badge ID, Issue date).
- **Farm card (public):** logo, name, city, product tags, "Badges earned" with empty dashed circles.
- **Evidence summary box:** pale green (valid) or pale amber (inactive) with an icon and one sentence.

### 3.6 Badge medals

- Each practice has a medal in three states. A medallion and ribbon make recognition feel earned, not like another status chip.
  - **Earned:** solid Leaf medallion with a ribbon, a white icon, and a Lime check.
  - **In progress:** Mist medallion with a partial Leaf ring and a clock badge.
  - **Locked:** white medallion with a neutral dashed outline and a lock badge.
- Never rely on color alone. The check, clock, and lock carry the state.
- Six practices: Soil Health, Cover Cropping, No-Till, Water Care, Biodiversity, Community. These are the badge types, and each criterion belongs to one of them (decided 2026-11-11; [data model](../data-model.md#badge_types)).
- Community screens show an earned badge as a scalloped seal with its practice's drawing (`src/components/badge-seal.tsx`, from the Figma "badges" artwork) in place of the ribbon medal: up to six on a farm's card, then "+N", and one beside each badge on a farm's page (December community design update, 2026-12-08). The seal is decorative; the badge's name is in the card's or row's label.
- Only the Earned medal is built: the Farms tab's cards showed one for each valid badge, chosen by its badge type's icon (GLE-157), until the seal replaced it there. No screen uses the three-state medal yet, so "in progress" and "locked" aren't built for now (decided 2026-11-11). The Badges tab shows earned and upcoming badges, as in its frame, and progress counts approved criteria only ([badges plan](../plans/badges-and-discovery-plan.md)).
- A badge's ID is shown in the Code style. IDs are UUIDs (decided 2026-11-11); the guide's `GL-SOIL-024` is a sample, and a short display code is a later option.
- The farm dashboard shows a row of practice icons. Earned badges have a solid green circle with a white icon, and unearned badges have an outlined circle.
- Use the outline and fill icon sets from Section 2.

### 3.7 Modals and confirmation screens

- **Modal:** white card, dimmed backdrop, `×` at top right. The style guide modal has an icon area, title, body text, and one primary button.
  - Invite User, Invite Sent, Delete Criterion.
- **Bottom sheet:** slides up over a dimmed page and keeps context close. Drag handle, `×`, title, one sentence, a Mist summary card of what is being sent (for example "2 field notes · 1 evidence file"), one primary button, and a text link below it. Lead with the task, then a single primary action. Used to confirm a single non-destructive decision, like sending evidence ("Ready for review?", `Send for review`, `Keep editing`). Destructive confirmations still use a modal (Section 4.2).
- **Full-screen confirmation (not a modal):** Reviewer decisions use a full screen with a context card (Farm, Criterion), an icon and title, explanation text, a notes field, a primary action, and `Cancel`.
  - Confirm Approval: green check, required notes (the rationale, visible to the farm; decided 2026-11-17), green button.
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
| Reviewer | Home, Criteria |
| Admin | Home, Users, Criteria, Audit log, More |

Community Home's Profile icon, at the top right beside the bell, opens the member's
**Profile**: their name, which they can edit and save in place, their email
address, Sign out, and Delete account. `← Back to home` returns to Home, where an
updated name appears (December community design update, 2026-12-08; it replaces
the earlier Edit profile form).

The reviewer bottom navigation is Home and Criteria. Home returns to Queue; review history remains accessible through the Queue/History toggle inside Home. The account icon in the top-right header opens Profile (updated reference, 2026-12-07). The Home navigation item remains selected because both lists belong to Home. Criteria follows the supplied read-only reference screens; Profile remains the signed-in reviewer's account screen ([badges plan](../plans/badges-and-discovery-plan.md) 3.6).

- The bar floats above the content as a rounded pill with a soft shadow.
- One destination is selected at a time. The selected item is a Forest-filled pill with a Lime icon and a white label. Other items use an Ink icon and label. The white pill floats above Canvas.
- An item whose screen doesn't exist yet is shown disabled (§3.1).
- Inside a home, sections can still use their own tabs. The reviewer home's Queue and History use the segmented pill toggle (3.11) under a stats strip. The selected segment is filled Forest.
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
- **Progress ring (Playful):** a large Leaf ring on a Mist track, with the percentage at its center and a caption such as "3 of 6 criteria". Shown at 0% (ready to begin), 50% (growing steadily), and 100% (goal complete).
- **Step progress (Decided):** line with three labeled nodes.
- **Horizontal bar chart:** label, count, green bar on a grey track. Used for "Badges issued by criterion".
- **Timeline/feed:** rows with text and relative time (`2h ago`).
- **Table (Decided):** green header row with column names and sort chevrons. Body rows alternate white and light grey. A lime `Add` button sits at the end of a row. Pagination sits below.
- **Accordion (Decided):** collapse groups as stacked rows. The open group has a green header and a grey body. Two styles: bordered and elevated.
- **Image gallery (Decided):** row of image tiles with titles. A grey "No Image" tile is the empty state.

### 3.11 Mode components

**Top app bar.** Logo, "Wundergrow", a role tag (`Farmer`, `Community`, `Reviewer`, `Admin`), and a notification bell. The role stays visible in every app bar.
- Playful: Mist-to-white gradient. Lime role tag. "Welcome back" with the farm or member name.
- Calm: flat Mist header. Leaf role tag with white text. "Your workspace" with the page title (for example "Evidence review", "Farm overview"). The guide's component sheet also shows a dark Forest version. See Section 9, item 9.

**Segmented pill toggle.** Week, Month, Year share one Mist pill track. The selected segment is filled Forest with a white label and carries the strongest contrast. Also used for in-page tabs (Queue and History).

**Streak calendar.** Celebrates consistency without pressure. A month grid with the month name, a calendar icon, and a one-line summary ("6 days of growing good habits"). Day states:
- Empty: plain circle with the date.
- Active: solid Leaf circle with a white date.
- Today: dark outline.
- Milestone: Lime ring with a leaf icon.

When a milestone is reached, a caption with a leaf icon appears ("Your first streak milestone. Keep going!"). What counts as a streak day is not defined. See Section 9.

**Stat pill.** A small pill with a leaf icon, a bold number, and a short label ("6 day streak"). Lime fill, Forest text.

**Status chip.** Plain language paired with an icon. Keep review status distinct from criterion achievement.
- Awaiting review: Mist chip, Leaf clock icon.
- Needs info: pale amber chip, amber alert icon.
- Approved: Mist chip, Leaf check icon.

**Next-step row.** Icon tile, title, one line of secondary text, chevron. Example: "Cover Cropping" with "Evidence received · Awaiting review". Opens that item.

**Toast.** Sits at the bottom of the screen, above the nav. Icon, bold title, one line of message, and a control on the right. Auto-dismiss timing is `TBD`.
- Success: dark Forest toast with a check and a dismiss `×`. Example: "Evidence sent" with "We'll let you know when it's reviewed."
- Error: pale red toast with a red × icon and a retry control. Example: "Couldn't send evidence" with "Your draft is safe. Please try again."

**Empty state.** A leaf icon in a circle, a short title ("Good things start small"), one or two lines pointing to the first step ("No evidence yet. Add your first field note and start your farm's story."), and one Lime button ("Add a field note").

---

## 4. Patterns

### 4.1 Review decisions
- **Approve:** if the approval completes every criterion of a badge type, the farm's badge is issued (decided 2026-11-11). Farms get no tokens. Notes are required, as the rationale (iteration plan 2B, decided 2026-11-17), and the farm sees them as the reviewer's notes. Notes are visible in the audit trail.
- **Request clarification:** returns the submission to the farm. The submission stays open. It is not rejected. Message required.
- **Reject:** reason required. Visible to the farm owner. A rejection is final; the farm can start a new submission for the criterion (team decision, 2026-11-04).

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
  - White on Leaf (`#62A12F`) is 3.15:1. That fails 4.5:1 for normal-size text. It affects primary buttons and Success fills. See Section 9, item 10.
  - Leaf text on Canvas is 2.99:1, and on white 3.15:1. Links and active tab labels in Leaf fail too.
  - White on `color.danger` (`#EB5757`) is 3.48:1. It fails too.
  - Lime (`color.accent`) always takes Forest text (12.95:1). Do not use white on it. Do not use lime as text on white, Canvas, or Mist (1.12:1 on Mist).
  - `color.warning` (`#E2B93B`) takes dark text (9.02:1 with Ink).
  - Check the muted `gray-3` and `gray-4` text on white. Placeholder and disabled text may fail. Disabled text is exempt. Helper text is not.
- Touch targets at least 44×44px. This applies to the Small button size and to pagination squares.
- Every input has a visible label and an accessible name.
- Status never relies on color alone. Pills, dots, medals, and progress always carry text or an icon (for example "3 of 6 criteria", or a lock on a locked medal).
- Error messages are tied to their field (`aria-describedby`) and announced to screen readers.
- Toasts are announced to screen readers and stay up long enough to read. Error toasts keep their retry control until dismissed.
- Modals and bottom sheets trap focus, close on Escape, and return focus to the trigger.
- Tabs and segmented toggles expose the selected state to assistive tech.
- Icon-only buttons (`×`, `•••`, scan icon, back arrow, notification bell, circular Icon button) need accessible names.

---

## 6. State coverage

| Area | Default | Empty | Loading | Error | Success |
|---|---|---|---|---|---|
| Login | Decided | n/a | Not designed | Decided (wrong credentials) | Not designed |
| Forgot password, Choose a new password ([api.md §3.1](../api.md#31-reset-a-password)) | Not designed (built like Login, 2026-12-07) | n/a | Not designed (plain "Loading…") | Not designed (an error banner; "This reset link is invalid or has expired." with `Send a new link`) | Not designed ("Check your email"; saving opens home) |
| Delete your account ([api.md §3.2](../api.md#32-delete-your-account)) | Not designed (built like Login, 2026-12-07: a full-screen confirmation, as in §3.7, with the password required and a red `Delete my account`, rather than a §4.2 modal) | n/a | Not designed ("Deleting…" on the button) | Not designed (a wrong password on its field; the reason an account has to stay, or any other failure, in a red banner) | Not designed (Landing with "Your account has been deleted.") |
| Register (all roles) | Decided | n/a | Not designed | Decided (field validation) | Decided (welcome screen) |
| Farm setup | Decided | n/a | Not designed | Not designed | Decided (profile preview) |
| Farm dashboard | Decided | Partial (empty badge circles) | Not designed | Not designed | Decided |
| Community, reviewer, admin homes | Decided | Not designed | Not designed | Not designed | n/a |
| Submit evidence | Decided | Decided (empty state) | Not designed | Decided (error toast) | Decided (bottom sheet, success toast) |
| Create opportunity | Decided (partial) | n/a | Not designed | Not designed | Not designed |
| Reviewer queue | Decided | Decided (`reviewer-home-empty`, `-filtered-empty`) | Not designed (plain "Loading…", Section 9, item 14) | Decided (`reviewer-home-error`) | n/a |
| Review submission | Decided | n/a | Not designed | Not designed (Section 9, item 16) | n/a |
| Review decisions | Decided | n/a | Not designed | Not designed (an error box above the buttons) | Not designed (a toast on the queue) |
| Badge verify | Decided | n/a | Not designed | Provisional (see Section 9) | Decided (Valid, Expired) |
| Admin: Users | Decided | Provisional ("No users", worded for filters or for nobody yet) | Provisional (three skeleton cards) | Provisional (an error banner with Try again; a failed Load more keeps the loaded users; an action's refusal shows in its confirm sheet) | Provisional (a notice above the list) |
| Admin: Criteria, Reports | Decided | Partial | Not designed | Not designed | Decided |
| Admin: Audit log and Log Detail | Decided | Provisional ("No events", worded for a filter or for an empty date range) | Provisional (three skeleton cards, as on Criteria) | Provisional (an error banner with Try again; a failed Load more keeps the loaded events) | n/a |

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
8. Use the mode for the role. Playful: Farm and Community. Calm: Admin and Reviewer. Do not use streaks, medals, rings, display numerals, or the gradient header on Calm screens.
9. Use Manrope for all UI text. Use IBM Plex Mono only for IDs, timestamps, and codes.

## 8. Fallbacks for undesigned states

| State | Use |
|---|---|
| Loading | Plain "Loading…" text in the card area. No skeletons. |
| Empty list | Playful screens: the empty state (3.11). Calm screens: one line of muted text in the list area. No illustration. |
| Server or network error | A failed load, or login: the grey box with red warning icon used for login errors, with a plain message. A failed action (sending, saving): an error toast with a retry control. |
| Success after an action | Return to the previous screen. Keep the change visible. Show a success toast. |
| Desktop width | Center the mobile layout. Max width about 480px. |

---

## 9. Open questions

1. **Page shells for auth and public screens.** The Staff, Farm, and Public shells are replaced by the two modes (Section 1). Auth, badge verification, and other public screens are not covered. Which mode do they use?
2. **Warning and Destructive buttons.** Not in the style guide. Kept as Provisional.
3. **Tints and input radius.** The guide uses pale fills (the error toast, the Needs info chip) without giving hex values. Input radius is not in the guide. Both stay Provisional.
4. **Badge and criteria names.** Resolved 2026-11-11: the six medals are the badge types, and criteria belong to them, so the criteria names no longer need to match ([badges plan](../plans/badges-and-discovery-plan.md)). The prototype's criteria list (Cover Cropping, No-Till Practices, Water Conservation, Pollinator Habitat, and a draft Composting Program) is sample content.
5. **Account form look in the prototype.** The Community register and Create Admin Account frames still use their own field styles. Update them to the Farm register look (Section 3.2).
6. **Contrast on account screens.** White on the "Account Created!" pill (`#6FD44D`) fails 4.5:1. The "Pre-filled from invitation" helper text uses `gray-4` in the prototype, which also fails; the app uses `gray-3`.
7. **Button label case.** The style guide uses sentence case. The register, admin, invitation, and community welcome frames use sentence case ("Create Account"), but the app uses the uppercase labels from [user-flows.md](user-flows.md) (`CREATE ACCOUNT`). Pick one and update the other.
8. **Not yet designed for sign-up:** the Contact step's validation messages, the "invalid or expired invitation" state, and the "someone else became administrator first" state on Create Admin Account.
9. **Calm header.** The guide's text ("a flat Mist header"), its "One brand, two modes" frames, and the revamped `reviewer-home` and `admin-home` frames all use a flat Mist header. The component sheet shows a dark Forest bar for Reviewer and Admin. Pick one. The Mist frames also set the header text in Lime, which is unreadable on Mist (1.12:1). Use Forest or Ink for that text.
10. **Contrast in the new palette.** White on Leaf is 3.15:1, which fails 4.5:1 for normal-size text. This affects primary buttons, Success fills, and the Leaf role tag. White on Error is 3.48:1. Leaf text on Canvas is 2.99:1, which affects links. Forest on Leaf passes (5.23:1). Options: use Forest text on Leaf, darken Leaf for filled controls, or make button labels large text (about 19px bold), which only needs 3:1. Decide before building.
11. **Data for the Playful elements.** Streaks and the Week / Month / Year ranges are not defined in the business requirements, the API, or the data model. Decide what counts, and where the data comes from, before building these. Partly resolved 2026-11-11 ([badges plan](../plans/badges-and-discovery-plan.md)):
    - Criteria progress counts approved criteria.
    - Badges expire, so the Expired result has data behind it ([badges](../data-model.md#badges)).
    - The "in progress" medal state is skipped until a screen uses the medal.
12. **Badge ID sample.** Resolved 2026-11-11: IDs stay UUIDs ([API §5.2](../api.md#52-public-badge-verification)). The guide's `GL-SOIL-024` is a sample, and a short display code is a later option.
13. **Not shown in the revised guide.** The neutral steps `black-1`, `black-3`, `gray-1`, `gray-3`, and `gray-4`, the grid, and the fill icon set are carried over from the previous spec.
14. **Reviewer queue (GLE-140).** Not in the `reviewer-home` frames, so built from §3.7 and §8 and marked `TODO(design)`:
    - The criterion filter and sort sheets. They apply a choice when it's tapped, with no primary button.
    - The loading state. It uses plain "Loading…" text, as §8 has no skeletons.
    - A card for a review the signed-in reviewer holds ("In review by you", Continue).
    - What a reviewer sees on opening a submission another reviewer holds. The card is not selectable for now.
    - How a reviewer changes an active criterion filter. The active chip shows ×, so tapping it clears the filter.
15. **Reviewer queue frames disagree with each other or with the spec.**
    - The empty and filtered-empty frames show no stats strip or "Next in queue". The app hides them only when the queue is empty; with a filter on, they stay.
    - The count line reads "6 in queue", "0 waiting", or "0 matches". The wording for a filter with results ("2 matches") is assumed.
    - The frame shows 5 pending beside 6 queue cards.
    - The Retry button is 52px tall; §3.1 says 56px.
    - "View criteria rubrics" is Forest text in the frame and a Leaf link in the app (Leaf fails contrast, §5).
    - The error frame's emblem uses Canvas on a Canvas page, so the tile is invisible.
    - Start review and Retry use a Forest label on Leaf (5.23:1), as the frames do, instead of the white label in §3.1 (item 10). Other primary buttons still use white. The button has no pressed color yet; if it gets the Forest-tint hover and active fills from §2, its label must turn white there (Forest on them is about 1.5:1).
16. **Review submission and decision screens: not designed (GLE-141).** Built with `TODO(design)` and the §8 fallbacks:
    - Start review and Release review. Not in the frames; shown as disabled grey outline buttons above the decision buttons, with one line of status text.
    - Earlier decisions on a submission (`evidence-review-history`). A plain read-only list of outcome, date, and reason; "No earlier decisions on this submission." when empty.
    - The farm's city and state. The plan shows them; the detail frame shows only the farm name.
    - Captions on answers, PDF rows (they reuse the photo row's icon), and unanswered optional fields ("Not answered").
    - Loading, error, and not-found on Review submission, and what the decision screens show when the submission can't load.
    - The blank-notes error under Reject and Request clarification ("Write a reason before confirming.", "Write your request before sending.").
    - Opening a submission another reviewer holds. Decisions are disabled with "In review by {name}. Only they can record a decision."
    - The success toast after a decision, and its copy. The frames end at the confirm screen; the app returns to the queue with a sample toast.
    - Where the earlier decisions and Start review sit relative to the decision buttons (user-flows Flow 11 gaps).
17. **Review submission and decision frames disagree with the plan or this spec.**
    - The notes placeholder says "(visible in audit trail)". The app left it out while the audit log didn't exist (evidence plan). The log now records a decision's notes and Log Detail shows them ([audit log plan](../plans/audit-log-plan.md)), so the wording is accurate again; putting it back is a copy change on the decision screen, not yet made.
    - Reject's explanation ends "They may resubmit with updated evidence." A rejection is final and the farm starts a new submission (evidence plan, Decisions), so the app leaves that sentence out.
    - §4.2 says destructive actions confirm in a modal; §3.7 and the frames use a full screen for Reject. The app follows §3.7.
    - Section labels are uppercase (`APPROVAL RUBRIC`, `CRITERION:`, `DECISION NOTES`); the app uses sentence case (§2 Typography).
    - Buttons and notes fields are pills (999px) and cards 24px, and the rubric and evidence boxes 8px; Calm mode is 12px (§2 Shape). The app uses 12px.
    - Title Case in the frames ("Review Submission", "Request Clarification", "Back to Queue", "Send Request"); the app uses sentence case.
    - The disabled confirm button is `gray-4` with a `gray-5` label (about 1.4:1); §3.1 says `gray-5` fill and a light grey label. The app uses its existing `gray-5` fill and `gray-3` label.
    - The header's caption line is blank and there's no role tag or bell; §3.11 gives Calm headers "Your workspace" and a role tag.
    - The summary card has a drop shadow; §2 keeps shadows for navigation and transient feedback. The app leaves it out.
    - The submitted date is Manrope in the frame; the app uses the Code style for dates (§2 Typography), as the queue cards do.
    - The reject and clarify title icons sit on pale red (`#FEE2E2`) and pale amber (`#FEF3C7`), and the notes fields on `#FFF5F5` and `#FFFBF0`. These aren't tokens; the app uses `dangerTint` and `warningTint` (Provisional tints, item 3).
    - Text sizes between the scale's steps (26px and 22px titles, 15px, 13px, 11px) map to the nearest styles (Heading 2, Body, Small, Caption).
    - Contrast (§5, item 10): white on Leaf on Approve and Confirm approval (3.15:1); white on Error on Confirm rejection (3.48:1); Leaf text for "Back to …" and the criterion name (about 3:1); `(Required)` in Error red on Canvas (about 3.3:1).

18. **Farm discovery: not designed or not decided (GLE-157, GLE-158).**
    - A farm's own page. Cards and map pins look tappable but are disabled until it exists. Each card's farm carries its public ID for detail links (api.md §5.1).
    - The error state and the no-results state. The app uses §8: the failed-load box with Retry, and the Playful empty state ("No farms found", Clear search).
    - What GLE-158's "tabs for farms on the discovery page" are. The frames show the Map and List pill and the Farms tab in the bottom bar, and the app builds both; no other tabs are drawn.
    - Public data the list doesn't have. The farm discovery service (api.md §5.1) gives each listed farm's name, city, state, product categories, valid badges, whether it needs volunteers, and, since 2026-12-03, its public point: exact if the farm chose that, otherwise about 1 km off ([farm map plan](../plans/farm-map-plan.md)). Anything else needs an owner decision and its own public rule; the private `farms` table stays closed.
    - Map pins. The frame's map is a drawing with five pins; the app has a real map since 2026-12-04 (below), so every farm with a point gets a pin. How exact and approximate pins look isn't designed (`TODO(design)`).
    - Disabled bottom-bar items. §3.1's disabled look is a gray-5 fill; in the nav that would read as selected, so disabled items dim instead (grey label, faded icon). This now applies to every role's bottom bar.
    - The Map pill in the loading and empty states. The frames show it; the app hides it when there are no farms to show (it was disabled until the December design).
### Farm setup implementation alignment (2026-10-30)

After farm registration and Welcome, setup follows Contact → Location → Profile, based on the supplied prototype screenshots. The prototype's Products step is not part of setup: farms manage priced products from the dashboard instead (team decision, 2026-11-03; [API §6.1](../api.md#61-onboarding)). Profile previews name, city/state, and empty badge placeholders, followed by an optional bio and Finish Setup; the card's product tags come from the farm's products once it adds some. Finishing opens Home, which shows the farm dashboard for farm accounts. Location collects the address fields; once they're saved, the same step shows the farm's optional pin as "Is this your farm?" (**The farm's pin**, below; added 2026-12-04, replacing the earlier agreement to defer it). Back returns to saved details, and Next saves the current step. Contact retains the provisional Sign out link.

### Implemented mobile layout convention

Screens use a fluid, centered content column capped at 480px, with 24px page
padding, matching the existing authentication and farm-setup screens. Larger
browser windows keep this same content width. Farm bottom navigation follows the
same column width. The Home, Badges, and Settings bar appears on signed-in
farm screens, including evidence editing and badge verification. During
onboarding it is visible with disabled tabs until setup is complete
([API §6.1](../api.md#61-onboarding)). Practice categories scroll horizontally.
Farm form fields stack vertically to stay usable on narrow phones. Primary buttons
have a minimum height of 55px and grow for wrapped labels; farm back and tab
controls have a minimum 48px touch target. These provisional layout values live
in `MobileLayout` and `Sizes` in `src/constants/theme.ts`.

### Farm badges and public verification UI (2026-11-03)

The farm dashboard’s Badges tab implements the supplied earned-badge cards,
practice progress bars, summary ring, and icon navigation. It shows the farm's
real badge progress (see Live badge screens below); an explicit sample preview
shows the supplied three-of-six example, whose criterion counts are design
examples, not persisted criteria or awards.
Practice cards open the evidence criterion-selection preview.

`/verify-badge` is accessible signed in or signed out and implements the supplied
entry, Valid, Expired, Revoked, and earned badge layouts. It shows real results from
[API §5.2](../api.md#52-public-badge-verification), with UUID public IDs rather
than the prototype’s human-readable IDs (see Live badge screens below). Verification uses manual entry. The only sample result is the labeled one the Badges tab's
sample preview opens.

Farm settings keeps the wireframe's card layout but shows only what the farm
record stores (decision, 2026-11-04): Farm profile (name, contact person, phone,
contact email), Location (street, city, a US-state dropdown, ZIP), and About your
farm (the optional bio, with a character count). Save changes is enabled once
something has changed and every field is valid. It saves all of them at once and
then shows "Changes saved."

**The farm's pin** ([farm map plan](../plans/farm-map-plan.md) step 5, 2026-12-04;
`TODO(design)`): Farm settings has a **Map location** card after Location, and
the Location step shows the same thing as "Is this your farm?" once the address
is saved. A line says what happened or where the pin came from ("We found …",
"We couldn't find that address on the map…", "This pin is from your address",
"This is the pin you placed"), above a map 280 high with the farm's green pin.
Tapping the map moves the pin; on phones it can be dragged too. With no pin, the
map opens on the farm's state, with an outline **Find my address on the map**
button. Below is the **Show my exact location on the public map** switch, off by
default, explaining that otherwise people see the farm's area within about 1 km
and never its street address. Saving a new address in Farm settings looks the new
one up; while the address fields hold unsaved changes, the card says to save the
address first. The wireframe's land area units and notification
switches are left out because nothing stores them (`TODO(design)`). Public
listing is an opt-in switch for approved farms (GLE-155, 2026-11-12). While
approval is pending, it is disabled with explanatory text; see the
[badges plan](../plans/badges-and-discovery-plan.md#steps). The Home tab’s Account button opens account details and Sign out. Preferences contains the farm time-zone picker and public profile switch.

### December farm design update

The shared role selection and login, farm registration and setup, and farm
dashboard use the Wundergrow artwork and pale green canvas from the supplied
screens. The farm evidence, volunteering, and badge screens share the rounded cards
and controls. The farm navigation uses an outlined ribbon and gear for Badges
and Settings. Account details returns to the dashboard through the Home tab.
The farm headers omit notifications. The evidence entry and review actions stay
visible below the scrollable form. The evidence review and details screens show
previews of the farm’s uploaded images through the existing private file flow
([API §7.3](../api.md#73-download-evidence)).

### December community design update

Every community member screen follows the Figma "new main community screens"
frames (2026-12-08): Home, Profile, Farms, a farm's page, Volunteer and its
opportunity pages, Wallet and a farm's wallet, and Notifications. Reviewer,
administrator, and farm screens are unchanged. The data, services, and rules
behind each screen are the same; only the presentation changed, apart from the
decisions below.

- **Shell and styles:** a pale green canvas, white cards with a Mist border and
  24px corners, Lime highlights, and the floating bottom bar (§3.8). The frames'
  colors, type scale, and sizes are `CommunityColors`, `CommunityType`, and
  `CommunityLayout` in `src/constants/community-theme.ts`; the app keeps Manrope
  rather than the frames' typeface. Tab pages show a large title; inner pages
  show `← Back to {parent}`, a title, and a subtitle. Confirmations (sign up,
  cancel, redeem) share one card over a dimmed page, with the main action and a
  text link below it.
- **Home:** "Hi, {name} 👋", the Profile and bell icons at the top right, the
  token total in a Lime glow ("tokens in wallet"), and **My volunteering** as date
  cards, the soonest upcoming one glowing, with "See all Opportunities". With no
  signups it says "Nothing planned yet" with **Find opportunities**. Verify a
  badge is no longer on the home; it stays on each farm's page. The total no
  longer says "across N farms" and isn't a link; Wallet in the bottom bar opens
  the Wallet.
- **Profile** (`/community-profile`, from the home's Profile icon): Back to home,
  the member's name (editable; **Save** appears once it changes, then "Your name
  is saved."), their email address, **Sign out**, and **Delete account**
  ([API §3.2](../api.md#32-delete-your-account)). This replaces the home's Edit profile action and the
  Sign out at the end of the home.
- **Farms:** "Discover Farms", the search field, and the Products, Badges, State,
  and Near me pills, all kept from GLE-157 and the farm map plan. Each card shows
  the farm's name, its city and state (and distance with Near me), a seal for
  each valid badge (§3.6), up to six and then "+N", and "Volunteers needed". The
  badge count is read in the card's spoken label, not shown. A Lime **Map** (or
  **List**) button floats above the bottom bar, and is shown only while farms are
  listed.
- **A farm's page:** Back to farms, the farm's name, its city and state,
  "Volunteers needed" and its seals; **Badges earned**, each with its seal, name,
  ID, issue date, and **Verify**; and **Volunteer opportunities** as up to two
  date cards with "See all volunteer opportunities".
- **Volunteer and opportunity pages:** "Volunteer", with **Your opportunities**
  and **Open opportunities** as date cards ("A little pause in the field" when
  none are open). An opportunity's page shows its farm, date, time, spots, what
  you'll do, safety, and accessibility, with Sign up or Cancel.
- **Wallet:** a card per farm, its balance glowing, with the farm's name, place,
  and when tokens were last earned there. With none, "Your first tokens start
  here" and **Find volunteer opportunities**. A farm's wallet shows the same card
  large, then **Redeem** and **Activity**, each row with a token pill (Lime for
  tokens earned). Redeem spends the tokens at once (decided 2026-12-08;
  [API](../api.md) §6.8): the sheet shows "Your balance", "Cost", and "Balance
  after", then "Redeemed" with the current balance, as the
  community-wallet-farm-popup and -redeem-success frames show. If it fails, the
  reason shows in the sheet, which follows the product's latest price and Sold
  out. A product's description shows only when it has one. Each redemption in
  Activity says "Waiting for pickup" or "Collected" after its date, and the
  success state says the farm hands it over at pickup; no frame shows either
  (`TODO(design)`).
- **A farm's page** also lists its **Products** between Badges earned and Volunteer
  opportunities: name, description, "N tokens", and "Sold out", like the Redeem
  cards without the button (no frame, `TODO(design)`).
- **Notifications:** no frame; the GLE-191 notification center in the same shell,
  with Back to home.
- **Frames not matched in detail** (`TODO(design)`): the empty and error frames for
  Farms, a farm's page, Wallet, and a farm's wallet; a farm's page with no
  volunteering; a farm's wallet with no rewards; and the farm map. These screens use the shared pieces above and may
  differ from their frames in small ways.
- **Differences from the frames** (`TODO(design)`): disabled buttons use dark
  gray text, as the frames' other disabled buttons do, rather than the redeem
  frame's light gray (`#989D93`); and inner-page subtitles use one size (22px semibold) where the farm
  wallet frame uses 28px bold.

### Farm products section (2026-11-04)

The farm dashboard's Home tab ends with **Your products**, below the volunteer
opportunities. Each product shows its name, its
category, and its token value ("Honey · 3 tokens"), sorted by name. **＋ Add a
product** opens a form card with the name, a category dropdown, and the token
value; Edit opens the same card filled in. Remove opens a confirmation sheet before deleting. The section covers loading, empty, and load-failure (with Try
again) states, and shows the server's field errors under each field. The rules
are in the [data model](../data-model.md#products).

Since 2026-12-08 the form also has **Description (optional)**, **Quantity
(optional)**, blank for no limit, and a **Sold out** switch, and each product's
line adds "N left" or "Sold out" ("Honey · 3 tokens · 2 left"); the farm sees its
own count, members never do. Removing a product members have redeemed is
refused, with the suggestion to mark it sold out instead.

**Redemptions** sits above Your products: "Waiting for pickup" and "Handed over"
tabs, each redemption with the product and quantity ("Eggs × 2"), the member's
name, and when it was redeemed, and **Handed over** on those waiting, which moves
it to the other tab ([API](../api.md) §6.23). It has loading, empty, and
load-failure (with Try again) states, and Show more for older ones. It isn't in
the sample dashboard. No frame shows these; they use the dashboard's own pieces
(`TODO(design)`).

### Community, reviewer, and admin homes UI (2026-11-04)

`/home` shows each role's home from the Figma `community-home`, `reviewer-home`,
and `admin-home` frames, chosen by the role on the signed-in profile. These are
UI only. Apart from the account name, every number and list comes from
`src/hooks/use-role-home-data.ts`. The admin home's Recent activity is live
from the audit log ([audit log plan](../plans/audit-log-plan.md) step 3). That file returns labeled sample data in
development builds (`SHOW_SAMPLE_HOME_DATA`) and a "not connected yet" state in
production builds, until the services exist. Screens render loading, error,
empty, and not-connected states from the same hook.

- **Working:** Verify a badge (`/verify-badge`), Invite user (`/invite`),
  the administrator's Manage criteria and See audit log, and Sign out. The community member's Sign out is on their Profile since the December design (it used to sit at the end of the community home), and Verify a badge is on each farm's page rather than the home; the administrator's Sign out is in the More tab ([admin volunteering plan](../plans/admin-volunteering-plan.md) 3.2).
- **Disabled until their screens exist:** Find volunteer opportunities, Start
  review, View criteria rubrics, the Needs attention and Pilot feedback rows,
  notifications, and every bottom-nav item except Home, and the
  administrator's Criteria and Audit log. Disabled buttons use the §3.1 disabled look.
- **Navigation:** every role uses the bottom bar from the frames, now the rule in
  §3.8 (team decision, 2026-11-04).
- **New provisional tokens:** `canvas`, `mist`, `forest`, and `navShadow`
  colors; `Radii.homeStaff` and `Radii.homeCommunity`; Manrope body styles in
  `Typography`; and `HomeLayout` spacing, all in `src/constants/theme.ts`. Web
  now loads Manrope 400 and 500 as well as 700. As of 2026-11-07, `canvas`
  (`#FAF9F4`), `mist` (`#EAF3E5`), and `forest` (`#0F2318`) are style-guide tokens
  (Section 2). Check that the values in `src/constants/theme.ts` match.
- The community home's presentation (`community-home-view.tsx`) is kept apart
  from its data, so the December restyle didn't touch data loading.

### Admin Users tab (GLE-203, 2026-11-17)

`/users` follows the Figma `admin-user-management` frame, with the changes in
[admin and volunteering plan](../plans/admin-volunteering-plan.md) entry 8.2: the
app's bottom bar in place of the frame's top tabs, "Showing 1–10 of N users" with
Load more in place of numbered pages, no "View All", and `+ Invite user` opening
the existing invite screen. A farm account's card shows its farm's name with
"Contact:" and its contact person. Status chips: Active, Disabled, Invited,
Invitation expired, and Revoked.

The `•••` menu and its confirm steps aren't in the frame (`TODO(design)`). Both are
bottom sheets; each confirm says in plain language what will happen (§4.2), with
the danger tone for Revoke and Turn off reviewing. The reviewer home shows a "Reviewing turned off" card in place of the
queue while an administrator has turned their reviewing off (entry 8.5), also
`TODO(design)`.

A farm account's `•••` menu also has View badges, once the farm has started
setup. It opens `/admin-farm-badges` (entry 9.2, 2026-11-18; `TODO(design)`):
"Farm badges" over the farm's name, `‹ Back to users`, and a card per badge with
its type, a Valid, Expired, or Revoked chip in the Users tab's colours, when it
was issued and when it expires, expired, or was revoked, and its History: each
change with when, by whom, and the reason. A valid badge's `•••` offers Expire
early and Revoke badge; an expired one, Revoke badge; a revoked one has no menu.
Each confirm sheet says the badge will verify as expired or revoked from now,
that the farm must submit evidence again to earn it back, and that this can't be
undone, and asks for a required reason. The bottom bar keeps Users selected.

### Farm discovery UI (GLE-157, 2026-11-15)

`/farms` shows farm discovery from the Figma `community-farms`, `-pressed`,
`-loading`, `-empty`, and `-map` frames, for community members only. The farms
come from `src/hooks/use-farm-discovery.ts`, which loads the approved, listed
farms from the farm discovery service (badges plan step 3.5, connected
2026-11-16). `?preview=sample` shows the frames' labeled sample farms instead.
The screen renders loading, empty, and error states from the same hook.

- **Working:** search by farm name or city on the device, with a no-results
  state and Clear search; product category, earned badge, and state filter
  sheets shared by list and map; the Map and List button (a floating Lime button
  since the December design), switching between the cards and the map; Check again and Retry, which load the list again; and
  the bottom bar's Home and Farms items, now on the community home too.
- **The map** (farm map plan step 4, 2026-12-04; `TODO(design)` beyond the
  frame): a real map, `react-native-maps` on phones and Leaflet on web, in a
  rounded frame at the frame's height. Every farm the search and filters show
  that has a public point gets a pin: green for an exact location, dark for an
  approximate one, with a soft green circle of about 1 km around it when
  zoomed in. Under the map, a line says how to read the pins and how many
  farms aren't on the map yet. Tapping a pin shows that farm's card, which
  opens the farm's page. The map fits the pins shown and follows the search
  and filters. The Map button is hidden while no farms are shown; the sample
  map that stood in for an empty list is gone.
- **Near me** (farm map plan step 6, 2026-12-04; `TODO(design)`): a fourth pill
  after the filters. Off, it reads "Near me" and asks for the device's location
  (the browser's prompt on web); while asking it reads "Finding you…" and is
  disabled. On, it's selected and reads "Near me" or "Within 25 mi", and opens a
  sheet: Any distance, Within 10, 25, 50, or 100 miles, and Turn off Near me. A
  caption line under the pills says "Nearest first. Distances are worked out on
  your device; your location isn't sent or saved.", or, in danger red, why the
  location couldn't be used. Cards come nearest first with " · About 12 mi"
  after the place, and farms without a point last; with a distance chosen and no
  farm that close, the Playful empty state says "No farms within 25 miles" with
  **Show any distance**. The map marks the member with a blue dot (`color.info`),
  keeps it in view, and its line adds "The blue dot is you."
- **Bottom bar:** Volunteer and Wallet open their tabs, connected to real
  signups and tokens since 2026-11-18 (admin and volunteering plan entries 5.3
  and 6.3, which record what's built and the open Redeem question). The notification bell is
  shown only on the community Home screen and opens the GLE-191 in-app
  notification center; inner pages and other roles do not show it. When no real
  notices exist, the empty state offers a labeled `Show demo notification`
  preview for demonstrations; it is local-only and does not create database data.
- **On live data:** every farm and its valid badges, with each badge's seal
  chosen by its badge type's icon (§3.6). Farm cards show only public fields: name,
  city, state, earned badges, the badge count, and whether volunteers are needed.
- **"Volunteers needed"** shows on a farm with at least one upcoming
  opportunity accepting volunteers that has a spot left (decided 2026-11-16).
- **Not connected:** real geography. The placeholder deliberately places up to
  five filtered farms in fixed drawn positions and always labels them as sample
  locations; it never treats city/state as coordinates.
- **Not designed:** see Section 9, item 18.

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
practice-to-criterion mappings exist. The sample badge progress and its sample
verification result remain explicit examples; the verification screen's own
preview links were removed on 2026-11-13. No example reports a real submission,
award, upload, or verification.

The screenshot refresh preserves the previously agreed stored settings fields,
listing (subsequently updated by GLE-155), product management, criterion
selection, optional evidence documents and captions, and local sample-file
removal. Notification preferences, land units, recurring opportunities, and QR
scanning remain deferred; this presentation change adds no service or schema.


### Farm registration wireframes (2026-11-08)

The supplied farm registration and account-created frames use Canvas behind the
existing centered brand header, rectangular validated fields, consent section,
and green rectangular actions. Keep the Full Name field (project-owner decision,
2026-11-08), in addition to email, password, and confirmation. Validation and
account creation continue to follow [Flow 1](user-flows.md#flow-1-farm-sign-up-and-setup).
The current consent wording and disclosure destination remain defined in
[consent disclosures](consent-disclosures.md); the frames' pilot-program wording
does not replace that definition. The account-created screen continues to the
Contact step. Crop tracking in its next-steps preview remains planned.


### Farm setup wireframes (2026-11-08)

Apply a consistent Canvas shell, rounded Mist brand header with Farmer tag,
Manrope body text, Mist pill fields, Leaf pill actions, and white rounded public
profile preview across setup. The current step stays numbered; completed steps
show checks. Keep safe-area insets, scrollable forms, and keyboard avoidance.

The project owner confirmed the existing three-step Contact → Location → Profile
flow for these frames. Products remain on the dashboard, and the map pin is part
of the Location step ("Is this your farm?", 2026-12-04), not a step of its own;
four-step indicators, product selection, and map states in the supplied images
do not change [Flow 1](user-flows.md#flow-1-farm-sign-up-and-setup).
Optional contact fields remain optional. Profile preview shows saved farm data,
without invented products or earned badges.


### Farmer Home and Settings refresh (2026-11-08)

Home and Settings use Canvas, the shared Mist farmer header, Manrope text,
white rounded cards, and pill controls. The volunteer action uses Lime.
The floating bottom navigation highlights the selected tab with Forest fill
and Lime icon/text, including direct navigation to a tab.

Settings retains the editable fields in [API §6.1](../api.md#61-onboarding).
Land units and notification preferences remain deferred because they are not
persisted. Public listing now follows the GLE-155 approval controls below. Dashboard sample
records remain explicitly labeled previews.

Farmer dashboard density adjustment (2026-11-08): use 24px page titles,
20px section headings, 16px card padding and section gaps, 44px category medals,
20px dashboard icons, and 48px minimum fields/actions. Keep active-tab highlights
and system text scaling. The dashboard brand header uses its compact variant.

Opportunity creation refresh (2026-11-08): compact farmer header, section cards,
accessibility chips, weekly-repeat preview toggle, community preview, and farmer
navigation. Capacity remains explicit. Publishing and saved drafts remain disabled
until their backend workflows exist; form choices and previews are temporary.

Badges refresh (2026-11-08): farmer name under “Your badges”, Lime progress
summary, white rounded earned rows with Leaf borders, Mist pending-practice icons,
neutral pending-card borders, and a “Lookup existing badges” action. Badges remains
highlighted in navigation. Sample progress stays opt-in and explicitly labeled.

Criterion selection refresh (2026-11-08): selected badge name under “Select
Criterion”, rounded white criterion cards, Mist requirement rows with Required
and Optional labels, pill submission actions, and highlighted Badges navigation.
Criteria follow the selected badge rather than mixing the screenshot's sample
categories. Existing submitted/approved states and preview labeling are retained.

Evidence sequence refresh (2026-11-08): Add evidence → Review → Confirmation
→ read-only Submission details retains criterion-specific fields and answers.
Use the compact farmer header, rounded inputs/cards, Mist notices, and Leaf
actions. Confirmation offers a Lime Back to badge action and Go to home.
Badges remains selected on confirmation/details. This remains a clearly labeled
local sample flow; actual browsing, upload, and submission are not connected.

Badge lookup refresh (2026-11-08): consistent compact lookup/status header,
rounded entry and public-detail cards, Leaf/Lime valid treatment, amber expired
treatment, and red not-found input state. Farmer entry retains a Farmer header
and returns to Badges. Public entry remains role-neutral. Verification and QR
scanning remain unavailable; explicitly labeled sample states do not verify IDs.


### Farmer UI consistency review (2026-11-08)

Farmer Home, Badges, opportunity creation, criterion selection, and evidence
confirmation/details share one navigation component and selected-tab treatment.
Product actions use the farmer button component. Shared multiline inputs use
24px corners; card headings can wrap. Evidence footer actions scroll with their
form so short viewports and the keyboard do not crowd out content. Shared fields
expose invalid/disabled states and announce errors. Saving products locks form
controls, and setup sign-out failures are shown in the existing error banner.
Web controls retain a visible Forest keyboard-focus outline. Muted dashboard
body text uses the darker secondary neutral for readability.

These changes do not connect preview-only workflows, change consent or public
listing rules, or add production badge, volunteering, or evidence UI integration.


### Live farm evidence screens (GLE-147, 2026-11-09)

The farm's evidence screens now use real data ([evidence plan](../plans/evidence-review-plan.md) 4.1–4.4). They keep the GLE-138 and GLE-139 layouts. Undesigned parts use existing farm components and are marked `TODO(design)`:

- **Starting a submission:** from a badge's page, opened from its card on the Badges tab (see Live badge screens below). Home's `+ Submit evidence` was removed on 2026-11-09 because it isn't in the Home frames, and the interim `All program criteria` button was removed on 2026-11-12.
- **Photo and PDF fields:** `Take photo` and `Choose photo`, or `Choose PDF`, as pill buttons; "Uploading…" text rather than the style guide's progress bar; an optional caption field; and file rows with a thumbnail or icon, size, `View`, and `Remove`. Removal confirms inline rather than with the §4.2 modal.
- **Opening a file:** its five-minute link opens in the browser or the device's viewer; there's no in-app viewer.
- **Clarification and rejection:** a card with the reviewer's request above the editable form, or the rejection reason with `Start a new submission`.
- **Saving:** "Saving…" text while answers save; save, upload, and submit errors show under their field, with an error banner at the top.

### Live badge screens (2026-11-12)

The Badges tab, the dashboard's badge row, and the badge pages use the farm's real badge progress, and Verify a badge shows real results (since 2026-11-13; [badges plan](../plans/badges-and-discovery-plan.md) 3.1 to 3.3). They keep the Badges and Verify a badge frames and the GLE-139 criterion cards. Undesigned parts are marked `TODO(design)`:

- **Badges tab:**
  - An earned card shows "Valid until" its expiry date and opens the badge's verification result.
  - An upcoming card shows the badge type's description and "x of y criteria approved".
  - An expired badge shows as upcoming with an "Expired" note in the expired-badge text color.
  - A badge type with no criteria yet is greyed out, reads "Criteria coming soon", and can't be opened.
  - Loading is a card with "Loading your badges…"; a load failure is an error banner with `Try again`.
- **Dashboard badge row:** a circle is filled for each badge the farm holds.
- **Badge page:** the badge's name and description, then its criteria.
  - A draft shows "Draft • Not submitted yet" with `Continue draft`.
  - A clarification request shows "Needs more info • A reviewer has a question" with `Respond to reviewer`.
  - A badge the farm holds shows a "Badge earned" card with its expiry date and badge ID; an expired one shows a notice with the date it expired.
- **Submission received:** `Back to badge` returns to the badge's page, with `View submission` below it.
- **Verify a badge:**
  - The result's rows are Farm, Location (city and state, when the farm has given them), Badge, Badge ID, Issue date, and Valid until or Expired.
  - The criteria the badge was issued for replace the frames' evidence summary: "Verified criteria" in the Valid callout, and "Criteria it was issued for" in a plain card otherwise.
  - Expired keeps the amber pill and "Badge inactive" box.
  - Revoked has the same layout in the error colors, with a "Badge revoked" box giving the date and no reason.
  - Not found, an ID that isn't a badge ID, and a failed lookup show as an error under the Badge ID field; not found also turns the badge icon red.
  - While a lookup runs, the button reads "Verifying…" and is disabled.
  - Opened from a farm's own earned badge, the result adds `View criteria and submissions`.


### Live reviewer screens (2026-11-09)

The reviewer queue, Review submission, decision screens, and History tab use real data ([evidence plan](../plans/evidence-review-plan.md) 4.5–4.8), in the GLE-140 and GLE-141 layouts. Undesigned parts stay `TODO(design)`:

- **Queue:** "In review by {name}" names the reviewer holding a review; a name that can't be read shows as "another reviewer". The farm's state shows as entered (California, not CA).
- **Review submission:** files are named "Photo 1", "PDF 1", and so on, and `View` opens the file's five-minute link in the browser or the device's viewer. Failures to start or release a review, or to open a file, show in the login-style error box above Start review.
- **Decisions:** choosing a decision without starting the review starts it. The result toast reads "Approval recorded", "Rejection recorded", or "Clarification requested", with "{farm} will see it on their dashboard." A failed decision shows in an error box above the buttons rather than the §8 error toast.
- **History:** a plain list of farm, criterion, outcome, and date; the outcome pill, note, and filters aren't built.



### Farm approval controls (GLE-155, 2026-11-12)

These additions use existing cards, muted explanatory text, and disabled controls
and remain `TODO(design)`. Home shows **Waiting for approval** and disables posting
an opportunity. Criterion lists disable **Submit evidence** until approval.
Existing drafts remain accessible and editable, but cannot be submitted until
approval. Farm settings disables **Public farm profile** while waiting; approved
farms can save their own listing preference, with saving and error feedback.
The rules are defined in [API §6.2](../api.md#62-submit-evidence) and the
[farms data model](../data-model.md#farms). Administrator approval screens remain
separate work. Once an administrator approves the farm, the waiting notice and
disabled controls clear when the dashboard next comes into view or the app
returns to the foreground, without signing out (admin plan entry 1.3).

### Reviewer dashboard reference update (2026-12-07)

The supplied reviewer frames at Figma node `851:3997` supersede the earlier staff styling. Reviewer screens use the Figtree family, Canvas (`#F2F6EF`), Forest text (`#18230F`), Primary green (`#3E780F`), Lime (`#B8F548`), and soft green borders (`#97B67E`). The header is flat and compact, with the page context and title on the left and an account control on the right. Queue and summary cards are white with 24px corners; filters and segmented tabs are pill-shaped; the selected bottom destination uses a local Lime glow rather than a dark filled pill. Start review and Retry use Lime with Forest text. Empty, filtered-empty, paused, error, and history states retain their existing behavior while adopting these surfaces.

### Reviewer Profile (GLE159, 2026-11-15)

The reviewer-only `/reviewer-profile` route shows a read-only Account details card with the signed-in profile name, Auth-session email, and Authorized Reviewer pill. The header says Your account / Profile and shows the selected account control. Profile is no longer a bottom destination; Home opens Queue, whose toggle provides History, and Criteria opens the read-only reference. The Lime Sign out button disables during the request and shows a safe retryable error on failure. Successful sign-out uses the existing authentication routing and clears the private account state.

### Reviewer Criteria reference (2026-11-15)

The reviewer Criteria list and detail use the supplied reference screens and the
reviewer HomeShell, with Review reference in the header and Criteria selected in
the two-item bottom navigation (Home, Criteria). Rounded cards group active criteria by badge
type. Detail shows description, rubric, and ordered evidence requirements with
Text, Date, Image, or File labels, Required/Optional status, and available help
text. Field types on list cards pair readable labels with the exact Text, Date,
Image, and File icons exported from the reference. Loading uses skeleton cards; empty uses the leaf emblem; error uses a
Try again button. Missing rubrics, descriptions, and unavailable criteria receive
explicit fallback copy. The live screen reads seeded program data rather than
copying the designs' sample rubrics.

### Reviewer visual consistency (2026-12-07)

Reviewer screens use 24px page insets and content spacing, 24px white cards,
56px pill-shaped primary actions, and 24px-radius notes inputs. Shared reviewer
layout values live in `src/constants/reviewer-layout.ts`. Home and Criteria share
navigation through `useReviewerNav`, with a Lime glow behind the selected icon
and muted Forest icons on inactive tabs. Profile is reached from the header account
control. Navigation can grow with text size.

Review submission and all three decision screens use the compact reviewer
header, rounded context and evidence cards, pill actions, and the
same content insets. Detail screens retain back navigation instead of bottom
tabs. Section labels and back links use readable forest text. Decision notes
use a neutral white input with validation borders; decision-specific colors
remain on the icon and confirmation action. Queue errors use the same white
card treatment as Criteria errors. Criteria and Profile use compact body and
field typography matching the farmer cards. No workflow or permission changes.


### Opportunity publishing and management (GLE-178, 2026-11-17)

The existing farmer creation form now publishes through the volunteer service and
serves the separate editing view when opened with an opportunity ID. The dashboard Manage action opens `manage-opportunity.tsx`, a read-only summary with an Edit opportunity button and volunteer management. Weekly repeat, Save as
draft, and the temporary-preview notice are removed; the live community preview
remains. Start and end times use dropdowns in 5-minute increments, shown in 12-hour format (for example, 9:05 AM), matching how saved opportunities show their times (changed 2026-11-18). Existing saved times are preserved until changed. Schedule controls and previews display the farm zone. Validation and
service errors retain entered values, and posting confirms success and warns
unlisted farms about discoverability.

Manage uses existing cards and buttons (`TODO(design)` for final frames), with saved settings, volunteer names and statuses, completion confirmation, incomplete reasons, availability actions, and conditional delete with inline confirmation. The edit form retains term locks and capacity feedback. The dashboard displays real paged opportunities,
with loading, empty, retry, status, occupied spots, and zone-labeled schedules.
Sample Manage remains disabled. Farm settings includes the supported US zones
and a warning about checking existing opportunity times after a zone change.
[Flows 9 and 10](user-flows.md#flow-9-post-a-volunteer-opportunity) describe the flow;
[API §6.13](../api.md#613-a-farms-own-volunteer-opportunities) defines permissions.


### Manage opportunity reference (2026-11-17)

The supplied mobile reference sets the Manage page order: compact Farmer header,
pale Back to dashboard action, saved opportunity summary with status and farm-zone
schedule, paired spots/token panels, Lime Edit opportunity action, volunteer cards,
completion requirements, then safety/accessibility. Volunteer statuses use Mist
pills, Complete uses Leaf, and Incomplete uses Mist. A pending count appears above
the volunteer cards once completion can be confirmed. Ended opportunities show
“Sign-ups closed — opportunity ended.” Wireframe dimensions, annotations, sample
people, and the notification bell are omitted; the page uses saved data and the
existing farm navigation. Decision confirmations retain existing fallback styling.

After integrating GLE-194/GLE-195, both volunteer decisions are final. Not-completed
volunteers no longer retain Complete; marked cards show the decision time, and
volunteer cards identify the accepted terms version. This supersedes that action
in the supplied reference.
