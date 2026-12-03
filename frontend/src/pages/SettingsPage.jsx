import { useEffect, useState } from 'react';
import { Camera, KeyRound, Loader2, LogOut, Moon, Save, Sun } from 'lucide-react';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { uploadProfilePicture } from '../services/firestoreService';

export function SettingsPage() {
  const { user, profile, saveProfile, changePassword, logout } = useAuth();
  const { theme, setTheme } = useTheme();

  const [displayName, setDisplayName] = useState('');
  const [college, setCollege] = useState('');
  const [course, setCourse] = useState('');
  const [semester, setSemester] = useState('');
  const [bio, setBio] = useState('');
  const [dailyGoalMinutes, setDailyGoalMinutes] = useState(120);
  const [notifications, setNotifications] = useState({
    examReminders: true,
    dailyStudyDigest: true,
    forumReplies: true,
  });

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [saving, setSaving] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [changingPass, setChangingPass] = useState(false);
  const [error, setError] = useState('');
  const [statusMsg, setStatusMsg] = useState('');

  useEffect(() => {
    setDisplayName(profile?.displayName || user?.displayName || '');
    setCollege(profile?.college || '');
    setCourse(profile?.course || '');
    setSemester(profile?.semester || '');
    setBio(profile?.bio || '');
    setDailyGoalMinutes(profile?.preferences?.dailyGoalMinutes || 120);
    setNotifications({
      examReminders: profile?.preferences?.notifications?.examReminders ?? true,
      dailyStudyDigest: profile?.preferences?.notifications?.dailyStudyDigest ?? true,
      forumReplies: profile?.preferences?.notifications?.forumReplies ?? true,
    });
  }, [profile, user]);

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setError('');
    setStatusMsg('');
    setSaving(true);
    try {
      await saveProfile({
        displayName: displayName.trim(),
        college: college.trim(),
        course: course.trim(),
        semester: semester.trim(),
        bio: bio.trim(),
        preferences: {
          theme,
          dailyGoalMinutes: Number(dailyGoalMinutes) || 120,
          notifications,
        },
      });
      setStatusMsg('Profile and preferences saved.');
    } catch (err) {
      setError(err?.message || 'Could not update profile.');
    } finally {
      setSaving(false);
    }
  };

  const handlePhotoUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file || !user?.uid) return;
    setError('');
    setStatusMsg('');
    setUploadingPhoto(true);
    try {
      const photoURL = await uploadProfilePicture(user.uid, file);
      await saveProfile({ photoURL });
      setStatusMsg('Profile picture updated!');
    } catch (err) {
      setError(err?.message || 'Profile picture upload failed.');
    } finally {
      setUploadingPhoto(false);
      e.target.value = '';
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    if (newPassword.length < 6) {
      setError('New password must be at least 6 characters.');
      return;
    }
    setError('');
    setStatusMsg('');
    setChangingPass(true);
    try {
      await changePassword({ currentPassword, newPassword });
      setCurrentPassword('');
      setNewPassword('');
      setStatusMsg('Password updated successfully.');
    } catch (err) {
      setError(
        err?.message ||
          'Could not change password. Make sure your current password is correct.'
      );
    } finally {
      setChangingPass(false);
    }
  };

  const isPasswordUser = user?.providerData?.some(
    (p) => p.providerId === 'password'
  );

  return (
    <div className="page-stack">
      {error && <div className="alert alert--error">{error}</div>}
      {statusMsg && <div className="alert alert--success">{statusMsg}</div>}

      <div className="grid-2">
        <Card title="Student Profile" subtitle="Edit your academic profile and avatar">
          <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', marginBottom: '1rem' }}>
            {profile?.photoURL || user?.photoURL ? (
              <img
                src={profile?.photoURL || user?.photoURL}
                alt={displayName}
                style={{
                  width: 64,
                  height: 64,
                  borderRadius: '50%',
                  objectFit: 'cover',
                  border: '2px solid var(--color-primary)',
                }}
              />
            ) : (
              <div
                style={{
                  width: 64,
                  height: 64,
                  borderRadius: '50%',
                  backgroundColor: 'var(--color-primary-soft)',
                  color: 'var(--color-primary)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: '1.5rem',
                  fontWeight: 700,
                }}
              >
                {(displayName || 'S').charAt(0).toUpperCase()}
              </div>
            )}

            <label className="btn btn--secondary btn--sm" style={{ cursor: 'pointer' }}>
              {uploadingPhoto ? (
                <Loader2 size={15} className="spin" />
              ) : (
                <Camera size={15} />
              )}
              {uploadingPhoto ? 'Uploading...' : 'Upload Photo'}
              <input
                type="file"
                accept="image/*"
                style={{ display: 'none' }}
                onChange={handlePhotoUpload}
                disabled={uploadingPhoto}
              />
            </label>
          </div>

          <form className="auth-form" onSubmit={handleSaveProfile}>
            <label className="field">
              <span className="field__label">Full Name</span>
              <input
                className="input"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                required
              />
            </label>
            <div className="grid-2">
              <label className="field">
                <span className="field__label">College / University</span>
                <input
                  className="input"
                  placeholder="e.g. ABC Institute of Technology"
                  value={college}
                  onChange={(e) => setCollege(e.target.value)}
                />
              </label>
              <label className="field">
                <span className="field__label">Course &amp; Semester</span>
                <input
                  className="input"
                  placeholder="e.g. B.Tech CSE · Sem 6"
                  value={`${course}${semester ? ` · ${semester}` : ''}`}
                  onChange={(e) => {
                    setCourse(e.target.value);
                    setSemester('');
                  }}
                />
              </label>
            </div>
            <label className="field">
              <span className="field__label">Bio / Study Focus</span>
              <textarea
                className="textarea"
                rows={2}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
              />
            </label>
            <label className="field">
              <span className="field__label">Daily Study Goal (minutes)</span>
              <input
                className="input"
                type="number"
                min="15"
                max="720"
                value={dailyGoalMinutes}
                onChange={(e) => setDailyGoalMinutes(e.target.value)}
              />
            </label>
            <Button type="submit" disabled={saving}>
              {saving ? <Loader2 size={16} className="spin" /> : <Save size={16} />}
              {saving ? 'Saving...' : 'Save Profile & Preferences'}
            </Button>
          </form>
        </Card>

        <div className="page-stack">
          <Card title="Appearance & Notifications" subtitle="Customize your workspace">
            <div className="auth-form">
              <div className="tabs">
                <button
                  type="button"
                  className={`tab-btn ${theme === 'light' ? 'tab-btn--active' : ''}`}
                  onClick={() => setTheme('light')}
                >
                  <Sun size={14} style={{ verticalAlign: 'middle', marginRight: 6 }} />
                  Lavender Light
                </button>
                <button
                  type="button"
                  className={`tab-btn ${theme === 'dark' ? 'tab-btn--active' : ''}`}
                  onClick={() => setTheme('dark')}
                >
                  <Moon size={14} style={{ verticalAlign: 'middle', marginRight: 6 }} />
                  Lavender Dark
                </button>
              </div>

              {[
                { key: 'examReminders', label: 'Exam countdown reminders' },
                { key: 'dailyStudyDigest', label: 'Daily study goal summary' },
                { key: 'forumReplies', label: 'Doubt forum reply alerts' },
              ].map((item) => (
                <label
                  key={item.key}
                  style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', cursor: 'pointer' }}
                >
                  <input
                    type="checkbox"
                    checked={Boolean(notifications[item.key])}
                    onChange={(e) =>
                      setNotifications((prev) => ({
                        ...prev,
                        [item.key]: e.target.checked,
                      }))
                    }
                  />
                  <span>{item.label}</span>
                </label>
              ))}
            </div>
          </Card>

          <Card title="Account Security" subtitle="Update password or sign out">
            {isPasswordUser ? (
              <form className="auth-form" onSubmit={handleChangePassword}>
                <label className="field">
                  <span className="field__label">Current Password</span>
                  <input
                    className="input"
                    type="password"
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    required
                  />
                </label>
                <label className="field">
                  <span className="field__label">New Password</span>
                  <input
                    className="input"
                    type="password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    required
                  />
                </label>
                <Button type="submit" variant="secondary" disabled={changingPass}>
                  <KeyRound size={15} />
                  {changingPass ? 'Updating...' : 'Change Password'}
                </Button>
              </form>
            ) : (
              <p style={{ fontSize: '0.88rem', color: 'var(--text-muted)', marginBottom: '0.9rem' }}>
                You signed in with Google. Manage your password through your Google Account settings.
              </p>
            )}

            <div style={{ marginTop: '1rem', paddingTop: '1rem', borderTop: '1px solid var(--border-subtle)' }}>
              <Button variant="secondary" onClick={logout}>
                <LogOut size={16} /> Sign Out of StudyMate AI
              </Button>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
