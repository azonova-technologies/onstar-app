import { useLocalSearchParams } from 'expo-router';

import { TASTE_PICKER_EDIT } from '@/constants/routes';
import { TastePickerScreen } from '@/features/taste-picker/TastePickerScreen';

/** `/taste-picker?mode=edit` is Profile's Language row (6.1-C); anything else is first launch (1.5). */
export default function TastePickerRoute() {
  const { mode } = useLocalSearchParams<{ mode?: string }>();
  return <TastePickerScreen mode={mode === TASTE_PICKER_EDIT ? 'edit' : 'onboarding'} />;
}
