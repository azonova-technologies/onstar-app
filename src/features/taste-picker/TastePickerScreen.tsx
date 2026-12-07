import { useEffect } from 'react';
import { AccessibilityInfo, ActivityIndicator, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BackButton } from '@/components/BackButton';
import { GENRES, LANGUAGES, TASTE_PICKER_COPY, TASTE_PICKER_LAYOUT } from '@/constants/taste-picker';
import { Fonts, Spacing } from '@/constants/theme';
import { GenreIcon } from '@/components/ui/genre-icons';
import { OnboardingButton } from '@/features/onboarding/OnboardingButton';
import { TasteChipGroup } from '@/features/taste-picker/TasteChipGroup';
import { useTastePicker } from '@/features/taste-picker/use-taste-picker';
import { useProfilePreferences } from '@/hooks/use-profile-preferences';
import { useTheme } from '@/hooks/use-theme';
import type { TastePickerMode, TastePickerSection, TastePreferences } from '@/types/taste-picker';

type TastePickerScreenProps = {
  /** `edit` (6.1-C): from Profile's Language row; starts from the saved picks, Back + Save, returns to Profile. */
  mode?: TastePickerMode;
  /** Edit mode only: `languages` (6.2-H) hides the genres and returns to Settings. */
  section?: TastePickerSection;
};

/** Wireframe 1.5 — pick 3+ genres (and languages); saved to the profile, then Home. */
export function TastePickerScreen({ mode = 'onboarding', section = 'all' }: TastePickerScreenProps) {
  return mode === 'edit' ? <EditTastePicker section={section} /> : <TastePicker />;
}

/** Waits for the saved picks so the chips start from them (an error starts from the defaults). */
function EditTastePicker({ section }: { section: TastePickerSection }) {
  const theme = useTheme();
  const saved = useProfilePreferences();
  if (saved.isLoading) {
    return (
      <SafeAreaView style={[styles.safeArea, styles.centered, { backgroundColor: theme.background }]}>
        <ActivityIndicator aria-label={TASTE_PICKER_COPY.loadingSaved} color={theme.text} />
      </SafeAreaView>
    );
  }
  return <TastePicker mode="edit" section={section} initial={saved.data} />;
}

type TastePickerProps = { mode?: TastePickerMode; section?: TastePickerSection; initial?: TastePreferences };

function TastePicker({ mode, section, initial }: TastePickerProps) {
  const theme = useTheme();
  const picker = useTastePicker({ mode, section, initial });
  const { errorMessage, isEdit, languagesOnly } = picker;

  // iOS has no live regions, so VoiceOver needs an explicit announcement.
  useEffect(() => {
    if (errorMessage && Platform.OS === 'ios') AccessibilityInfo.announceForAccessibility(errorMessage);
  }, [errorMessage]);

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: theme.background }]}>
      <View style={styles.column}>
        <View style={[styles.header, isEdit ? styles.editHeader : null]}>
          {isEdit ? (
            <BackButton label={TASTE_PICKER_COPY.back} onPress={picker.skip} />
          ) : (
            <OnboardingButton
              label={TASTE_PICKER_COPY.skip}
              variant="text"
              onPress={picker.skip}
              disabled={picker.isSaving}
            />
          )}
        </View>

        {/* Scrolls on short phones / large text; Continue stays pinned below. */}
        <ScrollView style={styles.scroll} contentContainerStyle={styles.body}>
          <View style={styles.intro}>
            <Text role="heading" aria-level={1} style={[styles.title, { color: theme.text }]}>
              {languagesOnly ? TASTE_PICKER_COPY.languagesTitle : TASTE_PICKER_COPY.title}
            </Text>
            <Text style={[styles.subtitle, { color: theme.textSecondary }]}>
              {languagesOnly ? TASTE_PICKER_COPY.languagesSubtitle : TASTE_PICKER_COPY.subtitle}
            </Text>
          </View>

          {languagesOnly ? null : (
            <TasteChipGroup
              label={TASTE_PICKER_COPY.genresGroupLabel}
              options={GENRES}
              selected={picker.selectedGenres}
              onToggle={picker.toggleGenre}
              disabled={picker.isLocked}
              renderIcon={(id, color) => <GenreIcon id={id} size={18} color={color} />}
            />
          )}

          <View style={styles.section}>
            {languagesOnly ? null : (
              <Text role="heading" aria-level={2} style={[styles.sectionLabel, { color: theme.text }]}>
                {TASTE_PICKER_COPY.languagesLabel}
              </Text>
            )}
            <TasteChipGroup
              label={TASTE_PICKER_COPY.languagesLabel}
              options={LANGUAGES}
              selected={picker.selectedLanguages}
              onToggle={picker.toggleLanguage}
              disabled={picker.isLocked}
            />
          </View>
        </ScrollView>

        <View style={styles.footer}>
          <OnboardingButton
            label={
              picker.isSaving ? TASTE_PICKER_COPY.saving : isEdit ? TASTE_PICKER_COPY.save : TASTE_PICKER_COPY.continue
            }
            variant="primary"
            onPress={picker.submit}
            disabled={!picker.canContinue}
            busy={picker.isSaving}
          />
          {/* Always mounted so web/Android register the live region before a message appears. */}
          <View aria-live="polite">
            {errorMessage ? <Text style={[styles.error, { color: theme.text }]}>{errorMessage}</Text> : null}
          </View>
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    alignItems: 'center',
  },
  column: {
    flex: 1,
    width: '100%',
    maxWidth: TASTE_PICKER_LAYOUT.maxContentWidth,
  },
  centered: {
    justifyContent: 'center',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    paddingHorizontal: Spacing.two,
  },
  editHeader: {
    justifyContent: 'flex-start',
  },
  scroll: {
    flex: 1,
  },
  body: {
    paddingHorizontal: Spacing.four,
    paddingTop: Spacing.two,
    paddingBottom: Spacing.four,
    gap: Spacing.four,
  },
  intro: {
    gap: Spacing.three,
  },
  title: {
    fontFamily: Fonts.sans,
    fontSize: TASTE_PICKER_LAYOUT.titleFontSize,
    fontWeight: '800',
  },
  subtitle: {
    fontFamily: Fonts.sans,
    fontSize: TASTE_PICKER_LAYOUT.subtitleFontSize,
  },
  section: {
    gap: Spacing.three,
  },
  sectionLabel: {
    fontFamily: Fonts.sans,
    fontSize: TASTE_PICKER_LAYOUT.sectionLabelFontSize,
    fontWeight: '700',
  },
  footer: {
    paddingHorizontal: Spacing.four,
    paddingBottom: Spacing.three,
    gap: Spacing.two,
  },
  error: {
    fontFamily: Fonts.sans,
    fontSize: TASTE_PICKER_LAYOUT.errorFontSize,
  },
});
