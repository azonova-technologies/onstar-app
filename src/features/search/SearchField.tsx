import type { Ref } from 'react';
import { Platform, Pressable, StyleSheet, Text, TextInput, View, type TextInputProps } from 'react-native';

import { BackButton } from '@/components/BackButton';
import { CloseIcon } from '@/components/icons/CloseIcon';
import { SearchIcon } from '@/components/icons/SearchIcon';
import { SEARCH_COPY, SEARCH_LAYOUT } from '@/constants/search';
import { Colors, FontFamily, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { pressableOpacity } from '@/lib/pressable-opacity';
import type { PressableInteractionState } from '@/types/onboarding';

type SearchFieldProps = {
  value: string;
  onChangeText: (text: string) => void;
  /** Enter / the keyboard's Search key. */
  onSubmit: () => void;
  /** × inside the field. */
  onClear: () => void;
  /** 2.3 Cancel: leave Search. Left out on desktop, where the panel's × and Esc close it. */
  onCancel?: () => void;
  /** 2.4 back arrow: back to the idle screen. */
  onBack: () => void;
  inputRef?: Ref<TextInput>;
};

/**
 * Wireframe 2.3: field + Cancel. Once there is text it becomes the 2.4 bar: back arrow + field
 * with ×. The input keeps its place in the tree, so switching never drops focus (decision L).
 */
export function SearchField({ value, onChangeText, onSubmit, onClear, onCancel, onBack, inputRef }: SearchFieldProps) {
  const theme = useTheme();
  const hasText = value.length > 0;

  return (
    <View style={styles.row}>
      {hasText ? <BackButton label={SEARCH_COPY.back} onPress={onBack} /> : null}
      <View style={styles.field}>
        <SearchIcon color={Colors.dark.accentText} size={SEARCH_LAYOUT.iconSize} />
        <TextInput
          ref={inputRef}
          testID="search-input"
          role="searchbox"
          aria-label={SEARCH_COPY.fieldLabel}
          value={value}
          onChangeText={onChangeText}
          onSubmitEditing={onSubmit}
          placeholder={SEARCH_COPY.placeholder}
          placeholderTextColor={theme.textTertiary}
          autoFocus
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="search"
          enterKeyHint="search"
          selectionColor={Colors.dark.accentText}
          {...SUBMIT_PROPS}
          style={[styles.input, { color: theme.text }]}
        />
        {hasText ? (
          <Pressable
            role="button"
            aria-label={SEARCH_COPY.clearQuery}
            onPress={onClear}
            style={(state: PressableInteractionState) => [styles.clear, { opacity: pressableOpacity(state) }]}>
            <CloseIcon color={theme.text} size={SEARCH_LAYOUT.closeIconSize} />
          </Pressable>
        ) : null}
      </View>
      {hasText || !onCancel ? null : (
        <Pressable
          role="button"
          onPress={onCancel}
          style={(state: PressableInteractionState) => [styles.cancel, { opacity: pressableOpacity(state) }]}>
          <Text style={[styles.cancelLabel, { color: theme.text }]}>{SEARCH_COPY.cancel}</Text>
        </Pressable>
      )}
    </View>
  );
}

/**
 * WHY: phones close the keyboard on Search so the results are visible; on the web the field keeps
 * focus so a desktop user can refine. react-native-web only reads the older `blurOnSubmit`.
 */
const SUBMIT_PROPS: TextInputProps =
  Platform.OS === 'web' ? { blurOnSubmit: false } : { submitBehavior: 'blurAndSubmit' };

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  field: {
    flex: 1,
    minWidth: 0,
    height: SEARCH_LAYOUT.fieldHeight,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    paddingLeft: Spacing.three - Spacing.one,
    borderRadius: SEARCH_LAYOUT.fieldRadius,
    backgroundColor: Colors.dark.searchField,
  },
  input: {
    flex: 1,
    minWidth: 0,
    height: '100%',
    fontFamily: FontFamily.textRegular,
    fontSize: SEARCH_LAYOUT.fieldFontSize,
    paddingVertical: 0,
  },
  clear: {
    width: SEARCH_LAYOUT.minTouchTarget,
    height: SEARCH_LAYOUT.minTouchTarget,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancel: {
    minHeight: SEARCH_LAYOUT.minTouchTarget,
    paddingHorizontal: Spacing.one,
    justifyContent: 'center',
  },
  cancelLabel: {
    fontFamily: FontFamily.textSemiBold,
    fontSize: SEARCH_LAYOUT.bodyFontSize,
  },
});
