// Role homes (community member, reviewer, administrator).

/**
 * The one switch for role-home sample data. The services these homes need
 * (tokens, volunteering, evidence review, program reporting) don't exist yet,
 * so development builds show labeled sample data and production builds show
 * "not connected yet" states. Remove it once every home reads real data.
 */
export const SHOW_SAMPLE_HOME_DATA = __DEV__;

/** Admin "Needs attention": evidence pending at least this many days. */
export const EVIDENCE_WAITING_DAYS = 5;
