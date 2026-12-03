import { ArrowLeft } from 'lucide-react';
import { Badge } from '../components/Badge';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { Mascot } from '../components/Mascot';
import './PlannedPage.css';

const MODULE_INFO = {
  tutor: {
    title: 'AI Study Assistant',
    badge: 'Tutor',
    description:
      'Your interactive AI study tutor will live here—ready to answer questions, walk through problem sets, and explain complex topics step by step once connected to your account.',
  },
  notes: {
    title: 'My Notes',
    badge: 'Library',
    description:
      'Upload lecture PDFs, slides, and class notes here so you can organize every subject and ask grounded questions directly from your study materials.',
  },
  flashcards: {
    title: 'Practice & Revision',
    badge: 'Active Recall',
    description:
      'Create smart flashcard decks and practice quizzes from your coursework to strengthen memory and test your readiness before exams.',
  },
  planner: {
    title: 'Study Planner',
    badge: 'Schedule',
    description:
      'Plan weekly revision blocks, track upcoming exam dates, and keep your study routine organized across all your subjects.',
  },
};

export function PlannedPage({ moduleId, onBack }) {
  const info = MODULE_INFO[moduleId] || MODULE_INFO.tutor;

  return (
    <div className="planned-page">
      <Card
        title={info.title}
        subtitle="StudyMate AI Workspace"
        action={<Badge tone="lavender">{info.badge}</Badge>}
      >
        <div className="planned-page__body">
          <Mascot size={84} title="StudyMate AI Mascot" />
          <div className="planned-page__copy">
            <p className="planned-page__text">{info.description}</p>
            <div className="planned-page__actions">
              <Button variant="primary" onClick={onBack}>
                <ArrowLeft size={16} />
                Back to Dashboard
              </Button>
            </div>
          </div>
        </div>
      </Card>
    </div>
  );
}
