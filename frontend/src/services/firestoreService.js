import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import { db, storage } from './firebase';

function assertReady() {
  if (!db) {
    throw new Error('Firestore is not configured.');
  }
}

function userDocRef(uid) {
  return doc(db, 'users', uid);
}

function userCol(uid, name) {
  return collection(db, 'users', uid, name);
}

function normalizeTimestamp(val) {
  if (!val) return null;
  if (typeof val?.toDate === 'function') {
    return val.toDate().toISOString();
  }
  return val;
}

function mapSnap(snapshot) {
  return snapshot.docs.map((d) => {
    const data = d.data();
    return {
      id: d.id,
      ...data,
      createdAt: normalizeTimestamp(data.createdAt),
      updatedAt: normalizeTimestamp(data.updatedAt),
      lastMessageAt: normalizeTimestamp(data.lastMessageAt),
      completedAt: normalizeTimestamp(data.completedAt),
    };
  });
}

// ==================== USER PROFILE & PREFERENCES ====================

export async function ensureUserProfile(firebaseUser, overrides = {}) {
  assertReady();
  const refDoc = userDocRef(firebaseUser.uid);
  const snap = await getDoc(refDoc);

  if (snap.exists()) {
    const data = snap.data();
    return { id: snap.id, ...data };
  }

  const initial = {
    displayName: overrides.displayName || firebaseUser.displayName || 'Student',
    email: firebaseUser.email || '',
    photoURL: firebaseUser.photoURL || '',
    college: '',
    course: '',
    semester: '',
    bio: '',
    preferences: {
      theme: 'light',
      notifications: {
        examReminders: true,
        dailyStudyDigest: true,
        forumReplies: true,
      },
      dailyGoalMinutes: 120,
    },
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  await setDoc(refDoc, initial);
  return { id: firebaseUser.uid, ...initial };
}

export async function getUserProfile(uid) {
  assertReady();
  const snap = await getDoc(userDocRef(uid));
  return snap.exists() ? { id: snap.id, ...snap.data() } : null;
}

export async function updateUserProfileDoc(uid, updates) {
  assertReady();
  const refDoc = userDocRef(uid);
  await setDoc(
    refDoc,
    {
      ...updates,
      updatedAt: serverTimestamp(),
    },
    { merge: true }
  );
  const snap = await getDoc(refDoc);
  return { id: snap.id, ...snap.data() };
}

export async function uploadProfilePicture(uid, file) {
  if (!storage) {
    throw new Error('Firebase Storage is not configured.');
  }
  if (!file.type.startsWith('image/')) {
    throw new Error('Please choose a valid image file.');
  }
  if (file.size > 5 * 1024 * 1024) {
    throw new Error('Profile image must be 5 MB or smaller.');
  }
  const safeName = `${Date.now()}_${file.name.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
  const storageRef = ref(storage, `users/${uid}/profile/${safeName}`);
  await uploadBytes(storageRef, file, { contentType: file.type });
  return getDownloadURL(storageRef);
}

// ==================== AI CONVERSATIONS ====================

export async function listConversations(uid) {
  assertReady();
  const q = query(
    userCol(uid, 'conversations'),
    orderBy('lastMessageAt', 'desc'),
    limit(40)
  );
  const snap = await getDocs(q);
  return mapSnap(snap);
}

export async function createConversation(uid, { title = 'New Study Chat', subject = '', mode = 'detailed' }) {
  assertReady();
  const docRef = await addDoc(userCol(uid, 'conversations'), {
    title,
    subject,
    mode,
    messageCount: 0,
    createdAt: serverTimestamp(),
    lastMessageAt: serverTimestamp(),
  });
  return docRef.id;
}

export async function deleteConversation(uid, convId) {
  assertReady();
  const msgsSnap = await getDocs(
    collection(db, 'users', uid, 'conversations', convId, 'messages')
  );
  const batch = writeBatch(db);
  msgsSnap.forEach((m) => batch.delete(m.ref));
  batch.delete(doc(db, 'users', uid, 'conversations', convId));
  await batch.commit();
}

export async function listConversationMessages(uid, convId) {
  assertReady();
  const q = query(
    collection(db, 'users', uid, 'conversations', convId, 'messages'),
    orderBy('createdAt', 'asc')
  );
  const snap = await getDocs(q);
  return mapSnap(snap);
}

export async function addConversationMessage(uid, convId, { role, content, model = '' }, newTitle = '') {
  assertReady();
  const msgRef = await addDoc(
    collection(db, 'users', uid, 'conversations', convId, 'messages'),
    {
      role,
      content,
      model,
      createdAt: serverTimestamp(),
    }
  );
  const convUpdate = {
    lastMessageAt: serverTimestamp(),
    messageCount: increment(1),
  };
  if (newTitle) {
    convUpdate.title = newTitle.slice(0, 80);
  }
  await updateDoc(doc(db, 'users', uid, 'conversations', convId), convUpdate);
  return msgRef.id;
}

// ==================== UPLOADED DOCUMENTS (PDF + STORAGE) ====================

export async function uploadPdfToStorage(uid, file) {
  if (!storage) {
    throw new Error('Firebase Storage is not configured.');
  }
  if (file.size > 10 * 1024 * 1024) {
    throw new Error('PDF file must be 10 MB or smaller.');
  }
  const safeName = `${Date.now()}_${file.name.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
  const storagePath = `users/${uid}/pdfs/${safeName}`;
  const storageRef = ref(storage, storagePath);
  await uploadBytes(storageRef, file, { contentType: 'application/pdf' });
  const downloadURL = await getDownloadURL(storageRef);
  return { storagePath, downloadURL };
}

export async function listDocuments(uid) {
  assertReady();
  const q = query(userCol(uid, 'documents'), orderBy('createdAt', 'desc'));
  return mapSnap(await getDocs(q));
}

export async function saveDocumentRecord(uid, docData) {
  assertReady();
  const refDoc = await addDoc(userCol(uid, 'documents'), {
    ...docData,
    extractedText: (docData.extractedText || '').slice(0, 80000),
    createdAt: serverTimestamp(),
  });
  return refDoc.id;
}

export async function deleteDocumentRecord(uid, docId) {
  assertReady();
  await deleteDoc(doc(db, 'users', uid, 'documents', docId));
}

// ==================== STUDY NOTES & SUMMARIES ====================

export async function listNotes(uid) {
  assertReady();
  const q = query(userCol(uid, 'notes'), orderBy('updatedAt', 'desc'));
  return mapSnap(await getDocs(q));
}

export async function saveNote(uid, note) {
  assertReady();
  const refDoc = await addDoc(userCol(uid, 'notes'), {
    title: note.title || 'Untitled Note',
    subject: note.subject || 'General',
    chapter: note.chapter || '',
    summaryMode: note.summaryMode || 'short',
    content: note.content || '',
    keyPoints: note.keyPoints || [],
    definitions: note.definitions || [],
    chapters: note.chapters || [],
    sourceDocId: note.sourceDocId || '',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  return refDoc.id;
}

export async function updateNote(uid, noteId, updates) {
  assertReady();
  await updateDoc(doc(db, 'users', uid, 'notes', noteId), {
    ...updates,
    updatedAt: serverTimestamp(),
  });
}

export async function deleteNote(uid, noteId) {
  assertReady();
  await deleteDoc(doc(db, 'users', uid, 'notes', noteId));
}

// ==================== TOPIC ANALYSES ====================

export async function listTopicAnalyses(uid) {
  assertReady();
  const q = query(userCol(uid, 'topicAnalyses'), orderBy('createdAt', 'desc'));
  return mapSnap(await getDocs(q));
}

export async function saveTopicAnalysis(uid, analysis) {
  assertReady();
  const refDoc = await addDoc(userCol(uid, 'topicAnalyses'), {
    ...analysis,
    createdAt: serverTimestamp(),
  });
  return refDoc.id;
}

export async function deleteTopicAnalysis(uid, analysisId) {
  assertReady();
  await deleteDoc(doc(db, 'users', uid, 'topicAnalyses', analysisId));
}

// ==================== FLASHCARDS & QUIZZES ====================

export async function listFlashcardSets(uid) {
  assertReady();
  const q = query(userCol(uid, 'flashcardSets'), orderBy('updatedAt', 'desc'));
  return mapSnap(await getDocs(q));
}

export async function saveFlashcardSet(uid, setObj) {
  assertReady();
  const cards = (setObj.cards || []).map((c, idx) => ({
    id: c.id || `card-${idx + 1}`,
    question: c.question,
    answer: c.answer,
    hint: c.hint || '',
    status: c.status || 'new',
  }));
  const knownCount = cards.filter((c) => c.status === 'known').length;
  const refDoc = await addDoc(userCol(uid, 'flashcardSets'), {
    title: setObj.title || 'Flashcard Set',
    subject: setObj.subject || 'General',
    cards,
    knownCount,
    totalCount: cards.length,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  return refDoc.id;
}

export async function updateFlashcardSet(uid, setId, cards) {
  assertReady();
  const knownCount = cards.filter((c) => c.status === 'known').length;
  await updateDoc(doc(db, 'users', uid, 'flashcardSets', setId), {
    cards,
    knownCount,
    totalCount: cards.length,
    updatedAt: serverTimestamp(),
  });
}

export async function deleteFlashcardSet(uid, setId) {
  assertReady();
  await deleteDoc(doc(db, 'users', uid, 'flashcardSets', setId));
}

export async function listQuizHistory(uid) {
  assertReady();
  const q = query(userCol(uid, 'quizHistory'), orderBy('createdAt', 'desc'));
  return mapSnap(await getDocs(q));
}

export async function saveQuizAttempt(uid, attempt) {
  assertReady();
  const refDoc = await addDoc(userCol(uid, 'quizHistory'), {
    title: attempt.title || 'Practice Quiz',
    subject: attempt.subject || 'General',
    questions: attempt.questions || [],
    score: attempt.score || 0,
    totalQuestions: attempt.totalQuestions || 0,
    percentage: attempt.percentage || 0,
    createdAt: serverTimestamp(),
  });
  return refDoc.id;
}

// ==================== STUDY PLANNER & ANALYTICS ====================

export async function listSubjects(uid) {
  assertReady();
  const q = query(userCol(uid, 'subjects'), orderBy('createdAt', 'asc'));
  return mapSnap(await getDocs(q));
}

export async function saveSubject(uid, subject) {
  assertReady();
  const refDoc = await addDoc(userCol(uid, 'subjects'), {
    name: subject.name,
    examDate: subject.examDate || '',
    priority: subject.priority || 'Medium',
    chapters: subject.chapters || [],
    color: subject.color || '#8065C9',
    createdAt: serverTimestamp(),
  });
  return refDoc.id;
}

export async function deleteSubject(uid, subjectId) {
  assertReady();
  await deleteDoc(doc(db, 'users', uid, 'subjects', subjectId));
}

export async function listStudyTasks(uid) {
  assertReady();
  const q = query(userCol(uid, 'studyTasks'), orderBy('scheduledDate', 'asc'));
  return mapSnap(await getDocs(q));
}

export async function saveStudyTask(uid, task) {
  assertReady();
  const refDoc = await addDoc(userCol(uid, 'studyTasks'), {
    title: task.title,
    subject: task.subject || 'General',
    topic: task.topic || '',
    scheduledDate: task.scheduledDate,
    durationMinutes: Number(task.durationMinutes) || 45,
    priority: task.priority || 'Medium',
    completed: Boolean(task.completed),
    source: task.source || 'manual',
    completedAt: task.completed ? serverTimestamp() : null,
    createdAt: serverTimestamp(),
  });
  return refDoc.id;
}

export async function saveStudyTasksBatch(uid, tasks) {
  assertReady();
  const batch = writeBatch(db);
  tasks.forEach((task) => {
    const refDoc = doc(userCol(uid, 'studyTasks'));
    batch.set(refDoc, {
      title: task.title,
      subject: task.subject || 'General',
      topic: task.topic || '',
      scheduledDate: task.scheduledDate || task.scheduled_date,
      durationMinutes: Number(task.durationMinutes || task.duration_minutes) || 45,
      priority: task.priority || 'Medium',
      completed: false,
      source: 'ai',
      completedAt: null,
      createdAt: serverTimestamp(),
    });
  });
  await batch.commit();
}

export async function updateStudyTask(uid, taskId, updates) {
  assertReady();
  const payload = { ...updates };
  if ('completed' in updates) {
    payload.completedAt = updates.completed ? serverTimestamp() : null;
  }
  await updateDoc(doc(db, 'users', uid, 'studyTasks', taskId), payload);
}

export async function deleteStudyTask(uid, taskId) {
  assertReady();
  await deleteDoc(doc(db, 'users', uid, 'studyTasks', taskId));
}

export async function listStudySessions(uid) {
  assertReady();
  const q = query(userCol(uid, 'studySessions'), orderBy('createdAt', 'desc'));
  return mapSnap(await getDocs(q));
}

export async function logStudySession(uid, session) {
  assertReady();
  const refDoc = await addDoc(userCol(uid, 'studySessions'), {
    subject: session.subject || 'General',
    topic: session.topic || '',
    durationMinutes: Number(session.durationMinutes) || 30,
    date: session.date || new Date().toISOString().slice(0, 10),
    createdAt: serverTimestamp(),
  });
  return refDoc.id;
}

// ==================== DOUBT SHARING FORUM ====================

export async function listForumPosts(uid) {
  assertReady();
  const q = query(collection(db, 'forumPosts'), orderBy('createdAt', 'desc'), limit(60));
  const snap = await getDocs(q);
  const posts = mapSnap(snap);

  if (!uid) return posts;

  const likedFlags = await Promise.all(
    posts.map(async (post) => {
      const likeSnap = await getDoc(doc(db, 'forumPosts', post.id, 'likes', uid));
      return likeSnap.exists();
    })
  );

  return posts.map((post, idx) => ({
    ...post,
    isLikedByMe: likedFlags[idx],
  }));
}

export async function createForumPost(user, { title, description, subject, category }) {
  assertReady();
  const refDoc = await addDoc(collection(db, 'forumPosts'), {
    authorId: user.uid,
    authorName: user.displayName || user.email || 'Student',
    authorPhotoURL: user.photoURL || '',
    title: title.trim(),
    description: description.trim(),
    subject: subject.trim() || 'General',
    category: category.trim() || 'Concept Doubt',
    likesCount: 0,
    repliesCount: 0,
    reportCount: 0,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  return refDoc.id;
}

export async function updateForumPost(postId, updates) {
  assertReady();
  await updateDoc(doc(db, 'forumPosts', postId), {
    title: updates.title.trim(),
    description: updates.description.trim(),
    subject: updates.subject.trim(),
    category: updates.category.trim(),
    updatedAt: serverTimestamp(),
  });
}

export async function deleteForumPost(postId) {
  assertReady();
  await deleteDoc(doc(db, 'forumPosts', postId));
}

export async function toggleForumPostLike(postId, uid) {
  assertReady();
  const postRef = doc(db, 'forumPosts', postId);
  const likeRef = doc(db, 'forumPosts', postId, 'likes', uid);

  return runTransaction(db, async (tx) => {
    const likeSnap = await tx.get(likeRef);
    const postSnap = await tx.get(postRef);
    if (!postSnap.exists()) {
      throw new Error('Post no longer exists.');
    }
    const currentLikes = Number(postSnap.data().likesCount || 0);

    if (likeSnap.exists()) {
      tx.delete(likeRef);
      tx.update(postRef, { likesCount: Math.max(0, currentLikes - 1) });
      return { liked: false, likesCount: Math.max(0, currentLikes - 1) };
    } else {
      tx.set(likeRef, { createdAt: serverTimestamp() });
      tx.update(postRef, { likesCount: currentLikes + 1 });
      return { liked: true, likesCount: currentLikes + 1 };
    }
  });
}

export async function listForumReplies(postId) {
  assertReady();
  const q = query(
    collection(db, 'forumPosts', postId, 'replies'),
    orderBy('createdAt', 'asc')
  );
  return mapSnap(await getDocs(q));
}

export async function addForumReply(postId, user, content) {
  assertReady();
  const postRef = doc(db, 'forumPosts', postId);
  const replyRef = doc(collection(db, 'forumPosts', postId, 'replies'));

  await runTransaction(db, async (tx) => {
    const postSnap = await tx.get(postRef);
    if (!postSnap.exists()) throw new Error('Post not found.');
    const count = Number(postSnap.data().repliesCount || 0);
    tx.set(replyRef, {
      authorId: user.uid,
      authorName: user.displayName || user.email || 'Student',
      authorPhotoURL: user.photoURL || '',
      content: content.trim(),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    tx.update(postRef, {
      repliesCount: count + 1,
      lastReplyId: replyRef.id,
    });
  });
  return replyRef.id;
}

export async function deleteForumReply(postId, replyId) {
  assertReady();
  const postRef = doc(db, 'forumPosts', postId);
  const replyRef = doc(db, 'forumPosts', postId, 'replies', replyId);
  await runTransaction(db, async (tx) => {
    const postSnap = await tx.get(postRef);
    tx.delete(replyRef);
    if (postSnap.exists()) {
      const count = Number(postSnap.data().repliesCount || 0);
      if (count > 0) {
        tx.update(postRef, {
          repliesCount: count - 1,
          lastDeletedReplyId: replyId,
        });
      }
    }
  });
}

export async function reportForumPost(postId, uid, reason) {
  assertReady();
  const postRef = doc(db, 'forumPosts', postId);
  const reportRef = doc(db, 'forumPosts', postId, 'reports', uid);

  await runTransaction(db, async (tx) => {
    const existing = await tx.get(reportRef);
    if (existing.exists()) {
      throw new Error('You have already reported this post.');
    }
    const postSnap = await tx.get(postRef);
    if (!postSnap.exists()) throw new Error('Post not found.');
    const count = Number(postSnap.data().reportCount || 0);
    tx.set(reportRef, {
      reason: reason.trim(),
      createdAt: serverTimestamp(),
    });
    tx.update(postRef, { reportCount: count + 1 });
  });
}
