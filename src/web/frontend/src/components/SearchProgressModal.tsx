import { useEffect, useRef } from 'react';
import type { SearchProgress as Progress, FetchedPaper } from '../lib/search-queries';
import type { RetryProgress } from '../../../../shared/retry.ts';
import SearchProgress from './SearchProgress';
import SearchErrorNotice from './SearchErrorNotice';
import ModalCloseButton from './ModalCloseButton';

export default function SearchProgressModal({ progress, searchError, retryProgress, papers, onDismiss }: {
  progress: Progress;
  searchError: string | null;
  retryProgress: RetryProgress | null;
  papers: FetchedPaper[];
  onDismiss: () => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    dialog.showModal();
    dialog.focus();
    return () => dialog.close();
  }, []);

  return (
    <dialog ref={dialogRef} className={`search-progress-modal${searchError ? ' search-progress-modal--error' : ''}`} tabIndex={-1}
      aria-labelledby={searchError ? 'search-error-title' : 'search-progress-title'} aria-describedby={searchError ? undefined : 'search-progress-description'}
      onCancel={event => { event.preventDefault(); onDismiss(); }}>
      <ModalCloseButton label={searchError ? 'Close' : 'Stop fetching and close'} onDismiss={onDismiss} />
      {searchError ? <>
        <h2 id="search-error-title">Search failed</h2>
        <SearchErrorNotice />
      </> : <SearchProgress progress={progress} retryProgress={retryProgress} papers={papers} />}
    </dialog>
  );
}
