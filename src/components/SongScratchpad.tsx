import React, { useState } from 'react';
import {
  Check,
  Copy,
  Play,
  Plus,
  Repeat,
  Square,
  Trash2,
} from 'lucide-react';
import {
  type ChordCell,
  type HighlightedChordInfo,
  MODE_PRESETS,
  type ModeName,
  findChordByRoman,
} from '../data/circleData';

export interface ProgressionItem {
  uid: string;
  cell: ChordCell;
  roman: string;
}

interface SongScratchpadProps {
  keyName: string;
  keyColor: string;
  mode: ModeName | null;
  modeSubtitle: string | null;
  highlightedChords: HighlightedChordInfo[];
  overlayStep: number;
  lastPlayed: { cell: ChordCell; roman: string } | null;
  autoAdd: boolean;
  onToggleAutoAdd: () => void;
  progression: ProgressionItem[];
  onAddChord: (cell: ChordCell, roman: string) => void;
  onRemoveChord: (uid: string) => void;
  onClearProgression: () => void;
  onLoadPreset: (items: Array<{ cell: ChordCell; roman: string }>) => void;
  onAuditionChord: (cell: ChordCell, roman: string) => void;
  isPlaying: boolean;
  playingIndex: number | null;
  onTogglePlay: () => void;
  loop: boolean;
  onToggleLoop: () => void;
  bpm: number;
  onBpmChange: (bpm: number) => void;
}

export const SongScratchpad: React.FC<SongScratchpadProps> = ({
  keyName,
  keyColor,
  mode,
  modeSubtitle,
  highlightedChords,
  overlayStep,
  lastPlayed,
  autoAdd,
  onToggleAutoAdd,
  progression,
  onAddChord,
  onRemoveChord,
  onClearProgression,
  onLoadPreset,
  onAuditionChord,
  isPlaying,
  playingIndex,
  onTogglePlay,
  loop,
  onToggleLoop,
  bpm,
  onBpmChange,
}) => {
  const [copied, setCopied] = useState(false);

  const presets = mode ? MODE_PRESETS[mode] : [];

  const handleCopy = async () => {
    if (progression.length === 0) return;
    const header = `${keyName} ${mode ?? ''}`.trim();
    const chordsLine = progression
      .map((item) => `${item.cell.primary} (${item.roman})`)
      .join('  -  ');
    const text = `${header}\n${chordsLine}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard may be unavailable in restricted contexts
    }
  };

  return (
    <aside className="w-full lg:w-[370px] flex flex-col gap-4">
      {/* Active Key & 7-Chord Palette */}
      <section className="rounded-2xl bg-[#303640] border border-white/10 p-4 shadow-lg">
        <div className="flex items-center justify-between gap-2 mb-3">
          <div className="flex items-center gap-2.5">
            <span
              className="w-3.5 h-3.5 rounded-full ring-2 ring-white/20 shrink-0"
              style={{ backgroundColor: keyColor }}
            />
            <div>
              <div className="text-base font-semibold text-white leading-tight">
                {keyName} {mode ?? 'Custom Window'}
              </div>
              <div className="text-xs text-slate-400">
                {modeSubtitle ?? 'Rotate highlighter to align with a mode'}
              </div>
            </div>
          </div>
          <span className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
            7 In-Key
          </span>
        </div>

        <div className="grid grid-cols-4 gap-1.5">
          {highlightedChords.map(({ cell, roman }) => (
            <div
              key={cell.id}
              className="group relative flex items-center justify-between rounded-lg bg-[#242A33] border border-white/8 hover:border-white/25 transition-colors overflow-hidden"
            >
              <button
                type="button"
                onClick={() => onAuditionChord(cell, roman)}
                className="flex-1 flex items-center gap-1.5 px-2 py-1.5 text-left"
                title={`Play ${cell.primary} (${roman})`}
              >
                <span
                  className={`w-2.5 h-2.5 shrink-0 ${
                    cell.shape === 'circle' ? 'rounded-full' : 'rounded-[2px]'
                  }`}
                  style={{ backgroundColor: cell.color }}
                />
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-slate-100 leading-tight truncate">
                    {cell.primary}
                  </div>
                  <div className="text-[10px] text-slate-400 leading-tight">
                    {roman}
                  </div>
                </div>
              </button>
              <button
                type="button"
                onClick={() => onAddChord(cell, roman)}
                className="px-1.5 py-2 text-slate-400 hover:text-white hover:bg-white/10 transition-colors"
                title={`Add ${cell.primary} to progression`}
              >
                <Plus className="w-3 h-3" />
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* Song Progression Builder */}
      <section className="rounded-2xl bg-[#303640] border border-white/10 p-4 shadow-lg flex flex-col gap-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-white">Song Progression</h2>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onToggleAutoAdd}
              className={`px-2.5 py-1 rounded-full text-xs font-medium transition-colors border ${
                autoAdd
                  ? 'bg-emerald-500/20 text-emerald-300 border-emerald-400/40'
                  : 'bg-white/5 text-slate-300 border-white/10 hover:bg-white/10'
              }`}
              title="Automatically add chords to the progression when clicked on the wheel"
            >
              {autoAdd ? 'Auto-Add: On' : 'Auto-Add: Off'}
            </button>
          </div>
        </div>

        {/* Last played quick-add bar when Auto-Add is off */}
        {!autoAdd && lastPlayed && (
          <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-[#242A33] border border-white/8 text-xs">
            <div className="flex items-center gap-2 text-slate-300">
              <span
                className={`w-2.5 h-2.5 ${
                  lastPlayed.cell.shape === 'circle' ? 'rounded-full' : 'rounded-[2px]'
                }`}
                style={{ backgroundColor: lastPlayed.cell.color }}
              />
              <span>
                Last played:{' '}
                <strong className="text-white">{lastPlayed.cell.primary}</strong>{' '}
                <span className="text-slate-400">({lastPlayed.roman})</span>
              </span>
            </div>
            <button
              type="button"
              onClick={() => onAddChord(lastPlayed.cell, lastPlayed.roman)}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-white/10 hover:bg-white/20 text-white font-medium transition-colors"
            >
              <Plus className="w-3 h-3" />
              Add
            </button>
          </div>
        )}

        {/* Progression Chips */}
        <div className="min-h-[82px] rounded-xl bg-[#242A33] border border-white/8 p-2.5 flex flex-wrap content-start gap-2">
          {progression.length === 0 ? (
            <div className="w-full h-[60px] flex items-center justify-center text-xs text-slate-500 text-center px-3">
              Click + on any chord, Shift+Click on the wheel, or pick a starter progression below.
            </div>
          ) : (
            progression.map((item, idx) => {
              const active = playingIndex === idx;
              return (
                <div
                  key={item.uid}
                  className={`inline-flex items-center gap-1.5 pl-2 pr-1 py-1 rounded-lg border transition-all ${
                    active
                      ? 'ring-2 ring-white scale-[1.03] shadow-md'
                      : 'border-black/30 hover:brightness-110'
                  }`}
                  style={{
                    backgroundColor: item.cell.color,
                    color: item.cell.lightText ? '#FFFFFF' : '#181A1F',
                  }}
                >
                  <button
                    type="button"
                    onClick={() => onAuditionChord(item.cell, item.roman)}
                    className="flex items-baseline gap-1.5 text-left"
                  >
                    <span className="text-xs font-bold">{item.cell.primary}</span>
                    <span className="text-[10px] opacity-80 font-medium">
                      {item.roman}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onRemoveChord(item.uid)}
                    className="p-0.5 rounded hover:bg-black/20 transition-colors opacity-75 hover:opacity-100"
                    title="Remove chord"
                  >
                    <span className="text-xs leading-none px-0.5">×</span>
                  </button>
                </div>
              );
            })
          )}
        </div>

        {/* Transport Controls */}
        <div className="flex items-center justify-between gap-2 pt-0.5">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onTogglePlay}
              disabled={progression.length === 0}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white text-slate-900 hover:bg-slate-100 disabled:opacity-40 disabled:pointer-events-none text-xs font-semibold transition-colors"
            >
              {isPlaying ? (
                <>
                  <Square className="w-3.5 h-3.5 fill-current" />
                  Stop
                </>
              ) : (
                <>
                  <Play className="w-3.5 h-3.5 fill-current" />
                  Play
                </>
              )}
            </button>

            <button
              type="button"
              onClick={onToggleLoop}
              className={`p-1.5 rounded-lg border text-xs transition-colors ${
                loop
                  ? 'bg-blue-500/20 text-blue-300 border-blue-400/40'
                  : 'bg-white/5 text-slate-400 border-white/10 hover:text-white'
              }`}
              title="Loop progression"
            >
              <Repeat className="w-3.5 h-3.5" />
            </button>

            <div className="flex items-center gap-1.5 ml-1 text-xs text-slate-300">
              <input
                type="range"
                min={60}
                max={150}
                step={5}
                value={bpm}
                onChange={(e) => onBpmChange(Number(e.target.value))}
                className="w-16 accent-blue-400 cursor-pointer"
                aria-label="Tempo BPM"
              />
              <span className="tabular-nums text-[11px] text-slate-400 w-12">
                {bpm} bpm
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={handleCopy}
              disabled={progression.length === 0}
              className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-slate-300 disabled:opacity-35 disabled:pointer-events-none transition-colors"
              title="Copy progression"
            >
              {copied ? (
                <Check className="w-3.5 h-3.5 text-emerald-400" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
            </button>
            <button
              type="button"
              onClick={onClearProgression}
              disabled={progression.length === 0}
              className="p-1.5 rounded-lg bg-white/5 hover:bg-red-500/20 text-slate-300 hover:text-red-300 disabled:opacity-35 disabled:pointer-events-none transition-colors"
              title="Clear progression"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Starter Progressions for Current Mode */}
        {presets.length > 0 && (
          <div className="pt-2 border-t border-white/8">
            <div className="text-[11px] font-medium text-slate-400 mb-1.5">
              Ideas in {keyName} {mode}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {presets.map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => {
                    const resolved = preset.numerals
                      .map((num) => {
                        const cell = findChordByRoman(num, overlayStep);
                        return cell ? { cell, roman: num } : null;
                      })
                      .filter(
                        (item): item is { cell: ChordCell; roman: string } =>
                          item !== null
                      );
                    if (resolved.length > 0) {
                      onLoadPreset(resolved);
                    }
                  }}
                  className="px-2 py-1 rounded-md bg-[#242A33] hover:bg-white/10 border border-white/8 text-[11px] text-slate-200 transition-colors"
                  title={preset.label}
                >
                  {preset.numerals.join(' – ')}
                </button>
              ))}
            </div>
          </div>
        )}
      </section>

    </aside>
  );
};
