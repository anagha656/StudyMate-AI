import { useCallback, useEffect, useState } from 'react';
import {
  ArrowRight,
  BarChart3,
  BookOpen,
  CalendarClock,
  Compass,
  Layers,
  MessageSquareText,
  RefreshCw,
  Server,
  Sparkles,
  Users,
} from 'lucide-react';
import { Badge } from '../components/Badge';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { Mascot } from '../components/Mascot';
import { useAuth } from '../context/AuthContext';
import { fetchHealthStatus } from '../services/api';
import {
  listNotes,
  listQuizHistory,
  listStudyTasks,
} from '../services/firestoreService';
import './DashboardPage.css';

const FEATURE_CARDS = [
  {
    id: 'tutor',
    title: 'AI Study Assistant',
    badge: 'Gemini & Voice',
    icon: MessageSquareText,
    description:
      'Ask academic questions by text or voice and get clear, step-by-step explanations with examples.',
  },
  {
    id: 'planner',
    title: 'Study Planner',
    badge: 'Schedule',
    icon: CalendarClock,
    description:
      'Track exam countdowns, manage daily tasks, and generate personalized Gemini revision schedules.',
  },
  {
    id: 'notes',
    title: 'My Notes',
    badge: 'PDF & Summaries',
    icon: BookOpen,
    description:
      'Upload lecture PDFs, generate short or detailed summaries, extract definitions, and save notes.',
  },
  {
    id: 'predictor',
    title: 'Topic Predictor',
    badge: 'Document Insights',
    icon: Compass,
    description:
      'Analyze multiple course PDFs to surface repeated concepts, chapter priorities, and practice questions.',
  },
  {
    id: 'flashcards',
    title: 'Practice & Revision',
    badge: 'Flashcards & Quizzes',
    icon: Layers,
    description:
      'Flip interactive flashcards and take Gemini-generated multiple-choice quizzes with explanations.',
  },
  {
    id: 'forum',
    title: 'Doubt Forum',
    badge: 'Community',
    icon: Users,
    description:
      'Post academic doubts, discuss solutions with classmates, upvote helpful answers, and collaborate.',
  },
  {
    id: 'analytics',
    title: 'Progress Analytics',
    badge: 'Insights',
    icon: BarChart3,
    description:
      'Track completed study tasks, weekly minutes, subject progress, and quiz performance trends.',
  },
];

export function DashboardPage({ onNavigate }) {
  const { user, profile } = useAuth();
  const [health, setHealth] = useState(null);
  const [status, setStatus] = useState('loading');
  const [errorMsg, setErrorMsg] = useState('');
  const [stats, setStats] = useState({ tasksDone: 0, tasksTotal: 0, notes: 0, quizzes: 0 });

  const checkBackend = useCallback(async () => {
    setStatus('loading');
    setErrorMsg('');
    try {
      const data = await fetchHealthStatus();
      setHealth(data);
      setStatus('online');
    } catch (err) {
      setHealth(null);
      setStatus('offline');
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Unable to reach Flask backend at /api/health.'
      );
    }
  }, []);

  useEffect(() => {
    checkBackend();
  }, [checkBackend]);

  useEffect(() => {
    if (!user?.uid) return;
    Promise.all([
      listStudyTasks(user.uid),
      listNotes(user.uid),
      listQuizHistory(user.uid),
    ])
      .then(([tasks, notes, quizzes]) => {
        setStats({
          tasksDone: tasks.filter((t) => t.completed).length,
          tasksTotal: tasks.length,
          notes: notes.length,
          quizzes: quizzes.length,
        });
      })
      .catch(() => {});
  }, [user?.uid]);

  const statusBadge =
    status === 'online' ? (
      <Badge tone="success">Connected</Badge>
    ) : status === 'loading' ? (
      <Badge tone="warning">Checking...</Badge>
    ) : (
      <Badge tone="danger">Offline</Badge>
    );

  const firstName =
    (profile?.displayName || user?.displayName || 'Student').split(' ')[0];

  return (
    <div className="dashboard">
      <section className="hero-card">
        <div className="hero-card__content">
          <div>
            <Badge tone="lavender">
              <Sparkles size={13} /> Study Workspace
            </Badge>
          </div>
          <h2 className="hero-card__title">Welcome back, {firstName}</h2>
          <p className="hero-card__text">
            Organize your coursework, summarize lecture PDFs, practice with
            flashcards, and prepare for exams with Lumi by your side.
          </p>
          <div className="hero-card__actions">
            <Button onClick={() => onNavigate('tutor')}>
              Open AI Study Assistant
              <ArrowRight size={16} />
            </Button>
            <Button
              variant="secondary"
              onClick={checkBackend}
              disabled={status === 'loading'}
            >
              <RefreshCw size={16} />
              {status === 'loading' ? 'Checking Connection...' : 'Check Server Health'}
            </Button>
          </div>
        </div>

        <div className="hero-card__mascot">
          <Mascot size={108} title="Lumi, the StudyMate AI Mascot" />
          <span className="hero-card__mascot-caption">Lumi · Study Companion</span>
        </div>
      </section>

      <div className="dashboard__grid">
        <Card
          title="System Connection"
          subtitle="Live status from the StudyMate AI backend"
          action={statusBadge}
        >
          <div className="status-list">
            <div className="status-row">
              <span className="status-row__label">API Service</span>
              <span className="status-row__value">
                {health?.service || (status === 'offline' ? 'Not reachable' : 'Checking...')}
              </span>
            </div>
            <div className="status-row">
              <span className="status-row__label">Gemini AI Engine</span>
              <span className="status-row__value">
                {health
                  ? health.integrations?.geminiConfigured
                    ? `Ready (${health.model})`
                    : 'Awaiting API key'
                  : 'Waiting for backend'}
              </span>
            </div>
            <div className="status-row">
              <span className="status-row__label">Firebase Cloud</span>
              <span className="status-row__value">
                {health
                  ? health.integrations?.firebaseConfigured
                    ? 'Configured'
                    : 'Awaiting project config'
                  : 'Waiting for backend'}
              </span>
            </div>
          </div>

          {status === 'offline' ? (
            <div className="status-error">
              <Server size={14} style={{ verticalAlign: 'middle', marginRight: 6 }} />
              {errorMsg}
            </div>
          ) : (
            <p className="status-note">
              Your credentials and Gemini API requests remain protected
              server-side and are never exposed to the browser.
            </p>
          )}
        </Card>

        <Card
          title="Your Study Snapshot"
          subtitle="Live counts from your Firestore workspace"
        >
          <div className="stack-list">
            <div className="stack-item">
              <span className="stack-item__name">Tasks Completed</span>
              <span className="stack-item__value">
                {stats.tasksDone} / {stats.tasksTotal}
              </span>
            </div>
            <div className="stack-item">
              <span className="stack-item__name">Saved Notes</span>
              <span className="stack-item__value">{stats.notes}</span>
            </div>
            <div className="stack-item">
              <span className="stack-item__name">Quizzes Taken</span>
              <span className="stack-item__value">{stats.quizzes}</span>
            </div>
            <div className="stack-item">
              <span className="stack-item__name">Companion</span>
              <span className="stack-item__value">Lumi AI</span>
            </div>
          </div>
        </Card>
      </div>

      <section className="features-grid" aria-label="StudyMate AI Features">
        {FEATURE_CARDS.map((feature) => {
          const Icon = feature.icon;
          return (
            <Card
              key={feature.id}
              title={feature.title}
              action={<Badge tone="lavender">{feature.badge}</Badge>}
              interactive
            >
              <p className="feature-item__desc">{feature.description}</p>
              <div className="feature-item__footer">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => onNavigate(feature.id)}
                >
                  <Icon size={15} />
                  Open {feature.title}
                </Button>
              </div>
            </Card>
          );
        })}
      </section>
    </div>
  );
}
