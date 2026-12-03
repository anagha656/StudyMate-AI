import { useCallback, useEffect, useState } from 'react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  HelpCircle,
  Loader2,
  RotateCw,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { Badge } from '../components/Badge';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { useAuth } from '../context/AuthContext';
import { generateFlashcards, generateQuiz } from '../services/api';
import {
  deleteFlashcardSet,
  listFlashcardSets,
  listQuizHistory,
  saveFlashcardSet,
  saveQuizAttempt,
  updateFlashcardSet,
} from '../services/firestoreService';
import './RevisionPage.css';

export function RevisionPage() {
  const { user } = useAuth();
  const [tab, setTab] = useState('flashcards'); // 'flashcards' | 'quizzes'
  const [error, setError] = useState('');

  // Shared generation inputs
  const [subject, setSubject] = useState('');
  const [topic, setTopic] = useState('');
  const [sourceText, setSourceText] = useState('');

  // Flashcards state
  const [sets, setSets] = useState([]);
  const [activeSet, setActiveSet] = useState(null);
  const [cardIdx, setCardIdx] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [generatingCards, setGeneratingCards] = useState(false);

  // Quizzes state
  const [difficulty, setDifficulty] = useState('medium');
  const [quizCount, setQuizCount] = useState(5);
  const [generatingQuiz, setGeneratingQuiz] = useState(false);
  const [activeQuiz, setActiveQuiz] = useState(null);
  const [answers, setAnswers] = useState({});
  const [submittedQuiz, setSubmittedQuiz] = useState(null);
  const [quizHistory, setQuizHistory] = useState([]);

  const loadData = useCallback(async () => {
    if (!user?.uid) return;
    try {
      const [fcSets, qHist] = await Promise.all([
        listFlashcardSets(user.uid),
        listQuizHistory(user.uid),
      ]);
      setSets(fcSets);
      setQuizHistory(qHist);
      if (fcSets.length > 0 && !activeSet) {
        setActiveSet(fcSets[0]);
      }
    } catch (err) {
      setError(err?.message || 'Failed to load revision sets.');
    }
  }, [user?.uid, activeSet]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleGenerateFlashcards = async () => {
    if (!topic.trim() && !sourceText.trim()) {
      setError('Enter a topic or paste study material to generate flashcards.');
      return;
    }
    setError('');
    setGeneratingCards(true);
    try {
      const res = await generateFlashcards({
        subject: subject.trim(),
        topic: topic.trim(),
        sourceText: sourceText.trim(),
        count: 8,
      });
      const id = await saveFlashcardSet(user.uid, {
        title: res.title || topic.trim() || 'Flashcards',
        subject: subject.trim() || 'General',
        cards: res.cards,
      });
      const updatedSets = await listFlashcardSets(user.uid);
      setSets(updatedSets);
      setActiveSet(updatedSets.find((s) => s.id === id) || updatedSets[0]);
      setCardIdx(0);
      setFlipped(false);
    } catch (err) {
      setError(err?.message || 'Could not generate flashcards.');
    } finally {
      setGeneratingCards(false);
    }
  };

  const handleMarkCard = async (status) => {
    if (!activeSet || !user?.uid) return;
    const updatedCards = activeSet.cards.map((c, idx) =>
      idx === cardIdx ? { ...c, status } : c
    );
    const nextSet = { ...activeSet, cards: updatedCards };
    setActiveSet(nextSet);
    try {
      await updateFlashcardSet(user.uid, activeSet.id, updatedCards);
      setSets((prev) => prev.map((s) => (s.id === activeSet.id ? nextSet : s)));
      if (cardIdx < updatedCards.length - 1) {
        setCardIdx((i) => i + 1);
        setFlipped(false);
      }
    } catch (err) {
      setError(err?.message || 'Could not save card status.');
    }
  };

  const handleGenerateQuiz = async () => {
    if (!topic.trim() && !sourceText.trim()) {
      setError('Enter a topic or paste study material to generate a quiz.');
      return;
    }
    setError('');
    setSubmittedQuiz(null);
    setAnswers({});
    setGeneratingQuiz(true);
    try {
      const quiz = await generateQuiz({
        subject: subject.trim(),
        topic: topic.trim(),
        sourceText: sourceText.trim(),
        count: Number(quizCount) || 5,
        difficulty,
      });
      setActiveQuiz(quiz);
    } catch (err) {
      setError(err?.message || 'Could not generate quiz.');
    } finally {
      setGeneratingQuiz(false);
    }
  };

  const handleSubmitQuiz = async () => {
    if (!activeQuiz || !user?.uid) return;
    const questions = activeQuiz.questions || [];
    let score = 0;
    questions.forEach((q, idx) => {
      if (answers[idx] === q.correct_index) score += 1;
    });
    const totalQuestions = questions.length;
    const percentage = totalQuestions
      ? Math.round((score / totalQuestions) * 100)
      : 0;

    const attempt = {
      title: activeQuiz.title || topic.trim() || 'Practice Quiz',
      subject: subject.trim() || 'General',
      score,
      totalQuestions,
      percentage,
      questions,
    };

    try {
      await saveQuizAttempt(user.uid, attempt);
      setSubmittedQuiz(attempt);
      setQuizHistory(await listQuizHistory(user.uid));
    } catch (err) {
      setError(err?.message || 'Could not save quiz score.');
    }
  };

  const currentCard = activeSet?.cards?.[cardIdx];

  return (
    <div className="page-stack">
      {error && <div className="alert alert--error">{error}</div>}

      <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.75rem' }}>
        <div className="tabs">
          <button
            type="button"
            className={`tab-btn ${tab === 'flashcards' ? 'tab-btn--active' : ''}`}
            onClick={() => setTab('flashcards')}
          >
            Flashcards
          </button>
          <button
            type="button"
            className={`tab-btn ${tab === 'quizzes' ? 'tab-btn--active' : ''}`}
            onClick={() => setTab('quizzes')}
          >
            Practice Quizzes
          </button>
        </div>
      </div>

      <Card
        title={tab === 'flashcards' ? 'Generate AI Flashcards' : 'Generate AI Quiz'}
        subtitle="Powered by Google Gemini using your topic or pasted notes"
      >
        <div className="auth-form">
          <div className="grid-3">
            <label className="field">
              <span className="field__label">Subject</span>
              <input
                className="input"
                placeholder="e.g. Data Structures"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
              />
            </label>
            <label className="field">
              <span className="field__label">Topic</span>
              <input
                className="input"
                placeholder="e.g. Binary Search Trees"
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
              />
            </label>
            {tab === 'quizzes' && (
              <div className="grid-2">
                <label className="field">
                  <span className="field__label">Difficulty</span>
                  <select
                    className="select"
                    value={difficulty}
                    onChange={(e) => setDifficulty(e.target.value)}
                  >
                    <option value="easy">Easy</option>
                    <option value="medium">Medium</option>
                    <option value="hard">Hard</option>
                  </select>
                </label>
                <label className="field">
                  <span className="field__label">Questions</span>
                  <input
                    className="input"
                    type="number"
                    min="3"
                    max="12"
                    value={quizCount}
                    onChange={(e) => setQuizCount(e.target.value)}
                  />
                </label>
              </div>
            )}
          </div>

          <label className="field">
            <span className="field__label">Source Notes (optional)</span>
            <textarea
              className="textarea"
              rows={3}
              placeholder="Paste notes or key concepts to base questions on..."
              value={sourceText}
              onChange={(e) => setSourceText(e.target.value)}
            />
          </label>

          {tab === 'flashcards' ? (
            <Button onClick={handleGenerateFlashcards} disabled={generatingCards}>
              {generatingCards ? (
                <Loader2 size={16} className="spin" />
              ) : (
                <Sparkles size={16} />
              )}
              {generatingCards ? 'Generating Flashcards...' : 'Generate Flashcards'}
            </Button>
          ) : (
            <Button onClick={handleGenerateQuiz} disabled={generatingQuiz}>
              {generatingQuiz ? (
                <Loader2 size={16} className="spin" />
              ) : (
                <Sparkles size={16} />
              )}
              {generatingQuiz ? 'Generating Quiz...' : 'Generate Practice Quiz'}
            </Button>
          )}
        </div>
      </Card>

      {tab === 'flashcards' ? (
        <div className="grid-2">
          <Card title="Interactive Flashcard Deck" subtitle="Click card to flip">
            {!activeSet || !currentCard ? (
              <div className="empty-state">
                <p className="empty-state__title">No flashcard set selected</p>
                <p className="empty-state__text">
                  Generate a flashcard set above to begin active recall practice.
                </p>
              </div>
            ) : (
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <Badge tone="lavender">
                    Card {cardIdx + 1} of {activeSet.cards.length}
                  </Badge>
                  <Badge
                    tone={
                      currentCard.status === 'known'
                        ? 'success'
                        : currentCard.status === 'review'
                          ? 'warning'
                          : 'lavender'
                    }
                  >
                    {currentCard.status === 'known'
                      ? 'Known'
                      : currentCard.status === 'review'
                        ? 'Needs Revision'
                        : 'New'}
                  </Badge>
                </div>

                <div className="flashcard-stage">
                  <div
                    className="flashcard"
                    role="button"
                    tabIndex={0}
                    onClick={() => setFlipped((f) => !f)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') setFlipped((f) => !f);
                    }}
                  >
                    <span className="flashcard__side">
                      {flipped ? 'Answer' : 'Question'}
                    </span>
                    <p className="flashcard__text">
                      {flipped ? currentCard.answer : currentCard.question}
                    </p>
                    {!flipped && currentCard.hint && (
                      <span style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                        Hint: {currentCard.hint}
                      </span>
                    )}
                  </div>
                </div>

                <div className="flashcard__controls">
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={cardIdx === 0}
                    onClick={() => {
                      setCardIdx((i) => i - 1);
                      setFlipped(false);
                    }}
                  >
                    <ChevronLeft size={15} /> Prev
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => setFlipped((f) => !f)}
                  >
                    <RotateCw size={15} /> Flip
                  </Button>
                  <Button size="sm" onClick={() => handleMarkCard('known')}>
                    <Check size={15} /> Known
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => handleMarkCard('review')}
                  >
                    <HelpCircle size={15} /> Needs Revision
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={cardIdx >= activeSet.cards.length - 1}
                    onClick={() => {
                      setCardIdx((i) => i + 1);
                      setFlipped(false);
                    }}
                  >
                    Next <ChevronRight size={15} />
                  </Button>
                </div>
              </div>
            )}
          </Card>

          <Card title="Saved Flashcard Sets" subtitle={`${sets.length} saved deck(s)`}>
            {sets.length === 0 ? (
              <p style={{ color: 'var(--text-muted)' }}>No saved decks yet.</p>
            ) : (
              <div className="notes-list">
                {sets.map((setItem) => {
                  const known = (setItem.cards || []).filter(
                    (c) => c.status === 'known'
                  ).length;
                  return (
                    <div key={setItem.id} className="task-row">
                      <button
                        type="button"
                        className="tutor-history__btn"
                        onClick={() => {
                          setActiveSet(setItem);
                          setCardIdx(0);
                          setFlipped(false);
                        }}
                      >
                        <div>{setItem.title}</div>
                        <div className="task-row__meta">
                          {setItem.subject} · {known}/{setItem.cards?.length || 0} known
                        </div>
                      </button>
                      <button
                        type="button"
                        className="tutor-history__del"
                        onClick={() =>
                          deleteFlashcardSet(user.uid, setItem.id).then(() => {
                            if (activeSet?.id === setItem.id) setActiveSet(null);
                            loadData();
                          })
                        }
                        aria-label="Delete flashcard set"
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </Card>
        </div>
      ) : (
        <div className="grid-2">
          <Card
            title={activeQuiz ? activeQuiz.title : 'Practice Quiz'}
            subtitle="Select one option per question and submit to check your score"
          >
            {!activeQuiz ? (
              <div className="empty-state">
                <p className="empty-state__title">No active quiz</p>
                <p className="empty-state__text">
                  Generate a multiple-choice quiz above to test your understanding.
                </p>
              </div>
            ) : (
              <div className="page-stack">
                {submittedQuiz && (
                  <div className="alert alert--success">
                    <strong>
                      Score: {submittedQuiz.score} / {submittedQuiz.totalQuestions} (
                      {submittedQuiz.percentage}%)
                    </strong>
                  </div>
                )}

                {activeQuiz.questions?.map((q, qIdx) => (
                  <div key={qIdx} className="quiz-question">
                    <strong>
                      {qIdx + 1}. {q.question}
                    </strong>
                    <div className="quiz-options">
                      {q.options?.map((opt, oIdx) => {
                        const isSelected = answers[qIdx] === oIdx;
                        const isCorrect = q.correct_index === oIdx;
                        let cls = 'quiz-option';
                        if (submittedQuiz) {
                          if (isCorrect) cls += ' quiz-option--correct';
                          else if (isSelected) cls += ' quiz-option--wrong';
                        } else if (isSelected) {
                          cls += ' quiz-option--selected';
                        }
                        return (
                          <button
                            key={oIdx}
                            type="button"
                            className={cls}
                            disabled={Boolean(submittedQuiz)}
                            onClick={() =>
                              setAnswers((prev) => ({ ...prev, [qIdx]: oIdx }))
                            }
                          >
                            {opt}
                          </button>
                        );
                      })}
                    </div>
                    {submittedQuiz && (
                      <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>
                        <strong>Explanation:</strong> {q.explanation}
                      </p>
                    )}
                  </div>
                ))}

                {!submittedQuiz && (
                  <Button onClick={handleSubmitQuiz}>Submit Quiz &amp; Save Score</Button>
                )}
              </div>
            )}
          </Card>

          <Card title="Quiz History" subtitle="Real saved attempts from Firestore">
            {quizHistory.length === 0 ? (
              <p style={{ color: 'var(--text-muted)' }}>No quiz attempts yet.</p>
            ) : (
              <div className="notes-list">
                {quizHistory.map((item) => (
                  <div key={item.id} className="task-row">
                    <div>
                      <div className="task-row__title">{item.title}</div>
                      <div className="task-row__meta">
                        {item.subject} · {item.score}/{item.totalQuestions} correct
                      </div>
                    </div>
                    <Badge tone={item.percentage >= 70 ? 'success' : 'warning'}>
                      {item.percentage}%
                    </Badge>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      )}
    </div>
  );
}
