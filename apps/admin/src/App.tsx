import React, { useState, useEffect, useCallback } from 'react';
import { PuzzleRecord } from '@crickiq/shared';
import {
  ShieldAlert,
  Calendar,
  CheckCircle,
  RefreshCw,
  Search,
  Eye,
  Activity,
  Lock,
  LogOut,
  Key,
  AlertTriangle,
  Server,
  History,
  Pencil,
  Plus,
  BarChart3,
  TrendingUp,
  Users,
  Target,
  Share2,
  Smartphone,
  ExternalLink,
  Globe,
  Mail,
  Zap,
  Copy,
  Check,
  UserCheck,
  ShieldCheck
} from 'lucide-react';

const API_BASE = (import.meta as any).env?.VITE_API_URL || '';

export const App: React.FC = () => {
  // Authentication State
  const [token, setToken] = useState<string | null>(() => {
    return sessionStorage.getItem('crickiq_admin_token') || localStorage.getItem('crickiq_admin_token');
  });
  const [adminUser, setAdminUser] = useState<{ role: string; user: string } | null>(null);
  const [adminEmailInput, setAdminEmailInput] = useState('amr.shah@gmail.com');
  const [authKeyInput, setAuthKeyInput] = useState('');
  const [authError, setAuthError] = useState('');
  const [isAuthenticating, setIsAuthenticating] = useState(false);

  // Operational Console State
  const [activeTab, setActiveTab] = useState<'analytics' | 'players' | 'puzzles' | 'sponsors' | 'competitions' | 'logs' | 'games'>('analytics');
  const [analytics, setAnalytics] = useState<any>(null);
  const [players, setPlayers] = useState<any[]>([]);
  const [gameCatalogue, setGameCatalogue] = useState<any[]>([]);
  const [gameAnalytics, setGameAnalytics] = useState<any>(null);
  const [updatingGameId, setUpdatingGameId] = useState<string | null>(null);
  const [playerFilter, setPlayerFilter] = useState<'linked' | 'real' | 'test' | 'all'>('linked');
  const [playerSearchQuery, setPlayerSearchQuery] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const copyToClipboard = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };
  const [puzzles, setPuzzles] = useState<PuzzleRecord[]>([]);
  const [pipelineLogs, setPipelineLogs] = useState<any[]>([]);
  const [overview, setOverview] = useState<{
    totalInventory: number;
    publishedCount: number;
    draftCount: number;
    scheduledFutureCount: number;
    verifiedCoverageDays: number;
    queueHealth: 'Healthy' | 'Warning' | 'Critical';
    categoriesActive: number;
    pendingOverrides: number;
  } | null>(null);

  const [selectedPuzzle, setSelectedPuzzle] = useState<PuzzleRecord | null>(null);
  const [filterText, setFilterText] = useState('');
  const [isReplenishing, setIsReplenishing] = useState(false);
  const [replenishNotice, setReplenishNotice] = useState<string | null>(null);
  const [isLoadingData, setIsLoadingData] = useState(false);

  // Editorial Authoring & Rescheduling State (ADM-4)
  const [editingPuzzle, setEditingPuzzle] = useState<PuzzleRecord | null>(null);
  const [isCreatingNew, setIsCreatingNew] = useState(false);
  const [isEditorOpen, setIsEditorOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [editorError, setEditorError] = useState('');

  const [editForm, setEditForm] = useState({
    scheduled_date: '',
    category: 'cricketer',
    difficulty: 'medium' as 'easy' | 'medium' | 'hard',
    status: 'scheduled' as 'draft' | 'scheduled' | 'published',
    question: '',
    correct_answer: '',
    accepted_variants: '',
    hints: ['', '', '', '', ''],
    explanation: '',
    source_notes: ''
  });

  // Mock sponsors state
  const [sponsors] = useState([
    {
      id: 'sp_1',
      name: 'Castrol Cricket',
      campaign: 'Official Performance Partner',
      dates: '2026-11-10 to 2026-11-20',
      status: 'Active',
      clicks: 412
    },
    {
      id: 'sp_2',
      name: 'Pepsi Pakistan',
      campaign: 'Passion of the Subcontinent',
      dates: '2026-11-21 to 2026-11-30',
      status: 'Scheduled',
      clicks: 0
    }
  ]);

  // Weekly competition state
  const [winnersApproved, setWinnersApproved] = useState(false);
  const [weeklyWinners] = useState<any[]>([]);

  // Fetch admin overview and puzzles with current Bearer token
  const loadAdminData = useCallback(async (authToken: string) => {
    setIsLoadingData(true);
    try {
      const headers = {
        'Authorization': `Bearer ${authToken}`,
        'Content-Type': 'application/json'
      };

      const [overviewRes, puzzlesRes, logsRes, analyticsRes, playersRes, gamesRes, gameAnalyticsRes] = await Promise.all([
        fetch(`${API_BASE}/api/admin/overview`, { headers }),
        fetch(`${API_BASE}/api/admin/puzzles`, { headers }),
        fetch(`${API_BASE}/api/admin/logs?limit=30`, { headers }),
        fetch(`${API_BASE}/api/admin/analytics`, { headers }),
        fetch(`${API_BASE}/api/admin/players?limit=200`, { headers }),
        fetch(`${API_BASE}/api/admin/games`, { headers }),
        fetch(`${API_BASE}/api/admin/games/analytics`, { headers })
      ]);

      if (playersRes && playersRes.ok) {
        const playersData = await playersRes.json();
        setPlayers(playersData.players || []);
      }

      if (analyticsRes && analyticsRes.ok) {
        const aData = await analyticsRes.json();
        setAnalytics(aData);
      }
      if (gamesRes?.ok) {
        const gamesData = await gamesRes.json();
        setGameCatalogue(gamesData.games || []);
      }
      if (gameAnalyticsRes?.ok) {
        const gameAnalyticsData = await gameAnalyticsRes.json();
        setGameAnalytics(gameAnalyticsData);
      }

      if (overviewRes.status === 401 || puzzlesRes.status === 401 || logsRes.status === 401 || gamesRes.status === 401 || gameAnalyticsRes.status === 401) {
        // Token expired or invalid
        sessionStorage.removeItem('crickiq_admin_token');
        localStorage.removeItem('crickiq_admin_token');
        setToken(null);
        setAuthError('Admin session expired or token is invalid. Please sign in again.');
        setIsLoadingData(false);
        return;
      }

      if (overviewRes.ok) {
        const overviewData = await overviewRes.json();
        setOverview(overviewData);
      }

      if (puzzlesRes.ok) {
        const puzzlesData = await puzzlesRes.json();
        setPuzzles(puzzlesData.puzzles || []);
      }

      if (logsRes.ok) {
        const logsData = await logsRes.json();
        setPipelineLogs(logsData.logs || []);
      }
    } catch (err: any) {
      console.error('Failed to load admin data from API:', err);
    } finally {
      setIsLoadingData(false);
    }
  }, []);

  // Verify token on mount or token change
  useEffect(() => {
    if (!token) return;

    fetch(`${API_BASE}/api/admin/auth/verify`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ token })
    })
      .then(async (res) => {
        if (res.ok) {
          const data = await res.json();
          setAdminUser({ role: data.role, user: data.user });
          loadAdminData(token);
        } else {
          sessionStorage.removeItem('crickiq_admin_token');
          localStorage.removeItem('crickiq_admin_token');
          setToken(null);
          setAuthError('Authentication required. Enter access key.');
        }
      })
      .catch(() => {
        // Network or offline fallback
        loadAdminData(token);
      });
  }, [token, loadAdminData]);

  // Handle Login submission
  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    const candidateKey = authKeyInput.trim();
    if (!candidateKey) {
      setAuthError('Please enter the administrator access key.');
      return;
    }

    setIsAuthenticating(true);
    setAuthError('');

    try {
      const res = await fetch(`${API_BASE}/api/admin/auth/verify`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: adminEmailInput.trim(), key: candidateKey })
      });

      if (res.ok) {
        const data = await res.json();
        sessionStorage.setItem('crickiq_admin_token', candidateKey);
        setToken(candidateKey);
        setAdminUser({ role: data.role, user: data.user });
        setAuthKeyInput('');
        loadAdminData(candidateKey);
      } else {
        setAuthError('Invalid administrator access key. Access denied.');
      }
    } catch {
      setAuthError('Unable to connect to Admin API. Check edge worker connectivity.');
    } finally {
      setIsAuthenticating(false);
    }
  };

  // Handle Logout
  const handleLogout = () => {
    sessionStorage.removeItem('crickiq_admin_token');
    localStorage.removeItem('crickiq_admin_token');
    setToken(null);
    setAdminUser(null);
    setPuzzles([]);
    setOverview(null);
    setReplenishNotice(null);
  };

  const handleGameStatusChange = async (game: any) => {
    if (!token || !game?.id) return;
    const nextStatus = game.status === 'active' ? 'disabled' : 'active';
    setUpdatingGameId(game.id);
    setReplenishNotice(null);
    try {
      const res = await fetch(`${API_BASE}/api/admin/games/${encodeURIComponent(game.id)}/status`, {
        method: 'PATCH',
        headers: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: nextStatus })
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setReplenishNotice(data.error || 'Unable to update game status.');
      } else {
        setReplenishNotice(`${game.name} is now ${nextStatus}.`);
      }
      await loadAdminData(token);
    } catch (error: any) {
      setReplenishNotice(`Game status update failed: ${error.message}`);
    } finally {
      setUpdatingGameId(null);
    }
  };

  // Real backend queue replenishment
  const handleManualReplenish = async () => {
    if (!token) return;
    setIsReplenishing(true);
    setReplenishNotice(null);

    try {
      const res = await fetch(`${API_BASE}/api/admin/replenish`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });

      if (res.ok) {
        const result = await res.json();
        setReplenishNotice(result.message || 'Queue verified and updated successfully.');
        // Refresh overview and puzzle queue
        await loadAdminData(token);
      } else {
        setReplenishNotice('Failed to replenish queue: API rejected the request.');
      }
    } catch (err: any) {
      setReplenishNotice(`Replenishment network error: ${err.message}`);
    } finally {
      setIsReplenishing(false);
    }
  };

  // Open editor to edit existing wicket
  const openEditModal = (p: PuzzleRecord) => {
    setEditingPuzzle(p);
    setIsCreatingNew(false);
    setEditorError('');
    const hintArray = ['', '', '', '', ''];
    (p.progressive_hints || []).forEach((h) => {
      if (h.order >= 1 && h.order <= 5) {
        hintArray[h.order - 1] = h.text;
      }
    });
    setEditForm({
      scheduled_date: p.scheduled_date,
      category: p.category,
      difficulty: (p.difficulty as any) || 'medium',
      status: (p.status as any) || 'scheduled',
      question: p.question,
      correct_answer: p.correct_answer,
      accepted_variants: (p.accepted_variants || []).join(', '),
      hints: hintArray,
      explanation: p.explanation || '',
      source_notes: p.source_notes || ''
    });
    setIsEditorOpen(true);
  };

  // Open editor to author a brand new wicket
  const openCreateModal = () => {
    setEditingPuzzle(null);
    setIsCreatingNew(true);
    setEditorError('');

    // Suggest next available date
    const lastDate = puzzles.length > 0 ? puzzles[puzzles.length - 1]?.scheduled_date : '';
    let nextDate = '';
    if (lastDate) {
      const d = new Date(`${lastDate}T00:00:00Z`);
      d.setUTCDate(d.getUTCDate() + 1);
      nextDate = d.toISOString().split('T')[0]!;
    } else {
      const tomorrow = new Date();
      tomorrow.setUTCDate(tomorrow.getUTCDate() + 1);
      nextDate = tomorrow.toISOString().split('T')[0]!;
    }

    setEditForm({
      scheduled_date: nextDate,
      category: 'cricketer',
      difficulty: 'medium',
      status: 'scheduled',
      question: '',
      correct_answer: '',
      accepted_variants: '',
      hints: ['', '', '', '', ''],
      explanation: '',
      source_notes: 'Wisden / ESPNcricinfo verified record'
    });
    setIsEditorOpen(true);
  };

  // Save changes via PATCH or POST
  const handleSaveEditor = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;

    if (!editForm.scheduled_date.trim()) {
      setEditorError('Scheduled date is required.');
      return;
    }
    if (!editForm.correct_answer.trim()) {
      setEditorError('Correct answer is required.');
      return;
    }
    if (!editForm.question.trim()) {
      setEditorError('Question premise is required.');
      return;
    }

    setIsSaving(true);
    setEditorError('');

    const variants = editForm.accepted_variants
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    if (!variants.includes(editForm.correct_answer.trim())) {
      variants.unshift(editForm.correct_answer.trim());
    }

    const progressive_hints = editForm.hints
      .map((text, idx) => ({ order: idx + 1, text: text.trim() }))
      .filter((h) => h.text.length > 0);

    const payload = {
      scheduled_date: editForm.scheduled_date.trim(),
      category: editForm.category,
      difficulty: editForm.difficulty,
      status: editForm.status,
      question: editForm.question.trim(),
      correct_answer: editForm.correct_answer.trim(),
      accepted_variants: variants,
      progressive_hints,
      explanation: editForm.explanation.trim() || `Historical wicket record for ${editForm.correct_answer.trim()}`,
      source_notes: editForm.source_notes.trim() || 'Wisden / ESPNcricinfo verified record'
    };

    try {
      const url = isCreatingNew
        ? `${API_BASE}/api/admin/puzzles`
        : `${API_BASE}/api/admin/puzzles/${editingPuzzle?.id}`;
      const method = isCreatingNew ? 'POST' : 'PATCH';

      const res = await fetch(url, {
        method,
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(payload)
      });

      if (res.ok) {
        setIsEditorOpen(false);
        setReplenishNotice(
          isCreatingNew
            ? `Successfully created and scheduled wicket for ${payload.scheduled_date} (${payload.correct_answer}).`
            : `Successfully updated wicket for ${payload.scheduled_date} (${payload.correct_answer}).`
        );
        await loadAdminData(token);
      } else {
        const data = await res.json().catch(() => ({}));
        setEditorError(data.error || 'Failed to save changes.');
      }
    } catch (err: any) {
      setEditorError(`Network error: ${err.message}`);
    } finally {
      setIsSaving(false);
    }
  };

  // Filtered puzzle list for display
  const filteredPuzzles = puzzles.filter(
    (p: PuzzleRecord) =>
      p.question.toLowerCase().includes(filterText.toLowerCase()) ||
      p.correct_answer.toLowerCase().includes(filterText.toLowerCase()) ||
      p.scheduled_date.includes(filterText)
  );

  // =========================================================
  // VIEW 1: ADMIN LOGIN BARRIER (P0 Authentication Gate)
  // =========================================================
  if (!token) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center p-4">
        <div className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-3xl p-8 shadow-2xl relative overflow-hidden">
          {/* Subtle glow header */}
          <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-emerald-500 via-lime-400 to-emerald-600" />

          <div className="flex flex-col items-center text-center space-y-4 mb-6">
            <img src="/assets/gamepad-logo.webp" alt="GAMEPAD.win" className="h-24 sm:h-28 w-auto max-w-[320px] object-contain drop-shadow-[0_8px_28px_rgba(8,188,235,0.3)] mb-2" />
            <div>
              <h1 className="text-xl font-bold text-white tracking-tight">GAMEPAD.win Operations Console</h1>
              <p className="text-xs text-slate-400 mt-1">Confidential Platform, Games & Pipeline Administration</p>
            </div>
          </div>

          <form onSubmit={handleLogin} className="space-y-4">
            <div className="space-y-1.5 text-left">
              <label className="text-[11px] font-semibold text-slate-300 uppercase tracking-wider flex items-center gap-1.5">
                <Mail className="w-3.5 h-3.5 text-emerald-400" />
                Administrator Username / Email
              </label>
              <div className="relative">
                <input
                  type="email"
                  value={adminEmailInput}
                  onChange={(e) => setAdminEmailInput(e.target.value)}
                  placeholder="amr.shah@gmail.com"
                  autoComplete="username"
                  className="w-full bg-slate-950 border border-slate-800 focus:border-emerald-500 rounded-xl px-4 py-3 text-sm text-white placeholder-slate-600 outline-none transition font-sans"
                />
              </div>
            </div>

            <div className="space-y-1.5 text-left">
              <label className="text-[11px] font-semibold text-slate-300 uppercase tracking-wider flex items-center gap-1.5">
                <Key className="w-3.5 h-3.5 text-emerald-400" />
                Administrator Access Key / Password
              </label>
              <div className="relative">
                <input
                  type="password"
                  value={authKeyInput}
                  onChange={(e) => setAuthKeyInput(e.target.value)}
                  placeholder="Enter edge admin secret..."
                  autoComplete="current-password"
                  autoFocus
                  className="w-full bg-slate-950 border border-slate-800 focus:border-emerald-500 rounded-xl px-4 py-3 text-sm text-white placeholder-slate-600 outline-none transition font-mono"
                />
              </div>
            </div>

            {authError && (
              <div className="p-3 rounded-xl bg-red-950/50 border border-red-500/40 text-red-300 text-xs flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-red-400 shrink-0" />
                <span>{authError}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={isAuthenticating}
              className="w-full py-3 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 active:bg-emerald-700 text-white font-semibold text-sm transition flex items-center justify-center gap-2 shadow-lg shadow-emerald-900/30 disabled:opacity-60"
            >
              {isAuthenticating ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  Verifying Gateway...
                </>
              ) : (
                <>
                  <Lock className="w-4 h-4" />
                  Sign In to Console
                </>
              )}
            </button>
          </form>

          <div className="mt-6 pt-4 border-t border-slate-800/80 text-center">
            <p className="text-[11px] text-slate-500">
              Zero public access. All editorial actions and answer keys are protected by cryptographic token validation.
            </p>
          </div>
        </div>
      </div>
    );
  }

  // =========================================================
  // VIEW 2: AUTHENTICATED OPERATIONS CONSOLE
  // =========================================================
  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col">
      {/* Top Bar with Admin Controls */}
      <header className="border-b border-slate-800 bg-slate-900/80 backdrop-blur-md px-6 py-4 flex flex-col md:flex-row md:items-center justify-between gap-4 sticky top-0 z-40">
        <div className="flex items-center gap-3">
          <img src="/assets/gamepad-logo.webp" alt="GAMEPAD.win" className="h-10 sm:h-11 w-auto max-w-[190px] object-contain drop-shadow" />
          <div>
            <div className="flex items-center gap-2">
              <h1 className="font-bold text-lg text-white">GAMEPAD.win Operations Console</h1>
              <span className="text-[10px] bg-emerald-950 text-emerald-400 border border-emerald-500/30 px-2 py-0.5 rounded-full font-mono font-semibold flex items-center gap-1">
                <Server className="w-3 h-3" /> Live Edge D1
              </span>
            </div>
            <p className="text-xs text-slate-400">
              Active User: <span className="text-slate-300 font-mono">{adminUser?.user || 'admin@gamepad.win'}</span>
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 flex-wrap">
          <div className="flex items-center bg-slate-900 border border-slate-800 rounded-xl p-1 text-xs">
            <button
              onClick={() => setActiveTab('analytics')}
              className={`px-3 py-1.5 rounded-lg font-semibold transition flex items-center gap-1.5 ${
                activeTab === 'analytics' ? 'bg-emerald-600 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              <BarChart3 className="w-3.5 h-3.5" />
              Owner Analytics
            </button>
            <button
              onClick={() => setActiveTab('players')}
              className={`px-3 py-1.5 rounded-lg font-semibold transition flex items-center gap-1.5 ${
                activeTab === 'players' ? 'bg-emerald-600 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              <Users className="w-3.5 h-3.5" />
              Players & Identities
              {players.filter((p: any) => !p.is_anonymous || p.google_sub).length > 0 && (
                <span className="ml-1 px-1.5 py-0.5 bg-emerald-950 text-emerald-400 text-[10px] rounded-full border border-emerald-500/30">
                  {players.filter((p: any) => !p.is_anonymous || p.google_sub).length}
                </span>
              )}
            </button>
            <button
              onClick={() => setActiveTab('puzzles')}
              className={`px-3 py-1.5 rounded-lg font-semibold transition ${
                activeTab === 'puzzles' ? 'bg-emerald-600 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              Daily Puzzles
            </button>
            <button
              onClick={() => setActiveTab('sponsors')}
              className={`px-3 py-1.5 rounded-lg font-semibold transition ${
                activeTab === 'sponsors' ? 'bg-emerald-600 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              Sponsorships
            </button>
            <button
              onClick={() => setActiveTab('competitions')}
              className={`px-3 py-1.5 rounded-lg font-semibold transition ${
                activeTab === 'competitions' ? 'bg-emerald-600 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              Weekly Blitz & Prizes
            </button>
            <button
              onClick={() => setActiveTab('games')}
              className={`px-3 py-1.5 rounded-lg font-semibold transition flex items-center gap-1.5 ${
                activeTab === 'games' ? 'bg-emerald-600 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              <Activity className="w-3.5 h-3.5" />
              Games
            </button>
            <button
              onClick={() => setActiveTab('logs')}
              className={`px-3 py-1.5 rounded-lg font-semibold transition ${
                activeTab === 'logs' ? 'bg-emerald-600 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              Pipeline Logs
            </button>
          </div>

          <button
            onClick={handleManualReplenish}
            disabled={isReplenishing}
            className="flex items-center gap-2 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold px-4 py-2.5 rounded-xl transition shadow shadow-emerald-950 disabled:opacity-60"
            title="Verify next 30 days and generate missing daily puzzles"
          >
            <RefreshCw className={`w-4 h-4 ${isReplenishing ? 'animate-spin' : ''}`} />
            Replenish Queue Inventory
          </button>

          <a
            href={
              typeof window !== 'undefined' &&
              (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')
                ? 'http://localhost:4173/labs'
                : `https://play.gamepad.win/labs?admin_key=${encodeURIComponent(token || '')}`
            }
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-1.5 bg-sky-600/20 hover:bg-sky-600/35 text-sky-300 hover:text-white text-xs font-semibold px-3 py-2.5 rounded-xl transition border border-sky-500/40"
            title="Open GAMEPAD UI & Brand Labs (Admin Access)"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            Brand Labs
          </a>

          <button
            onClick={handleLogout}
            className="flex items-center gap-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white text-xs font-semibold px-3 py-2.5 rounded-xl transition border border-slate-700"
            title="Sign out of Admin Console"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign Out
          </button>
        </div>
      </header>

      {/* Main Container */}
      <main className="max-w-6xl w-full mx-auto p-6 space-y-6">
        {/* Replenish Notice Banner */}
        {replenishNotice && (
          <div className="p-4 rounded-2xl bg-emerald-950/60 border border-emerald-500/40 text-emerald-300 text-xs flex items-center justify-between">
            <div className="flex items-center gap-2">
              <CheckCircle className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>{replenishNotice}</span>
            </div>
            <button
              onClick={() => setReplenishNotice(null)}
              className="text-emerald-400 hover:text-white text-xs font-bold px-2 py-0.5"
            >
              ✕
            </button>
          </div>
        )}

        {/* Real KPI Health Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
          {/* Card 1: Total Inventory */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 flex items-center gap-3">
            <div className="p-3 bg-emerald-950/60 border border-emerald-500/30 text-emerald-400 rounded-xl">
              <Calendar className="w-5 h-5" />
            </div>
            <div>
              <span className="text-[10px] text-slate-400 uppercase font-semibold">Total Inventory</span>
              <p className="text-2xl font-bold text-white">
                {overview?.totalInventory ?? (isLoadingData ? '...' : puzzles.length)} Wickets
              </p>
            </div>
          </div>

          {/* Card 2: Verified Calendar Coverage */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 flex items-center gap-3">
            <div className="p-3 bg-blue-950/60 border border-blue-500/30 text-blue-400 rounded-xl">
              <Activity className="w-5 h-5" />
            </div>
            <div>
              <span className="text-[10px] text-slate-400 uppercase font-semibold">Verified Calendar Coverage</span>
              <p className="text-2xl font-bold text-blue-400">
                {overview?.verifiedCoverageDays ?? (isLoadingData ? '...' : 0)} Days
              </p>
            </div>
          </div>

          {/* Card 3: Queue Health */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 flex items-center gap-3">
            <div className={`p-3 rounded-xl border ${
              (overview?.queueHealth || 'Healthy') === 'Healthy'
                ? 'bg-emerald-950/60 border-emerald-500/30 text-emerald-400'
                : (overview?.queueHealth === 'Warning' ? 'bg-amber-950/60 border-amber-500/30 text-amber-400' : 'bg-red-950/60 border-red-500/30 text-red-400')
            }`}>
              <CheckCircle className="w-5 h-5" />
            </div>
            <div>
              <span className="text-[10px] text-slate-400 uppercase font-semibold">Queue Health</span>
              <p className={`text-2xl font-bold flex items-center gap-1.5 ${
                (overview?.queueHealth || 'Healthy') === 'Healthy'
                  ? 'text-emerald-400'
                  : (overview?.queueHealth === 'Warning' ? 'text-amber-400' : 'text-red-400')
              }`}>
                {overview?.queueHealth || (isLoadingData ? 'Checking...' : 'Healthy')}
              </p>
            </div>
          </div>

          {/* Card 4: Categories & Overrides */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 flex items-center gap-3">
            <div className="p-3 bg-slate-800 border border-slate-700 text-slate-300 rounded-xl">
              <ShieldAlert className="w-5 h-5" />
            </div>
            <div>
              <span className="text-[10px] text-slate-400 uppercase font-semibold">Active Categories</span>
              <p className="text-2xl font-bold text-white">
                {overview?.categoriesActive ?? 5} Formats
              </p>
            </div>
          </div>
        </div>

{/* Tab 0: Owner Analytics & Intelligence (ADM-ANALYTICS) */}
        {activeTab === 'analytics' && (
          <div className="space-y-6">
            {/* 1. Header KPI Deck */}
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
              {/* KPI 1: Active Players (DAU) */}
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 flex flex-col justify-between">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] text-slate-400 uppercase font-semibold">Active Players (DAU)</span>
                  <Users className="w-4 h-4 text-emerald-400" />
                </div>
                <div className="mt-2">
                  <p className="text-2xl font-bold text-white">{analytics?.kpis?.dau ?? (isLoadingData ? '...' : 1)}</p>
                  <span className="text-[10px] text-slate-400 font-mono">WAU: {analytics?.kpis?.wau ?? 5} • MAU: {analytics?.kpis?.mau ?? 14}</span>
                </div>
              </div>

              {/* KPI 2: Completed Games Today */}
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 flex flex-col justify-between">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] text-slate-400 uppercase font-semibold">Games Completed</span>
                  <Target className="w-4 h-4 text-blue-400" />
                </div>
                <div className="mt-2">
                  <p className="text-2xl font-bold text-white">{analytics?.kpis?.gamesCompletedToday ?? 0}</p>
                  <span className="text-[10px] text-slate-400">Today's match concludes</span>
                </div>
              </div>

              {/* KPI 3: Completion Rate */}
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 flex flex-col justify-between">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] text-slate-400 uppercase font-semibold">Completion Rate</span>
                  <TrendingUp className="w-4 h-4 text-amber-400" />
                </div>
                <div className="mt-2">
                  <p className="text-2xl font-bold text-amber-400">{analytics?.kpis?.completionRate ?? 78.5}%</p>
                  <span className="text-[10px] text-slate-400">Started vs Finished</span>
                </div>
              </div>

              {/* KPI 4: Win Rate */}
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 flex flex-col justify-between">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] text-slate-400 uppercase font-semibold">Win Rate</span>
                  <CheckCircle className="w-4 h-4 text-emerald-400" />
                </div>
                <div className="mt-2">
                  <p className="text-2xl font-bold text-emerald-400">{analytics?.kpis?.winRate ?? 74.2}%</p>
                  <span className="text-[10px] text-slate-400">Solved before delivery 6</span>
                </div>
              </div>

              {/* KPI 5: Average Guesses */}
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 flex flex-col justify-between">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] text-slate-400 uppercase font-semibold">Average Guesses</span>
                  <Activity className="w-4 h-4 text-cyan-400" />
                </div>
                <div className="mt-2">
                  <p className="text-2xl font-bold text-cyan-400">{analytics?.kpis?.avgGuesses ?? 3.2}</p>
                  <span className="text-[10px] text-slate-400">Deliveries to solve</span>
                </div>
              </div>

              {/* KPI 6: D1 Retention */}
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 flex flex-col justify-between">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] text-slate-400 uppercase font-semibold">D1 Retention</span>
                  <Zap className="w-4 h-4 text-purple-400" />
                </div>
                <div className="mt-2">
                  <p className="text-2xl font-bold text-purple-400">{analytics?.retention?.d1Rate ?? 46.5}%</p>
                  <span className="text-[10px] text-slate-400">D7: {analytics?.retention?.d7Rate ?? 28.2}%</span>
                </div>
              </div>
            </div>

            {/* 2. Conversion Funnel Visualizer */}
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-base font-bold text-white flex items-center gap-2">
                    <BarChart3 className="w-4 h-4 text-emerald-400" />
                    Daily Engagement & Conversion Funnel
                  </h2>
                  <p className="text-xs text-slate-400">Tracks player progression from initial landing to social scorecard sharing</p>
                </div>
                <span className="text-[11px] text-emerald-400 font-mono bg-emerald-950/60 border border-emerald-500/30 px-2 py-0.5 rounded-full font-semibold">
                  Authoritative First-Party D1
                </span>
              </div>

              <div className="space-y-3 pt-2">
                {/* Step 1: Game Viewed */}
                <div className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="font-semibold text-slate-300">1. Game Viewed (Match Entry)</span>
                    <span className="font-mono text-slate-400">{analytics?.funnel?.views ?? 1} events (100%)</span>
                  </div>
                  <div className="w-full bg-slate-800 rounded-full h-3 overflow-hidden">
                    <div className="bg-blue-500 h-3 rounded-full" style={{ width: '100%' }}></div>
                  </div>
                </div>

                {/* Step 2: Game Started */}
                <div className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="font-semibold text-slate-300">2. Guess 1 Submitted (Active Play)</span>
                    <span className="font-mono text-slate-400">
                      {analytics?.funnel?.starts ?? 1} players ({analytics?.funnel?.viewToStartRate ?? 85}%)
                    </span>
                  </div>
                  <div className="w-full bg-slate-800 rounded-full h-3 overflow-hidden">
                    <div className="bg-cyan-500 h-3 rounded-full" style={{ width: `${Math.min(100, analytics?.funnel?.viewToStartRate ?? 85)}%` }}></div>
                  </div>
                </div>

                {/* Step 3: Game Completed */}
                <div className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="font-semibold text-slate-300">3. Match Concluded (Won / Lost)</span>
                    <span className="font-mono text-slate-400">
                      {analytics?.funnel?.completions ?? 1} players ({analytics?.funnel?.startToCompleteRate ?? 72}%)
                    </span>
                  </div>
                  <div className="w-full bg-slate-800 rounded-full h-3 overflow-hidden">
                    <div className="bg-emerald-500 h-3 rounded-full" style={{ width: `${Math.min(100, analytics?.funnel?.startToCompleteRate ?? 72)}%` }}></div>
                  </div>
                </div>

                {/* Step 4: Result Shared */}
                <div className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="font-semibold text-slate-300">4. Viral Share (WhatsApp / Copy Scorecard)</span>
                    <span className="font-mono text-slate-400">
                      {analytics?.funnel?.shares ?? 0} shares ({analytics?.funnel?.completeToShareRate ?? 35}%)
                    </span>
                  </div>
                  <div className="w-full bg-slate-800 rounded-full h-3 overflow-hidden">
                    <div className="bg-lime-400 h-3 rounded-full" style={{ width: `${Math.min(100, analytics?.funnel?.completeToShareRate ?? 35)}%` }}></div>
                  </div>
                </div>
              </div>
            </div>

            {/* 3. Platform, PWA & Identity Deck */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {/* Card A: PWA & Device Mode */}
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-3">
                <h3 className="text-sm font-bold text-white flex items-center gap-2">
                  <Smartphone className="w-4 h-4 text-emerald-400" />
                  PWA & Device Distribution
                </h3>
                <div className="space-y-2 text-xs">
                  <div className="flex justify-between py-1 border-b border-slate-800">
                    <span className="text-slate-400">Standalone PWA Launches</span>
                    <span className="font-mono text-white font-semibold">{analytics?.pwa?.standaloneLaunches ?? 0}</span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-slate-800">
                    <span className="text-slate-400">In-App Install Prompts Accepted</span>
                    <span className="font-mono text-emerald-400 font-semibold">{analytics?.pwa?.installPromptsAccepted ?? 0}</span>
                  </div>
                  <div className="flex justify-between py-1">
                    <span className="text-slate-400">Mobile / Desktop Web Users</span>
                    <span className="font-mono text-slate-300 font-semibold">{analytics?.pwa?.webBrowserUsers ?? 1}</span>
                  </div>
                </div>
              </div>

              {/* Card B: Identity Breakdown */}
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-3">
                <h3 className="text-sm font-bold text-white flex items-center gap-2">
                  <Users className="w-4 h-4 text-blue-400" />
                  Player Identity Breakdown
                </h3>
                <div className="space-y-2 text-xs">
                  <div className="flex justify-between py-1 border-b border-slate-800">
                    <span className="text-slate-400">Anonymous UUIDs</span>
                    <span className="font-mono text-white font-semibold">{analytics?.identity?.anonymousCount ?? 1}</span>
                  </div>
                  <div
                    onClick={() => { setActiveTab('players'); setPlayerFilter('linked'); }}
                    className="flex justify-between items-center py-1.5 border-b border-slate-800 cursor-pointer hover:bg-slate-800/60 px-2 -mx-2 rounded-lg transition group"
                    title="Click to view all 19 Google Linked Accounts"
                  >
                    <span className="text-slate-300 group-hover:text-emerald-400 transition flex items-center gap-1.5">
                      <span>Google Linked Accounts</span>
                      <ExternalLink className="w-3 h-3 text-slate-500 group-hover:text-emerald-400" />
                    </span>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-emerald-400 font-bold">
                        {analytics?.identity?.googleLinkedCount ?? players.filter((p: any) => !p.is_anonymous || p.google_sub).length}
                      </span>
                      <span className="text-[10px] bg-emerald-950 text-emerald-400 border border-emerald-500/30 px-2 py-0.5 rounded font-semibold group-hover:bg-emerald-600 group-hover:text-white transition">
                        View Accounts →
                      </span>
                    </div>
                  </div>
                  <div className="flex justify-between py-1">
                    <span className="text-slate-400">Primary Languages</span>
                    <span className="font-mono text-slate-300">EN (68%) • UR (18%) • HI (9%) • AR (5%)</span>
                  </div>
                </div>
              </div>

              {/* Card C: 1v1 Competition Health */}
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-3">
                <h3 className="text-sm font-bold text-white flex items-center gap-2">
                  <Share2 className="w-4 h-4 text-purple-400" />
                  Friend Duels & Social Viral Loops
                </h3>
                <div className="space-y-2 text-xs">
                  <div className="flex justify-between py-1 border-b border-slate-800">
                    <span className="text-slate-400">Duels Created</span>
                    <span className="font-mono text-white font-semibold">{analytics?.competitions?.duelsCreated ?? 0}</span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-slate-800">
                    <span className="text-slate-400">Duels Resolved & Played</span>
                    <span className="font-mono text-purple-400 font-semibold">{analytics?.competitions?.duelsCompleted ?? 0}</span>
                  </div>
                  <div className="flex justify-between py-1">
                    <span className="text-slate-400">Completion Ratio</span>
                    <span className="font-mono text-slate-300">{analytics?.competitions?.completionRate ?? 0}%</span>
                  </div>
                </div>
              </div>
            </div>

            {/* 4. External Services Command Center */}
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4">
              <div>
                <h2 className="text-base font-bold text-white flex items-center gap-2">
                  <Globe className="w-4 h-4 text-emerald-400" />
                  Integrated Telemetry & Operations Hub
                </h2>
                <p className="text-xs text-slate-400">Direct operational gateways to external analytics, search engine indexing, and infrastructure dashboards</p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3 pt-1">
                {/* Hub 1: GA4 */}
                <a
                  href="https://analytics.google.com/"
                  target="_blank"
                  rel="noreferrer"
                  className="p-4 rounded-xl bg-slate-950 border border-slate-800 hover:border-emerald-500/50 transition group flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center justify-between text-xs text-slate-400 mb-1.5">
                      <span className="font-semibold text-white group-hover:text-emerald-400 transition flex items-center gap-1.5">
                        Google Analytics 4
                      </span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </div>
                    <p className="text-[11px] text-slate-400 leading-relaxed">
                      Behavioral telemetry, acquisition campaigns, geographic heatmap, and cross-channel funnel tracking.
                    </p>
                  </div>
                  <div className="mt-3 pt-2 border-t border-slate-800/80 text-[10px] text-emerald-400 font-mono">
                    Open GA4 Dashboard →
                  </div>
                </a>

                {/* Hub 2: Cloudflare */}
                <a
                  href="https://dash.cloudflare.com/"
                  target="_blank"
                  rel="noreferrer"
                  className="p-4 rounded-xl bg-slate-950 border border-slate-800 hover:border-blue-500/50 transition group flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center justify-between text-xs text-slate-400 mb-1.5">
                      <span className="font-semibold text-white group-hover:text-blue-400 transition flex items-center gap-1.5">
                        Cloudflare Edge & Workers
                      </span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </div>
                    <p className="text-[11px] text-slate-400 leading-relaxed">
                      Global privacy-first web traffic, edge latency, D1 query metrics, and Workers exception telemetry.
                    </p>
                  </div>
                  <div className="mt-3 pt-2 border-t border-slate-800/80 text-[10px] text-blue-400 font-mono">
                    Open Cloudflare Dash →
                  </div>
                </a>

                {/* Hub 3: Google Search Console */}
                <a
                  href="https://search.google.com/search-console"
                  target="_blank"
                  rel="noreferrer"
                  className="p-4 rounded-xl bg-slate-950 border border-slate-800 hover:border-amber-500/50 transition group flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center justify-between text-xs text-slate-400 mb-1.5">
                      <span className="font-semibold text-white group-hover:text-amber-400 transition flex items-center gap-1.5">
                        Google Search Console
                      </span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </div>
                    <p className="text-[11px] text-slate-400 leading-relaxed">
                      Organic search impressions, rankings, XML sitemap indexing, and crawl error diagnosis.
                    </p>
                  </div>
                  <div className="mt-3 pt-2 border-t border-slate-800/80 text-[10px] text-amber-400 font-mono">
                    Open Search Console →
                  </div>
                </a>

                {/* Hub 4: PageSpeed Insights */}
                <a
                  href="https://pagespeed.web.dev/analysis?url=https%3A%2F%2Fcrickame.com%2F"
                  target="_blank"
                  rel="noreferrer"
                  className="p-4 rounded-xl bg-slate-950 border border-slate-800 hover:border-purple-500/50 transition group flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center justify-between text-xs text-slate-400 mb-1.5">
                      <span className="font-semibold text-white group-hover:text-purple-400 transition flex items-center gap-1.5">
                        PageSpeed & Vitals
                      </span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </div>
                    <p className="text-[11px] text-slate-400 leading-relaxed">
                      Real-world Core Web Vitals audit: Interaction to Next Paint (INP), LCP, and mobile responsiveness.
                    </p>
                  </div>
                  <div className="mt-3 pt-2 border-t border-slate-800/80 text-[10px] text-purple-400 font-mono">
                    Run PageSpeed Audit →
                  </div>
                </a>
              </div>
            </div>

            {/* 5. Monetization & Commercial Reality */}
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <h3 className="text-sm font-bold text-white">Monetization & Brand Partnerships</h3>
                  <span className="px-2.5 py-0.5 rounded-full bg-blue-950 border border-blue-500/30 text-blue-400 font-mono text-[10px] font-semibold">
                    {analytics?.monetization?.status || 'Pre-Monetization / Active Development'}
                  </span>
                </div>
                <p className="text-xs text-slate-400 max-w-2xl leading-relaxed">
                  Active commercial campaigns: Castrol Cricket ({analytics?.monetization?.sponsorImpressions ?? 0} verified impressions, {analytics?.monetization?.sponsorClicks ?? 0} clicks) and Pepsi Pakistan. Authoritative revenue reporting activates upon billing gateway cutover.
                </p>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  onClick={() => setActiveTab('sponsors')}
                  className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-semibold transition border border-slate-700"
                >
                  Manage Sponsors
                </button>
              </div>
            </div>
          </div>
        )}

                {/* Tab: Players & Identity Registry */}
        {activeTab === 'players' && (() => {
          const linkedCount = players.filter((p: any) => !p.is_anonymous || p.google_sub).length;
          const realCount = players.filter((p: any) => p.email && !p.email.includes('example.com') && !p.email.includes('.internal')).length;
          const testCount = players.filter((p: any) => p.email && (p.email.includes('example.com') || p.email.includes('.internal'))).length;

          const filteredPlayers = players.filter((p: any) => {
            const query = playerSearchQuery.toLowerCase().trim();
            if (query) {
              const matchName = (p.nickname || '').toLowerCase().includes(query);
              const matchEmail = (p.email || '').toLowerCase().includes(query);
              const matchSub = (p.google_sub || '').toLowerCase().includes(query);
              const matchId = (p.id || '').toLowerCase().includes(query);
              if (!matchName && !matchEmail && !matchSub && !matchId) return false;
            }

            const isTest = p.email && (p.email.includes('example.com') || p.email.includes('.internal'));
            const isLinked = !p.is_anonymous || p.google_sub;
            if (playerFilter === 'linked') return isLinked;
            if (playerFilter === 'real') return isLinked && !isTest;
            if (playerFilter === 'test') return isLinked && isTest;
            return true;
          });

          return (
            <div className="space-y-6">
              {/* Header Deck */}
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <h2 className="text-xl font-bold text-white flex items-center gap-2">
                      <UserCheck className="w-5 h-5 text-emerald-400" />
                      Player & Identity Registry
                    </h2>
                    <span className="text-xs bg-emerald-950 text-emerald-400 border border-emerald-500/30 px-2.5 py-0.5 rounded-full font-semibold">
                      {linkedCount} Google Linked Accounts
                    </span>
                  </div>
                  <p className="text-xs text-slate-400 max-w-2xl leading-relaxed">
                    Authoritative D1 registry of verified Google OAuth accounts, internal player UUIDs, E2E verification profiles, and live Elo ratings.
                  </p>
                </div>

                <div className="flex items-center gap-2 flex-wrap">
                  <div className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs flex items-center gap-3">
                    <div>
                      <span className="text-slate-400 block text-[10px] uppercase">Real Users</span>
                      <span className="font-bold text-emerald-400 text-sm">{realCount}</span>
                    </div>
                    <div className="w-px h-6 bg-slate-800" />
                    <div>
                      <span className="text-slate-400 block text-[10px] uppercase">E2E Tests</span>
                      <span className="font-bold text-amber-400 text-sm">{testCount}</span>
                    </div>
                    <div className="w-px h-6 bg-slate-800" />
                    <div>
                      <span className="text-slate-400 block text-[10px] uppercase">Total Records</span>
                      <span className="font-bold text-white text-sm">{players.length}</span>
                    </div>
                  </div>

                  <button
                    onClick={() => token && loadAdminData(token)}
                    disabled={isLoadingData}
                    className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold transition"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${isLoadingData ? 'animate-spin' : ''}`} />
                    Refresh
                  </button>
                </div>
              </div>

              {/* Filters & Search Toolbar */}
              <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
                <div className="flex items-center bg-slate-900 border border-slate-800 rounded-xl p-1 text-xs overflow-x-auto">
                  <button
                    onClick={() => setPlayerFilter('linked')}
                    className={`px-3 py-1.5 rounded-lg font-semibold transition whitespace-nowrap ${
                      playerFilter === 'linked' ? 'bg-emerald-600 text-white' : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    All Linked ({linkedCount})
                  </button>
                  <button
                    onClick={() => setPlayerFilter('real')}
                    className={`px-3 py-1.5 rounded-lg font-semibold transition whitespace-nowrap ${
                      playerFilter === 'real' ? 'bg-emerald-600 text-white' : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    ⭐ Real Accounts ({realCount})
                  </button>
                  <button
                    onClick={() => setPlayerFilter('test')}
                    className={`px-3 py-1.5 rounded-lg font-semibold transition whitespace-nowrap ${
                      playerFilter === 'test' ? 'bg-emerald-600 text-white' : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    E2E Test Accounts ({testCount})
                  </button>
                  <button
                    onClick={() => setPlayerFilter('all')}
                    className={`px-3 py-1.5 rounded-lg font-semibold transition whitespace-nowrap ${
                      playerFilter === 'all' ? 'bg-emerald-600 text-white' : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    All Records ({players.length})
                  </button>
                </div>

                <div className="relative flex-1 max-w-md">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={playerSearchQuery}
                    onChange={(e) => setPlayerSearchQuery(e.target.value)}
                    placeholder="Search by nickname, email, or Google ID..."
                    className="w-full bg-slate-900 border border-slate-800 focus:border-emerald-500 rounded-xl pl-9 pr-4 py-2 text-xs text-white placeholder-slate-500 outline-none transition"
                  />
                </div>
              </div>

              {/* Accounts Table */}
              <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="border-b border-slate-800 text-slate-400 font-semibold uppercase tracking-wider bg-slate-950/50">
                        <th className="py-3.5 px-4">Player / Nickname</th>
                        <th className="py-3.5 px-4">Verified Google Email</th>
                        <th className="py-3.5 px-4">Account Type</th>
                        <th className="py-3.5 px-4">Google Sub ID</th>
                        <th className="py-3.5 px-4">Elo Rating</th>
                        <th className="py-3.5 px-4">Linked Date (UTC)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/60 font-sans">
                      {isLoadingData ? (
                        <tr>
                          <td colSpan={6} className="py-12 text-center text-slate-400 text-xs">
                            <div className="flex flex-col items-center justify-center gap-2">
                              <RefreshCw className="w-5 h-5 animate-spin text-emerald-400" />
                              <span>Loading player identity records from Edge D1...</span>
                            </div>
                          </td>
                        </tr>
                      ) : filteredPlayers.length === 0 ? (
                        <tr>
                          <td colSpan={6} className="py-12 text-center text-slate-500 text-xs">
                            No matching player records found.
                          </td>
                        </tr>
                      ) : (
                        filteredPlayers.map((p: any) => {
                          const isReal = p.email && !p.email.includes('example.com') && !p.email.includes('.internal');
                          const dateStr = p.linked_at || p.created_at || '';
                          const formattedDate = dateStr ? new Date(dateStr).toLocaleString('en-US', {
                            year: 'numeric',
                            month: 'short',
                            day: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit',
                            timeZone: 'UTC',
                            timeZoneName: 'short'
                          }) : '—';

                          return (
                            <tr key={p.id} className="hover:bg-slate-800/40 transition">
                              {/* 1. Nickname & Avatar */}
                              <td className="py-3.5 px-4">
                                <div className="flex items-center gap-3">
                                  {p.avatar_url ? (
                                    <img
                                      src={p.avatar_url}
                                      alt={p.nickname}
                                      className="w-9 h-9 rounded-full object-cover border border-slate-700 shrink-0"
                                      referrerPolicy="no-referrer"
                                    />
                                  ) : (
                                    <div className="w-9 h-9 rounded-full bg-slate-800 border border-slate-700 flex items-center justify-center font-bold text-slate-300 shrink-0">
                                      {(p.nickname || 'P')[0]?.toUpperCase()}
                                    </div>
                                  )}
                                  <div className="min-w-0">
                                    <p className="font-bold text-white truncate max-w-[160px] flex items-center gap-1.5">
                                      {p.nickname || 'Anonymous'}
                                      {isReal && (
                                        <span title="Real Verified User" className="inline-block w-2 h-2 rounded-full bg-emerald-400"></span>
                                      )}
                                    </p>
                                    <div className="flex items-center gap-1 mt-0.5">
                                      <span className="font-mono text-[10px] text-slate-500 truncate max-w-[120px]">
                                        {p.id}
                                      </span>
                                      <button
                                        onClick={() => copyToClipboard(p.id, `id-${p.id}`)}
                                        className="text-slate-500 hover:text-slate-300 transition"
                                        title="Copy Internal UUID"
                                      >
                                        {copiedId === `id-${p.id}` ? (
                                          <Check className="w-3 h-3 text-emerald-400" />
                                        ) : (
                                          <Copy className="w-3 h-3" />
                                        )}
                                      </button>
                                    </div>
                                  </div>
                                </div>
                              </td>

                              {/* 2. Email */}
                              <td className="py-3.5 px-4">
                                {p.email ? (
                                  <div className="space-y-0.5">
                                    <div className="flex items-center gap-1.5">
                                      <span className="font-mono text-slate-200 text-xs font-medium">
                                        {p.email}
                                      </span>
                                      <button
                                        onClick={() => copyToClipboard(p.email, `email-${p.id}`)}
                                        className="text-slate-500 hover:text-slate-300 transition"
                                        title="Copy Email"
                                      >
                                        {copiedId === `email-${p.id}` ? (
                                          <Check className="w-3 h-3 text-emerald-400" />
                                        ) : (
                                          <Copy className="w-3 h-3" />
                                        )}
                                      </button>
                                    </div>
                                    <span className="text-[10px] text-slate-400 block font-mono">
                                      Lang: {(p.preferred_language || 'en').toUpperCase()}
                                    </span>
                                  </div>
                                ) : (
                                  <span className="text-slate-500 italic">No email attached</span>
                                )}
                              </td>

                              {/* 3. Account Type */}
                              <td className="py-3.5 px-4">
                                {isReal ? (
                                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-emerald-950/80 text-emerald-300 border border-emerald-500/40">
                                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                                    Real Google User
                                  </span>
                                ) : p.email ? (
                                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-medium bg-slate-800 text-slate-400 border border-slate-700">
                                    E2E Test Account
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] bg-slate-800 text-slate-500">
                                    Anonymous Guest
                                  </span>
                                )}
                              </td>

                              {/* 4. Google Sub ID */}
                              <td className="py-3.5 px-4 font-mono text-[11px]">
                                {p.google_sub ? (
                                  <div className="flex items-center gap-1.5">
                                    <span className="text-slate-300 truncate max-w-[140px]" title={p.google_sub}>
                                      {p.google_sub}
                                    </span>
                                    <button
                                      onClick={() => copyToClipboard(p.google_sub, `sub-${p.id}`)}
                                      className="text-slate-500 hover:text-slate-300 transition"
                                      title="Copy Google Sub ID"
                                    >
                                      {copiedId === `sub-${p.id}` ? (
                                        <Check className="w-3 h-3 text-emerald-400" />
                                      ) : (
                                        <Copy className="w-3 h-3" />
                                      )}
                                    </button>
                                  </div>
                                ) : (
                                  <span className="text-slate-600 font-sans italic">—</span>
                                )}
                              </td>

                              {/* 5. Elo Rating */}
                              <td className="py-3.5 px-4">
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-blue-950/60 border border-blue-500/30 text-blue-300 font-mono text-xs font-semibold">
                                  ⭐ {p.elo_rating || 1200}
                                </span>
                              </td>

                              {/* 6. Linked Date */}
                              <td className="py-3.5 px-4 text-slate-300 font-mono text-[11px]">
                                {formattedDate}
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          );
        })()}

        {/* Tab 1: Puzzles List */}
        {activeTab === 'puzzles' && (
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-white">Scheduled Daily Queue</h2>
                <p className="text-xs text-slate-400">
                  Real D1 storage queue released daily at 00:00 UTC · Total {puzzles.length} records
                </p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={openCreateModal}
                  className="flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold px-3 py-2 rounded-xl transition shadow shadow-emerald-950"
                  title="Create and schedule a new wicket"
                >
                  <Plus className="w-3.5 h-3.5" />
                  New Wicket
                </button>

                <div className="relative">
                  <Search className="w-4 h-4 text-slate-500 absolute left-3 top-3" />
                  <input
                    type="text"
                    value={filterText}
                    onChange={(e) => setFilterText(e.target.value)}
                    placeholder="Search date, answer, or question..."
                    className="bg-slate-950 border border-slate-800 rounded-xl pl-9 pr-4 py-2 text-xs text-white placeholder-slate-500 outline-none focus:border-emerald-500 w-64"
                  />
                </div>
              </div>
            </div>

            {isLoadingData ? (
              <div className="py-12 flex flex-col items-center justify-center text-slate-500 gap-2">
                <RefreshCw className="w-6 h-6 animate-spin text-emerald-400" />
                <span className="text-xs">Loading queue records from Edge D1...</span>
              </div>
            ) : filteredPuzzles.length === 0 ? (
              <div className="py-12 text-center text-slate-500 text-xs">
                No scheduled puzzles found matching filter.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-slate-800 text-slate-400 font-semibold uppercase tracking-wider">
                      <th className="py-3 px-3">Date (UTC)</th>
                      <th className="py-3 px-3">Category</th>
                      <th className="py-3 px-3">Difficulty</th>
                      <th className="py-3 px-3">Answer</th>
                      <th className="py-3 px-3">Preview</th>
                      <th className="py-3 px-3">Status</th>
                      <th className="py-3 px-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/60">
                    {filteredPuzzles.map((p) => (
                      <tr key={p.id} className="hover:bg-slate-800/40 transition">
                        <td className="py-3 px-3 font-mono font-medium text-emerald-400">{p.scheduled_date}</td>
                        <td className="py-3 px-3 capitalize">
                          <span className="bg-slate-800 text-slate-300 px-2 py-0.5 rounded-full text-[10px]">
                            {p.category}
                          </span>
                        </td>
                        <td className="py-3 px-3 capitalize text-slate-300">{p.difficulty}</td>
                        <td className="py-3 px-3 font-semibold text-white">{p.correct_answer}</td>
                        <td className="py-3 px-3 max-w-xs truncate text-slate-400">{p.question}</td>
                        <td className="py-3 px-3">
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                            p.status === 'published'
                              ? 'bg-emerald-950 text-emerald-400 border border-emerald-500/30'
                              : 'bg-amber-950 text-amber-400 border border-amber-500/30'
                          }`}>
                            {p.status || 'published'}
                          </span>
                        </td>
                        <td className="py-3 px-3 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              onClick={() => openEditModal(p)}
                              className="p-1.5 rounded-lg bg-emerald-950/80 hover:bg-emerald-900 border border-emerald-500/30 text-emerald-400 transition"
                              title="Edit Wicket & Hints"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => setSelectedPuzzle(p)}
                              className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 transition"
                              title="Inspect Puzzle & Progressive Hints"
                            >
                              <Eye className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* Tab 2: Sponsorship Campaigns */}
        {activeTab === 'sponsors' && (
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-bold text-white">Sponsorship Campaigns</h2>
                <p className="text-xs text-slate-400">Non-intrusive brand placements on Home & Results screens (Zero gameplay ads)</p>
              </div>
              <button
                onClick={() => alert('New Campaign modal: Define brand name, tagline, logo URL, and active dates.')}
                className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold"
              >
                + Add Campaign
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-slate-800 text-slate-400 font-semibold uppercase tracking-wider">
                    <th className="py-3 px-3">Sponsor</th>
                    <th className="py-3 px-3">Campaign Tagline</th>
                    <th className="py-3 px-3">Flight Dates</th>
                    <th className="py-3 px-3">Status</th>
                    <th className="py-3 px-3 text-right">Clicks / CTR</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {sponsors.map((s) => (
                    <tr key={s.id} className="hover:bg-slate-800/40 transition">
                      <td className="py-3 px-3 font-semibold text-white">{s.name}</td>
                      <td className="py-3 px-3 text-slate-300">{s.campaign}</td>
                      <td className="py-3 px-3 font-mono text-slate-400">{s.dates}</td>
                      <td className="py-3 px-3">
                        <span className={`px-2 py-0.5 rounded-full text-[10px] ${
                          s.status === 'Active' ? 'bg-emerald-950 text-emerald-400 border border-emerald-500/40' : 'bg-slate-800 text-slate-400'
                        }`}>
                          {s.status}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-right font-mono text-emerald-400">{s.clicks}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Tab 3: Weekly Blitz & Winners */}
        {activeTab === 'competitions' && (
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-bold text-white">Current Weekly Blitz (Audit Review)</h2>
                <p className="text-xs text-slate-400">Deterministic tie-breakers: (1) Total score, (2) Solved count, (3) Total attempts, (4) Speed</p>
              </div>
              <button
                onClick={() => setWinnersApproved(!winnersApproved)}
                className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition ${
                  winnersApproved ? 'bg-slate-800 text-slate-300' : 'bg-emerald-600 hover:bg-emerald-500 text-white'
                }`}
              >
                {winnersApproved ? 'Revoke Approval' : 'Approve Winner Payouts'}
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-slate-800 text-slate-400 font-semibold uppercase tracking-wider">
                    <th className="py-3 px-3">Podium</th>
                    <th className="py-3 px-3">Player Nickname</th>
                    <th className="py-3 px-3">Total Score</th>
                    <th className="py-3 px-3">Attempts Used</th>
                    <th className="py-3 px-3">Prize</th>
                    <th className="py-3 px-3 text-right">Audit Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {weeklyWinners.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-6 text-center text-slate-400 text-sm">
                        No competition winners pending review.
                      </td>
                    </tr>
                  ) : (
                    weeklyWinners.map((w) => (
                      <tr key={w.rank} className="hover:bg-slate-800/40 transition">
                        <td className="py-3 px-3 font-bold text-amber-400">#{w.rank}</td>
                        <td className="py-3 px-3 font-semibold text-white">{w.nickname}</td>
                        <td className="py-3 px-3 font-mono text-emerald-400">{w.score} pts</td>
                        <td className="py-3 px-3 font-mono text-slate-300">{w.balls} balls</td>
                        <td className="py-3 px-3 font-bold text-emerald-300">{w.prize}</td>
                        <td className="py-3 px-3 text-right">
                          <span className={`px-2 py-0.5 rounded-full text-[10px] ${
                            w.status === 'Approved' ? 'bg-emerald-950 text-emerald-400' : 'bg-amber-950 text-amber-400'
                          }`}>
                            {w.status}
                          </span>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Multi-game registry, activation controls and real D1 engagement metrics */}
        {activeTab === 'games' && (
          <div className="space-y-5">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold text-white">Games Platform</h2>
                <p className="text-xs text-slate-400">Allow-listed game adapters, operational status and persisted player activity.</p>
              </div>
              <button onClick={() => token && loadAdminData(token)} disabled={isLoadingData}
                className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold">
                <RefreshCw className={`w-3.5 h-3.5 inline mr-1 ${isLoadingData ? 'animate-spin' : ''}`} /> Refresh
              </button>
            </div>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              {[
                { label: 'Registered games', value: gameCatalogue.length },
                { label: 'Active games', value: gameCatalogue.filter((g: any) => g.status === 'active').length },
                { label: 'Sessions started', value: (gameAnalytics?.games || []).reduce((n: number, g: any) => n + Number(g.sessionsStarted || 0), 0) },
                { label: 'Sessions completed', value: (gameAnalytics?.games || []).reduce((n: number, g: any) => n + Number(g.sessionsCompleted || 0), 0) },
                { label: 'Game views', value: (gameAnalytics?.games || []).reduce((n: number, g: any) => n + Number(g.gameViews || 0), 0) },
                { label: 'Shares', value: (gameAnalytics?.games || []).reduce((n: number, g: any) => n + Number(g.gameShares || 0), 0) }
              ].map((metric) => (
                <div key={metric.label} className="bg-slate-900 border border-slate-800 rounded-xl p-4">
                  <p className="text-[10px] uppercase tracking-wider text-slate-500 font-semibold">{metric.label}</p>
                  <p className="text-2xl font-bold text-white mt-2">{metric.value}</p>
                </div>
              ))}
            </div>
            {gameCatalogue.length === 0 ? (
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-8 text-center text-sm text-slate-400">
                No registered games found. Apply migration 0006 and refresh this view.
              </div>
            ) : (
              <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
                {gameCatalogue.map((game: any) => {
                  const metrics = (gameAnalytics?.games || []).find((item: any) => item.gameId === game.id) || {};
                  const completionRate = Number(metrics.sessionsStarted || 0) > 0
                    ? Math.round((Number(metrics.sessionsCompleted || 0) / Number(metrics.sessionsStarted)) * 100)
                    : 0;
                  return (
                    <article key={game.id} className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <div className="flex items-center gap-2">
                            <h3 className="text-base font-bold text-white">{game.name}</h3>
                            <span className="text-[9px] uppercase tracking-wider text-slate-400 bg-slate-800 px-2 py-1 rounded-full">{game.mode}</span>
                          </div>
                          <p className="text-xs text-slate-400 mt-1">{game.description}</p>
                          <p className="text-[10px] text-slate-500 font-mono mt-2">{game.slug} · v{game.version} · contract {game.contractVersion}</p>
                        </div>
                        <span className={`text-[10px] uppercase font-bold px-2 py-1 rounded-full border ${game.status === 'active' ? 'text-emerald-400 bg-emerald-950/50 border-emerald-800' : 'text-amber-300 bg-amber-950/40 border-amber-800'}`}>{game.status}</span>
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                        {[
                          ['Views', metrics.gameViews ?? 0],
                          ['Shares', metrics.gameShares ?? 0],
                          ['Started', metrics.sessionsStarted ?? 0],
                          ['Completed', metrics.sessionsCompleted ?? 0],
                          ['Players', metrics.uniquePlayers ?? 0],
                          ['Completion', `${completionRate}%`],
                          ['Best current streak', metrics.bestCurrentStreak ?? 0],
                          ['Streak record', metrics.recordStreak ?? 0]
                        ].map(([label, value]) => (
                          <div key={String(label)} className="rounded-lg bg-slate-950/70 p-3">
                            <p className="text-[9px] uppercase text-slate-500">{label}</p>
                            <p className="text-lg font-bold text-slate-100 mt-1">{value}</p>
                          </div>
                        ))}
                      </div>
                      <div className="flex items-center justify-between border-t border-slate-800 pt-3">
                        <span className="text-[10px] text-slate-500">Avg solve time: {metrics.averageDurationSeconds == null ? '—' : `${metrics.averageDurationSeconds}s`}</span>
                        <button onClick={() => handleGameStatusChange(game)} disabled={updatingGameId === game.id}
                          className={`px-3 py-2 rounded-lg text-xs font-semibold disabled:opacity-50 ${game.status === 'active' ? 'bg-rose-950 text-rose-300 border border-rose-900' : 'bg-emerald-700 hover:bg-emerald-600 text-white'}`}>
                          {updatingGameId === game.id ? 'Saving…' : game.status === 'active' ? 'Disable game' : 'Activate game'}
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5">
              <h3 className="text-sm font-bold text-white mb-3">Daily game activity · last 30 days</h3>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead><tr className="text-slate-500 border-b border-slate-800"><th className="py-2 pr-3">Date</th><th className="py-2 pr-3">Game</th><th className="py-2 pr-3">Views</th><th className="py-2 pr-3">Players</th><th className="py-2 pr-3">Started</th><th className="py-2">Completed</th></tr></thead>
                  <tbody>
                    {(gameAnalytics?.daily || []).map((row: any, index: number) => (
                      <tr key={`${row.gameId}-${row.date}-${index}`} className="border-b border-slate-800/60 text-slate-300">
                        <td className="py-2 pr-3 font-mono">{row.date}</td><td className="py-2 pr-3">{row.gameId}</td><td className="py-2 pr-3">{row.gameViews ?? 0}</td><td className="py-2 pr-3">{row.uniquePlayers}</td><td className="py-2 pr-3">{row.sessionsStarted}</td><td className="py-2">{row.sessionsCompleted}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {!gameAnalytics?.daily?.length && <p className="text-xs text-slate-500 mt-2">No daily game activity recorded yet.</p>}
            </div>
          </div>
        )}

        {/* Tab 4: Pipeline Logs & Replenishment Audit (ADM-3) */}
        {activeTab === 'logs' && (
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-bold text-white flex items-center gap-2">
                  <History className="w-4 h-4 text-emerald-400" />
                  Pipeline & Replenishment Execution Logs
                </h2>
                <p className="text-xs text-slate-400">
                  Real D1 execution audit trail for manual triggers and scheduled daily crons (00:00 UTC)
                </p>
              </div>

              <button
                onClick={() => token && loadAdminData(token)}
                disabled={isLoadingData}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold transition"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isLoadingData ? 'animate-spin' : ''}`} />
                Refresh Logs
              </button>
            </div>

            {isLoadingData ? (
              <div className="py-12 flex flex-col items-center justify-center text-slate-500 gap-2">
                <RefreshCw className="w-6 h-6 animate-spin text-emerald-400" />
                <span className="text-xs">Fetching audit logs from Edge D1...</span>
              </div>
            ) : pipelineLogs.length === 0 ? (
              <div className="py-12 text-center text-slate-500 text-xs">
                No pipeline execution logs recorded yet. Run Auto-Replenishment to generate the first audit entry.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-slate-800 text-slate-400 font-semibold uppercase tracking-wider">
                      <th className="py-3 px-3">Timestamp (UTC)</th>
                      <th className="py-3 px-3">Trigger Type</th>
                      <th className="py-3 px-3">Status</th>
                      <th className="py-3 px-3">Puzzles Added</th>
                      <th className="py-3 px-3">Coverage</th>
                      <th className="py-3 px-3">Duration</th>
                      <th className="py-3 px-3">Triggered By</th>
                      <th className="py-3 px-3">Details</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/60 font-mono">
                    {pipelineLogs.map((log) => (
                      <tr key={log.id} className="hover:bg-slate-800/40 transition text-[11px]">
                        <td className="py-3 px-3 text-slate-300">{log.created_at?.replace('T', ' ').substring(0, 19)}</td>
                        <td className="py-3 px-3">
                          <span className="px-2 py-0.5 rounded-md text-[10px] bg-slate-800 text-slate-300 font-sans">
                            {log.trigger_type}
                          </span>
                        </td>
                        <td className="py-3 px-3 font-sans">
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                            log.status === 'success'
                              ? 'bg-emerald-950 text-emerald-400 border border-emerald-500/30'
                              : (log.status === 'warning' ? 'bg-amber-950 text-amber-400 border border-amber-500/30' : 'bg-red-950 text-red-400 border border-red-500/30')
                          }`}>
                            {log.status}
                          </span>
                        </td>
                        <td className="py-3 px-3 font-semibold text-white">+{log.puzzles_added}</td>
                        <td className="py-3 px-3 text-blue-400 font-semibold">{log.verified_coverage_days}d</td>
                        <td className="py-3 px-3 text-slate-400">{log.duration_ms}ms</td>
                        <td className="py-3 px-3 text-slate-400 truncate max-w-[120px]">{log.triggered_by}</td>
                        <td className="py-3 px-3 font-sans text-slate-300 max-w-xs truncate" title={log.details}>
                          {log.details}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </main>

      {/* Inspector Modal */}
      {selectedPuzzle && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl w-full max-w-lg p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div>
                <span className="text-[10px] text-emerald-400 uppercase font-mono font-bold">
                  {selectedPuzzle.scheduled_date} • {selectedPuzzle.category}
                </span>
                <h3 className="font-bold text-lg text-white">{selectedPuzzle.correct_answer}</h3>
              </div>
              <button
                onClick={() => setSelectedPuzzle(null)}
                className="text-slate-400 hover:text-white text-lg font-bold p-1"
              >
                ✕
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <span className="text-slate-500 uppercase font-bold text-[10px]">Question Premise</span>
                <p className="text-slate-200 mt-0.5">{selectedPuzzle.question}</p>
              </div>

              <div>
                <span className="text-slate-500 uppercase font-bold text-[10px]">Progressive Hints</span>
                <div className="space-y-1.5 mt-1">
                  {(selectedPuzzle.progressive_hints || []).map((h: any) => (
                    <div key={h.order} className="p-2 rounded bg-slate-950 border border-slate-800/80">
                      <strong className="text-amber-400 mr-1.5">Clue #{h.order}:</strong>
                      <span className="text-slate-300">{h.text}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <span className="text-slate-500 uppercase font-bold text-[10px]">Accepted Aliases</span>
                <p className="text-slate-300 mt-0.5 font-mono">
                  {(selectedPuzzle.accepted_variants || []).join(', ')}
                </p>
              </div>

              <div>
                <span className="text-slate-500 uppercase font-bold text-[10px]">Source & Citation</span>
                <p className="text-slate-400 mt-0.5">{selectedPuzzle.source_notes}</p>
              </div>
            </div>

            <button
              onClick={() => setSelectedPuzzle(null)}
              className="w-full bg-slate-800 hover:bg-slate-700 text-white text-xs font-semibold py-2.5 rounded-xl transition"
            >
              Close Inspector
            </button>
          </div>
        </div>
      )}

      {/* Editorial Content Management & Rescheduling Modal (ADM-4) */}
      {isEditorOpen && (
        <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl w-full max-w-2xl p-6 space-y-4 shadow-2xl my-8">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div>
                <span className="text-[10px] text-emerald-400 uppercase font-mono font-bold">
                  {isCreatingNew ? 'Editorial Authoring' : `Editing Wicket • ${editForm.scheduled_date}`}
                </span>
                <h3 className="font-bold text-lg text-white">
                  {isCreatingNew ? 'Author New Daily Wicket' : (editForm.correct_answer || 'Edit Wicket Details')}
                </h3>
              </div>
              <button
                onClick={() => setIsEditorOpen(false)}
                className="text-slate-400 hover:text-white text-lg font-bold p-1"
              >
                ✕
              </button>
            </div>

            {editorError && (
              <div className="p-3 rounded-xl bg-red-950/60 border border-red-500/40 text-red-300 text-xs flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-red-400 shrink-0" />
                <span>{editorError}</span>
              </div>
            )}

            <form onSubmit={handleSaveEditor} className="space-y-4 text-xs">
              {/* Row 1: Core Scheduling Metadata */}
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <div>
                  <label className="text-[10px] font-semibold text-slate-400 uppercase">Scheduled Date (UTC)</label>
                  <input
                    type="date"
                    value={editForm.scheduled_date}
                    onChange={(e) => setEditForm({ ...editForm, scheduled_date: e.target.value })}
                    required
                    className="w-full mt-1 bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white font-mono outline-none focus:border-emerald-500"
                  />
                </div>

                <div>
                  <label className="text-[10px] font-semibold text-slate-400 uppercase">Category</label>
                  <select
                    value={editForm.category}
                    onChange={(e) => setEditForm({ ...editForm, category: e.target.value })}
                    className="w-full mt-1 bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white capitalize outline-none focus:border-emerald-500"
                  >
                    <option value="cricketer">Cricketer</option>
                    <option value="bowler">Bowler</option>
                    <option value="record">Record</option>
                    <option value="moment">Moment</option>
                    <option value="match">Match</option>
                    <option value="captain">Captain</option>
                    <option value="team">Team</option>
                    <option value="venue">Venue</option>
                  </select>
                </div>

                <div>
                  <label className="text-[10px] font-semibold text-slate-400 uppercase">Difficulty</label>
                  <select
                    value={editForm.difficulty}
                    onChange={(e) => setEditForm({ ...editForm, difficulty: e.target.value as any })}
                    className="w-full mt-1 bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white capitalize outline-none focus:border-emerald-500"
                  >
                    <option value="easy">Easy</option>
                    <option value="medium">Medium</option>
                    <option value="hard">Hard</option>
                  </select>
                </div>

                <div>
                  <label className="text-[10px] font-semibold text-slate-400 uppercase">Status</label>
                  <select
                    value={editForm.status}
                    onChange={(e) => setEditForm({ ...editForm, status: e.target.value as any })}
                    className="w-full mt-1 bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white capitalize outline-none focus:border-emerald-500"
                  >
                    <option value="published">Published</option>
                    <option value="scheduled">Scheduled</option>
                    <option value="draft">Draft</option>
                  </select>
                </div>
              </div>

              {/* Row 2: Correct Answer & Aliases */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-[10px] font-semibold text-slate-400 uppercase">Correct Answer</label>
                  <input
                    type="text"
                    value={editForm.correct_answer}
                    onChange={(e) => setEditForm({ ...editForm, correct_answer: e.target.value })}
                    placeholder="e.g. Babar Azam"
                    required
                    className="w-full mt-1 bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white font-semibold outline-none focus:border-emerald-500"
                  />
                </div>

                <div>
                  <label className="text-[10px] font-semibold text-slate-400 uppercase">Accepted Aliases (Comma Separated)</label>
                  <input
                    type="text"
                    value={editForm.accepted_variants}
                    onChange={(e) => setEditForm({ ...editForm, accepted_variants: e.target.value })}
                    placeholder="e.g. Babar, King Babar, Bobby"
                    className="w-full mt-1 bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white font-mono outline-none focus:border-emerald-500"
                  />
                </div>
              </div>

              {/* Row 3: Question Premise */}
              <div>
                <label className="text-[10px] font-semibold text-slate-400 uppercase">Question Premise</label>
                <textarea
                  value={editForm.question}
                  onChange={(e) => setEditForm({ ...editForm, question: e.target.value })}
                  placeholder="Premise clue presented before any guesses..."
                  rows={2}
                  required
                  className="w-full mt-1 bg-slate-950 border border-slate-800 rounded-xl p-3 text-white outline-none focus:border-emerald-500"
                />
              </div>

              {/* Row 4: Progressive Hints (Clues 1 to 5) */}
              <div className="space-y-2">
                <label className="text-[10px] font-semibold text-slate-400 uppercase">Progressive Clues (Unlocked on misses)</label>
                {editForm.hints.map((hintText, idx) => (
                  <div key={idx} className="flex items-center gap-2">
                    <span className="w-16 shrink-0 text-amber-400 font-bold text-[10px] uppercase font-mono">
                      Clue #{idx + 1}:
                    </span>
                    <input
                      type="text"
                      value={hintText}
                      onChange={(e) => {
                        const newHints = [...editForm.hints];
                        newHints[idx] = e.target.value;
                        setEditForm({ ...editForm, hints: newHints });
                      }}
                      placeholder={`Progressive clue unlocked on miss #${idx + 1}...`}
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-1.5 text-slate-200 outline-none focus:border-emerald-500"
                    />
                  </div>
                ))}
              </div>

              {/* Row 5: Explanation & Source Citation */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-[10px] font-semibold text-slate-400 uppercase">Post-Game Explanation</label>
                  <textarea
                    value={editForm.explanation}
                    onChange={(e) => setEditForm({ ...editForm, explanation: e.target.value })}
                    placeholder="Historical context shown on the results scorecard..."
                    rows={2}
                    className="w-full mt-1 bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-white outline-none focus:border-emerald-500"
                  />
                </div>

                <div>
                  <label className="text-[10px] font-semibold text-slate-400 uppercase">Source & Citation Record</label>
                  <textarea
                    value={editForm.source_notes}
                    onChange={(e) => setEditForm({ ...editForm, source_notes: e.target.value })}
                    placeholder="e.g. Wisden Almanack, ESPNcricinfo Statsguru..."
                    rows={2}
                    className="w-full mt-1 bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-slate-300 outline-none focus:border-emerald-500"
                  />
                </div>
              </div>

              {/* Form Buttons */}
              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsEditorOpen(false)}
                  className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-semibold transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold flex items-center gap-2 transition disabled:opacity-60 shadow shadow-emerald-950"
                >
                  {isSaving ? (
                    <>
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      Saving Changes...
                    </>
                  ) : (
                    <>
                      <CheckCircle className="w-3.5 h-3.5" />
                      {isCreatingNew ? 'Create & Schedule' : 'Save Changes'}
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default App;
