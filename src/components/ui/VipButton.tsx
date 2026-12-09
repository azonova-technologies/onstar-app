import { useRouter } from 'expo-router';
import { Crown } from 'lucide-react-native';
import { Pressable, StyleSheet } from 'react-native';

import { GradientBox } from '@/components/ui/gradient';
import { ROUTES } from '@/constants/routes';
import { Colors, Gradients, Layout } from '@/constants/theme';

/** VIP crown (replaces the coins icon). Opens the Subscription (coming soon) screen. */
export function VipButton() {
  const router = useRouter();
  return (
    <Pressable role="button" aria-label="VIP subscriptions" onPress={() => router.push(ROUTES.subscription)} style={({ pressed }) => [styles.hit, { opacity: pressed ? 0.8 : 1 }]}>
      <GradientBox gradient={Gradients.vip} direction="diagonal" style={styles.dot}>
        <Crown size={16} color={Colors.dark.onLight} aria-hidden />
      </GradientBox>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  hit: { width: Layout.minTouchTarget, height: Layout.minTouchTarget, alignItems: 'center', justifyContent: 'center' },
  dot: { width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
});
