/** Video quality choices (6.2-D). Stored as these ids in `profiles.video_quality`. */
export type VideoQuality = 'auto' | '1080p' | '720p' | '480p';

/** Every Settings value that is saved (6.2-A): on the profile when signed in, on the device always. */
export type AppSettings = {
  autoplayNext: boolean;
  videoQuality: VideoQuality;
  dataSaver: boolean;
  notifyNewEpisodes: boolean;
  notifyRewards: boolean;
};

export type SettingKey = keyof AppSettings;

/** The four on / off rows. */
export type ToggleSettingKey = {
  [Key in SettingKey]: AppSettings[Key] extends boolean ? Key : never;
}[SettingKey];

/** What the connection is, as far as Data saver cares (6.2-E). Web always reads `unknown`. */
export type NetworkKind = 'cellular' | 'wifi' | 'other' | 'unknown';

/** The quality that playback uses after Data saver's cap. */
export type EffectiveQuality = {
  quality: VideoQuality;
  /** True when Data saver lowered the choice (mobile data only). */
  capped: boolean;
};

/** The controls that open another screen or dialog; focus returns to them (6.1-M). */
export type SettingsFocusTarget =
  | 'videoQuality'
  | 'contentLanguages'
  | 'legal'
  | 'logOut'
  | 'signIn'
  | 'deleteAccount';

export type SettingsSaveResult = { userId: string };
