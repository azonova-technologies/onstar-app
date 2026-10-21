import { LEGAL_PAGES } from '@/constants/legal';
import { LegalScreen } from '@/features/legal/LegalScreen';

export default function PrivacyRoute() {
  return <LegalScreen page={LEGAL_PAGES.privacy} />;
}
