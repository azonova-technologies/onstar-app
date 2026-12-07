import { StyleSheet, View } from 'react-native';
import Svg, { Defs, LinearGradient, Stop, Text as SvgText } from 'react-native-svg';

import { PosterCard, type PosterCardProps } from '@/components/ui/PosterCard';
import { FontFamily, Gradients, Spacing, Type } from '@/constants/theme';

type RankNumberProps = { rank: number; size: number };

/** A large rank numeral filled with the rank gradient. Drawn as SVG so the fill works on every platform. */
export function RankNumber({ rank, size: requested }: RankNumberProps) {
  const size = Math.max(1, requested);
  const width = size * (rank >= 10 ? 1.25 : 0.72);
  const stops = Gradients.rank;
  return (
    <Svg aria-hidden width={width} height={size} viewBox={`0 0 ${width} ${size}`}>
      <Defs>
        <LinearGradient id="rank" x1="0" y1="0" x2="0" y2="1">
          {stops.colors.map((color, i) => (
            <Stop key={color + i} offset={stops.locations[i]} stopColor={color} />
          ))}
        </LinearGradient>
      </Defs>
      <SvgText
        x={width / 2}
        y={size * 0.86}
        textAnchor="middle"
        fontFamily={FontFamily.displayExtraBold}
        fontSize={size}
        letterSpacing={Type.rank.letterSpacing * (size / Type.rank.fontSize)}
        fill="url(#rank)">
        {rank}
      </SvgText>
    </Svg>
  );
}

type RankCardProps = Omit<PosterCardProps, 'badge'> & { rank: number };

/** Poster with a large gradient rank number overlapping its lower-left corner. */
export function RankCard({ rank, width, ...poster }: RankCardProps) {
  const numberSize = Math.round(width * 1.05);
  const indent = Math.round(numberSize * 0.34);
  return (
    <View style={{ width: width + indent }} accessible={false}>
      <View style={[styles.number, { bottom: Spacing.six - 8 }]} pointerEvents="none">
        <RankNumber rank={rank} size={numberSize} />
      </View>
      <View style={{ marginLeft: indent }}>
        <PosterCard {...poster} width={width} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  number: { position: 'absolute', left: 0, zIndex: 1 },
});

