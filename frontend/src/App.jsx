import React, { useState, useEffect, useRef } from 'react';
import axios from 'axios';
import {
  Send,
  BookOpen,
  AlertCircle,
  CheckCircle2,
  LogOut,
  Trash2,
  ShieldCheck,
  MessageSquare,
  BarChart3,
  Info,
  Sun,
  Moon,
  Mail,
  History,
  PlusCircle,
  Mic,
  MicOff,
  Volume2,
  Copy,
  ThumbsUp,
  ThumbsDown,
  X
} from 'lucide-react';
import LoginPage from './components/LoginPage.jsx';
import AdminDashboard from './components/AdminDashboard.jsx';
import AboutPage from './components/AboutPage.jsx';

const ROLE_DESCRIPTIONS = {
  admin: 'Admin Portal: Full policy access, connected Parent/Staff Mail Inbox, analytics dashboard, and PDF updates.',
  staff: 'Staff Portal: Full search across academic, student, operations, and internal HR policies.',
  parent: 'Parent Portal: Tailored answers across attendance, absenteeism, transport, food, safety, PTM, and school rules.'
};

export default function App() {
  const [theme, setTheme] = useState(() => localStorage.getItem('suchitra_theme') || 'light');
  const [activeTab, setActiveTab] = useState('chat');

  const [token, setToken] = useState(() => localStorage.getItem('suchitra_token') || '');
  const [user, setUser] = useState(() => {
    const saved = localStorage.getItem('suchitra_user');
    return saved ? JSON.parse(saved) : null;
  });

  const [sessionId, setSessionId] = useState(() => `sess_${Date.now()}`);
  const [messages, setMessages] = useState([]);
  const [savedHistory, setSavedHistory] = useState([]);
  const [showHistoryDrawer, setShowHistoryDrawer] = useState(false);

  const [question, setQuestion] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [isListening, setIsListening] = useState(false);
  const [copiedId, setCopiedId] = useState(null);

  const [escalationTarget, setEscalationTarget] = useState(null);
  const [escalationNote, setEscalationNote] = useState('');
  const [escalating, setEscalating] = useState(false);
  const [escalationStatus, setEscalationStatus] = useState('');

  const chatEndRef = useRef(null);
  const recognitionRef = useRef(null);
  const authHeaders = token ? { Authorization: `Bearer ${token}` } : {};

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('suchitra_theme', theme);
  }, [theme]);

  const toggleTheme = () => setTheme((prev) => (prev === 'light' ? 'dark' : 'light'));

  const fetchUserHistory = async () => {
    if (!token) return;
    try {
      const res = await axios.get('/api/history', { headers: authHeaders });
      setSavedHistory(res.data.history || []);
    } catch (err) {
      if (err.response?.status === 401) handleLogout();
    }
  };

  useEffect(() => {
    if (token) {
      setMessages([]);
      setSessionId(`sess_${Date.now()}`);
      fetchUserHistory();
    }
  }, [token]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  const handleAuthSuccess = (newToken, userData) => {
    localStorage.setItem('suchitra_token', newToken);
    localStorage.setItem('suchitra_user', JSON.stringify(userData));
    setToken(newToken);
    setUser(userData);
    setMessages([]);
    setSessionId(`sess_${Date.now()}`);
    setActiveTab('chat');
  };

  const handleLogout = () => {
    localStorage.removeItem('suchitra_token');
    localStorage.removeItem('suchitra_user');
    setToken('');
    setUser(null);
    setMessages([]);
    setSavedHistory([]);
  };

  const handleNewFreshChat = () => {
    setMessages([]);
    setSessionId(`sess_${Date.now()}`);
    setError('');
  };

  const toggleVoiceInput = () => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setError('Voice input is not supported in this browser. Try Chrome or Edge.');
      return;
    }

    if (isListening && recognitionRef.current) {
      recognitionRef.current.stop();
      setIsListening(false);
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.lang = 'en-IN';
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;

    recognition.onstart = () => setIsListening(true);
    recognition.onend = () => setIsListening(false);
    recognition.onerror = () => setIsListening(false);
    recognition.onresult = (event) => {
      const transcript = event.results[0][0].transcript;
      setQuestion((prev) => (prev ? `${prev} ${transcript}` : transcript));
    };

    recognitionRef.current = recognition;
    recognition.start();
  };

  const handleSpeak = (text) => {
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = 'en-IN';
      window.speechSynthesis.speak(utterance);
    }
  };

  const handleCopy = (id, text) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1500);
  };

  const handleVote = async (logId, vote) => {
    if (!logId) return;
    try {
      await axios.post('/api/feedback', { logId, vote }, { headers: authHeaders });
      setMessages((prev) =>
        prev.map((m) => (m._id === logId ? { ...m, helpfulVote: vote } : m))
      );
    } catch {
      // ignore vote error silently
    }
  };

  const handleSendMessage = async (e) => {
    if (e) e.preventDefault();
    const trimmed = question.trim();
    if (!trimmed || loading) return;

    setQuestion('');
    setLoading(true);
    setError('');

    const tempId = `temp_${Date.now()}`;
    setMessages((prev) => [
      ...prev,
      { _id: tempId, question: trimmed, answer: null, pending: true }
    ]);

    try {
      const res = await axios.post(
        '/api/ask',
        { question: trimmed, sessionId },
        { headers: authHeaders }
      );
      setMessages((prev) =>
        prev.map((m) => (m._id === tempId ? { question: trimmed, ...res.data } : m))
      );
      fetchUserHistory();
    } catch (err) {
      if (err.response?.status === 401) {
        handleLogout();
      } else {
        setMessages((prev) => prev.filter((m) => m._id !== tempId));
        setError(err.response?.data?.error || 'Could not reach Suchitra Academy Assistant.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleClearSavedHistory = async () => {
    try {
      await axios.delete('/api/history', { headers: authHeaders });
      setSavedHistory([]);
    } catch {
      setError('Failed to clear saved history.');
    }
  };

  const submitEscalation = async () => {
    if (!escalationTarget) return;
    setEscalating(true);
    setEscalationStatus('');
    try {
      const res = await axios.post(
        '/api/escalate',
        {
          logId: escalationTarget._id,
          question: escalationTarget.question,
          botAnswer: escalationTarget.answer,
          userFeedback: escalationNote
        },
        { headers: authHeaders }
      );

      setMessages((prev) =>
        prev.map((m) => (m._id === escalationTarget._id ? { ...m, escalated: true } : m))
      );
      fetchUserHistory();

      setEscalationStatus(res.data.message);
      if (!res.data.sentViaSmtp && res.data.mailtoUrl) {
        window.open(res.data.mailtoUrl, '_blank');
      }
      setTimeout(() => {
        setEscalationTarget(null);
        setEscalationNote('');
        setEscalationStatus('');
      }, 1600);
    } catch (err) {
      setEscalationStatus(err.response?.data?.error || 'Failed to escalate query.');
    } finally {
      setEscalating(false);
    }
  };

  if (!token || !user) {
    return (
      <LoginPage
        onAuthSuccess={handleAuthSuccess}
        theme={theme}
        onToggleTheme={toggleTheme}
      />
    );
  }

  return (
    <div className="portal-shell">
      <header className="topbar">
        <div className="topbar-left">
          <div className="topbar-logo">
            <ShieldCheck size={22} />
          </div>
          <div className="topbar-title">
            <h1>Suchitra Academy Assistant</h1>
            <p>Welcome, {user.name}</p>
          </div>
        </div>

        <nav className="nav-tabs">
          <button
            type="button"
            className={`nav-tab ${activeTab === 'chat' ? 'active' : ''}`}
            onClick={() => setActiveTab('chat')}
          >
            <MessageSquare size={15} /> Policy Chat
          </button>

          {user.role === 'admin' && (
            <button
              type="button"
              className={`nav-tab ${activeTab === 'admin' ? 'active' : ''}`}
              onClick={() => setActiveTab('admin')}
            >
              <BarChart3 size={15} /> Admin Dashboard
            </button>
          )}

          <button
            type="button"
            className={`nav-tab ${activeTab === 'about' ? 'active' : ''}`}
            onClick={() => setActiveTab('about')}
          >
            <Info size={15} /> About
          </button>
        </nav>

        <div className="topbar-right">
          <span className={`role-pill role-${user.role}`}>
            {user.role}
          </span>

          <button type="button" className="icon-btn" onClick={toggleTheme} title="Toggle Dark/Light Mode">
            {theme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
            {theme === 'dark' ? 'Light' : 'Dark'}
          </button>

          <button type="button" className="icon-btn" onClick={handleLogout}>
            <LogOut size={15} /> Logout
          </button>
        </div>
      </header>

      {activeTab === 'chat' && (
        <>
          <div className="role-banner">
            <span>{ROLE_DESCRIPTIONS[user.role] || ROLE_DESCRIPTIONS.parent}</span>
            <div className="banner-actions">
              <button
                type="button"
                className="btn-subtle"
                onClick={handleNewFreshChat}
              >
                <PlusCircle size={13} /> New Chat
              </button>
              <button
                type="button"
                className="btn-subtle"
                onClick={() => {
                  fetchUserHistory();
                  setShowHistoryDrawer(true);
                }}
              >
                <History size={13} /> My History ({savedHistory.length})
              </button>
            </div>
          </div>

          <main className="chat-container">
            <div className="chat-feed">
              {messages.length === 0 ? (
                <div className="welcome-card">
                  <h3>Hi {user.name}, welcome to a fresh session!</h3>
                  <p>
                    Ask or speak any question in everyday English about Suchitra Academy rules, attendance,
                    leave, transport, food, or safety. Your previous queries are safely stored in <strong>My History</strong>.
                  </p>
                </div>
              ) : (
                messages.map((item, idx) => (
                  <div key={item._id || idx} className="chat-turn">
                    <div className="msg-row user">
                      <div className="bubble user-bubble">{item.question}</div>
                      <div className="avatar user-av">
                        {user.name.slice(0, 1).toUpperCase()}
                      </div>
                    </div>

                    <div className="msg-row bot">
                      <div className="avatar bot-av">SA</div>
                      <div
                        className={`bubble bot-bubble ${
                          !item.pending && !item.answeredFromPolicy ? 'fallback-bubble' : ''
                        }`}
                      >
                        {item.pending ? (
                          <div className="typing-dots">
                            <span />
                            <span />
                            <span />
                          </div>
                        ) : (
                          <>
                            <div className="bubble-status">
                              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                                {item.answeredFromPolicy ? (
                                  <>
                                    <CheckCircle2 size={14} color="#15803d" />
                                    Verified Policy Response
                                  </>
                                ) : (
                                  <>
                                    <AlertCircle size={14} color="#d97706" />
                                    Outside Policy Scope
                                  </>
                                )}
                              </span>

                              <div className="bubble-tools">
                                <button
                                  type="button"
                                  className="mini-tool-btn"
                                  onClick={() => handleSpeak(item.answer)}
                                  title="Listen to Answer"
                                >
                                  <Volume2 size={12} /> Listen
                                </button>
                                <button
                                  type="button"
                                  className="mini-tool-btn"
                                  onClick={() => handleCopy(item._id || idx, item.answer)}
                                  title="Copy Answer"
                                >
                                  <Copy size={12} /> {copiedId === (item._id || idx) ? 'Copied' : 'Copy'}
                                </button>
                                <button
                                  type="button"
                                  className={`mini-tool-btn ${item.helpfulVote === 'up' ? 'active-vote' : ''}`}
                                  onClick={() => handleVote(item._id, 'up')}
                                  title="Helpful"
                                >
                                  <ThumbsUp size={12} />
                                </button>
                                <button
                                  type="button"
                                  className={`mini-tool-btn ${item.helpfulVote === 'down' ? 'active-vote' : ''}`}
                                  onClick={() => handleVote(item._id, 'down')}
                                  title="Not Helpful"
                                >
                                  <ThumbsDown size={12} />
                                </button>
                              </div>
                            </div>

                            <div style={{ whiteSpace: 'pre-line' }}>{item.answer}</div>

                            {item.citations && item.citations.length > 0 && (
                              <div className="citations-strip">
                                {item.citations.map((cit, cIdx) => (
                                  <div key={cIdx} className="citation-chip">
                                    <BookOpen size={12} style={{ verticalAlign: 'middle', marginRight: '4px' }} />
                                    <strong>{cit.policyTitle}</strong> • {cit.sectionHeading} ({cit.pageRange})
                                  </div>
                                ))}
                              </div>
                            )}

                            <div className="escalation-bar">
                              <span>
                                {item.escalated
                                  ? 'Sent to academy@suchitra.in (Visible in Admin Inbox)'
                                  : 'Not satisfied with this answer or need further help?'}
                              </span>
                              <button
                                type="button"
                                className="btn-escalate"
                                onClick={() => setEscalationTarget(item)}
                              >
                                <Mail size={13} />
                                {item.escalated ? 'Email Again' : 'Email academy@suchitra.in'}
                              </button>
                            </div>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                ))
              )}
              <div ref={chatEndRef} />
            </div>

            {error && (
              <p style={{ color: '#dc2626', fontSize: '0.85rem', marginBottom: '10px', textAlign: 'center' }}>
                {error}
              </p>
            )}

            <form className="chat-composer" onSubmit={handleSendMessage}>
              <button
                type="button"
                className={`btn-mic ${isListening ? 'listening' : ''}`}
                onClick={toggleVoiceInput}
                title={isListening ? 'Stop Listening' : 'Speak Your Question'}
              >
                {isListening ? <MicOff size={18} /> : <Mic size={18} />}
              </button>
              <input
                type="text"
                placeholder={isListening ? 'Listening... speak your question' : 'Ask a question in simple English...'}
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                disabled={loading}
              />
              <button
                type="submit"
                className="btn-send"
                disabled={loading || !question.trim()}
              >
                <Send size={16} />
                {loading ? 'Thinking...' : 'Send'}
              </button>
            </form>
          </main>
        </>
      )}

      {activeTab === 'admin' && user.role === 'admin' && (
        <AdminDashboard authHeaders={authHeaders} />
      )}

      {activeTab === 'about' && <AboutPage />}

      {showHistoryDrawer && (
        <div className="drawer-backdrop" onClick={() => setShowHistoryDrawer(false)}>
          <div className="drawer-panel" onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
              <h3 style={{ fontSize: '1.1rem', fontWeight: 800 }}>
                {user.name}&rsquo;s Saved History ({savedHistory.length})
              </h3>
              <button
                type="button"
                className="btn-subtle"
                onClick={() => setShowHistoryDrawer(false)}
              >
                <X size={15} />
              </button>
            </div>

            {savedHistory.length > 0 && (
              <div style={{ marginBottom: '14px' }}>
                <button type="button" className="btn-escalate" onClick={handleClearSavedHistory}>
                  <Trash2 size={13} /> Clear My Saved History
                </button>
              </div>
            )}

            {savedHistory.length === 0 ? (
              <p style={{ color: 'var(--text-muted)', fontSize: '0.88rem' }}>
                No past queries recorded for your account yet.
              </p>
            ) : (
              savedHistory.map((h) => (
                <div key={h._id} className="history-entry">
                  <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)', marginBottom: '4px' }}>
                    {new Date(h.createdAt).toLocaleString()}
                  </div>
                  <div style={{ fontWeight: 700, marginBottom: '6px' }}>Q: {h.question}</div>
                  <div style={{ color: 'var(--text-secondary)', whiteSpace: 'pre-line' }}>{h.answer}</div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {escalationTarget && (
        <div className="modal-backdrop" onClick={() => setEscalationTarget(null)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <h3>Email Query to academy@suchitra.in</h3>
            <p>
              Your message is sent to the school team and automatically logged in the Admin Mail Inbox for follow-up.
            </p>
            <div style={{ fontSize: '0.82rem', background: 'var(--bg-elevated)', padding: '10px', borderRadius: '8px', marginBottom: '12px' }}>
              <strong>Your Question:</strong> {escalationTarget.question}
            </div>
            <textarea
              placeholder="Write your message or explain why you need further assistance..."
              value={escalationNote}
              onChange={(e) => setEscalationNote(e.target.value)}
            />
            {escalationStatus && (
              <p style={{ color: '#15803d', fontSize: '0.84rem', marginBottom: '10px', fontWeight: 600 }}>
                {escalationStatus}
              </p>
            )}
            <div className="modal-actions">
              <button
                type="button"
                className="btn-subtle"
                onClick={() => setEscalationTarget(null)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn-send"
                onClick={submitEscalation}
                disabled={escalating}
              >
                <Mail size={15} />
                {escalating ? 'Sending...' : 'Send Email to academy@suchitra.in'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
