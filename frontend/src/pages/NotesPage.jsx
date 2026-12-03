import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  Edit3,
  FileUp,
  Loader2,
  Save,
  Search,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { Badge } from '../components/Badge';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { useAuth } from '../context/AuthContext';
import { extractPdfText, summarizeNotes } from '../services/api';
import {
  deleteNote,
  listNotes,
  saveDocumentRecord,
  saveNote,
  updateNote,
  uploadPdfToStorage,
} from '../services/firestoreService';
import './NotesPage.css';

export function NotesPage() {
  const { user } = useAuth();
  const [notes, setNotes] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [statusMsg, setStatusMsg] = useState('');

  // Upload & Summarize state
  const [title, setTitle] = useState('');
  const [subject, setSubject] = useState('');
  const [chapter, setChapter] = useState('');
  const [sourceText, setSourceText] = useState('');
  const [summaryMode, setSummaryMode] = useState('short');
  const [sourceDocId, setSourceDocId] = useState('');
  const [uploadingPdf, setUploadingPdf] = useState(false);
  const [summarizing, setSummarizing] = useState(false);
  const [generated, setGenerated] = useState(null);

  // Editing saved note
  const [editingNoteId, setEditingNoteId] = useState(null);
  const [editTitle, setEditTitle] = useState('');
  const [editSubject, setEditSubject] = useState('');
  const [editContent, setEditContent] = useState('');

  const loadNotes = useCallback(async () => {
    if (!user?.uid) return;
    setLoading(true);
    try {
      setNotes(await listNotes(user.uid));
    } catch (err) {
      setError(err?.message || 'Could not load saved notes.');
    } finally {
      setLoading(false);
    }
  }, [user?.uid]);

  useEffect(() => {
    loadNotes();
  }, [loadNotes]);

  const handlePdfUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file || !user?.uid) return;
    setError('');
    setStatusMsg('');
    setUploadingPdf(true);
    try {
      const extracted = await extractPdfText(file);
      let storageMeta = { storagePath: '', downloadURL: '' };
      try {
        storageMeta = await uploadPdfToStorage(user.uid, file);
      } catch {
        // If Firebase Storage is not enabled yet, keep extracted text working.
      }
      const docId = await saveDocumentRecord(user.uid, {
        title: title.trim() || file.name.replace(/\.pdf$/i, ''),
        subject: subject.trim() || 'General',
        fileName: extracted.fileName,
        pageCount: extracted.pageCount,
        sizeBytes: extracted.sizeBytes,
        storagePath: storageMeta.storagePath,
        downloadURL: storageMeta.downloadURL,
        extractedText: extracted.text,
      });
      setSourceDocId(docId);
      setSourceText(extracted.text);
      if (!title.trim()) setTitle(file.name.replace(/\.pdf$/i, ''));
      setStatusMsg(
        `Extracted ${extracted.pageCount} page(s) from ${extracted.fileName}. Ready to summarize!`
      );
    } catch (err) {
      setError(err?.message || 'PDF upload failed.');
    } finally {
      setUploadingPdf(false);
      e.target.value = '';
    }
  };

  const handleSummarize = async () => {
    if (sourceText.trim().length < 20) {
      setError('Upload a PDF or paste at least 20 characters of lecture material.');
      return;
    }
    setError('');
    setStatusMsg('');
    setSummarizing(true);
    try {
      const result = await summarizeNotes({
        text: sourceText,
        mode: summaryMode,
        subject: subject.trim(),
        title: title.trim(),
      });
      setGenerated(result);
      if (!title.trim() && result.title) {
        setTitle(result.title);
      }
    } catch (err) {
      setError(err?.message || 'Summarization failed.');
    } finally {
      setSummarizing(false);
    }
  };

  const handleSaveGeneratedNote = async () => {
    if (!user?.uid) return;
    const noteContent = generated?.summary || sourceText.trim();
    if (!noteContent) {
      setError('Generate a summary or enter note content before saving.');
      return;
    }
    setError('');
    try {
      await saveNote(user.uid, {
        title: title.trim() || generated?.title || 'Study Note',
        subject: subject.trim() || 'General',
        chapter: chapter.trim(),
        summaryMode,
        content: noteContent,
        keyPoints: generated?.key_points || [],
        definitions: generated?.definitions || [],
        chapters: generated?.chapters || [],
        sourceDocId,
      });
      setStatusMsg('Note saved to Firestore!');
      setGenerated(null);
      setTitle('');
      setChapter('');
      setSourceText('');
      setSourceDocId('');
      await loadNotes();
    } catch (err) {
      setError(err?.message || 'Could not save note.');
    }
  };

  const handleSaveEdit = async (noteId) => {
    if (!user?.uid) return;
    try {
      await updateNote(user.uid, noteId, {
        title: editTitle.trim(),
        subject: editSubject.trim() || 'General',
        content: editContent,
      });
      setEditingNoteId(null);
      await loadNotes();
    } catch (err) {
      setError(err?.message || 'Failed to update note.');
    }
  };

  const filteredNotes = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return notes;
    return notes.filter(
      (n) =>
        (n.title || '').toLowerCase().includes(q) ||
        (n.subject || '').toLowerCase().includes(q) ||
        (n.content || '').toLowerCase().includes(q)
    );
  }, [notes, search]);

  return (
    <div className="page-stack">
      {error && <div className="alert alert--error">{error}</div>}
      {statusMsg && <div className="alert alert--success">{statusMsg}</div>}

      <div className="grid-2">
        <Card
          title="Upload Material & Summarize with AI"
          subtitle="Upload a lecture PDF or paste class notes"
        >
          <div className="auth-form">
            <div className="grid-2">
              <label className="field">
                <span className="field__label">Note Title</span>
                <input
                  className="input"
                  placeholder="e.g. Operating Systems Unit 2"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                />
              </label>
              <label className="field">
                <span className="field__label">Subject</span>
                <input
                  className="input"
                  placeholder="e.g. Operating Systems"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                />
              </label>
            </div>

            <div className="grid-2">
              <label className="field">
                <span className="field__label">Chapter (optional)</span>
                <input
                  className="input"
                  placeholder="e.g. CPU Scheduling"
                  value={chapter}
                  onChange={(e) => setChapter(e.target.value)}
                />
              </label>
              <label className="field">
                <span className="field__label">Summary Depth</span>
                <select
                  className="select"
                  value={summaryMode}
                  onChange={(e) => setSummaryMode(e.target.value)}
                >
                  <option value="short">Short Summary</option>
                  <option value="detailed">Detailed Chapter-Wise Summary</option>
                </select>
              </label>
            </div>

            <label className="field">
              <span className="field__label">Upload Lecture PDF (max 10 MB)</span>
              <input
                type="file"
                accept="application/pdf,.pdf"
                onChange={handlePdfUpload}
                disabled={uploadingPdf}
              />
              {uploadingPdf && (
                <span style={{ fontSize: '0.84rem', color: 'var(--color-primary)' }}>
                  <Loader2 size={14} className="spin" /> Extracting PDF text and uploading...
                </span>
              )}
            </label>

            <label className="field">
              <span className="field__label">Study Material / Note Text</span>
              <textarea
                className="textarea"
                rows={6}
                placeholder="Extracted PDF text appears here, or paste your lecture notes directly..."
                value={sourceText}
                onChange={(e) => setSourceText(e.target.value)}
              />
            </label>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.65rem' }}>
              <Button onClick={handleSummarize} disabled={summarizing}>
                {summarizing ? (
                  <Loader2 size={16} className="spin" />
                ) : (
                  <Sparkles size={16} />
                )}
                {summarizing ? 'Summarizing...' : 'Summarize with Gemini'}
              </Button>
              <Button variant="secondary" onClick={handleSaveGeneratedNote}>
                <Save size={16} /> Save Note
              </Button>
            </div>
          </div>
        </Card>

        <Card
          title="AI Summary & Extracted Structure"
          subtitle="Review key points, definitions, and chapter notes before saving"
        >
          {!generated ? (
            <div className="empty-state">
              <FileUp size={28} color="var(--color-primary)" />
              <p className="empty-state__title">No summary generated yet</p>
              <p className="empty-state__text">
                Upload a PDF or paste study notes on the left and click
                &ldquo;Summarize with Gemini&rdquo;.
              </p>
            </div>
          ) : (
            <div className="summary-section">
              <div className="summary-block">
                <h4>{generated.title}</h4>
                <p>{generated.summary}</p>
              </div>

              {generated.key_points?.length > 0 && (
                <div className="summary-block">
                  <h4>Key Points</h4>
                  <ul>
                    {generated.key_points.map((pt, i) => (
                      <li key={i}>{pt}</li>
                    ))}
                  </ul>
                </div>
              )}

              {generated.definitions?.length > 0 && (
                <div className="summary-block">
                  <h4>Key Definitions</h4>
                  <ul>
                    {generated.definitions.map((d, i) => (
                      <li key={i}>
                        <strong>{d.term}:</strong> {d.definition}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {generated.chapters?.length > 0 && (
                <div className="summary-block">
                  <h4>Chapter-Wise Notes</h4>
                  {generated.chapters.map((ch, i) => (
                    <div key={i} style={{ marginTop: i > 0 ? '0.65rem' : 0 }}>
                      <strong>{ch.chapter_title}</strong>
                      <p style={{ fontSize: '0.88rem' }}>{ch.summary}</p>
                    </div>
                  ))}
                </div>
              )}

              <Button onClick={handleSaveGeneratedNote}>
                <Save size={16} /> Save Summary to My Notes
              </Button>
            </div>
          )}
        </Card>
      </div>

      <Card
        title="Saved Notes Library"
        subtitle={`${filteredNotes.length} note(s) saved in Firestore`}
        action={
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
            <Search size={16} color="var(--text-muted)" />
            <input
              className="input"
              style={{ width: '220px', padding: '0.42rem 0.75rem' }}
              placeholder="Search notes..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        }
      >
        {loading ? (
          <p style={{ color: 'var(--text-muted)' }}>Loading saved notes...</p>
        ) : filteredNotes.length === 0 ? (
          <div className="empty-state">
            <BookOpen size={28} color="var(--color-primary)" />
            <p className="empty-state__title">No saved notes found</p>
            <p className="empty-state__text">
              Summarize a PDF or save custom notes above to build your library.
            </p>
          </div>
        ) : (
          <div className="notes-list">
            {filteredNotes.map((note) => (
              <div key={note.id} className="note-card">
                {editingNoteId === note.id ? (
                  <div className="auth-form">
                    <input
                      className="input"
                      value={editTitle}
                      onChange={(e) => setEditTitle(e.target.value)}
                    />
                    <input
                      className="input"
                      value={editSubject}
                      onChange={(e) => setEditSubject(e.target.value)}
                    />
                    <textarea
                      className="textarea"
                      value={editContent}
                      onChange={(e) => setEditContent(e.target.value)}
                    />
                    <div style={{ display: 'flex', gap: '0.5rem' }}>
                      <Button size="sm" onClick={() => handleSaveEdit(note.id)}>
                        Save
                      </Button>
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => setEditingNoteId(null)}
                      >
                        Cancel
                      </Button>
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="note-card__head">
                      <div>
                        <div className="note-card__title">{note.title}</div>
                        <div style={{ display: 'flex', gap: '0.4rem', marginTop: '0.3rem' }}>
                          <Badge tone="lavender">{note.subject || 'General'}</Badge>
                          {note.chapter && <Badge tone="lavender">{note.chapter}</Badge>}
                        </div>
                      </div>
                      <div style={{ display: 'flex', gap: '0.35rem' }}>
                        <button
                          type="button"
                          className="tutor-history__del"
                          onClick={() => {
                            setEditingNoteId(note.id);
                            setEditTitle(note.title);
                            setEditSubject(note.subject || '');
                            setEditContent(note.content);
                          }}
                          aria-label="Edit note"
                        >
                          <Edit3 size={15} />
                        </button>
                        <button
                          type="button"
                          className="tutor-history__del"
                          onClick={() => deleteNote(user.uid, note.id).then(loadNotes)}
                          aria-label="Delete note"
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </div>
                    <p style={{ fontSize: '0.91rem' }}>{note.content}</p>
                    {note.keyPoints?.length > 0 && (
                      <ul style={{ margin: '0.25rem 0 0', paddingLeft: '1.15rem', fontSize: '0.86rem' }}>
                        {note.keyPoints.slice(0, 5).map((kp, i) => (
                          <li key={i}>{kp}</li>
                        ))}
                      </ul>
                    )}
                  </>
                )}
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
