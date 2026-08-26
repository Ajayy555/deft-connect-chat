import { useState, useRef, useEffect } from 'react';
import {
  FileText, ExternalLink, Download, Play, Pause,
  Volume2, Music, AlertCircle,
} from 'lucide-react';

export const getMediaUrl = (url) => {
  if (!url) return '';
  if (url.startsWith('http://') || url.startsWith('https://') || url.startsWith('blob:')) {
    return url;
  }
  return url.startsWith('/') ? url : `/${url}`;
};

const isImageMime = (mimeType = '', url = '') =>
  mimeType.startsWith('image/') || /\.(jpg|jpeg|png|gif|webp|svg)$/i.test(url);

const isAudioMime = (mimeType = '', url = '') =>
  mimeType.startsWith('audio/') ||
  mimeType.includes('webm') ||
  mimeType.includes('ogg') ||
  mimeType.includes('mp4') ||
  /\.(mp3|wav|ogg|webm|m4a|aac)$/i.test(url);

const formatDuration = (sec) => {
  if (!sec || isNaN(sec) || !isFinite(sec)) return '0:00';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${s.toString().padStart(2, '0')}`;
};

// ── CUSTOM VOICE NOTE PLAYER COMPONENT ──────────────
function VoiceNotePlayer({ url, durationSec, isOwn }) {
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(durationSec || 0);
  const [playbackRate, setPlaybackRate] = useState(1);
  const [hasError, setHasError] = useState(false);
  const audioRef = useRef(null);

  const fullUrl = getMediaUrl(url);

  const togglePlay = () => {
    if (!audioRef.current) return;
    if (isPlaying) {
      audioRef.current.pause();
    } else {
      setHasError(false);
      audioRef.current.play().catch((err) => {
        console.warn('Audio playback error, trying direct play:', err);
        setHasError(true);
      });
    }
  };

  const handleTimeUpdate = () => {
    if (audioRef.current) {
      setCurrentTime(audioRef.current.currentTime);
      if ((!duration || duration === 0) && audioRef.current.duration && isFinite(audioRef.current.duration)) {
        setDuration(audioRef.current.duration);
      }
    }
  };

  const handleLoadedMetadata = () => {
    if (audioRef.current?.duration && isFinite(audioRef.current.duration)) {
      setDuration(audioRef.current.duration);
    }
  };

  const cycleSpeed = (e) => {
    e.stopPropagation();
    const speeds = [1, 1.5, 2];
    const nextSpeed = speeds[(speeds.indexOf(playbackRate) + 1) % speeds.length];
    setPlaybackRate(nextSpeed);
    if (audioRef.current) {
      audioRef.current.playbackRate = nextSpeed;
    }
  };

  // 24 fixed heights for realistic sound wave aesthetic
  const waveBars = [
    30, 60, 45, 90, 75, 40, 85, 100, 70, 50,
    95, 80, 60, 40, 70, 85, 55, 90, 65, 45,
    75, 50, 35, 20
  ];

  const totalTime = duration || durationSec || 1;
  const progressPercent = totalTime > 0 ? (currentTime / totalTime) * 100 : 0;
  const currentBarIndex = Math.floor((progressPercent / 100) * waveBars.length);

  return (
    <div
      className={[
        'my-1 p-2.5 rounded-2xl flex flex-col gap-2 min-w-[240px] sm:min-w-[280px] select-none transition-all shadow-2xs',
        isOwn
          ? 'bg-teal-700/70 text-white border border-teal-500/30'
          : 'bg-slate-100 border border-slate-200 text-slate-800',
      ].join(' ')}
    >
      <div className="flex items-center gap-3">
        {/* Audio element */}
        <audio
          ref={audioRef}
          src={fullUrl}
          preload="auto"
          onPlay={() => setIsPlaying(true)}
          onPause={() => setIsPlaying(false)}
          onEnded={() => {
            setIsPlaying(false);
            setCurrentTime(0);
          }}
          onTimeUpdate={handleTimeUpdate}
          onLoadedMetadata={handleLoadedMetadata}
          onError={() => setHasError(true)}
        />

        {/* Play / Pause Circular Button */}
        <button
          type="button"
          onClick={togglePlay}
          className={[
            'w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0 transition-all duration-150 active:scale-90 cursor-pointer shadow-xs',
            isOwn
              ? 'bg-white text-teal-800 hover:bg-teal-50'
              : 'bg-teal-600 text-white hover:bg-teal-700',
            isPlaying ? 'ring-2 ring-teal-300 animate-pulse' : '',
          ].join(' ')}
          title={isPlaying ? 'Pause voice message' : 'Play voice message'}
        >
          {isPlaying ? (
            <Pause size={17} className="fill-current" />
          ) : (
            <Play size={17} className="fill-current ml-0.5" />
          )}
        </button>

        {/* Waveform Visualization & Time */}
        <div className="flex-1 min-w-0 flex flex-col justify-center gap-1.5">
          {/* Interactive Waveform Bars */}
          <div
            className="flex items-center gap-[2.5px] h-6 cursor-pointer py-1"
            onClick={(e) => {
              if (!audioRef.current) return;
              const rect = e.currentTarget.getBoundingClientRect();
              const clickPos = (e.clientX - rect.left) / rect.width;
              const targetTime = clickPos * totalTime;
              audioRef.current.currentTime = targetTime;
              setCurrentTime(targetTime);
            }}
          >
            {waveBars.map((height, idx) => {
              const isPassed = idx <= currentBarIndex;
              return (
                <span
                  key={idx}
                  className={[
                    'flex-1 rounded-full transition-all duration-100',
                    isPassed
                      ? isOwn
                        ? 'bg-white'
                        : 'bg-teal-600'
                      : isOwn
                      ? 'bg-teal-900/60'
                      : 'bg-slate-300',
                    isPlaying && isPassed ? 'scale-y-110' : '',
                  ].join(' ')}
                  style={{ height: `${height}%` }}
                />
              );
            })}
          </div>

          {/* Time display & Speed control */}
          <div className="flex items-center justify-between text-2xs tabular-nums opacity-90 font-medium">
            <span>
              {formatDuration(currentTime > 0 ? currentTime : totalTime)}
            </span>
            <button
              type="button"
              onClick={cycleSpeed}
              className={[
                'px-1.5 py-0.5 rounded-md font-bold text-2xs uppercase tracking-tight transition-colors cursor-pointer',
                isOwn
                  ? 'bg-teal-800/80 hover:bg-teal-800 text-teal-100'
                  : 'bg-slate-200 hover:bg-slate-300 text-slate-700',
              ].join(' ')}
              title="Change playback speed"
            >
              {playbackRate}x
            </button>
          </div>
        </div>
      </div>

      {/* Fallback Native Player if browser had decoding difficulty */}
      {hasError && (
        <div className="pt-1 border-t border-slate-200/40">
          <audio controls src={fullUrl} className="w-full h-7 rounded-lg" />
        </div>
      )}
    </div>
  );
}

// ── MAIN ATTACHMENT PREVIEW ─────────────────────────
export default function AttachmentPreview({ url, mimeType, type, durationSec, isOwn = false }) {
  const [imgError, setImgError] = useState(false);
  const fullUrl = getMediaUrl(url);

  // 1. VOICE / AUDIO
  if (type === 'voice' || isAudioMime(mimeType, url)) {
    return <VoiceNotePlayer url={url} durationSec={durationSec} isOwn={isOwn} />;
  }

  // 2. IMAGE
  if ((type === 'image' || isImageMime(mimeType, url)) && !imgError) {
    return (
      <div className="mt-1.5 overflow-hidden rounded-2xl group relative select-none max-w-fit">
        <img
          src={fullUrl}
          alt="Attachment"
          onError={() => setImgError(true)}
          className="max-w-[280px] sm:max-w-[360px] max-h-[280px] w-full rounded-2xl object-cover shadow-sm transition-transform duration-200 group-hover:scale-[1.01] cursor-pointer"
          onClick={() => window.open(fullUrl, '_blank', 'noopener,noreferrer')}
          loading="lazy"
        />
        <button
          onClick={() => window.open(fullUrl, '_blank', 'noopener,noreferrer')}
          className="absolute bottom-2.5 right-2.5 p-2 rounded-xl bg-black/60 text-white backdrop-blur-sm opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer shadow-md"
          title="Open full size"
        >
          <ExternalLink size={14} />
        </button>
      </div>
    );
  }

  // 3. GENERIC FILE
  const fileName = url ? url.split('/').pop() : 'Attachment';

  return (
    <a
      href={fullUrl}
      target="_blank"
      rel="noopener noreferrer"
      download
      className={[
        'mt-1.5 flex items-center gap-3 p-3 rounded-2xl transition-all duration-150 group max-w-[300px] shadow-2xs',
        isOwn
          ? 'bg-teal-700/60 hover:bg-teal-700/80 text-white border border-teal-500/30'
          : 'bg-slate-100 hover:bg-slate-200/80 text-slate-800 border border-slate-200',
      ].join(' ')}
      title="Download file"
    >
      <div
        className={[
          'w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 shadow-2xs',
          isOwn ? 'bg-teal-800 text-teal-100' : 'bg-white text-teal-700 border border-slate-200',
        ].join(' ')}
      >
        <FileText size={20} />
      </div>

      <div className="min-w-0 flex-1">
        <p className="text-xs font-bold truncate leading-tight">{fileName}</p>
        <p className="text-2xs opacity-75 mt-0.5 uppercase tracking-wider font-semibold">
          {mimeType?.split('/')[1] || 'FILE'}
        </p>
      </div>

      <div className="flex-shrink-0 opacity-75 group-hover:opacity-100 transition-opacity p-1">
        <Download size={16} />
      </div>
    </a>
  );
}
