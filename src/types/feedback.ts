/** Topics (6.4-C), stored as these lowercase keys. */
export type FeedbackCategory = 'bug' | 'playback' | 'content' | 'suggestion' | 'other';

export type FeedbackCategoryOption = { id: FeedbackCategory; label: string };

/** What the user has entered so far. */
export type FeedbackDraft = {
  category: FeedbackCategory | null;
  message: string;
  /** "You can email me about this" (6.4-F), on by default. */
  contactOk: boolean;
};

export type FeedbackErrors = {
  category: string | null;
  message: string | null;
};

/** Attached automatically (6.4-G). */
export type FeedbackDevice = {
  appVersion: string;
  platform: string;
  osVersion: string;
  appLanguage: string;
};

/** One `public.feedback` insert (migration 20261031000000). `user_id` and `created_at` come from the server. */
export type FeedbackInsert = {
  id: string;
  category: FeedbackCategory;
  message: string;
  contact_ok: boolean;
  contact_email: string;
  app_version: string;
  platform: string;
  os_version: string;
  app_language: string;
};

/** Why a send failed, for the message above the form (6.4-J, L). */
export type FeedbackSendFailure = 'offline' | 'rateLimited' | 'failed';

/** Who may send (6.4-H): signed-in Google users. Guests and no session get the Sign in card. */
export type FeedbackAccess = 'restoring' | 'guest' | 'signedIn';
