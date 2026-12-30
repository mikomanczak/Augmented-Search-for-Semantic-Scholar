import './SearchProgressModal.css';

export default function ModalCloseButton({ label, onDismiss }: { label: string; onDismiss: () => void }) {
  return (
    <button className="search-progress-modal__close" type="button" onClick={onDismiss}
      aria-label={label} title={label}>
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
        <path d="m6 6 12 12M18 6 6 18" />
      </svg>
    </button>
  );
}
