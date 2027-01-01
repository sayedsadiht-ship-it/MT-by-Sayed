import { useEffect, useState } from 'react';
import { ArrowLeft, Plus, Trash2, X } from 'lucide-react';

export interface NoteItem {
  id: string;
  title: string;
  body: string;
  updatedAt: string;
  updatedMs: number;
}

interface NotesModalProps {
  open: boolean;
  darkMode: boolean;
  notes: NoteItem[];
  onClose: () => void;
  onSaveNote: (note: { id: string | null; title: string; body: string }) => string;
  onDeleteNote: (id: string) => void;
}

type NotesPane = 'list' | 'view' | 'form';

export function NotesModal({
  open,
  darkMode,
  notes,
  onClose,
  onSaveNote,
  onDeleteNote,
}: NotesModalProps) {
  const [pane, setPane] = useState<NotesPane>('list');
  const [viewingId, setViewingId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [returnTo, setReturnTo] = useState<'list' | 'view'>('list');
  const [titleInput, setTitleInput] = useState('');
  const [bodyInput, setBodyInput] = useState('');
  const [error, setError] = useState('');
  const [deletingNote, setDeletingNote] = useState<NoteItem | null>(null);

  useEffect(() => {
    if (open) {
      setPane('list');
      setViewingId(null);
      setEditingId(null);
      setError('');
      setDeletingNote(null);
    }
  }, [open]);

  if (!open) return null;

  const surfaceCls = darkMode
    ? 'border-[#23352e] bg-[#131f1b] text-[#edf5f1] shadow-[0_20px_48px_-12px_rgba(0,0,0,0.65)]'
    : 'border-[#d7e6e0] bg-white text-[#13251f] shadow-[0_20px_48px_-12px_rgba(15,76,58,0.22)]';
  const subBoxCls = darkMode
    ? 'border-[#24362f] bg-[#0e1915]'
    : 'border-[#d7e6e0] bg-[#f4f9f7]';
  const textCls = darkMode ? 'text-[#edf5f1]' : 'text-[#13251f]';
  const mutedCls = darkMode ? 'text-[#92aea3]' : 'text-[#556d63]';
  const dividerCls = darkMode ? 'border-[#22322c]' : 'border-[#e1ece7]';
  const inputCls = darkMode
    ? 'border-[#293d35] bg-[#0e1714] text-[#edf5f1] placeholder:text-[#637e73]'
    : 'border-[#c8dbd3] bg-white text-[#13251f] placeholder:text-[#7a8f85]';
  const iconBtnCls = darkMode
    ? 'border-[#293d35] bg-[#162620] text-[#d8efe5] hover:bg-[#1f342c]'
    : 'border-[#d2e3dc] bg-white text-[#135142] hover:bg-[#e9f4f0]';
  const outlineBtnCls = darkMode
    ? 'border-[#293d35] bg-[#162620] text-[#d8efe5] hover:bg-[#1f342c]'
    : 'border-[#c6dad2] bg-white text-[#135142] hover:bg-[#eaf4f0]';
  const delBtnCls = darkMode
    ? 'border-[#4a2b2e] bg-[#2a191b] text-[#f87171] hover:bg-[#382124]'
    : 'border-[#e8c6c8] bg-white text-[#c53b42] hover:bg-[#fdf2f2]';

  const viewingNote = viewingId ? notes.find((n) => n.id === viewingId) || null : null;

  function openNew() {
    setReturnTo('list');
    setEditingId(null);
    setTitleInput('');
    setBodyInput('');
    setError('');
    setPane('form');
  }

  function openView(id: string) {
    setViewingId(id);
    setEditingId(null);
    setPane('view');
  }

  function openEdit(note: NoteItem, backTarget: 'list' | 'view') {
    setReturnTo(backTarget);
    setEditingId(note.id);
    setTitleInput(note.title === 'Untitled Note' ? '' : note.title);
    setBodyInput(note.body);
    setError('');
    setPane('form');
  }

  function handleSave() {
    if (!titleInput.trim() && !bodyInput.trim()) {
      setError('Write a title or note before saving.');
      return;
    }
    const savedId = onSaveNote({ id: editingId, title: titleInput, body: bodyInput });
    setError('');
    if (editingId) {
      setViewingId(savedId);
      setEditingId(null);
      setPane('view');
    } else {
      setEditingId(null);
      setPane('list');
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Notes"
      className="absolute inset-0 z-30 flex items-center justify-center p-3"
    >
      <button
        type="button"
        aria-label="Close notes"
        onClick={onClose}
        className={`mt-backdrop-in absolute inset-0 ${
          darkMode ? 'bg-black/65 backdrop-blur-[2px]' : 'bg-[#0e1f19]/45 backdrop-blur-[2px]'
        }`}
      />

      <div className={`mt-modal-in relative z-10 max-h-[86%] w-full overflow-y-auto rounded-[18px] border p-4 ${surfaceCls}`}>
        {pane === 'list' && (
          <>
            <div className="mb-3 flex items-center justify-between gap-2">
              <h3 className={`text-[17px] font-bold ${textCls}`}>Notes</h3>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={openNew}
                  className="inline-flex h-8 items-center gap-1 rounded-[9px] bg-gradient-to-r from-[#0d9488] to-[#0284c7] px-2.5 text-[12px] font-bold text-white transition-transform active:scale-95"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>New</span>
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close notes"
                  className={`flex h-8 w-8 items-center justify-center rounded-[9px] border ${iconBtnCls}`}
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {notes.length === 0 ? (
              <div className={`py-8 text-center text-[13px] ${mutedCls}`}>
                No notes yet. Tap <span className={`font-bold ${textCls}`}>+ New</span> to save your first note.
              </div>
            ) : (
              <div className="max-h-[410px] space-y-2 overflow-y-auto pr-0.5">
                {notes.map((n) => (
                  <article key={n.id} className={`rounded-[12px] border p-3 ${subBoxCls}`}>
                    <button
                      type="button"
                      onClick={() => openView(n.id)}
                      className="block w-full text-left"
                    >
                      <div className={`break-words text-[13.5px] font-bold leading-snug ${textCls}`}>
                        {n.title || 'Untitled Note'}
                      </div>
                      <p className={`mt-1 line-clamp-2 whitespace-pre-wrap break-words text-[12px] leading-relaxed ${mutedCls}`}>
                        {n.body.trim() || 'No content'}
                      </p>
                    </button>
                    <div className={`mt-2 flex items-center justify-between gap-2 border-t pt-2 ${dividerCls}`}>
                      <span className={`truncate text-[10.5px] ${mutedCls}`}>
                        {n.updatedAt || 'Saved on this device'}
                      </span>
                      <div className="flex shrink-0 items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openView(n.id)}
                          className={`h-6 rounded-[7px] border px-2 text-[10.5px] font-semibold ${outlineBtnCls}`}
                        >
                          View
                        </button>
                        <button
                          type="button"
                          onClick={() => openEdit(n, 'list')}
                          className={`h-6 rounded-[7px] border px-2 text-[10.5px] font-semibold ${outlineBtnCls}`}
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeletingNote(n)}
                          className={`h-6 rounded-[7px] border px-2 text-[10.5px] font-semibold ${delBtnCls}`}
                        >
                          Del
                        </button>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </>
        )}

        {pane === 'view' && viewingNote && (
          <>
            <div className="mb-2 flex items-center justify-between gap-2">
              <div className="flex min-w-0 items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPane('list')}
                  aria-label="Back to notes"
                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-[9px] border ${iconBtnCls}`}
                >
                  <ArrowLeft className="h-4 w-4" />
                </button>
                <h3 className={`truncate text-[15.5px] font-bold ${textCls}`}>
                  {viewingNote.title || 'Untitled Note'}
                </h3>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close notes"
                className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-[9px] border ${iconBtnCls}`}
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className={`mb-2.5 text-[11px] ${mutedCls}`}>
              {viewingNote.updatedAt ? `Updated: ${viewingNote.updatedAt}` : 'Saved on this device'}
            </p>
            <div
              className={`max-h-[300px] min-h-[120px] overflow-y-auto whitespace-pre-wrap break-words rounded-[12px] border p-3 text-[13.5px] leading-relaxed ${subBoxCls} ${textCls}`}
            >
              {viewingNote.body || '(Empty note)'}
            </div>
            <div className="mt-3 flex gap-2">
              <button
                type="button"
                onClick={() => openEdit(viewingNote, 'view')}
                className="flex-1 rounded-[10px] bg-gradient-to-r from-[#0d9488] to-[#0284c7] py-2 text-[12.5px] font-bold text-white"
              >
                Edit Note
              </button>
              <button
                type="button"
                onClick={() => setDeletingNote(viewingNote)}
                className={`flex-1 rounded-[10px] border py-2 text-[12.5px] font-semibold ${delBtnCls}`}
              >
                Delete
              </button>
            </div>
          </>
        )}

        {pane === 'form' && (
          <>
            <div className="mb-3 flex items-center justify-between gap-2">
              <div className="flex min-w-0 items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    if (returnTo === 'view' && editingId) setPane('view');
                    else setPane('list');
                  }}
                  aria-label="Back to notes"
                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-[9px] border ${iconBtnCls}`}
                >
                  <ArrowLeft className="h-4 w-4" />
                </button>
                <h3 className={`text-[16px] font-bold ${textCls}`}>
                  {editingId ? 'Edit Note' : 'New Note'}
                </h3>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close notes"
                className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-[9px] border ${iconBtnCls}`}
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <label htmlFor="web-note-title" className={`block text-[12.5px] font-semibold ${textCls}`}>
              Title
            </label>
            <input
              id="web-note-title"
              type="text"
              maxLength={120}
              value={titleInput}
              onChange={(e) => {
                setTitleInput(e.target.value);
                setError('');
              }}
              placeholder="Note title (optional)"
              className={`mt-1 w-full rounded-[10px] border px-3 py-2 text-[14px] focus:border-[#0d9488] focus:outline-none ${inputCls}`}
            />
            <label htmlFor="web-note-body" className={`mt-2.5 block text-[12.5px] font-semibold ${textCls}`}>
              Note
            </label>
            <textarea
              id="web-note-body"
              rows={6}
              maxLength={5000}
              value={bodyInput}
              onChange={(e) => {
                setBodyInput(e.target.value);
                setError('');
              }}
              placeholder="Write your note here..."
              className={`mt-1 w-full resize-y rounded-[10px] border px-3 py-2 text-[14px] leading-relaxed focus:border-[#0d9488] focus:outline-none ${inputCls}`}
            />
            {error && (
              <p className={`mt-1.5 text-[12px] font-medium ${darkMode ? 'text-[#f87171]' : 'text-[#c53b42]'}`}>
                {error}
              </p>
            )}
            <div className="mt-3 flex gap-2">
              <button
                type="button"
                onClick={() => {
                  if (returnTo === 'view' && editingId) setPane('view');
                  else setPane('list');
                }}
                className={`flex-1 rounded-[10px] border py-2 text-[12.5px] font-semibold ${outlineBtnCls}`}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSave}
                className="flex-1 rounded-[10px] bg-gradient-to-r from-[#0d9488] to-[#0284c7] py-2 text-[12.5px] font-bold text-white"
              >
                Save Note
              </button>
            </div>
          </>
        )}
      </div>

      {deletingNote && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Delete note"
          className="absolute inset-0 z-20 flex items-center justify-center p-4"
        >
          <button
            type="button"
            aria-label="Cancel delete"
            onClick={() => setDeletingNote(null)}
            className="absolute inset-0 bg-black/55 backdrop-blur-[2px]"
          />
          <div className={`relative z-10 w-full max-w-[280px] rounded-[18px] border p-4 text-center ${surfaceCls}`}>
            <div
              className={`mx-auto flex h-10 w-10 items-center justify-center rounded-full ${
                darkMode ? 'bg-[#3a1f22] text-[#f87171]' : 'bg-[#fdf2f2] text-[#c53b42]'
              }`}
            >
              <Trash2 className="h-4 w-4" />
            </div>
            <h4 className={`mt-2.5 text-[15.5px] font-bold ${textCls}`}>Delete This Note?</h4>
            <p className={`mt-1 text-[12px] ${mutedCls}`}>
              This note will be permanently removed from this device.
            </p>
            <div className={`mt-2.5 break-words rounded-[10px] border p-2 text-left text-[12.5px] font-semibold ${subBoxCls} ${textCls}`}>
              {deletingNote.title || 'Untitled Note'}
            </div>
            <div className="mt-3.5 flex gap-2">
              <button
                type="button"
                onClick={() => setDeletingNote(null)}
                className={`flex-1 rounded-[10px] border py-2 text-[12.5px] font-semibold ${outlineBtnCls}`}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  const id = deletingNote.id;
                  setDeletingNote(null);
                  onDeleteNote(id);
                  setViewingId(null);
                  setEditingId(null);
                  setPane('list');
                }}
                className="flex-1 rounded-[10px] bg-[#c53b42] py-2 text-[12.5px] font-bold text-white hover:bg-[#ad3238]"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
