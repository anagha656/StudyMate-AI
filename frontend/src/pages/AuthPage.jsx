import { useState } from 'react';
import { ArrowLeft, KeyRound, Loader2, LogIn, Mail, UserPlus } from 'lucide-react';
import { Badge } from '../components/Badge';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { Mascot } from '../components/Mascot';
import { useAuth } from '../context/AuthContext';
import './AuthPage.css';

export function AuthPage({ onBackToWelcome }) {
  const {
    isFirebaseConfigured,
    login,
    register,
    loginWithGoogle,
    resetPassword,
  } = useAuth();

  const [mode, setMode] = useState('login'); // 'login' | 'register' | 'reset'
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const switchMode = (nextMode) => {
    setMode(nextMode);
    setError('');
    setMessage('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setMessage('');

    if (!email.trim()) {
      setError('Please enter your email address.');
      return;
    }

    if (mode === 'register') {
      if (!name.trim()) {
        setError('Please enter your full name.');
        return;
      }
      if (password.length < 6) {
        setError('Password must be at least 6 characters.');
        return;
      }
      if (password !== confirmPassword) {
        setError('Passwords do not match.');
        return;
      }
    }

    if (mode === 'login' && !password) {
      setError('Please enter your password.');
      return;
    }

    setSubmitting(true);
    try {
      if (mode === 'login') {
        await login({ email: email.trim(), password });
      } else if (mode === 'register') {
        await register({ name: name.trim(), email: email.trim(), password });
      } else {
        await resetPassword(email.trim());
        setMessage(
          'Password reset email sent. Check your inbox (and spam folder) to set a new password.'
        );
      }
    } catch (err) {
      setError(err?.message || 'Authentication failed. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setError('');
    setMessage('');
    setSubmitting(true);
    try {
      await loginWithGoogle();
    } catch (err) {
      setError(err?.message || 'Google Sign-In failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="auth-page">
      <div className="auth-page__topbar">
        <Button variant="ghost" size="sm" onClick={onBackToWelcome}>
          <ArrowLeft size={16} />
          Back to Welcome
        </Button>
        <Badge tone="lavender">StudyMate AI Account</Badge>
      </div>

      <div className="auth-page__shell">
        <div className="auth-page__aside">
          <Mascot size={116} title="Lumi, StudyMate AI Mascot" />
          <h1 className="auth-page__heading">
            {mode === 'register'
              ? 'Create your StudyMate account'
              : mode === 'reset'
                ? 'Reset your password'
                : 'Sign in to continue studying'}
          </h1>
          <p className="auth-page__desc">
            Your notes, AI tutor conversations, flashcards, study schedules, and
            analytics are privately synced to your personal cloud account.
          </p>
          <ul className="auth-page__bullets">
            <li>Private per-student Firestore &amp; Storage isolation</li>
            <li>Persistent login sessions across browser reloads</li>
            <li>Password reset and Google Sign-In supported</li>
          </ul>
        </div>

        <Card
          className="auth-card"
          title={
            mode === 'register'
              ? 'Student Registration'
              : mode === 'reset'
                ? 'Forgot Password'
                : 'Student Login'
          }
          subtitle="Secured by Firebase Authentication"
        >
          {!isFirebaseConfigured && (
            <div className="alert alert--error" style={{ marginBottom: '1rem' }}>
              <span>
                Firebase Web SDK is not configured yet. Add your{' '}
                <code>VITE_FIREBASE_*</code> variables to{' '}
                <code>frontend/.env</code> and restart the frontend server.
              </span>
            </div>
          )}

          {error && (
            <div className="alert alert--error" style={{ marginBottom: '1rem' }}>
              <span>{error}</span>
            </div>
          )}

          {message && (
            <div className="alert alert--success" style={{ marginBottom: '1rem' }}>
              <span>{message}</span>
            </div>
          )}

          <div className="tabs" style={{ marginBottom: '1.1rem', width: '100%' }}>
            <button
              type="button"
              className={`tab-btn ${mode === 'login' ? 'tab-btn--active' : ''}`}
              style={{ flex: 1 }}
              onClick={() => switchMode('login')}
            >
              Sign In
            </button>
            <button
              type="button"
              className={`tab-btn ${mode === 'register' ? 'tab-btn--active' : ''}`}
              style={{ flex: 1 }}
              onClick={() => switchMode('register')}
            >
              Register
            </button>
            <button
              type="button"
              className={`tab-btn ${mode === 'reset' ? 'tab-btn--active' : ''}`}
              style={{ flex: 1 }}
              onClick={() => switchMode('reset')}
            >
              Reset
            </button>
          </div>

          <form className="auth-form" onSubmit={handleSubmit}>
            {mode === 'register' && (
              <label className="field">
                <span className="field__label">Full Name</span>
                <input
                  className="input"
                  type="text"
                  placeholder="e.g. Anagha Nayak"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  disabled={submitting}
                  required
                />
              </label>
            )}

            <label className="field">
              <span className="field__label">Email Address</span>
              <input
                className="input"
                type="email"
                placeholder="student@college.edu"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                disabled={submitting}
                required
              />
            </label>

            {mode !== 'reset' && (
              <label className="field">
                <span className="field__label">Password</span>
                <input
                  className="input"
                  type="password"
                  placeholder="Enter your password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  disabled={submitting}
                  required
                />
              </label>
            )}

            {mode === 'register' && (
              <label className="field">
                <span className="field__label">Confirm Password</span>
                <input
                  className="input"
                  type="password"
                  placeholder="Re-enter your password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  disabled={submitting}
                  required
                />
              </label>
            )}

            {mode === 'login' && (
              <div className="auth-form__row">
                <span />
                <button
                  type="button"
                  className="auth-link-btn"
                  onClick={() => switchMode('reset')}
                >
                  Forgot password?
                </button>
              </div>
            )}

            <Button
              type="submit"
              disabled={submitting || !isFirebaseConfigured}
            >
              {submitting ? (
                <Loader2 size={16} className="spin" />
              ) : mode === 'register' ? (
                <UserPlus size={16} />
              ) : mode === 'reset' ? (
                <KeyRound size={16} />
              ) : (
                <LogIn size={16} />
              )}
              {submitting
                ? 'Please wait...'
                : mode === 'register'
                  ? 'Create Account'
                  : mode === 'reset'
                    ? 'Send Password Reset Email'
                    : 'Sign In'}
            </Button>
          </form>

          {mode !== 'reset' && (
            <>
              <div className="auth-divider" style={{ margin: '1.1rem 0' }}>
                or continue with
              </div>

              <Button
                variant="secondary"
                style={{ width: '100%' }}
                onClick={handleGoogleSignIn}
                disabled={submitting || !isFirebaseConfigured}
              >
                <Mail size={16} />
                Sign in with Google
              </Button>
            </>
          )}
        </Card>
      </div>
    </div>
  );
}
