import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Calendar,
  CheckCircle2,
  Circle,
  Edit3,
  Loader2,
  Plus,
  RefreshCcw,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { Badge } from '../components/Badge';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { useAuth } from '../context/AuthContext';
import { generateStudyPlan } from '../services/api';
import {
  deleteStudyTask,
  deleteSubject,
  listStudyTasks,
  listSubjects,
  logStudySession,
  saveStudyTask,
  saveStudyTasksBatch,
  saveSubject,
  updateStudyTask,
} from '../services/firestoreService';
import './PlannerPage.css';

function todayIso() {
  return new Date().toISOString().slice(0, 10);
}

function addDaysIso(iso, days) {
  const d = new Date(`${iso}T00:00:00`);
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

function daysUntil(dateStr) {
  if (!dateStr) return null;
  const target = new Date(`${dateStr}T00:00:00`);
  const now = new Date(`${todayIso()}T00:00:00`);
  return Math.ceil((target - now) / (1000 * 60 * 60 * 24));
}

export function PlannerPage() {
  const { user } = useAuth();
  const [subjects, setSubjects] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [statusMsg, setStatusMsg] = useState('');

  // Add Subject form
  const [subName, setSubName] = useState('');
  const [subExamDate, setSubExamDate] = useState('');
  const [subPriority, setSubPriority] = useState('High');
  const [subChapters, setSubChapters] = useState('');

  // Add/Edit Task form
  const [taskTitle, setTaskTitle] = useState('');
  const [taskSubject, setTaskSubject] = useState('');
  const [taskTopic, setTaskTopic] = useState('');
  const [taskDate, setTaskDate] = useState(todayIso());
  const [taskDuration, setTaskDuration] = useState(45);
  const [taskPriority, setTaskPriority] = useState('Medium');
  const [editingTaskId, setEditingTaskId] = useState(null);

  // AI Plan generator
  const [hoursPerDay, setHoursPerDay] = useState(3);
  const [planPrefs, setPlanPrefs] = useState('');
  const [generatingPlan, setGeneratingPlan] = useState(false);
  const [planOverview, setPlanOverview] = useState(null);

  // Calendar view
  const [calendarView, setCalendarView] = useState('daily'); // 'daily' | 'weekly' | 'monthly'
  const [selectedDate, setSelectedDate] = useState(todayIso());

  const loadPlanner = useCallback(async () => {
    if (!user?.uid) return;
    setLoading(true);
    try {
      const [subs, tks] = await Promise.all([
        listSubjects(user.uid),
        listStudyTasks(user.uid),
      ]);
      setSubjects(subs);
      setTasks(tks);
    } catch (err) {
      setError(err?.message || 'Failed to load study planner.');
    } finally {
      setLoading(false);
    }
  }, [user?.uid]);

  useEffect(() => {
    loadPlanner();
  }, [loadPlanner]);

  const handleAddSubject = async (e) => {
    e.preventDefault();
    if (!subName.trim() || !user?.uid) return;
    setError('');
    try {
      await saveSubject(user.uid, {
        name: subName.trim(),
        examDate: subExamDate,
        priority: subPriority,
        chapters: subChapters
          .split(',')
          .map((c) => c.trim())
          .filter(Boolean),
      });
      setSubName('');
      setSubExamDate('');
      setSubChapters('');
      await loadPlanner();
    } catch (err) {
      setError(err?.message || 'Could not add subject.');
    }
  };

  const handleSaveTask = async (e) => {
    e.preventDefault();
    if (!taskTitle.trim() || !user?.uid) return;
    setError('');
    try {
      if (editingTaskId) {
        await updateStudyTask(user.uid, editingTaskId, {
          title: taskTitle.trim(),
          subject: taskSubject || 'General',
          topic: taskTopic.trim(),
          scheduledDate: taskDate,
          durationMinutes: Number(taskDuration) || 45,
          priority: taskPriority,
        });
        setEditingTaskId(null);
      } else {
        await saveStudyTask(user.uid, {
          title: taskTitle.trim(),
          subject: taskSubject || 'General',
          topic: taskTopic.trim(),
          scheduledDate: taskDate,
          durationMinutes: Number(taskDuration) || 45,
          priority: taskPriority,
        });
      }
      setTaskTitle('');
      setTaskTopic('');
      await loadPlanner();
    } catch (err) {
      setError(err?.message || 'Could not save study task.');
    }
  };

  const handleToggleTask = async (task) => {
    if (!user?.uid) return;
    const nextDone = !task.completed;
    try {
      await updateStudyTask(user.uid, task.id, { completed: nextDone });
      if (nextDone) {
        await logStudySession(user.uid, {
          subject: task.subject || 'General',
          topic: task.topic || task.title,
          durationMinutes: task.durationMinutes || 45,
          date: todayIso(),
        });
      }
      await loadPlanner();
    } catch (err) {
      setError(err?.message || 'Could not update task.');
    }
  };

  const handleRescheduleUnfinished = async () => {
    if (!user?.uid) return;
    const today = todayIso();
    const tomorrow = addDaysIso(today, 1);
    const overdue = tasks.filter((t) => !t.completed && t.scheduledDate < today);
    if (overdue.length === 0) {
      setStatusMsg('No overdue unfinished tasks to reschedule.');
      return;
    }
    try {
      await Promise.all(
        overdue.map((t) =>
          updateStudyTask(user.uid, t.id, { scheduledDate: tomorrow })
        )
      );
      setStatusMsg(`Rescheduled ${overdue.length} unfinished task(s) to ${tomorrow}.`);
      await loadPlanner();
    } catch (err) {
      setError(err?.message || 'Failed to reschedule tasks.');
    }
  };

  const handleGenerateAiPlan = async () => {
    if (subjects.length === 0) {
      setError('Add at least one subject first so Gemini can build your plan.');
      return;
    }
    setError('');
    setStatusMsg('');
    setGeneratingPlan(true);
    try {
      const plan = await generateStudyPlan({
        subjects,
        availableHoursPerDay: Number(hoursPerDay) || 2,
        startDate: todayIso(),
        preferences: planPrefs,
      });
      if (plan.tasks?.length) {
        await saveStudyTasksBatch(user.uid, plan.tasks);
      }
      setPlanOverview(plan);
      setStatusMsg(`Generated and saved ${plan.tasks?.length || 0} study tasks!`);
      await loadPlanner();
    } catch (err) {
      setError(err?.message || 'Failed to generate AI study plan.');
    } finally {
      setGeneratingPlan(false);
    }
  };

  const completedCount = tasks.filter((t) => t.completed).length;
  const progressPct = tasks.length
    ? Math.round((completedCount / tasks.length) * 100)
    : 0;

  const weekDates = useMemo(
    () => Array.from({ length: 7 }, (_, i) => addDaysIso(selectedDate, i)),
    [selectedDate]
  );

  const monthCells = useMemo(() => {
    const base = new Date(`${selectedDate.slice(0, 7)}-01T00:00:00`);
    const year = base.getFullYear();
    const month = base.getMonth();
    const firstWeekday = base.getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const cells = [];
    for (let i = 0; i < firstWeekday; i += 1) cells.push(null);
    for (let d = 1; d <= daysInMonth; d += 1) {
      const iso = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      cells.push(iso);
    }
    return cells;
  }, [selectedDate]);

  const dailyTasks = tasks.filter((t) => t.scheduledDate === selectedDate);

  return (
    <div className="page-stack">
      {error && <div className="alert alert--error">{error}</div>}
      {statusMsg && <div className="alert alert--success">{statusMsg}</div>}

      <Card
        title="Exam Countdowns & Progress"
        subtitle={`${completedCount} of ${tasks.length} study tasks completed (${progressPct}%)`}
        action={
          <Button variant="secondary" size="sm" onClick={handleRescheduleUnfinished}>
            <RefreshCcw size={15} /> Reschedule Overdue
          </Button>
        }
      >
        <div className="planner-progress-bar" style={{ marginBottom: '1rem' }}>
          <div
            className="planner-progress-bar__fill"
            style={{ width: `${progressPct}%` }}
          />
        </div>

        {subjects.length === 0 ? (
          <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>
            Add your subjects and exam dates below to track countdowns and generate an AI schedule.
          </p>
        ) : (
          <div className="planner-exams">
            {subjects.map((sub) => {
              const days = daysUntil(sub.examDate);
              return (
                <div key={sub.id} className="exam-chip">
                  <div className="exam-chip__top">
                    <span className="exam-chip__title">{sub.name}</span>
                    <button
                      type="button"
                      className="tutor-history__del"
                      onClick={() => deleteSubject(user.uid, sub.id).then(loadPlanner)}
                      aria-label="Delete subject"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                  <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
                    <Badge tone={sub.priority === 'High' ? 'danger' : 'lavender'}>
                      {sub.priority}
                    </Badge>
                    {sub.examDate && <Badge tone="lavender">{sub.examDate}</Badge>}
                  </div>
                  <span className="exam-chip__countdown">
                    {days === null
                      ? 'No exam date set'
                      : days > 0
                        ? `${days} day${days === 1 ? '' : 's'} remaining`
                        : days === 0
                          ? 'Exam is today!'
                          : 'Exam date passed'}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </Card>

      <div className="grid-2">
        <Card title="Add Subject & Exam Date" subtitle="Organize your syllabus">
          <form className="auth-form" onSubmit={handleAddSubject}>
            <label className="field">
              <span className="field__label">Subject Name</span>
              <input
                className="input"
                placeholder="e.g. Database Management Systems"
                value={subName}
                onChange={(e) => setSubName(e.target.value)}
                required
              />
            </label>
            <div className="grid-2">
              <label className="field">
                <span className="field__label">Exam Date</span>
                <input
                  className="input"
                  type="date"
                  value={subExamDate}
                  onChange={(e) => setSubExamDate(e.target.value)}
                />
              </label>
              <label className="field">
                <span className="field__label">Priority</span>
                <select
                  className="select"
                  value={subPriority}
                  onChange={(e) => setSubPriority(e.target.value)}
                >
                  <option value="High">High</option>
                  <option value="Medium">Medium</option>
                  <option value="Low">Low</option>
                </select>
              </label>
            </div>
            <label className="field">
              <span className="field__label">Chapters / Topics (comma-separated)</span>
              <input
                className="input"
                placeholder="Normalization, Indexing, Transactions"
                value={subChapters}
                onChange={(e) => setSubChapters(e.target.value)}
              />
            </label>
            <Button type="submit">
              <Plus size={16} /> Add Subject
            </Button>
          </form>
        </Card>

        <Card
          title="AI Revision Schedule Generator"
          subtitle="Build a personalized Gemini study plan from your subjects"
        >
          <div className="auth-form">
            <label className="field">
              <span className="field__label">Available Study Hours / Day</span>
              <input
                className="input"
                type="number"
                min="0.5"
                max="16"
                step="0.5"
                value={hoursPerDay}
                onChange={(e) => setHoursPerDay(e.target.value)}
              />
            </label>
            <label className="field">
              <span className="field__label">Study Preferences (optional)</span>
              <input
                className="input"
                placeholder="e.g. Focus on numericals in the morning"
                value={planPrefs}
                onChange={(e) => setPlanPrefs(e.target.value)}
              />
            </label>
            <Button onClick={handleGenerateAiPlan} disabled={generatingPlan}>
              {generatingPlan ? (
                <Loader2 size={16} className="spin" />
              ) : (
                <Sparkles size={16} />
              )}
              {generatingPlan ? 'Generating Plan...' : 'Generate AI Revision Plan'}
            </Button>
            {planOverview && (
              <div className="alert alert--info" style={{ flexDirection: 'column' }}>
                <strong>{planOverview.overview}</strong>
                {planOverview.strategy_tips?.length > 0 && (
                  <ul style={{ margin: '0.25rem 0 0', paddingLeft: '1.1rem' }}>
                    {planOverview.strategy_tips.map((tip, i) => (
                      <li key={i}>{tip}</li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>
        </Card>
      </div>

      <Card
        title="Schedule & Calendar"
        subtitle="Switch between daily, weekly, and monthly views"
        action={
          <div className="tabs">
            {['daily', 'weekly', 'monthly'].map((v) => (
              <button
                key={v}
                type="button"
                className={`tab-btn ${calendarView === v ? 'tab-btn--active' : ''}`}
                onClick={() => setCalendarView(v)}
              >
                {v.charAt(0).toUpperCase() + v.slice(1)}
              </button>
            ))}
          </div>
        }
      >
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            gap: '0.75rem',
            marginBottom: '1rem',
          }}
        >
          <Calendar size={18} color="var(--color-primary)" />
          <input
            className="input"
            type="date"
            style={{ width: '180px' }}
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
          />
        </div>

        {calendarView === 'monthly' && (
          <div className="calendar-grid">
            {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
              <div key={d} className="calendar-head">
                {d}
              </div>
            ))}
            {monthCells.map((iso, idx) =>
              !iso ? (
                <div key={`empty-${idx}`} className="calendar-cell calendar-cell--empty" />
              ) : (
                <button
                  key={iso}
                  type="button"
                  onClick={() => {
                    setSelectedDate(iso);
                    setCalendarView('daily');
                  }}
                  className={`calendar-cell ${
                    selectedDate === iso ? 'calendar-cell--selected' : ''
                  }`}
                >
                  <span className="calendar-cell__day">{Number(iso.slice(8))}</span>
                  <div className="calendar-dot-list">
                    {tasks
                      .filter((t) => t.scheduledDate === iso)
                      .slice(0, 2)
                      .map((t) => (
                        <span key={t.id} className="calendar-pill">
                          {t.title}
                        </span>
                      ))}
                  </div>
                </button>
              )
            )}
          </div>
        )}

        {calendarView === 'weekly' && (
          <div className="grid-2">
            {weekDates.map((iso) => {
              const dayItems = tasks.filter((t) => t.scheduledDate === iso);
              return (
                <div key={iso} className="exam-chip">
                  <div className="exam-chip__top">
                    <span className="exam-chip__title">{iso}</span>
                    <Badge tone="lavender">{dayItems.length} task(s)</Badge>
                  </div>
                  {dayItems.length === 0 ? (
                    <span className="task-row__meta">No tasks scheduled</span>
                  ) : (
                    dayItems.map((t) => (
                      <div key={t.id} className="task-row__meta">
                        • {t.title} ({t.durationMinutes}m)
                      </div>
                    ))
                  )}
                </div>
              );
            })}
          </div>
        )}

        {calendarView === 'daily' && (
          <div className="task-list">
            {loading ? (
              <p style={{ color: 'var(--text-muted)' }}>Loading tasks...</p>
            ) : dailyTasks.length === 0 ? (
              <div className="empty-state">
                <p className="empty-state__title">No tasks on {selectedDate}</p>
                <p className="empty-state__text">
                  Add a study task below or generate an AI revision plan.
                </p>
              </div>
            ) : (
              dailyTasks.map((task) => (
                <div
                  key={task.id}
                  className={`task-row ${task.completed ? 'task-row--done' : ''}`}
                >
                  <div className="task-row__left">
                    <button
                      type="button"
                      className="tutor-history__del"
                      onClick={() => handleToggleTask(task)}
                      aria-label="Toggle task completion"
                    >
                      {task.completed ? (
                        <CheckCircle2 size={20} color="var(--color-success)" />
                      ) : (
                        <Circle size={20} color="var(--color-primary)" />
                      )}
                    </button>
                    <div>
                      <div className="task-row__title">{task.title}</div>
                      <div className="task-row__meta">
                        {task.subject}
                        {task.topic ? ` · ${task.topic}` : ''} · {task.durationMinutes} mins ·{' '}
                        {task.priority}
                      </div>
                    </div>
                  </div>
                  <div className="task-row__actions">
                    <button
                      type="button"
                      className="tutor-history__del"
                      onClick={() => {
                        setEditingTaskId(task.id);
                        setTaskTitle(task.title);
                        setTaskSubject(task.subject);
                        setTaskTopic(task.topic || '');
                        setTaskDate(task.scheduledDate);
                        setTaskDuration(task.durationMinutes);
                        setTaskPriority(task.priority);
                      }}
                      aria-label="Edit task"
                    >
                      <Edit3 size={15} />
                    </button>
                    <button
                      type="button"
                      className="tutor-history__del"
                      onClick={() => deleteStudyTask(user.uid, task.id).then(loadPlanner)}
                      aria-label="Delete task"
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        )}
      </Card>

      <Card
        title={editingTaskId ? 'Edit Study Task' : 'Create Daily Study Task'}
        subtitle="Tasks are saved to Firestore"
      >
        <form className="auth-form" onSubmit={handleSaveTask}>
          <div className="grid-3">
            <label className="field">
              <span className="field__label">Task Title</span>
              <input
                className="input"
                placeholder="Revise B-Trees & Practice 5 Problems"
                value={taskTitle}
                onChange={(e) => setTaskTitle(e.target.value)}
                required
              />
            </label>
            <label className="field">
              <span className="field__label">Subject</span>
              <input
                className="input"
                placeholder="DBMS"
                value={taskSubject}
                onChange={(e) => setTaskSubject(e.target.value)}
              />
            </label>
            <label className="field">
              <span className="field__label">Topic</span>
              <input
                className="input"
                placeholder="Indexing"
                value={taskTopic}
                onChange={(e) => setTaskTopic(e.target.value)}
              />
            </label>
          </div>
          <div className="grid-3">
            <label className="field">
              <span className="field__label">Scheduled Date</span>
              <input
                className="input"
                type="date"
                value={taskDate}
                onChange={(e) => setTaskDate(e.target.value)}
                required
              />
            </label>
            <label className="field">
              <span className="field__label">Duration (minutes)</span>
              <input
                className="input"
                type="number"
                min="10"
                max="360"
                value={taskDuration}
                onChange={(e) => setTaskDuration(e.target.value)}
              />
            </label>
            <label className="field">
              <span className="field__label">Priority</span>
              <select
                className="select"
                value={taskPriority}
                onChange={(e) => setTaskPriority(e.target.value)}
              >
                <option value="High">High</option>
                <option value="Medium">Medium</option>
                <option value="Low">Low</option>
              </select>
            </label>
          </div>
          <div style={{ display: 'flex', gap: '0.65rem' }}>
            <Button type="submit">
              <Plus size={16} /> {editingTaskId ? 'Update Task' : 'Add Study Task'}
            </Button>
            {editingTaskId && (
              <Button
                variant="secondary"
                onClick={() => {
                  setEditingTaskId(null);
                  setTaskTitle('');
                  setTaskTopic('');
                }}
              >
                Cancel
              </Button>
            )}
          </div>
        </form>
      </Card>
    </div>
  );
}
