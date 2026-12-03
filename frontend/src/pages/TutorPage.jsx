import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Loader2,
  Mic,
  MicOff,
  Plus,
  Send,
  Square,
  Trash2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { Badge } from '../components/Badge';
import { Button } from '../components/Button';
import { Mascot } from '../components/Mascot';
import { useAuth } from '../context/AuthContext';
import { sendTutorMessage } from '../services/api';
import {
  addConversationMessage,
  createConversation,
  deleteConversation,
  listConversationMessages,
  listConversations,
} from '../services/firestoreService';
import './TutorPage.css';

const SUGGESTED_PROMPTS = [
  'Explain dynamic programming simply with a small example.',
  'Walk me through solving Bayes theorem step-by-step.',
  'Give me a concise comparison between TCP and UDP for exams.',
  'How do virtual memory and paging work in operating systems?',
];

export function TutorPage() {
  const { user } = useAuth();
  const [conversations, setConversations] = useState([]);
  const [activeConvId, setActiveConvId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [subject, setSubject] = useState('');
  const [mode, setMode] = useState('detailed');
  const [input, setInput] = useState('');
  const [loadingList, setLoadingList] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');

  // Voice assistant state
  const [isListening, setIsListening] = useState(false);
  const [autoSpeak, setAutoSpeak] = useState(true);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const recognitionRef = useRef(null);
  const endRef = useRef(null);

  const SpeechRecognition =
    typeof window !== 'undefined' &&
    (window.SpeechRecognition || window.webkitSpeechRecognition);
  const speechOutputSupported =
    typeof window !== 'undefined' && 'speechSynthesis' in window;

  const loadConversations = useCallback(async () => {
    if (!user?.uid) return;
    setLoadingList(true);
    try {
      const list = await listConversations(user.uid);
      setConversations(list);
      if (list.length > 0) {
        setActiveConvId((prev) => prev || list[0].id);
      }
    } catch (err) {
      setError(err?.message || 'Could not load chat history.');
    } finally {
      setLoadingList(false);
    }
  }, [user?.uid]);

  useEffect(() => {
    loadConversations();
  }, [loadConversations]);

  useEffect(() => {
    if (!user?.uid || !activeConvId) {
      setMessages([]);
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        const msgs = await listConversationMessages(user.uid, activeConvId);
        if (!cancelled) setMessages(msgs);
      } catch (err) {
        if (!cancelled) setError(err?.message || 'Failed to load messages.');
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [user?.uid, activeConvId]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, sending]);

  useEffect(() => {
    return () => {
      if (recognitionRef.current) {
        recognitionRef.current.stop();
      }
      if (speechOutputSupported) {
        window.speechSynthesis.cancel();
      }
    };
  }, [speechOutputSupported]);

  const speakText = useCallback(
    (text) => {
      if (!speechOutputSupported || !text) return;
      window.speechSynthesis.cancel();
      const cleaned = text.replace(/[*#`]/g, '');
      const utterance = new SpeechSynthesisUtterance(cleaned);
      utterance.rate = 1;
      utterance.pitch = 1.03;
      utterance.onstart = () => setIsSpeaking(true);
      utterance.onend = () => setIsSpeaking(false);
      utterance.onerror = () => setIsSpeaking(false);
      window.speechSynthesis.speak(utterance);
    },
    [speechOutputSupported]
  );

  const stopSpeaking = () => {
    if (speechOutputSupported) {
      window.speechSynthesis.cancel();
      setIsSpeaking(false);
    }
  };

  const handleNewChat = async () => {
    setError('');
    setActiveConvId(null);
    setMessages([]);
  };

  const handleDeleteConv = async (convId) => {
    if (!user?.uid) return;
    try {
      await deleteConversation(user.uid, convId);
      setConversations((prev) => prev.filter((c) => c.id !== convId));
      if (activeConvId === convId) {
        setActiveConvId(null);
        setMessages([]);
      }
    } catch (err) {
      setError(err?.message || 'Failed to delete conversation.');
    }
  };

  const handleSend = async (customText, usedVoice = false) => {
    const question = (customText ?? input).trim();
    if (!question || sending || !user?.uid) return;

    setError('');
    setInput('');
    setSending(true);

    let convId = activeConvId;
    const optimisticUser = {
      id: `local-${Date.now()}`,
      role: 'user',
      content: question,
    };
    setMessages((prev) => [...prev, optimisticUser]);

    try {
      if (!convId) {
        convId = await createConversation(user.uid, {
          title: question.slice(0, 60),
          subject,
          mode,
        });
        setActiveConvId(convId);
        await loadConversations();
      }

      const historyPayload = messages.slice(-8).map((m) => ({
        role: m.role,
        content: m.content,
      }));

      await addConversationMessage(
        user.uid,
        convId,
        { role: 'user', content: question },
        messages.length === 0 ? question.slice(0, 60) : ''
      );

      const response = await sendTutorMessage({
        question,
        mode,
        subject,
        history: historyPayload,
        voiceMode: usedVoice,
      });

      await addConversationMessage(user.uid, convId, {
        role: 'assistant',
        content: response.answer,
        model: response.model || '',
      });

      const refreshed = await listConversationMessages(user.uid, convId);
      setMessages(refreshed);
      await loadConversations();

      if (usedVoice && autoSpeak) {
        speakText(response.answer);
      }
    } catch (err) {
      setError(err?.message || 'Could not get a response from Gemini.');
      setMessages((prev) => prev.filter((m) => m.id !== optimisticUser.id));
      setInput(question);
    } finally {
      setSending(false);
    }
  };

  const toggleVoiceInput = () => {
    if (!SpeechRecognition) {
      setError(
        'Voice input is not supported in this browser. Please use Chrome or Edge, or type your question below.'
      );
      return;
    }

    if (isListening && recognitionRef.current) {
      recognitionRef.current.stop();
      setIsListening(false);
      return;
    }

    setError('');
    const recognition = new SpeechRecognition();
    recognition.lang = 'en-US';
    recognition.interimResults = true;
    recognition.maxAlternatives = 1;

    let finalTranscript = '';

    recognition.onstart = () => setIsListening(true);
    recognition.onresult = (event) => {
      let interim = '';
      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        const transcript = event.results[i][0].transcript;
        if (event.results[i].isFinal) {
          finalTranscript += `${transcript} `;
        } else {
          interim += transcript;
        }
      }
      setInput((finalTranscript + interim).trim());
    };
    recognition.onerror = (event) => {
      setIsListening(false);
      if (event.error !== 'no-speech') {
        setError(`Voice recognition error: ${event.error}`);
      }
    };
    recognition.onend = () => {
      setIsListening(false);
      const spoken = finalTranscript.trim();
      if (spoken) {
        handleSend(spoken, true);
      }
    };

    recognitionRef.current = recognition;
    recognition.start();
  };

  return (
    <div className="tutor-layout">
      <aside className="tutor-history">
        <Button onClick={handleNewChat} size="sm" style={{ width: '100%' }}>
          <Plus size={16} />
          New Conversation
        </Button>

        <div className="tutor-history__list">
          {loadingList ? (
            <p style={{ fontSize: '0.84rem', color: 'var(--text-muted)' }}>
              Loading history...
            </p>
          ) : conversations.length === 0 ? (
            <p style={{ fontSize: '0.84rem', color: 'var(--text-muted)' }}>
              No saved chats yet. Ask Lumi your first study question!
            </p>
          ) : (
            conversations.map((conv) => (
              <div
                key={conv.id}
                className={`tutor-history__item ${
                  activeConvId === conv.id ? 'tutor-history__item--active' : ''
                }`}
              >
                <button
                  type="button"
                  className="tutor-history__btn"
                  onClick={() => setActiveConvId(conv.id)}
                  title={conv.title}
                >
                  {conv.title || 'Study Chat'}
                </button>
                <button
                  type="button"
                  className="tutor-history__del"
                  onClick={() => handleDeleteConv(conv.id)}
                  aria-label="Delete conversation"
                >
                  <Trash2 size={14} />
                </button>
              </div>
            ))
          )}
        </div>
      </aside>

      <section className="tutor-main">
        <div className="tutor-toolbar">
          <div className="tutor-toolbar__controls">
            <input
              className="input"
              style={{ width: '200px', padding: '0.45rem 0.75rem' }}
              placeholder="Subject (e.g. Algorithms)"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
            />
            <div className="tabs">
              <button
                type="button"
                className={`tab-btn ${mode === 'short' ? 'tab-btn--active' : ''}`}
                onClick={() => setMode('short')}
              >
                Short Answer
              </button>
              <button
                type="button"
                className={`tab-btn ${mode === 'detailed' ? 'tab-btn--active' : ''}`}
                onClick={() => setMode('detailed')}
              >
                Detailed Step-by-Step
              </button>
            </div>
          </div>

          <div className="tutor-toolbar__controls">
            {speechOutputSupported && (
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setAutoSpeak((prev) => !prev)}
                title="Toggle voice auto-readout for spoken questions"
              >
                {autoSpeak ? <Volume2 size={15} /> : <VolumeX size={15} />}
                {autoSpeak ? 'Voice Reply On' : 'Voice Reply Off'}
              </Button>
            )}
            {isSpeaking && (
              <Button variant="secondary" size="sm" onClick={stopSpeaking}>
                <Square size={14} /> Stop Audio
              </Button>
            )}
          </div>
        </div>

        {(isListening || sending) && (
          <div className="tutor-voice-bar">
            <span>
              {isListening
                ? 'Listening via microphone... speak your academic question.'
                : 'Lumi is thinking with Gemini...'}
            </span>
            <Badge tone="lavender">{isListening ? 'Listening' : 'Processing'}</Badge>
          </div>
        )}

        {error && (
          <div className="alert alert--error" style={{ margin: '0.75rem 1.25rem 0' }}>
            <span>{error}</span>
          </div>
        )}

        <div className="tutor-messages">
          {messages.length === 0 ? (
            <div className="tutor-welcome">
              <Mascot size={92} title="Lumi AI Tutor" />
              <h3>Ask Lumi anything you are studying</h3>
              <p style={{ color: 'var(--text-muted)', fontSize: '0.92rem' }}>
                Switch between Short and Detailed modes, or use the microphone
                button for hands-free voice questions.
              </p>
              <div className="tutor-prompts">
                {SUGGESTED_PROMPTS.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    className="prompt-chip"
                    onClick={() => handleSend(prompt, false)}
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((msg) => (
              <div
                key={msg.id}
                className={`chat-bubble ${
                  msg.role === 'user'
                    ? 'chat-bubble--user'
                    : 'chat-bubble--assistant'
                }`}
              >
                <div className="chat-bubble__meta">
                  <span>{msg.role === 'user' ? 'You' : 'Lumi AI'}</span>
                  {msg.role === 'assistant' && speechOutputSupported && (
                    <button
                      type="button"
                      className="chat-speak-btn"
                      onClick={() => speakText(msg.content)}
                    >
                      <Volume2 size={12} /> Listen
                    </button>
                  )}
                </div>
                <div>{msg.content}</div>
              </div>
            ))
          )}
          <div ref={endRef} />
        </div>

        <form
          className="tutor-composer"
          onSubmit={(e) => {
            e.preventDefault();
            handleSend(undefined, false);
          }}
        >
          <Button
            type="button"
            variant="secondary"
            className={isListening ? 'mic-btn--active' : ''}
            onClick={toggleVoiceInput}
            aria-label={isListening ? 'Stop voice input' : 'Start voice input'}
            title={
              SpeechRecognition
                ? 'Ask by voice'
                : 'Speech recognition unavailable in this browser'
            }
          >
            {isListening ? <MicOff size={18} /> : <Mic size={18} />}
          </Button>

          <textarea
            className="textarea tutor-composer__input"
            rows={1}
            placeholder="Ask a question, request an example, or use the mic..."
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                handleSend(undefined, false);
              }
            }}
          />

          <Button type="submit" disabled={sending || !input.trim()}>
            {sending ? <Loader2 size={16} className="spin" /> : <Send size={16} />}
            Send
          </Button>
        </form>
      </section>
    </div>
  );
}
