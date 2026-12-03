import { useEffect, useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { Mascot } from '../components/Mascot';
import { useAuth } from '../context/AuthContext';
import {
  listFlashcardSets,
  listNotes,
  listQuizHistory,
  listStudySessions,
  listStudyTasks,
  listSubjects,
} from '../services/firestoreService';
import './AnalyticsPage.css';

export function AnalyticsPage({ onNavigate }) {
  const { user, profile } = useAuth();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [data, setData] = useState({
    tasks: [],
    subjects: [],
    sessions: [],
    quizzes: [],
    flashcards: [],
    notes: [],
  });

  useEffect(() => {
    if (!user?.uid) return;
    let cancelled = false;
    (async () => {
      setLoading(true);
      try {
        const [tasks, subjects, sessions, quizzes, flashcards, notes] =
          await Promise.all([
            listStudyTasks(user.uid),
            listSubjects(user.uid),
            listStudySessions(user.uid),
            listQuizHistory(user.uid),
            listFlashcardSets(user.uid),
            listNotes(user.uid),
          ]);
        if (!cancelled) {
          setData({ tasks, subjects, sessions, quizzes, flashcards, notes });
        }
      } catch (err) {
        if (!cancelled) setError(err?.message || 'Failed to load analytics.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [user?.uid]);

  const completedTasks = data.tasks.filter((t) => t.completed);
  const totalMinutes = data.sessions.reduce(
    (sum, s) => sum + Number(s.durationMinutes || 0),
    0
  );
  const avgQuiz = data.quizzes.length
    ? Math.round(
        data.quizzes.reduce((sum, q) => sum + Number(q.percentage || 0), 0) /
          data.quizzes.length
      )
    : 0;
  const topicsCovered = new Set(
    [
      ...completedTasks.map((t) => t.topic).filter(Boolean),
      ...data.sessions.map((s) => s.topic).filter(Boolean),
    ]
  ).size;

  const dailyGoalMinutes = profile?.preferences?.dailyGoalMinutes || 120;
  const todayIso = new Date().toISOString().slice(0, 10);
  const todayMinutes = data.sessions
    .filter((s) => s.date === todayIso)
    .reduce((sum, s) => sum + Number(s.durationMinutes || 0), 0);
  const goalCompletionPct = Math.min(
    100,
    Math.round((todayMinutes / dailyGoalMinutes) * 100)
  );

  // Weekly 7-day study minutes chart built strictly from real sessions
  const weeklyChart = useMemo(() => {
    const days = [];
    for (let offset = 6; offset >= 0; offset -= 1) {
      const d = new Date();
      d.setDate(d.getDate() - offset);
      const iso = d.toISOString().slice(0, 10);
      const mins = data.sessions
        .filter((s) => s.date === iso)
        .reduce((sum, s) => sum + Number(s.durationMinutes || 0), 0);
      days.push({
        day: iso.slice(5),
        minutes: mins,
      });
    }
    return days;
  }, [data.sessions]);

  // Monthly 4-week study minutes chart
  const monthlyChart = useMemo(() => {
    const now = new Date();
    const buckets = [
      { week: '3w ago', minutes: 0 },
      { week: '2w ago', minutes: 0 },
      { week: 'Last wk', minutes: 0 },
      { week: 'This wk', minutes: 0 },
    ];
    data.sessions.forEach((s) => {
      if (!s.date) return;
      const diffDays = Math.floor(
        (now - new Date(`${s.date}T00:00:00`)) / (1000 * 60 * 60 * 24)
      );
      if (diffDays >= 0 && diffDays < 7) buckets[3].minutes += Number(s.durationMinutes || 0);
      else if (diffDays >= 7 && diffDays < 14) buckets[2].minutes += Number(s.durationMinutes || 0);
      else if (diffDays >= 14 && diffDays < 21) buckets[1].minutes += Number(s.durationMinutes || 0);
      else if (diffDays >= 21 && diffDays < 28) buckets[0].minutes += Number(s.durationMinutes || 0);
    });
    return buckets;
  }, [data.sessions]);

  // Subject-wise completion
  const subjectProgress = useMemo(() => {
    const map = {};
    data.tasks.forEach((t) => {
      const key = t.subject || 'General';
      if (!map[key]) map[key] = { subject: key, total: 0, done: 0 };
      map[key].total += 1;
      if (t.completed) map[key].done += 1;
    });
    return Object.values(map).map((item) => ({
      ...item,
      pct: item.total ? Math.round((item.done / item.total) * 100) : 0,
    }));
  }, [data.tasks]);

  const quizChart = useMemo(
    () =>
      [...data.quizzes]
        .reverse()
        .slice(-10)
        .map((q, idx) => ({
          attempt: `#${idx + 1}`,
          score: q.percentage || 0,
        })),
    [data.quizzes]
  );

  const hasAnyData =
    data.tasks.length > 0 ||
    data.sessions.length > 0 ||
    data.quizzes.length > 0 ||
    data.notes.length > 0 ||
    data.flashcards.length > 0;

  if (loading) {
    return <p style={{ color: 'var(--text-muted)' }}>Loading your study analytics...</p>;
  }

  if (error) {
    return <div className="alert alert--error">{error}</div>;
  }

  if (!hasAnyData) {
    return (
      <Card title="Progress Analytics" subtitle="Real-time insights from your study activity">
        <div className="empty-state">
          <Mascot size={92} title="Lumi Analytics" />
          <h3 className="empty-state__title">Your analytics will grow as you study</h3>
          <p className="empty-state__text">
            Complete tasks in the Study Planner, take a Practice Quiz, or save
            notes to see real charts of your progress here.
          </p>
          <div style={{ display: 'flex', gap: '0.65rem', flexWrap: 'wrap', justifyContent: 'center' }}>
            <Button onClick={() => onNavigate('planner')}>Open Study Planner</Button>
            <Button variant="secondary" onClick={() => onNavigate('flashcards')}>
              Take a Practice Quiz
            </Button>
          </div>
        </div>
      </Card>
    );
  }

  return (
    <div className="page-stack">
      <div className="kpi-grid">
        <div className="kpi-card">
          <span className="kpi-card__label">Completed Tasks</span>
          <span className="kpi-card__value">
            {completedTasks.length} / {data.tasks.length}
          </span>
          <span className="kpi-card__sub">Topics covered: {topicsCovered}</span>
        </div>
        <div className="kpi-card">
          <span className="kpi-card__label">Study Sessions</span>
          <span className="kpi-card__value">{data.sessions.length}</span>
          <span className="kpi-card__sub">{totalMinutes} total minutes</span>
        </div>
        <div className="kpi-card">
          <span className="kpi-card__label">Daily Goal Completion</span>
          <span className="kpi-card__value">{goalCompletionPct}%</span>
          <span className="kpi-card__sub">
            {todayMinutes} / {dailyGoalMinutes} mins today
          </span>
        </div>
        <div className="kpi-card">
          <span className="kpi-card__label">Avg Quiz Score</span>
          <span className="kpi-card__value">
            {data.quizzes.length ? `${avgQuiz}%` : '—'}
          </span>
          <span className="kpi-card__sub">{data.quizzes.length} quiz attempt(s)</span>
        </div>
      </div>

      <div className="grid-2">
        <Card title="Weekly Study Minutes" subtitle="Last 7 days from completed sessions">
          <div className="chart-box">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={weeklyChart}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                <XAxis dataKey="day" />
                <YAxis />
                <Tooltip />
                <Bar dataKey="minutes" fill="#8065C9" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card title="Quiz Performance Trend" subtitle="Recent quiz scores (%)">
          {quizChart.length === 0 ? (
            <div className="empty-state">
              <p className="empty-state__title">No quizzes completed yet</p>
              <p className="empty-state__text">
                Complete a quiz in Practice &amp; Revision to chart your score trend.
              </p>
            </div>
          ) : (
            <div className="chart-box">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={quizChart}>
                  <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                  <XAxis dataKey="attempt" />
                  <YAxis domain={[0, 100]} />
                  <Tooltip />
                  <Area
                    type="monotone"
                    dataKey="score"
                    stroke="#8065C9"
                    fill="#C9B8F2"
                    fillOpacity={0.55}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </Card>
      </div>

      <div className="grid-2">
        <Card title="Monthly Study Volume" subtitle="Minutes studied over the past 4 weeks">
          <div className="chart-box">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={monthlyChart}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                <XAxis dataKey="week" />
                <YAxis />
                <Tooltip />
                <Bar dataKey="minutes" fill="#C9B8F2" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card title="Subject-Wise Progress" subtitle="Task completion across subjects">
          {subjectProgress.length === 0 ? (
            <p style={{ color: 'var(--text-muted)' }}>No subject tasks created yet.</p>
          ) : (
            <div className="page-stack">
              {subjectProgress.map((sp) => (
                <div key={sp.subject}>
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      fontSize: '0.88rem',
                      fontWeight: 600,
                      marginBottom: '0.35rem',
                    }}
                  >
                    <span>{sp.subject}</span>
                    <span>
                      {sp.done}/{sp.total} ({sp.pct}%)
                    </span>
                  </div>
                  <div className="planner-progress-bar">
                    <div
                      className="planner-progress-bar__fill"
                      style={{ width: `${sp.pct}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
