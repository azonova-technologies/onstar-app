import { useEffect } from 'react';
import { AccessibilityInfo, ActivityIndicator, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useRouter } from 'expo-router';

import { BackButton } from '@/components/BackButton';
import { PanelBackLink } from '@/components/PanelBackLink';
import { PagePanel } from '@/components/PagePanel';
import { HOME_LAYOUT } from '@/constants/home';
import { ROUTES } from '@/constants/routes';
import { GENRES, LANGUAGES, TASTE_PICKER_COPY, TASTE_PICKER_LAYOUT } from '@/constants/taste-picker';
import { Fonts, Spacing } from '@/constants/theme';
import { GenreIcon } from '@/components/ui/genre-icons';
import { OnboardingButton } from '@/features/onboarding/OnboardingButton';
import { TasteChipGroup } from '@/features/taste-picker/TasteChipGroup';
import { TasteTileGrid } from '@/features/taste-picker/TasteTileGrid';
import { useTastePicker } from '@/features/taste-picker/use-taste-picker';
import { useInPanel, useLayoutMetrics } from '@/hooks/use-layout-metrics';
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
  const router = useRouter();
  if (mode !== 'edit') return <TastePicker />;
  // Desktop: Profile's Language row (and Settings' Content languages) open in a panel like Profile's.
  return (
    <PagePanel title={TASTE_PICKER_COPY.panelTitle} onClose={() => router.navigate(ROUTES.home)}>
      <EditTastePicker section={section} />
    </PagePanel>
  );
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
  const inPanel = useInPanel();
  const { contentWidth } = useLayoutMetrics();

  // iOS has no live regions, so VoiceOver needs an explicit announcement.
  useEffect(() => {
    if (errorMessage && Platform.OS === 'ios') AccessibilityInfo.announceForAccessibility(errorMessage);
  }, [errorMessage]);

  const title = languagesOnly ? TASTE_PICKER_COPY.languagesTitle : TASTE_PICKER_COPY.title;
  const subtitle = languagesOnly ? TASTE_PICKER_COPY.languagesSubtitle : TASTE_PICKER_COPY.subtitle;
  // Desktop panel: the profile pages' 720 px column; the Categories-style tiles share it across.
  const panelWidth =
    contentWidth === null ? TASTE_PICKER_LAYOUT.panelMaxWidth : Math.min(contentWidth, TASTE_PICKER_LAYOUT.panelMaxWidth);
  const tileGridWidth = panelWidth;

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: theme.background }]}>
      <View style={[styles.column, inPanel ? styles.panelColumn : null]}>
        <View style={[styles.header, isEdit ? styles.editHeader : null, inPanel ? styles.panelHeader : null]}>
          {inPanel ? (
            <View style={styles.panelHeaderBlock}>
              <PanelBackLink label={languagesOnly ? TASTE_PICKER_COPY.backToSettings : TASTE_PICKER_COPY.backToProfile} onPress={picker.skip} />
              <Text role="heading" aria-level={1} style={[styles.title, { color: theme.text }]}>
                {title}
              </Text>
              <Text style={[styles.subtitle, { color: theme.textSecondary }]}>{subtitle}</Text>
            </View>
          ) : isEdit ? (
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
        <ScrollView style={styles.scroll} contentContainerStyle={[styles.body, inPanel ? styles.panelBody : null]}>
          {inPanel ? null : (
            <View style={styles.intro}>
              <Text role="heading" aria-level={1} style={[styles.title, { color: theme.text }]}>
                {title}
              </Text>
              <Text style={[styles.subtitle, { color: theme.textSecondary }]}>{subtitle}</Text>
            </View>
          )}

          {languagesOnly ? null : inPanel ? (
            <TasteTileGrid
              label={TASTE_PICKER_COPY.genresGroupLabel}
              options={GENRES}
              selected={picker.selectedGenres}
              onToggle={picker.toggleGenre}
              disabled={picker.isLocked}
              width={tileGridWidth}
              columns={TASTE_PICKER_LAYOUT.panelTileColumns}
              renderIcon={(id, color) => <GenreIcon id={id} size={22} color={color} />}
            />
          ) : (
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
            {inPanel ? (
              <TasteTileGrid
                label={TASTE_PICKER_COPY.languagesLabel}
                options={LANGUAGES}
                selected={picker.selectedLanguages}
                onToggle={picker.toggleLanguage}
                disabled={picker.isLocked}
                width={tileGridWidth}
                columns={TASTE_PICKER_LAYOUT.panelTileColumns}
              />
            ) : (
              <TasteChipGroup
                label={TASTE_PICKER_COPY.languagesLabel}
                options={LANGUAGES}
                selected={picker.selectedLanguages}
                onToggle={picker.toggleLanguage}
                disabled={picker.isLocked}
              />
            )}
          </View>
        </ScrollView>

        <View style={[styles.footer, inPanel ? styles.panelFooter : null]}>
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
  // Desktop panel: the window's content column with the shared gutter, so the 720 px block inside
  // starts at the same left edge as Profile's / Feedback's / Settings' (as 6.1-H).
  panelColumn: {
    maxWidth: HOME_LAYOUT.maxContentWidth,
    paddingHorizontal: HOME_LAYOUT.wideGutter,
  },
  panelHeader: {
    width: '100%',
    maxWidth: TASTE_PICKER_LAYOUT.panelMaxWidth,
    paddingHorizontal: 0,
    paddingTop: Spacing.four,
  },
  panelHeaderBlock: {
    gap: Spacing.three,
  },
  panelBody: {
    width: '100%',
    maxWidth: TASTE_PICKER_LAYOUT.panelMaxWidth,
    paddingHorizontal: 0,
  },
  panelFooter: {
    width: '100%',
    maxWidth: TASTE_PICKER_LAYOUT.panelMaxWidth,
    paddingHorizontal: 0,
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
