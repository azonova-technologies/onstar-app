import type { ReactNode, Ref } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Colors, Radius, Spacing, Type } from '@/constants/theme';
import { OnboardingButton } from '@/features/onboarding/OnboardingButton';

type ListEmptyStateProps = {
  testID: string;
  icon: ReactNode;
  title: string;
  body: string;
  actionLabel?: string;
  onAction?: () => void;
  /** Focus target after the last item is removed. */
  headingRef?: Ref<unknown>;
};

/** The one empty state for Saved, Liked and History: icon in an accent circle, a line, a button to Home. */
export function ListEmptyState({ testID, icon, title, body, actionLabel, onAction, headingRef }: ListEmptyStateProps) {
  return (
    <View testID={testID} style={styles.empty}>
      <View aria-hidden style={styles.circle}>
        {icon}
      </View>
      <Text ref={headingRef as Ref<Text>} role="heading" aria-level={2} tabIndex={-1} style={[Type.title2, styles.title]}>
        {title}
      </Text>
      <Text style={[Type.body, styles.body]}>{body}</Text>
      {actionLabel && onAction ? (
        <View style={styles.button}>
          <OnboardingButton label={actionLabel} variant="primary" onPress={onAction} />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  empty: { alignItems: 'center', gap: Spacing.two, paddingVertical: Spacing.six, paddingHorizontal: Spacing.four },
  circle: { width: 96, height: 96, borderRadius: Radius.pill, backgroundColor: Colors.dark.accentSoft, borderWidth: 1, borderColor: Colors.dark.border, alignItems: 'center', justifyContent: 'center', marginBottom: Spacing.two },
  title: { color: Colors.dark.text, textAlign: 'center' },
  body: { color: Colors.dark.textSecondary, textAlign: 'center' },
  button: { marginTop: Spacing.three, alignSelf: 'stretch', maxWidth: 320, width: '100%', marginHorizontal: 'auto' },
});
