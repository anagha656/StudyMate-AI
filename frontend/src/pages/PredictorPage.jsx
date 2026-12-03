import { useCallback, useEffect, useState } from 'react';
import { Compass, FileText, Info, Loader2, Sparkles, Trash2 } from 'lucide-react';
import { Badge } from '../components/Badge';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { useAuth } from '../context/AuthContext';
import { extractPdfText, predictTopics } from '../services/api';
import {
  deleteDocumentRecord,
  deleteTopicAnalysis,
  listDocuments,
  listTopicAnalyses,
  saveDocumentRecord,
  saveTopicAnalysis,
  uploadPdfToStorage,
} from '../services/firestoreService';
import './NotesPage.css';

export function PredictorPage() {
  const { user } = useAuth();
  const [documents, setDocuments] = useState([]);
  const [selectedDocIds, setSelectedDocIds] = useState([]);
  const [previewDocId, setPreviewDocId] = useState(null);
  const [analyses, setAnalyses] = useState([]);
  const [activeAnalysis, setActiveAnalysis] = useState(null);
  const [subject, setSubject] = useState('');
  const [uploading, setUploading] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [error, setError] = useState('');

  const loadData = useCallback(async () => {
    if (!user?.uid) return;
    try {
      const [docs, savedAnalyses] = await Promise.all([
        listDocuments(user.uid),
        listTopicAnalyses(user.uid),
      ]);
      setDocuments(docs);
      setAnalyses(savedAnalyses);
      if (docs.length > 0 && !previewDocId) {
        setPreviewDocId(docs[0].id);
      }
      if (savedAnalyses.length > 0 && !activeAnalysis) {
        setActiveAnalysis(savedAnalyses[0]);
      }
    } catch (err) {
      setError(err?.message || 'Could not load documents.');
    }
  }, [user?.uid, previewDocId, activeAnalysis]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleUploadMultiplePdfs = async (e) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0 || !user?.uid) return;
    setError('');
    setUploading(true);
    try {
      const newIds = [];
      for (const file of files) {
        const extracted = await extractPdfText(file);
        let storageMeta = { storagePath: '', downloadURL: '' };
        try {
          storageMeta = await uploadPdfToStorage(user.uid, file);
        } catch {
          // Storage optional if rules/bucket aren't configured yet.
        }
        const docId = await saveDocumentRecord(user.uid, {
          title: file.name.replace(/\.pdf$/i, ''),
          subject: subject.trim() || 'General',
          fileName: extracted.fileName,
          pageCount: extracted.pageCount,
          sizeBytes: extracted.sizeBytes,
          storagePath: storageMeta.storagePath,
          downloadURL: storageMeta.downloadURL,
          extractedText: extracted.text,
        });
        newIds.push(docId);
      }
      setSelectedDocIds((prev) => Array.from(new Set([...prev, ...newIds])));
      setPreviewDocId(newIds[0]);
      await loadData();
    } catch (err) {
      setError(err?.message || 'Failed to upload PDF(s).');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const toggleSelectDoc = (docId) => {
    setPreviewDocId(docId);
    setSelectedDocIds((prev) =>
      prev.includes(docId) ? prev.filter((id) => id !== docId) : [...prev, docId]
    );
  };

  const handleAnalyze = async () => {
    const chosen = documents.filter((d) => selectedDocIds.includes(d.id));
    if (chosen.length === 0) {
      setError('Select at least one uploaded PDF document to analyze.');
      return;
    }
    setError('');
    setAnalyzing(true);
    try {
      const result = await predictTopics({
        subject: subject.trim(),
        documents: chosen.map((d) => ({ title: d.title, text: d.extractedText })),
      });
      const record = {
        subject: subject.trim() || chosen[0].subject || 'General',
        documentTitles: chosen.map((d) => d.title),
        ...result,
      };
      const id = await saveTopicAnalysis(user.uid, record);
      setActiveAnalysis({ id, ...record });
      await loadData();
    } catch (err) {
      setError(err?.message || 'Topic analysis failed.');
    } finally {
      setAnalyzing(false);
    }
  };

  const previewDoc = documents.find((d) => d.id === previewDocId);

  return (
    <div className="page-stack">
      <div className="alert alert--info">
        <Info size={18} style={{ flexShrink: 0, marginTop: 2 }} />
        <span>
          <strong>Study Guidance Notice:</strong> AI-generated topic suggestions
          and revision priorities are study recommendations based on your uploaded
          documents, not guaranteed exam predictions.
        </span>
      </div>

      {error && <div className="alert alert--error">{error}</div>}

      <div className="grid-2">
        <Card
          title="1. Upload & Select Course PDFs"
          subtitle="Upload one or multiple PDFs and choose which ones to analyze"
        >
          <div className="auth-form">
            <label className="field">
              <span className="field__label">Subject Name</span>
              <input
                className="input"
                placeholder="e.g. Computer Networks"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
              />
            </label>

            <label className="field">
              <span className="field__label">Upload Multiple PDFs (max 10 MB each)</span>
              <input
                type="file"
                accept="application/pdf,.pdf"
                multiple
                onChange={handleUploadMultiplePdfs}
                disabled={uploading}
              />
              {uploading && (
                <span style={{ fontSize: '0.84rem', color: 'var(--color-primary)' }}>
                  <Loader2 size={14} className="spin" /> Processing uploaded PDFs...
                </span>
              )}
            </label>

            <div className="doc-pill-row">
              {documents.map((docItem) => {
                const selected = selectedDocIds.includes(docItem.id);
                return (
                  <div
                    key={docItem.id}
                    style={{ display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}
                  >
                    <button
                      type="button"
                      className={`doc-pill ${selected ? 'doc-pill--active' : ''}`}
                      onClick={() => toggleSelectDoc(docItem.id)}
                    >
                      <FileText size={14} />
                      {docItem.title} ({docItem.pageCount}p)
                    </button>
                    <button
                      type="button"
                      className="tutor-history__del"
                      onClick={() =>
                        deleteDocumentRecord(user.uid, docItem.id).then(loadData)
                      }
                      aria-label="Delete document"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                );
              })}
            </div>

            <Button onClick={handleAnalyze} disabled={analyzing || selectedDocIds.length === 0}>
              {analyzing ? (
                <Loader2 size={16} className="spin" />
              ) : (
                <Sparkles size={16} />
              )}
              {analyzing
                ? 'Analyzing Documents...'
                : `Analyze ${selectedDocIds.length || ''} Selected PDF(s)`}
            </Button>
          </div>
        </Card>

        <Card
          title="Document Preview & Saved Analyses"
          subtitle="Switch between uploaded documents or revisit past analyses"
        >
          {previewDoc ? (
            <div className="summary-block" style={{ marginBottom: '1rem' }}>
              <h4>{previewDoc.title}</h4>
              <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)', marginBottom: '0.4rem' }}>
                {previewDoc.pageCount} page(s) · {Math.round((previewDoc.sizeBytes || 0) / 1024)} KB
              </p>
              <p style={{ fontSize: '0.84rem', maxHeight: '140px', overflow: 'hidden' }}>
                {(previewDoc.extractedText || '').slice(0, 600)}...
              </p>
            </div>
          ) : (
            <p style={{ fontSize: '0.88rem', color: 'var(--text-muted)', marginBottom: '1rem' }}>
              Upload a PDF to preview its extracted text here.
            </p>
          )}

          <h4 style={{ fontSize: '0.9rem', marginBottom: '0.5rem' }}>
            Saved Topic Analyses
          </h4>
          {analyses.length === 0 ? (
            <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>
              No saved analyses yet.
            </p>
          ) : (
            <div className="doc-pill-row">
              {analyses.map((a) => (
                <div
                  key={a.id}
                  style={{ display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}
                >
                  <button
                    type="button"
                    className={`doc-pill ${
                      activeAnalysis?.id === a.id ? 'doc-pill--active' : ''
                    }`}
                    onClick={() => setActiveAnalysis(a)}
                  >
                    <Compass size={14} /> {a.subject} ({a.documentTitles?.length || 1} doc)
                  </button>
                  <button
                    type="button"
                    className="tutor-history__del"
                    onClick={() =>
                      deleteTopicAnalysis(user.uid, a.id).then(() => {
                        if (activeAnalysis?.id === a.id) setActiveAnalysis(null);
                        loadData();
                      })
                    }
                    aria-label="Delete analysis"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      {activeAnalysis && (
        <Card
          title={`Topic Analysis · ${activeAnalysis.subject || 'Course Materials'}`}
          subtitle={activeAnalysis.disclaimer}
        >
          <div className="summary-section">
            <div className="summary-block">
              <h4>Overview</h4>
              <p>{activeAnalysis.overall_summary}</p>
            </div>

            <div className="grid-2">
              <div className="summary-block">
                <h4>Chapter-Wise Topics &amp; Priority</h4>
                {activeAnalysis.chapters?.map((ch, i) => (
                  <div key={i} style={{ marginBottom: '0.65rem' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                      <strong>{ch.chapter}</strong>
                      <Badge tone={ch.priority === 'High' ? 'danger' : 'lavender'}>
                        {ch.priority}
                      </Badge>
                    </div>
                    <ul>
                      {ch.topics?.map((t, j) => (
                        <li key={j}>{t}</li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>

              <div className="summary-block">
                <h4>Frequently Repeated Concepts</h4>
                <ul>
                  {activeAnalysis.repeated_concepts?.map((rc, i) => (
                    <li key={i}>
                      <strong>{rc.concept}</strong> ({rc.importance}): {rc.frequency_note}
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="grid-2">
              <div className="summary-block">
                <h4>Important Definitions</h4>
                <ul>
                  {activeAnalysis.important_definitions?.map((def, i) => (
                    <li key={i}>
                      <strong>{def.term}:</strong> {def.definition}
                    </li>
                  ))}
                </ul>
              </div>

              <div className="summary-block">
                <h4>Practice Questions</h4>
                <ul>
                  {activeAnalysis.practice_questions?.map((pq, i) => (
                    <li key={i}>
                      <strong>[{pq.topic}]</strong> {pq.question}
                      <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                        Hint: {pq.hint}
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </Card>
      )}
    </div>
  );
}
