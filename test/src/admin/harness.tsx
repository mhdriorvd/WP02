// Harness tes layar admin: draft sungguhan (useDraft) di dalam EditorContext, tanpa Shell dan tanpa server.
import { render } from '@testing-library/react';
import type { ReactNode } from 'react';
import type { PortfolioContent } from '../../../shared';
import { useDraft } from '../../../src/admin/draft';
import { EditorContext, type EditorValue } from '../../../src/admin/EditorContext';

export const TEST_CONFIG = { imageBaseUrl: '', templateVersion: 'tes', supportContact: '' };

export function renderEditor(content: PortfolioContent, ui: ReactNode) {
  const latest: { draft: PortfolioContent } = { draft: content };
  function Harness() {
    const { state, set, update } = useDraft({ content, etag: '"v1"' });
    latest.draft = state.draft;
    const value: EditorValue = {
      draft: state.draft,
      set,
      update,
      errorFor: () => null,
      go: () => undefined,
      config: TEST_CONFIG,
    };
    return <EditorContext.Provider value={value}>{ui}</EditorContext.Provider>;
  }
  const result = render(<Harness />);
  return { ...result, draft: () => latest.draft };
}
