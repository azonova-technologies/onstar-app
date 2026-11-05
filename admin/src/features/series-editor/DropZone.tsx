import { useRef, useState } from 'react';

type Props = {
  title: string;
  hint: string;
  buttonLabel: string;
  accept: string;
  disabled?: boolean;
  /** Receives exactly one file. */
  onFile: (file: File) => void;
};

/** One-file drop zone shared by the Add-episode area (also the empty state) and the poster upload. */
export function DropZone({ title, hint, buttonLabel, accept, disabled = false, onFile }: Props) {
  const input = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);

  return (
    <div
      onDragOver={(event) => {
        event.preventDefault();
        if (!disabled) setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(event) => {
        event.preventDefault();
        setOver(false);
        const file = event.dataTransfer.files[0];
        if (file && !disabled) onFile(file);
      }}
      className={`flex flex-col items-center gap-2 rounded-lg border-2 border-dashed border-black px-4 py-6 text-center ${
        over ? 'bg-neutral-100' : 'bg-white'
      }`}
    >
      <p className="font-bold">{title}</p>
      <p className="text-sm text-neutral-600">{hint}</p>
      <button
        type="button"
        disabled={disabled}
        onClick={() => input.current?.click()}
        className="rounded-lg border-2 border-black px-3 py-1 text-sm font-semibold enabled:hover:bg-neutral-100 disabled:opacity-40"
      >
        {buttonLabel}
      </button>
      <input
        ref={input}
        type="file"
        accept={accept}
        aria-label={buttonLabel}
        className="sr-only"
        tabIndex={-1}
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = '';
          if (file) onFile(file);
        }}
      />
    </div>
  );
}
