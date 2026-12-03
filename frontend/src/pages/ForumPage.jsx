import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Edit3,
  Flag,
  MessageCircle,
  Plus,
  Search,
  Send,
  ThumbsUp,
  Trash2,
} from 'lucide-react';
import { Badge } from '../components/Badge';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { useAuth } from '../context/AuthContext';
import {
  addForumReply,
  createForumPost,
  deleteForumPost,
  deleteForumReply,
  listForumPosts,
  listForumReplies,
  reportForumPost,
  toggleForumPostLike,
  updateForumPost,
} from '../services/firestoreService';
import './ForumPage.css';

const CATEGORIES = ['Concept Doubt', 'Exam Prep', 'Assignment Help', 'Study Tip'];

export function ForumPage() {
  const { user, profile } = useAuth();
  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [statusMsg, setStatusMsg] = useState('');

  // Search & filter
  const [search, setSearch] = useState('');
  const [filterCategory, setFilterCategory] = useState('All');

  // Create / Edit Post
  const [editingId, setEditingId] = useState(null);
  const [title, setTitle] = useState('');
  const [subject, setSubject] = useState('');
  const [category, setCategory] = useState(CATEGORIES[0]);
  const [description, setDescription] = useState('');

  // Expanded replies per post
  const [expandedPostId, setExpandedPostId] = useState(null);
  const [repliesMap, setRepliesMap] = useState({});
  const [replyDraft, setReplyDraft] = useState('');

  const authorProfile = {
    uid: user?.uid,
    displayName: profile?.displayName || user?.displayName || 'Student',
    email: user?.email || '',
    photoURL: profile?.photoURL || user?.photoURL || '',
  };

  const loadPosts = useCallback(async () => {
    if (!user?.uid) return;
    setLoading(true);
    try {
      setPosts(await listForumPosts(user.uid));
    } catch (err) {
      setError(err?.message || 'Could not load forum posts.');
    } finally {
      setLoading(false);
    }
  }, [user?.uid]);

  useEffect(() => {
    loadPosts();
  }, [loadPosts]);

  const handleSavePost = async (e) => {
    e.preventDefault();
    if (title.trim().length < 3 || description.trim().length < 5) {
      setError('Enter a clear title (min 3 chars) and description (min 5 chars).');
      return;
    }
    setError('');
    setStatusMsg('');
    try {
      if (editingId) {
        await updateForumPost(editingId, {
          title,
          description,
          subject: subject || 'General',
          category,
        });
        setEditingId(null);
        setStatusMsg('Post updated.');
      } else {
        await createForumPost(authorProfile, {
          title,
          description,
          subject: subject || 'General',
          category,
        });
        setStatusMsg('Doubt posted to the student forum!');
      }
      setTitle('');
      setSubject('');
      setDescription('');
      await loadPosts();
    } catch (err) {
      setError(err?.message || 'Failed to save post.');
    }
  };

  const handleToggleReplies = async (postId) => {
    if (expandedPostId === postId) {
      setExpandedPostId(null);
      return;
    }
    setExpandedPostId(postId);
    try {
      const list = await listForumReplies(postId);
      setRepliesMap((prev) => ({ ...prev, [postId]: list }));
    } catch (err) {
      setError(err?.message || 'Could not load replies.');
    }
  };

  const handleSendReply = async (postId) => {
    if (!replyDraft.trim()) return;
    setError('');
    try {
      await addForumReply(postId, authorProfile, replyDraft);
      setReplyDraft('');
      const list = await listForumReplies(postId);
      setRepliesMap((prev) => ({ ...prev, [postId]: list }));
      await loadPosts();
    } catch (err) {
      setError(err?.message || 'Could not post reply.');
    }
  };

  const handleReport = async (postId) => {
    const reason = window.prompt('Briefly explain why you are reporting this post:');
    if (!reason || reason.trim().length < 3) return;
    setError('');
    try {
      await reportForumPost(postId, user.uid, reason);
      setStatusMsg('Report submitted for review.');
      await loadPosts();
    } catch (err) {
      setError(err?.message || 'Could not submit report.');
    }
  };

  const filteredPosts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return posts.filter((p) => {
      const matchesCat =
        filterCategory === 'All' || p.category === filterCategory;
      const matchesSearch =
        !q ||
        (p.title || '').toLowerCase().includes(q) ||
        (p.description || '').toLowerCase().includes(q) ||
        (p.subject || '').toLowerCase().includes(q);
      return matchesCat && matchesSearch;
    });
  }, [posts, search, filterCategory]);

  return (
    <div className="page-stack">
      {error && <div className="alert alert--error">{error}</div>}
      {statusMsg && <div className="alert alert--success">{statusMsg}</div>}

      <Card
        title={editingId ? 'Edit Your Doubt Post' : 'Ask the Student Community'}
        subtitle="Share questions, compare solutions, and help classmates"
      >
        <form className="auth-form" onSubmit={handleSavePost}>
          <div className="grid-3">
            <label className="field">
              <span className="field__label">Question Title</span>
              <input
                className="input"
                placeholder="e.g. Why is AVL tree rotation O(1)?"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
              />
            </label>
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
              <span className="field__label">Category</span>
              <select
                className="select"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <label className="field">
            <span className="field__label">Description</span>
            <textarea
              className="textarea"
              rows={3}
              placeholder="Describe what you tried and where you got stuck..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              required
            />
          </label>
          <div style={{ display: 'flex', gap: '0.65rem' }}>
            <Button type="submit">
              <Plus size={16} /> {editingId ? 'Save Changes' : 'Post Doubt'}
            </Button>
            {editingId && (
              <Button
                variant="secondary"
                onClick={() => {
                  setEditingId(null);
                  setTitle('');
                  setSubject('');
                  setDescription('');
                }}
              >
                Cancel
              </Button>
            )}
          </div>
        </form>
      </Card>

      <Card
        title="Discussions"
        subtitle={`${filteredPosts.length} discussion(s)`}
        action={
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', alignItems: 'center' }}>
            <Search size={16} color="var(--text-muted)" />
            <input
              className="input"
              style={{ width: '200px', padding: '0.42rem 0.75rem' }}
              placeholder="Search doubts..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <select
              className="select"
              style={{ width: '165px', padding: '0.42rem 0.75rem' }}
              value={filterCategory}
              onChange={(e) => setFilterCategory(e.target.value)}
            >
              <option value="All">All Categories</option>
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
        }
      >
        {loading ? (
          <p style={{ color: 'var(--text-muted)' }}>Loading forum posts...</p>
        ) : filteredPosts.length === 0 ? (
          <div className="empty-state">
            <p className="empty-state__title">No discussions match your filter</p>
            <p className="empty-state__text">
              Start a new discussion above or clear your search filter.
            </p>
          </div>
        ) : (
          <div className="page-stack">
            {filteredPosts.map((post) => {
              const isOwner = post.authorId === user?.uid;
              const replies = repliesMap[post.id] || [];
              const isExpanded = expandedPostId === post.id;

              return (
                <article key={post.id} className="forum-post">
                  <div className="forum-post__head">
                    <div>
                      <h3>{post.title}</h3>
                      <div className="forum-post__meta">
                        Posted by {post.authorName} · {post.subject}
                      </div>
                    </div>
                    <div style={{ display: 'flex', gap: '0.4rem', alignItems: 'center' }}>
                      <Badge tone="lavender">{post.category}</Badge>
                      {isOwner && (
                        <>
                          <button
                            type="button"
                            className="tutor-history__del"
                            onClick={() => {
                              setEditingId(post.id);
                              setTitle(post.title);
                              setSubject(post.subject);
                              setCategory(post.category);
                              setDescription(post.description);
                            }}
                            aria-label="Edit post"
                          >
                            <Edit3 size={15} />
                          </button>
                          <button
                            type="button"
                            className="tutor-history__del"
                            onClick={() => deleteForumPost(post.id).then(loadPosts)}
                            aria-label="Delete post"
                          >
                            <Trash2 size={15} />
                          </button>
                        </>
                      )}
                    </div>
                  </div>

                  <p>{post.description}</p>

                  <div className="forum-post__actions">
                    <Button
                      variant={post.isLikedByMe ? 'primary' : 'secondary'}
                      size="sm"
                      onClick={() =>
                        toggleForumPostLike(post.id, user.uid).then(loadPosts)
                      }
                    >
                      <ThumbsUp size={14} /> {post.likesCount || 0} Helpful
                    </Button>

                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => handleToggleReplies(post.id)}
                    >
                      <MessageCircle size={14} /> {post.repliesCount || 0} Replies
                    </Button>

                    {!isOwner && (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleReport(post.id)}
                      >
                        <Flag size={14} /> Report
                      </Button>
                    )}
                  </div>

                  {isExpanded && (
                    <div className="forum-replies">
                      {replies.length === 0 ? (
                        <span className="forum-post__meta">
                          No replies yet. Be the first to help!
                        </span>
                      ) : (
                        replies.map((rep) => (
                          <div key={rep.id} className="forum-reply">
                            <div>
                              <strong style={{ fontSize: '0.84rem' }}>
                                {rep.authorName}
                              </strong>
                              <p style={{ fontSize: '0.9rem', marginTop: '0.2rem' }}>
                                {rep.content}
                              </p>
                            </div>
                            {rep.authorId === user?.uid && (
                              <button
                                type="button"
                                className="tutor-history__del"
                                onClick={async () => {
                                  await deleteForumReply(post.id, rep.id);
                                  setRepliesMap((prev) => ({
                                    ...prev,
                                    [post.id]: prev[post.id].filter(
                                      (r) => r.id !== rep.id
                                    ),
                                  }));
                                  loadPosts();
                                }}
                                aria-label="Delete reply"
                              >
                                <Trash2 size={14} />
                              </button>
                            )}
                          </div>
                        ))
                      )}

                      <div style={{ display: 'flex', gap: '0.5rem' }}>
                        <input
                          className="input"
                          placeholder="Write a helpful reply..."
                          value={replyDraft}
                          onChange={(e) => setReplyDraft(e.target.value)}
                        />
                        <Button
                          size="sm"
                          onClick={() => handleSendReply(post.id)}
                        >
                          <Send size={14} /> Reply
                        </Button>
                      </div>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </Card>
    </div>
  );
}
