import type { Ref } from 'react';

import { SaveIcon } from '@/components/icons/SaveIcon';
import { MY_LIST_COPY, MY_LIST_LAYOUT } from '@/constants/my-list';
import { Colors } from '@/constants/theme';
import { ListEmptyState } from '@/features/my-list/ListEmptyState';

type MyListEmptyProps = {
  onGoHome: () => void;
  /** Focus target when the last series is removed. */
  headingRef: Ref<unknown>;
};

/** Wireframe 5.1: "empty state links to Home" (5.1-I). */
export function MyListEmpty({ onGoHome, headingRef }: MyListEmptyProps) {
  return (
    <ListEmptyState
      testID="my-list-empty"
      icon={<SaveIcon saved={false} color={Colors.dark.accentText} size={MY_LIST_LAYOUT.emptyIconSize} />}
      title={MY_LIST_COPY.emptyTitle}
      body={MY_LIST_COPY.emptyBody}
      actionLabel={MY_LIST_COPY.goHome}
      onAction={onGoHome}
      headingRef={headingRef}
    />
  );
}
