import React, { useEffect, useRef, useState } from 'react';
import { Bold, Check, Heading2, Italic, Link2, List, ListOrdered, Quote, X } from 'lucide-react';

interface RichTextEditorProps {
  value: string;
  onChange: (html: string) => void;
  placeholder?: string;
}

export const RichTextEditor: React.FC<RichTextEditorProps> = ({
  value,
  onChange,
  placeholder = 'Write editorial description...',
}) => {
  const editorRef = useRef<HTMLDivElement | null>(null);
  const lastExternalValue = useRef<string>(value);
  const savedRangeRef = useRef<Range | null>(null);
  const [linkBarOpen, setLinkBarOpen] = useState(false);
  const [linkUrl, setLinkUrl] = useState('https://');
  const [linkError, setLinkError] = useState('');

  useEffect(() => {
    if (editorRef.current && value !== lastExternalValue.current) {
      editorRef.current.innerHTML = value || '';
      lastExternalValue.current = value;
    }
  }, [value]);

  useEffect(() => {
    if (editorRef.current && !editorRef.current.innerHTML && value) {
      editorRef.current.innerHTML = value;
    }
  }, []);

  const exec = (cmd: string, arg?: string) => {
    editorRef.current?.focus();
    document.execCommand(cmd, false, arg);
    if (editorRef.current) {
      const html = editorRef.current.innerHTML;
      lastExternalValue.current = html;
      onChange(html);
    }
  };

  const openLinkPrompt = () => {
    const sel = window.getSelection();
    if (sel && sel.rangeCount > 0 && editorRef.current?.contains(sel.anchorNode)) {
      savedRangeRef.current = sel.getRangeAt(0).cloneRange();
    } else {
      savedRangeRef.current = null;
    }
    setLinkError('');
    setLinkUrl('https://');
    setLinkBarOpen((v) => !v);
  };

  const applyLink = () => {
    const trimmed = linkUrl.trim();
    if (!trimmed || (!trimmed.startsWith('https://') && !trimmed.startsWith('http://') && !trimmed.startsWith('/'))) {
      setLinkError('Use https://, http://, or /path');
      return;
    }
    editorRef.current?.focus();
    const sel = window.getSelection();
    if (savedRangeRef.current && sel) {
      sel.removeAllRanges();
      sel.addRange(savedRangeRef.current);
    }
    exec('createLink', trimmed);
    setLinkBarOpen(false);
    setLinkError('');
    savedRangeRef.current = null;
  };

  return (
    <div className="overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--bg)]">
      <div className="flex flex-wrap items-center gap-1 border-b border-[var(--border)] bg-[var(--surface)]/60 p-1.5">
        <button
          type="button"
          onClick={() => exec('bold')}
          className="rounded p-1.5 text-xs text-[var(--fg)] hover:bg-[var(--border)]/60"
          title="Bold"
        >
          <Bold className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={() => exec('italic')}
          className="rounded p-1.5 text-xs text-[var(--fg)] hover:bg-[var(--border)]/60"
          title="Italic"
        >
          <Italic className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={() => exec('formatBlock', 'h2')}
          className="rounded p-1.5 text-xs text-[var(--fg)] hover:bg-[var(--border)]/60"
          title="Subheading"
        >
          <Heading2 className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={() => exec('insertUnorderedList')}
          className="rounded p-1.5 text-xs text-[var(--fg)] hover:bg-[var(--border)]/60"
          title="Bullet List"
        >
          <List className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={() => exec('insertOrderedList')}
          className="rounded p-1.5 text-xs text-[var(--fg)] hover:bg-[var(--border)]/60"
          title="Numbered List"
        >
          <ListOrdered className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={() => exec('formatBlock', 'blockquote')}
          className="rounded p-1.5 text-xs text-[var(--fg)] hover:bg-[var(--border)]/60"
          title="Quote"
        >
          <Quote className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={openLinkPrompt}
          className={`rounded p-1.5 text-xs hover:bg-[var(--border)]/60 ${
            linkBarOpen ? 'bg-[var(--fg)] text-[var(--bg)]' : 'text-[var(--fg)]'
          }`}
          title="Insert Link"
        >
          <Link2 className="h-3.5 w-3.5" />
        </button>
      </div>
      {linkBarOpen && (
        <div className="flex flex-wrap items-center gap-2 border-b border-[var(--border)] bg-[var(--surface)]/40 px-2.5 py-2">
          <input
            type="text"
            value={linkUrl}
            onChange={(e) => {
              setLinkUrl(e.target.value);
              if (linkError) setLinkError('');
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                applyLink();
              } else if (e.key === 'Escape') {
                setLinkBarOpen(false);
              }
            }}
            placeholder="https://example.com or /work"
            className="min-w-[200px] flex-1 rounded-lg border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1 text-xs text-[var(--fg)] outline-none focus:border-[var(--fg)]"
          />
          <button
            type="button"
            onClick={applyLink}
            className="inline-flex items-center gap-1 rounded-full bg-[var(--accent)] px-3 py-1 text-[11px] font-semibold text-white"
          >
            <Check className="h-3 w-3" /> Apply
          </button>
          <button
            type="button"
            onClick={() => setLinkBarOpen(false)}
            className="inline-flex items-center gap-1 rounded-full border border-[var(--border)] px-2.5 py-1 text-[11px] text-[var(--muted)]"
          >
            <X className="h-3 w-3" /> Cancel
          </button>
          {linkError && <span className="text-[11px] text-red-600">{linkError}</span>}
        </div>
      )}
      <div
        ref={editorRef}
        contentEditable
        suppressContentEditableWarning
        data-placeholder={placeholder}
        onInput={() => {
          if (editorRef.current) {
            const html = editorRef.current.innerHTML;
            lastExternalValue.current = html;
            onChange(html);
          }
        }}
        className="editorial-prose min-h-[160px] px-3.5 py-3 text-sm text-[var(--fg)] outline-none"
      />
    </div>
  );
};
