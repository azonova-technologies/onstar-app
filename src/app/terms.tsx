import { LEGAL_PAGES } from '@/constants/legal';
import { LegalScreen } from '@/features/legal/LegalScreen';

export default function TermsRoute() {
  return <LegalScreen page={LEGAL_PAGES.terms} />;
}
