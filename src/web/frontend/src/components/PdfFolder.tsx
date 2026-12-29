import './PdfFolder.css';

const MAX_VISIBLE_FILES = 5;

export default function PdfFolder({ downloaded }: { downloaded: number }) {
  // Keep the newest sheets visible and their keys stable as the stack shifts.
  const visible = Math.min(downloaded, MAX_VISIBLE_FILES);

  return (
    <div className="pdf-folder" aria-hidden="true">
      {Array.from({ length: visible }, (_, index) => {
        const offset = index - (visible - 1) / 2;
        return (
          <div className="pdf-folder__file" key={downloaded - visible + index}
            style={{ transform: `translateX(${offset * 31}px) rotate(${offset * 5}deg)` }}>
            <span>PDF</span>
          </div>
        );
      })}
      <div className="pdf-folder__front">{downloaded.toLocaleString()} {downloaded === 1 ? 'PDF' : 'PDFs'}</div>
    </div>
  );
}
