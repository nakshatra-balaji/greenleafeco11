import type { SelfRegistrationRole } from '@/services/auth-service';

/**
 * Consent wording and version, from docs/design/consent-disclosures.md.
 * Sign-up records CONSENT_VERSION for farms and community members. Change it
 * whenever either role's disclosures text changes.
 */
export const CONSENT_VERSION = 'consent-disclosures-v3';

export type DisclosureSection = { heading: string; body: string };

type RoleConsent = {
  /** Checkbox text on the registration form. */
  checkbox: string;
  /** Link beside the checkbox, and the Disclosures screen's title. */
  title: string;
  sections: DisclosureSection[];
};

// TODO: the contact address and withdrawal/retention rules are unresolved, and
// the community member text is still a draft (consent-disclosures.md).
const YOUR_CHOICES: DisclosureSection = {
  heading: 'Your choices',
  body:
    'Using Wundergrow is voluntary. To ask about your information, request withdrawal of ' +
    'consent, or request account or data deletion, contact [Wundergrow contact email]. ' +
    'Before this disclosure is approved, the team must define how these requests affect ' +
    'participation and which records must be retained.',
};

export const CONSENT: Record<SelfRegistrationRole, RoleConsent> = {
  farm: {
    checkbox:
      'I have read the Wundergrow Farmer Consent Disclosures and consent to the collection ' +
      'and use of my information as described above when registering for and using Wundergrow.',
    title: 'Farmer Consent Disclosures',
    sections: [
      {
        heading: 'About Wundergrow',
        body:
          'Wundergrow is an app that helps farms share regenerative farming practices, submit ' +
          'evidence for review, receive verified badges, and offer volunteer opportunities.',
      },
      {
        heading: 'Information we collect',
        body:
          'We collect the information you provide during registration and farm setup, including ' +
          'your name, email address, farm contact details, location, products, and farm ' +
          'description. As you participate, we also collect submitted evidence and records of ' +
          'badge reviews and volunteer activities.',
      },
      {
        heading: 'How we use your information',
        body:
          'We use this information to manage your account, maintain your farm profile, review ' +
          'evidence, administer badges, and coordinate volunteer opportunities.',
      },
      {
        heading: 'Public and private information',
        body:
          'Your public farm profile is intended to show your farm name, city, state, product ' +
          'names, categories and token values, farm description, and badge information. Your ' +
          'personal account information, private contact details, exact street address, and ' +
          'submitted evidence are excluded from the public profile. Community members who sign ' +
          'up for your volunteer opportunities, or who are picking up a product they redeemed ' +
          'from you, see your street address, map location, and contact details so they can ' +
          'find and reach you. Evidence is available to authorized reviewers and administrators ' +
          'for program operations.',
      },
      YOUR_CHOICES,
    ],
  },
  community_member: {
    checkbox:
      'I have read the Wundergrow Community Member Consent Disclosures and consent to the ' +
      'collection and use of my information as described above when registering for and ' +
      'using Wundergrow.',
    title: 'Community Member Consent Disclosures',
    sections: [
      {
        heading: 'About Wundergrow',
        body:
          'Wundergrow is an app that connects community members with local farms that use ' +
          'regenerative farming practices. Community members can volunteer at participating ' +
          "farms, earn tokens from those farms, and exchange the tokens for the farms' products.",
      },
      {
        heading: 'Information we collect',
        body:
          'We collect the information you provide during registration, including your name and ' +
          'email address. As you participate, we also collect records of the volunteer ' +
          'opportunities you sign up for, whether you complete them, and the tokens you earn ' +
          'and exchange.',
      },
      {
        heading: 'How we use your information',
        body:
          'We use this information to manage your account, coordinate volunteer opportunities, ' +
          'confirm completed volunteering, and keep track of your tokens at each farm.',
      },
      {
        heading: 'Public and private information',
        body:
          "Nothing about you appears in Wundergrow's public listings. A farm can see your " +
          'signups for its own volunteer opportunities so it can confirm whether you completed ' +
          "them. When you redeem tokens for a farm's product, that farm sees your name, the " +
          'product, the quantity, and when you redeemed it, so it can hand the product over. ' +
          'Farms never see your token balance. ' +
          'Administrators can see your account, volunteer, and token records for program ' +
          'operations.',
      },
      YOUR_CHOICES,
    ],
  },
};
