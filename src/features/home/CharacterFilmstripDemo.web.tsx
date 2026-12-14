import { StyleSheet, View } from 'react-native';

import { CharacterCarousel } from '@/shaders/character-carousel/CharacterCarousel';

/**
 * Exact ThreeUI CharacterCarousel (filmstrip variant) for verification / design lab.
 * Home product hero uses series-driven TheaterStageHero over the theater backdrop.
 */
export function CharacterFilmstripDemo() {
  return (
    <View style={styles.frame} testID="character-filmstrip-demo">
      <CharacterCarousel variant="filmstrip" speed={1} scale={1} opacity={1} hue={0} saturation={1} brightness={1} style={styles.carousel} />
    </View>
  );
}

const styles = StyleSheet.create({
  frame: { width: '100%', height: 520, borderRadius: 24, overflow: 'hidden' },
  carousel: { width: '100%', height: '100%' },
});
