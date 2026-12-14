import { HeroBanner, type HeroSlide } from '@/components/ui/HeroBanner';

export type TheaterStageHeroProps = {
  slides: readonly HeroSlide[];
  width: number;
  height: number;
  topInset: number;
  still?: boolean;
  /** Desktop web only — ignored on native (HeroBanner handles phone). */
  wide?: boolean;
};

/** Native / phone fallback. Web wide uses `TheaterStageHero.web.tsx`. */
export function TheaterStageHero({ slides, width, height, topInset, still, wide }: TheaterStageHeroProps) {
  return <HeroBanner slides={slides} width={width} height={height} wide={wide} topInset={topInset} still={still} />;
}
