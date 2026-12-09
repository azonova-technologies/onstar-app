import type { Ref } from 'react';

import { ClockIcon } from '@/components/icons/ClockIcon';
import { HISTORY_COPY, HISTORY_LAYOUT } from '@/constants/history';
import { Colors } from '@/constants/theme';
import { ListEmptyState } from '@/features/my-list/ListEmptyState';

type HistoryEmptyProps = {
  onGoHome: () => void;
  /** Focus target after Clear or removing the last row. */
  headingRef: Ref<unknown>;
};

/** Nothing watched (or all removed): 5.2-H, the same empty state as Saved and Liked. */
export function HistoryEmpty({ onGoHome, headingRef }: HistoryEmptyProps) {
  return (
    <ListEmptyState
      testID="history-empty"
      icon={<ClockIcon color={Colors.dark.accentText} size={HISTORY_LAYOUT.emptyIconSize} />}
      title={HISTORY_COPY.emptyTitle}
      body={HISTORY_COPY.emptyBody}
      actionLabel={HISTORY_COPY.goHome}
      onAction={onGoHome}
      headingRef={headingRef}
    />
  );
}
