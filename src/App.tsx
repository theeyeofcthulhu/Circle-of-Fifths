import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { CircleWheel, type MovablePart } from './components/CircleWheel';
import {
  type ProgressionItem,
  SongScratchpad,
} from './components/SongScratchpad';
import {
  type ChordCell,
  getActiveKeyAndMode,
  getHighlightedChords,
  getRomanNumeralForCell,
  normalizeStep,
} from './data/circleData';
import { playChord, stopAllChords } from './audio/piano';

function App() {
  // Angles in degrees (0 = 12 o'clock C Ionian)
  const [overlayAngle, setOverlayAngle] = useState(0);
  const [highlighterAngle, setHighlighterAngle] = useState(0);
  const [grabbedPart, setGrabbedPart] = useState<MovablePart | null>(null);

  // Songwriting state
  const [autoAdd, setAutoAdd] = useState(false);
  const [progression, setProgression] = useState<ProgressionItem[]>([]);
  const [lastPlayed, setLastPlayed] = useState<{
    cell: ChordCell;
    roman: string;
  } | null>(null);

  // Audio playback state
  const [activeChordId, setActiveChordId] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [playingIndex, setPlayingIndex] = useState<number | null>(null);
  const [loop, setLoop] = useState(true);
  const [bpm, setBpm] = useState(95);

  const flashTimeoutRef = useRef<number | null>(null);
  const playbackTimerRef = useRef<number | null>(null);

  const overlayStep = normalizeStep(Math.round(overlayAngle / 30));
  const highlighterStep = normalizeStep(Math.round(highlighterAngle / 30));

  const keyInfo = useMemo(
    () => getActiveKeyAndMode(overlayStep, highlighterStep),
    [overlayStep, highlighterStep]
  );

  const highlightedChords = useMemo(
    () => getHighlightedChords(overlayStep, highlighterStep),
    [overlayStep, highlighterStep]
  );

  // Recompute Roman numerals in progression dynamically when key overlay moves
  const syncedProgression = useMemo(
    () =>
      progression.map((item) => ({
        ...item,
        roman: getRomanNumeralForCell(
          item.cell.sliceIndex,
          item.cell.ring,
          overlayStep
        ),
      })),
    [progression, overlayStep]
  );

  const flashChord = useCallback((chordId: string, durationMs = 700) => {
    setActiveChordId(chordId);
    if (flashTimeoutRef.current) {
      window.clearTimeout(flashTimeoutRef.current);
    }
    flashTimeoutRef.current = window.setTimeout(() => {
      setActiveChordId(null);
    }, durationMs);
  }, []);

  const auditionChord = useCallback(
    (cell: ChordCell, roman: string, durationSeconds = 1.1) => {
      void playChord(cell.semitone, cell.ring, durationSeconds);
      flashChord(cell.id, Math.min(durationSeconds * 900, 900));
      setLastPlayed({ cell, roman });
    },
    [flashChord]
  );

  const addChordToProgression = useCallback((cell: ChordCell, roman: string) => {
    const uid = `${cell.id}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setProgression((prev) => [...prev, { uid, cell, roman }]);
  }, []);

  const handleWheelChordClick = useCallback(
    (cell: ChordCell, roman: string, shiftKey: boolean) => {
      auditionChord(cell, roman);
      if (autoAdd || shiftKey) {
        addChordToProgression(cell, roman);
      }
    },
    [auditionChord, autoAdd, addChordToProgression]
  );

  const stopPlayback = useCallback(() => {
    if (playbackTimerRef.current) {
      window.clearTimeout(playbackTimerRef.current);
      playbackTimerRef.current = null;
    }
    setIsPlaying(false);
    setPlayingIndex(null);
    setActiveChordId(null);
    stopAllChords();
  }, []);

  // Step through progression when playing
  useEffect(() => {
    if (!isPlaying || syncedProgression.length === 0) {
      return;
    }

    let currentIdx = playingIndex ?? 0;
    if (currentIdx >= syncedProgression.length) {
      currentIdx = 0;
    }

    const chordDurationSec = (60 / bpm) * 2; // 2 beats per chord
    const stepMs = chordDurationSec * 1000;

    const item = syncedProgression[currentIdx];
    void playChord(item.cell.semitone, item.cell.ring, chordDurationSec * 0.92);
    setActiveChordId(item.cell.id);

    playbackTimerRef.current = window.setTimeout(() => {
      const nextIdx = currentIdx + 1;
      if (nextIdx < syncedProgression.length) {
        setPlayingIndex(nextIdx);
      } else if (loop) {
        setPlayingIndex(0);
      } else {
        stopPlayback();
      }
    }, stepMs);

    return () => {
      if (playbackTimerRef.current) {
        window.clearTimeout(playbackTimerRef.current);
        playbackTimerRef.current = null;
      }
    };
  }, [isPlaying, playingIndex, syncedProgression, bpm, loop, stopPlayback]);

  const handleTogglePlay = () => {
    if (isPlaying) {
      stopPlayback();
    } else if (syncedProgression.length > 0) {
      setPlayingIndex(0);
      setIsPlaying(true);
    }
  };

  const handleResetWheel = () => {
    setGrabbedPart(null);
    setOverlayAngle(0);
    setHighlighterAngle(0);
  };

  const handleLoadPreset = (items: Array<{ cell: ChordCell; roman: string }>) => {
    stopPlayback();
    const mapped = items.map((it, i) => ({
      uid: `${it.cell.id}-${Date.now()}-${i}`,
      cell: it.cell,
      roman: it.roman,
    }));
    setProgression(mapped);
    setPlayingIndex(0);
    setIsPlaying(true);
  };

  return (
    <div className="min-h-screen bg-[#282C34] text-slate-100 flex flex-col">
      {/* Minimal Header */}
      <header className="border-b border-white/8 px-6 py-3.5 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <h1 className="text-base font-semibold tracking-tight text-white">
            Circle of Fifths
          </h1>
          <span className="hidden sm:inline-block text-xs text-slate-400">
            Songwriting Wheel
          </span>
        </div>

        <div className="flex items-center gap-3">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#303640] border border-white/10 text-xs">
            <span
              className="w-2.5 h-2.5 rounded-full"
              style={{ backgroundColor: keyInfo.keyColor }}
            />
            <span className="font-semibold text-white">
              {keyInfo.keyName} {keyInfo.mode ?? 'Custom'}
            </span>
          </div>

          <button
            type="button"
            onClick={handleResetWheel}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-xs text-slate-300 hover:text-white transition-colors"
            title="Reset wheel to C Ionian"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Reset</span>
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-6 flex flex-col lg:flex-row items-center lg:items-start justify-center gap-8">
        <div className="flex-1 w-full flex justify-center">
          <CircleWheel
            overlayAngle={overlayAngle}
            highlighterAngle={highlighterAngle}
            onOverlayAngleChange={setOverlayAngle}
            onHighlighterAngleChange={setHighlighterAngle}
            grabbedPart={grabbedPart}
            onGrabbedPartChange={setGrabbedPart}
            onChordClick={handleWheelChordClick}
            activeChordId={activeChordId}
          />
        </div>

        <SongScratchpad
          keyName={keyInfo.keyName}
          keyColor={keyInfo.keyColor}
          mode={keyInfo.mode}
          modeSubtitle={keyInfo.modeSubtitle}
          highlightedChords={highlightedChords}
          overlayStep={overlayStep}
          lastPlayed={lastPlayed}
          autoAdd={autoAdd}
          onToggleAutoAdd={() => setAutoAdd((v) => !v)}
          progression={syncedProgression}
          onAddChord={addChordToProgression}
          onRemoveChord={(uid) =>
            setProgression((prev) => prev.filter((item) => item.uid !== uid))
          }
          onClearProgression={() => {
            stopPlayback();
            setProgression([]);
          }}
          onLoadPreset={handleLoadPreset}
          onAuditionChord={(cell, roman) => auditionChord(cell, roman)}
          isPlaying={isPlaying}
          playingIndex={playingIndex}
          onTogglePlay={handleTogglePlay}
          loop={loop}
          onToggleLoop={() => setLoop((v) => !v)}
          bpm={bpm}
          onBpmChange={setBpm}
        />
      </main>
    </div>
  );
}

export default App;
