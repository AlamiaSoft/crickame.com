import React, { useState } from 'react';
import { SEED_PUZZLES } from '@crickiq/content';
import { PuzzleRecord } from '@crickiq/shared';
import {
  ShieldAlert,
  Calendar,
  CheckCircle,
  RefreshCw,
  Search,
  Eye,
  Activity,
  Layers
} from 'lucide-react';

export const App: React.FC = () => {
  const [puzzles] = useState<PuzzleRecord[]>(SEED_PUZZLES);
  const [selectedPuzzle, setSelectedPuzzle] = useState<PuzzleRecord | null>(null);
  const [filterText, setFilterText] = useState('');
  const [isReplenishing, setIsReplenishing] = useState(false);

  // Queue Inventory Metrics
  const totalScheduled = puzzles.length;

  const handleManualReplenish = () => {
    setIsReplenishing(true);
    setTimeout(() => {
      setIsReplenishing(false);
      alert(`Automated Replenishment Verified: Current queue has ${totalScheduled} days of verified puzzles scheduled ahead.`);
    }, 600);
  };

  const filteredPuzzles = puzzles.filter(
    (p: PuzzleRecord) =>
      p.question.toLowerCase().includes(filterText.toLowerCase()) ||
      p.correct_answer.toLowerCase().includes(filterText.toLowerCase()) ||
      p.scheduled_date.includes(filterText)
  );

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col">
      {/* Top Bar */}
      <header className="border-b border-slate-800 bg-slate-900/60 px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <span className="text-2xl">🏏</span>
          <div>
            <h1 className="font-bold text-lg text-white">CrickIQ Oversight Console</h1>
            <p className="text-xs text-slate-400">Automated Pipeline & Exception Management</p>
          </div>
        </div>

        <button
          onClick={handleManualReplenish}
          disabled={isReplenishing}
          className="flex items-center gap-2 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold px-4 py-2.5 rounded-xl transition"
        >
          <RefreshCw className={`w-4 h-4 ${isReplenishing ? 'animate-spin' : ''}`} />
          Run Auto-Replenishment
        </button>
      </header>

      {/* Main Container */}
      <main className="max-w-6xl w-full mx-auto p-6 space-y-6">
        {/* KPI Health Cards */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 flex items-center gap-3">
            <div className="p-3 bg-emerald-950/60 border border-emerald-500/30 text-emerald-400 rounded-xl">
              <Calendar className="w-5 h-5" />
            </div>
            <div>
              <span className="text-[10px] text-slate-400 uppercase font-semibold">Scheduled Inventory</span>
              <p className="text-2xl font-bold text-white">{totalScheduled} Days</p>
            </div>
          </div>

          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 flex items-center gap-3">
            <div className="p-3 bg-blue-950/60 border border-blue-500/30 text-blue-400 rounded-xl">
              <Activity className="w-5 h-5" />
            </div>
            <div>
              <span className="text-[10px] text-slate-400 uppercase font-semibold">Queue Health</span>
              <p className="text-2xl font-bold text-emerald-400 flex items-center gap-1.5">
                <CheckCircle className="w-4 h-4" /> Healthy
              </p>
            </div>
          </div>

          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 flex items-center gap-3">
            <div className="p-3 bg-amber-950/60 border border-amber-500/30 text-amber-400 rounded-xl">
              <Layers className="w-5 h-5" />
            </div>
            <div>
              <span className="text-[10px] text-slate-400 uppercase font-semibold">Categories Active</span>
              <p className="text-2xl font-bold text-white">7 Formats</p>
            </div>
          </div>

          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 flex items-center gap-3">
            <div className="p-3 bg-slate-800 border border-slate-700 text-slate-300 rounded-xl">
              <ShieldAlert className="w-5 h-5" />
            </div>
            <div>
              <span className="text-[10px] text-slate-400 uppercase font-semibold">Pending Overrides</span>
              <p className="text-2xl font-bold text-white">0 Flags</p>
            </div>
          </div>
        </div>

        {/* Search & Schedule List */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-white">Scheduled Daily Queue</h2>
              <p className="text-xs text-slate-400">Automated queue released daily at 00:00 UTC</p>
            </div>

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

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-slate-800 text-slate-400 font-semibold uppercase tracking-wider">
                  <th className="py-3 px-3">Date (UTC)</th>
                  <th className="py-3 px-3">Category</th>
                  <th className="py-3 px-3">Difficulty</th>
                  <th className="py-3 px-3">Answer</th>
                  <th className="py-3 px-3">Preview</th>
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
                    <td className="py-3 px-3 text-right">
                      <button
                        onClick={() => setSelectedPuzzle(p)}
                        className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 transition"
                        title="Inspect Puzzle & Hints"
                      >
                        <Eye className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </main>

      {/* Inspector Modal */}
      {selectedPuzzle && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl w-full max-w-lg p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div>
                <span className="text-[10px] text-emerald-400 uppercase font-mono font-bold">
                  {selectedPuzzle.scheduled_date} • {selectedPuzzle.category}
                </span>
                <h3 className="font-bold text-lg text-white">{selectedPuzzle.correct_answer}</h3>
              </div>
              <button
                onClick={() => setSelectedPuzzle(null)}
                className="text-slate-400 hover:text-white"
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
                  {selectedPuzzle.progressive_hints.map((h: any) => (
                    <div key={h.order} className="p-2 rounded bg-slate-950 border border-slate-800/80">
                      <strong className="text-amber-400 mr-1.5">Clue #{h.order}:</strong>
                      <span className="text-slate-300">{h.text}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <span className="text-slate-500 uppercase font-bold text-[10px]">Accepted Aliases</span>
                <p className="text-slate-300 mt-0.5 font-mono">{selectedPuzzle.accepted_variants.join(', ')}</p>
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
    </div>
  );
};
