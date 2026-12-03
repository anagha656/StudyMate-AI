import {
  BarChart3,
  BookOpen,
  CalendarClock,
  ChevronLeft,
  ChevronRight,
  Compass,
  Home,
  Layers,
  LayoutDashboard,
  MessageSquareText,
  Settings,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import './Sidebar.css';

export const NAV_ITEMS = [
  { id: 'overview', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'tutor', label: 'AI Study Assistant', icon: MessageSquareText },
  { id: 'planner', label: 'Study Planner', icon: CalendarClock },
  { id: 'notes', label: 'My Notes', icon: BookOpen },
  { id: 'predictor', label: 'Topic Predictor', icon: Compass },
  { id: 'flashcards', label: 'Practice & Revision', icon: Layers },
  { id: 'forum', label: 'Doubt Forum', icon: Users },
  { id: 'analytics', label: 'Progress Analytics', icon: BarChart3 },
  { id: 'settings', label: 'Profile & Settings', icon: Settings },
];

export function Sidebar({
  activeItem,
  onSelectItem,
  isCollapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
  onReturnHome,
}) {
  return (
    <>
      {mobileOpen && (
        <div
          className="sidebar-backdrop"
          onClick={onCloseMobile}
          aria-hidden="true"
        />
      )}

      <aside
        className={`sidebar ${isCollapsed ? 'sidebar--collapsed' : ''} ${
          mobileOpen ? 'sidebar--mobile-open' : ''
        }`.trim()}
        aria-label="Primary Navigation"
      >
        <div className="sidebar__top">
          <div className="sidebar__brand">
            <div className="sidebar__brand-left">
              <div className="sidebar__logo" aria-hidden="true">
                <Sparkles size={20} />
              </div>
              {(!isCollapsed || mobileOpen) && (
                <div className="sidebar__brand-text">
                  <span className="sidebar__title">StudyMate AI</span>
                  <span className="sidebar__subtitle">Student Assistant</span>
                </div>
              )}
            </div>

            <button
              type="button"
              className="sidebar__collapse-btn"
              onClick={onToggleCollapse}
              aria-label={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              title={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            >
              {isCollapsed ? <ChevronRight size={16} /> : <ChevronLeft size={16} />}
            </button>

            <button
              type="button"
              className="sidebar__close-mobile"
              onClick={onCloseMobile}
              aria-label="Close navigation menu"
            >
              <X size={16} />
            </button>
          </div>

          <nav className="sidebar__nav">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activeItem === item.id;
              const showText = !isCollapsed || mobileOpen;

              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    onSelectItem(item.id);
                    onCloseMobile();
                  }}
                  className={`sidebar__link ${
                    isActive ? 'sidebar__link--active' : ''
                  }`.trim()}
                  title={!showText ? item.label : undefined}
                  aria-current={isActive ? 'page' : undefined}
                >
                  <span className="sidebar__link-icon">
                    <Icon size={19} />
                  </span>
                  {showText && (
                    <span className="sidebar__link-label">{item.label}</span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="sidebar__bottom">
          {onReturnHome && (
            <button
              type="button"
              className="sidebar__link sidebar__home-btn"
              onClick={() => {
                onReturnHome();
                onCloseMobile();
              }}
              title={isCollapsed && !mobileOpen ? 'Welcome Page' : undefined}
            >
              <span className="sidebar__link-icon">
                <Home size={18} />
              </span>
              {(!isCollapsed || mobileOpen) && (
                <span className="sidebar__link-label">Welcome Page</span>
              )}
            </button>
          )}
        </div>
      </aside>
    </>
  );
}
