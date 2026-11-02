/** Who is looking at Delete account (6.5-G). */
export type DeleteAccountAccess = 'restoring' | 'guest' | 'signedIn';

/** Why a deletion didn't happen, shown above the form (6.5-K). */
export type DeleteAccountFailure = 'offline' | 'expired' | 'failed';
