import {
  ArrowRight,
  BookOpen,
  CalendarClock,
  GraduationCap,
  Layers,
  MessageSquareText,
  Moon,
  Sparkles,
  Sun,
} from 'lucide-react';
import { Badge } from '../components/Badge';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { Mascot } from '../components/Mascot';
import { useTheme } from '../context/ThemeContext';
import './WelcomePage.css';

const FEATURES = [
  {
    title: 'AI Study Tutor',
    description:
      'Break down tough concepts with clear, step-by-step explanations tailored to your pace and subject.',
    icon: MessageSquareText,
  },
  {
    title: 'Smart Notes',
    description:
      'Keep lecture notes, PDFs, and key takeaways organized in one distraction-free study space.',
    icon: BookOpen,
  },
  {
    title: 'Flashcards & Quizzes',
    description:
      'Reinforce what you learn with active recall decks and quick confidence-building practice checks.',
    icon: Layers,
  },
  {
    title: 'Study Planner',
    description:
      'Map out upcoming exams, balance weekly subjects, and stay on track without last-minute stress.',
    icon: CalendarClock,
  },
];

export function WelcomePage({ onGetStarted }) {
  const { theme, toggleTheme } = useTheme();
  const isDark = theme === 'dark';

  const scrollToFeatures = () => {
    const el = document.getElementById('features');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth' });
    }
  };

  return (
    <div className="welcome">
      <div className="welcome__glow welcome__glow--top" aria-hidden="true" />
      <div className="welcome__glow welcome__glow--bottom" aria-hidden="true" />

      <div className="welcome__container">
        <header className="welcome__nav">
          <div className="welcome__brand">
            <span className="welcome__logo" aria-hidden="true">
              <Sparkles size={20} />
            </span>
            <span className="welcome__brand-name">StudyMate AI</span>
          </div>

          <div className="welcome__nav-actions">
            <button
              type="button"
              className="welcome__theme-btn"
              onClick={toggleTheme}
              aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
              title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
            >
              {isDark ? <Sun size={16} /> : <Moon size={16} />}
              <span className="welcome__theme-label">
                {isDark ? 'Light Mode' : 'Dark Mode'}
              </span>
            </button>

            <Button size="sm" onClick={onGetStarted}>
              Get Started
            </Button>
          </div>
        </header>

        <section className="welcome__hero">
          <div className="welcome__hero-copy">
            <Badge tone="lavender">
              <Sparkles size={13} /> Cloud-Based AI Student Assistant
            </Badge>

            <h1 className="welcome__heading">
              Your Learning Journey Starts Here.
            </h1>

            <p className="welcome__subtitle">
              Meet your personal AI study companion. Learn smarter, stay
              organized, and feel confident in every exam.
            </p>

            <div className="welcome__cta-group">
              <Button className="welcome__cta-btn" onClick={onGetStarted}>
                Get Started
                <ArrowRight size={17} />
              </Button>
              <Button
                variant="secondary"
                className="welcome__cta-btn"
                onClick={scrollToFeatures}
              >
                Explore Features
              </Button>
            </div>

            <div className="welcome__highlights">
              <span className="welcome__highlight-item">
                <span className="welcome__highlight-dot" aria-hidden="true" />
                Calm Lavender Workspace
              </span>
              <span className="welcome__highlight-item">
                <span className="welcome__highlight-dot" aria-hidden="true" />
                Organized Study Tools
              </span>
              <span className="welcome__highlight-item">
                <span className="welcome__highlight-dot" aria-hidden="true" />
                Exam-Ready Focus
              </span>
            </div>
          </div>

          <div className="welcome__hero-visual">
            <div className="welcome__illustration-card">
              <div className="welcome__orbit-ring" aria-hidden="true" />

              <div className="welcome__deco-pill welcome__deco-pill--top">
                <GraduationCap size={14} color="#8065C9" />
                <span>Exam Prep Ready</span>
              </div>

              <div className="welcome__deco-pill welcome__deco-pill--right">
                <Sparkles size={14} color="#8065C9" />
                <span>Smart Companion</span>
              </div>

              <div className="welcome__mascot-stage">
                <Mascot size={150} title="Lumi, your StudyMate AI companion" />
              </div>

              <div className="welcome__mascot-caption">
                <span className="welcome__mascot-name">Meet Lumi</span>
                <span className="welcome__mascot-role">
                  Your friendly AI study companion for notes, revision, and
                  daily focus.
                </span>
              </div>
            </div>
          </div>
        </section>

        <section id="features" className="welcome__features">
          <div className="welcome__section-header">
            <Badge tone="lavender">Built for Students</Badge>
            <h2 className="welcome__section-title">
              Everything you need to study with clarity
            </h2>
            <p className="welcome__section-subtitle">
              Designed to replace scattered tabs and last-minute cramming with a
              single calm, cloud-connected workspace.
            </p>
          </div>

          <div className="welcome__features-grid">
            {FEATURES.map((feature) => {
              const Icon = feature.icon;
              return (
                <Card
                  key={feature.title}
                  interactive
                  className="welcome__feature-card"
                >
                  <div className="welcome__feature-inner">
                    <div className="welcome__feature-icon" aria-hidden="true">
                      <Icon size={22} />
                    </div>
                    <h3 className="welcome__feature-title">{feature.title}</h3>
                    <p className="welcome__feature-desc">
                      {feature.description}
                    </p>
                  </div>
                </Card>
              );
            })}
          </div>
        </section>

        <section className="welcome__bottom-cta">
          <div className="welcome__cta-banner">
            <div>
              <h2 className="welcome__cta-banner-title">
                Ready to step into your study workspace?
              </h2>
              <p className="welcome__cta-banner-text">
                Open your StudyMate AI dashboard to explore the workspace and
                check live system connectivity.
              </p>
            </div>
            <Button className="welcome__cta-btn" onClick={onGetStarted}>
              Get Started
              <ArrowRight size={17} />
            </Button>
          </div>
        </section>
      </div>
    </div>
  );
}
