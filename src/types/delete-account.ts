/** Who is looking at Delete account (6.5-G). */
export type DeleteAccountAccess = 'restoring' | 'noAccount' | 'hasAccount';

/** Why a deletion didn't happen, shown above the form (6.5-K). */
export type DeleteAccountFailure = 'offline' | 'expired' | 'failed' | 'appleCancelled';

/** `appleAccessRemains`: deleted, but Apple still lists the app under the viewer's Apple Account. */
export type DeleteAccountOutcome = { appleAccessRemains: boolean };

/** What the server needs to revoke the app's Apple access. */
export type AppleRevocation = { authorizationCode: string; clientId: string };
