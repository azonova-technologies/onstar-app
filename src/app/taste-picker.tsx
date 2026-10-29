import { useLocalSearchParams } from 'expo-router';

import { TASTE_PICKER_EDIT, TASTE_PICKER_LANGUAGES } from '@/constants/routes';
import { TastePickerScreen } from '@/features/taste-picker/TastePickerScreen';

/**
 * `/taste-picker?mode=edit` is Profile's Language row (6.1-C); `&section=languages` is Settings'
 * Content languages row (6.2-H); anything else is first launch (1.5).
 */
export default function TastePickerRoute() {
  const { mode, section } = useLocalSearchParams<{ mode?: string; section?: string }>();
  const isEdit = mode === TASTE_PICKER_EDIT;
  return (
    <TastePickerScreen
      mode={isEdit ? 'edit' : 'onboarding'}
      section={isEdit && section === TASTE_PICKER_LANGUAGES ? 'languages' : 'all'}
    />
  );
}
