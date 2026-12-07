import { AlertTriangle, Inbox, WifiOff } from 'lucide-react-native';
import { StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/ui/Button';
import { Colors, Spacing, Type } from '@/constants/theme';

type StateProps = { title: string; body?: string; actionLabel?: string; onAction?: () => void };

function StateView({ icon, title, body, actionLabel, onAction, alert }: StateProps & { icon: React.ReactNode; alert?: boolean }) {
  return (
    <View role={alert ? 'alert' : undefined} style={styles.box}>
      {icon}
      <Text role="heading" aria-level={2} style={[Type.title2, styles.title]}>
        {title}
      </Text>
      {body ? <Text style={[Type.body, styles.body]}>{body}</Text> : null}
      {actionLabel && onAction ? <Button variant="secondary" label={actionLabel} onPress={onAction} /> : null}
    </View>
  );
}

/** Nothing to show yet (empty list, no results). */
export function EmptyState(props: StateProps) {
  return <StateView {...props} icon={<Inbox size={36} color={Colors.dark.textTertiary} aria-hidden />} />;
}

/** A request failed. Always offers a retry. */
export function ErrorState(props: StateProps) {
  return <StateView {...props} alert icon={<AlertTriangle size={36} color={Colors.dark.danger} aria-hidden />} />;
}

/** No connection. */
export function OfflineState(props: StateProps) {
  return <StateView {...props} alert icon={<WifiOff size={36} color={Colors.dark.warning} aria-hidden />} />;
}

const styles = StyleSheet.create({
  box: { alignItems: 'center', gap: Spacing.three, padding: Spacing.five },
  title: { color: Colors.dark.text, textAlign: 'center' },
  body: { color: Colors.dark.textSecondary, textAlign: 'center', maxWidth: 360 },
});
