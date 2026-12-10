# Wundergrow Consent Disclosures

**Status:** The contact address and withdrawal/retention details below remain unresolved before use in live registration. The community member disclosures are a draft that still needs team and client approval.

**Consent version:** `consent-disclosures-v3` (2026-12-09: the farmers' disclosures now say that volunteers signed up with the farm, and members picking up a redemption, see its street address, map location, and contact details ([API](../api.md) §6.25); wording drafted for approval). `consent-disclosures-v2` (2026-12-08) changed the community members' sentence about exchanges for instant redemption, where `consent-disclosures-v1` said a farm records each exchange, and changed the app's name from Green Leaf to Wundergrow throughout both sets. One version covers both sets of disclosures. Sign-up records it in [`consents.version`](../data-model.md#consents); change it (for example, to `consent-disclosures-v2`) whenever either set of text changes.

Farmers and community members each agree to their own disclosures when they register. Reviewers and administrators are invited to run the pilot rather than take part in it, so they don't give consent.

## Farmers

These disclosures apply to farmers registering to use the Wundergrow app.

Wundergrow is an app that helps farms share regenerative farming
practices, submit evidence for review, receive verified badges, and offer volunteer
opportunities.

### Information we collect

We collect the information you provide during registration and farm setup,
including your name, email address, farm contact details, location, products, and
farm description. As you participate, we also collect submitted evidence and
records of badge reviews and volunteer activities.

### How we use your information

We use this information to manage your account, maintain your farm profile, review
evidence, administer badges, and coordinate volunteer opportunities.

### Public and private information

Your public farm profile is intended to show your farm name, city, state, product
names, categories and token values, farm description, and badge information. Your personal account
information, private contact details, exact street address, and submitted evidence
are excluded from the public profile. Community members who sign up for your
volunteer opportunities, or who are picking up a product they redeemed from you,
see your street address, map location, and contact details so they can find and
reach you. Evidence is available to authorized reviewers and administrators for
program operations.

### Your choices

Using Wundergrow is voluntary. To ask about your information, request
withdrawal of consent, or request account or data deletion, contact **[Wundergrow contact
email]**. Before this disclosure is approved, the team must define how these
requests affect participation and which records must be retained.

## Community members

These disclosures apply to community members registering to use the Wundergrow app.

Wundergrow is an app that connects community members with local farms that use
regenerative farming practices. Community members can volunteer at participating
farms, earn tokens from those farms, and exchange the tokens for the farms' products.

### Information we collect

We collect the information you provide during registration, including your name and
email address. As you participate, we also collect records of the volunteer
opportunities you sign up for, whether you complete them, and the tokens you earn
and exchange.

### How we use your information

We use this information to manage your account, coordinate volunteer opportunities,
confirm completed volunteering, and keep track of your tokens at each farm.

### Public and private information

Nothing about you appears in Wundergrow's public listings. A farm can see your
signups for its own volunteer opportunities so it can confirm whether you completed
them. When you redeem tokens for a farm's product, that farm sees your name, the
product, the quantity, and when you redeemed it, so it can hand the product over.
Farms never see your token balance.
Administrators can see your account, volunteer, and token records for program
operations.

### Your choices

Using Wundergrow is voluntary. To ask about your information, request
withdrawal of consent, or request account or data deletion, contact **[Wundergrow contact
email]**. Before this disclosure is approved, the team must define how these
requests affect participation and which records must be retained.

## Consent control

The registration form shows one checkbox, matching the role being registered, unchecked by default:

| Role | Checkbox text | Link beside it |
|---|---|---|
| Farm | I have read the Wundergrow Farmer Consent Disclosures and consent to the collection and use of my information as described above when registering for and using Wundergrow. | **Farmer Consent Disclosures** |
| Community member | I have read the Wundergrow Community Member Consent Disclosures and consent to the collection and use of my information as described above when registering for and using Wundergrow. | **Community Member Consent Disclosures** |

The link opens the disclosures for that role. This wording replaces the earlier
checkbox copy in the UI specification. Consent must be explicitly acknowledged
before registration can be completed. Backend consent recording follows
[API specification §6.1](../api.md#61-onboarding) and the
[consents data model](../data-model.md#consents); this document does not implement
storage or change authorization rules.
