import { LogOut, Menu, Moon, Sun } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import './Header.css';

export function Header({ title, onOpenMobileMenu, onOpenProfile }) {
  const { theme, toggleTheme } = useTheme();
  const { user, profile, logout } = useAuth();
  const isDark = theme === 'dark';

  const displayName =
    profile?.displayName || user?.displayName || user?.email?.split('@')[0] || 'Student';
  const photoURL = profile?.photoURL || user?.photoURL || '';
  const initial = displayName.charAt(0).toUpperCase();

  return (
    <header className="header">
      <div className="header__left">
        <button
          type="button"
          className="header__menu-btn"
          onClick={onOpenMobileMenu}
          aria-label="Open navigation menu"
        >
          <Menu size={20} />
        </button>
        <h1 className="header__title">{title}</h1>
      </div>

      <div className="header__actions">
        <button
          type="button"
          className="header__theme-btn"
          onClick={toggleTheme}
          aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
          title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
        >
          {isDark ? <Sun size={16} /> : <Moon size={16} />}
          <span className="header__theme-label">
            {isDark ? 'Light' : 'Dark'}
          </span>
        </button>

        {user && (
          <>
            <button
              type="button"
              className="header__user-btn"
              onClick={onOpenProfile}
              title="Profile & Settings"
            >
              {photoURL ? (
                <img
                  src={photoURL}
                  alt={displayName}
                  className="header__avatar"
                />
              ) : (
                <span className="header__avatar">{initial}</span>
              )}
              <span className="header__user-name">{displayName}</span>
            </button>

            <button
              type="button"
              className="header__logout-btn"
              onClick={logout}
              aria-label="Log out"
              title="Log out"
            >
              <LogOut size={16} />
              <span className="header__logout-label">Logout</span>
            </button>
          </>
        )}
      </div>
    </header>
  );
}
