import { useEffect, useRef, useState } from 'react';
import {
  Square,
  Send,
  Trash2,
  Play,
  Pause,
  AlertCircle,
} from 'lucide-react';

const formatDuration = (sec) => {
  if (!sec || isNaN(sec)) return '00:00';

  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);

  return `${m.toString().padStart(2, '0')}:${s
    .toString()
    .padStart(2, '0')}`;
};

export default function VoiceRecorder({ onSend, onCancel }) {
  const [isRecording, setIsRecording] = useState(false);
  const [duration, setDuration] = useState(0);
  const [audioBlob, setAudioBlob] = useState(null);
  const [audioUrl, setAudioUrl] = useState(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [previewTime, setPreviewTime] = useState(0);
  const [error, setError] = useState(null);

  const mediaRecorderRef = useRef(null);
  const streamRef = useRef(null);
  const chunksRef = useRef([]);
  const timerRef = useRef(null);
  const audioInstanceRef = useRef(null);
  const durationRef = useRef(0);

  // --------------------------------------------------
  // Get supported audio MIME type
  // --------------------------------------------------
const getSupportedMimeType = () => {
  const mimeTypes = [
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/ogg;codecs=opus',
    'audio/mp4',
  ];

  return mimeTypes.find((type) =>
    MediaRecorder.isTypeSupported(type)
  ) || '';
};

  // --------------------------------------------------
  // Cleanup audio preview
  // --------------------------------------------------
  const cleanupAudio = () => {
    if (audioInstanceRef.current) {
      audioInstanceRef.current.pause();
      audioInstanceRef.current.currentTime = 0;
      audioInstanceRef.current = null;
    }

    setIsPlaying(false);
    setPreviewTime(0);
  };

  // --------------------------------------------------
  // Stop microphone
  // --------------------------------------------------
  const cleanupStream = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => {
        track.stop();
      });

      streamRef.current = null;
    }
  };

  // --------------------------------------------------
  // Create audio preview
  // --------------------------------------------------
  const createAudioPreview = (blob) => {
  console.log('========== AUDIO DEBUG ==========');
  console.log('Blob size:', blob.size);
  console.log('Blob type:', blob.type);
  console.log('Blob:', blob);
  console.log('=================================');

  if (!blob || blob.size === 0) {
    setError('Recording failed. Audio data is empty.');
    return;
  }

  // Previous audio cleanup
  if (audioInstanceRef.current) {
    audioInstanceRef.current.pause();
    audioInstanceRef.current.src = '';
    audioInstanceRef.current = null;
  }

  if (audioUrl) {
    URL.revokeObjectURL(audioUrl);
  }

  const url = URL.createObjectURL(blob);

  console.log('Audio URL:', url);

  setAudioBlob(blob);
  setAudioUrl(url);

  const audio = new Audio();

  audio.preload = 'auto';

  audio.onloadedmetadata = () => {
    console.log('Audio loaded successfully');
    console.log('Duration:', audio.duration);

    setError(null);
  };

  audio.oncanplay = () => {
    console.log('Audio can play');
  };

  audio.ontimeupdate = () => {
    setPreviewTime(audio.currentTime);
  };

  audio.onended = () => {
    setIsPlaying(false);
    setPreviewTime(0);
  };

  audio.onerror = () => {
    console.error('========== AUDIO ERROR ==========');
    console.error('Audio error:', audio.error);
    console.error('Blob type:', blob.type);
    console.error('Blob size:', blob.size);
    console.error('Audio src:', audio.src);
    console.error('=================================');

    setIsPlaying(false);
    setError(
      'This browser cannot play the recorded audio format.'
    );
  };

  audio.src = url;
  audio.load();

  audioInstanceRef.current = audio;
};
  // --------------------------------------------------
  // Start recording
  // --------------------------------------------------
  const startRecording = async () => {
    setError(null);

    try {
      if (
        !navigator.mediaDevices ||
        !navigator.mediaDevices.getUserMedia
      ) {
        throw new Error(
          'Microphone is not supported in this browser.'
        );
      }

      if (typeof MediaRecorder === 'undefined') {
        throw new Error(
          'Audio recording is not supported in this browser.'
        );
      }

      const stream = await navigator.mediaDevices.getUserMedia({
        audio: true,
      });

      streamRef.current = stream;
const supportedMimeType = getSupportedMimeType();

console.log(
  'Supported MIME:',
  supportedMimeType
);

const recorder = supportedMimeType
  ? new MediaRecorder(stream, {
      mimeType: supportedMimeType,
    })
  : new MediaRecorder(stream);

console.log(
  'Actual recorder MIME:',
  recorder.mimeType
);

      mediaRecorderRef.current = recorder;

      chunksRef.current = [];

      // --------------------------------------------------
      // Audio data
      // --------------------------------------------------
      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          chunksRef.current.push(event.data);

          console.log('Audio chunk received:', {
            size: event.data.size,
            type: event.data.type,
          });
        }
      };

      // --------------------------------------------------
      // Recording stopped
      // --------------------------------------------------
    recorder.onstop = () => {
  const mimeType =
    recorder.mimeType ||
    supportedMimeType ||
    'audio/webm';

  const blob = new Blob(
    chunksRef.current,
    {
      type: mimeType,
    }
  );

  console.log('FINAL AUDIO:', {
    mimeType,
    blobType: blob.type,
    blobSize: blob.size,
    chunks: chunksRef.current.length,
  });

  if (blob.size === 0) {
    setError('No audio data was recorded.');
    cleanupStream();
    return;
  }

  createAudioPreview(blob);

  cleanupStream();
};

      recorder.onerror = (event) => {
        console.error('MediaRecorder error:', event);

        setError(
          'Something went wrong while recording audio.'
        );

        cleanupStream();
        setIsRecording(false);
      };

      // Start recording
      recorder.start();

      setIsRecording(true);
      setDuration(0);
      durationRef.current = 0;

      // Timer
      if (timerRef.current) {
        clearInterval(timerRef.current);
      }

      timerRef.current = setInterval(() => {
        setDuration((prev) => {
          const next = prev + 1;

          durationRef.current = next;

          return next;
        });
      }, 1000);
    } catch (err) {
      console.error('Microphone access failed:', err);

      setIsRecording(false);

      if (
        err.name === 'NotAllowedError' ||
        err.name === 'PermissionDeniedError'
      ) {
        setError(
          'Microphone permission denied. Please allow microphone access in browser settings.'
        );
      } else if (err.name === 'NotFoundError') {
        setError(
          'No microphone was found on this device.'
        );
      } else {
        setError(
          err.message ||
            'Could not access microphone.'
        );
      }
    }
  };

  // --------------------------------------------------
  // Stop recording
  // --------------------------------------------------
  const stopRecording = () => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }

    setIsRecording(false);

    const recorder = mediaRecorderRef.current;

    if (
      recorder &&
      recorder.state !== 'inactive'
    ) {
      recorder.stop();
    }
  };

  // --------------------------------------------------
  // Play / Pause preview
  // --------------------------------------------------
  const togglePreviewPlay = async () => {
    const audio = audioInstanceRef.current;

    if (!audio) {
      console.warn('No audio instance available');
      return;
    }

    if (isPlaying) {
      audio.pause();
      setIsPlaying(false);
      return;
    }

    try {
      console.log('Trying to play audio...');

      await audio.play();

      setIsPlaying(true);
    } catch (err) {
      console.error(
        'Audio play error:',
        err
      );

      setIsPlaying(false);

      setError(
        'Unable to play audio preview in this browser.'
      );
    }
  };

  // --------------------------------------------------
  // Send voice note
  // --------------------------------------------------
  const handleSend = () => {
    if (audioInstanceRef.current) {
      audioInstanceRef.current.pause();
    }

    const finalDuration =
      durationRef.current ||
      duration ||
      1;

    // ----------------------------------------------
    // If currently recording
    // ----------------------------------------------
    if (isRecording) {
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }

      setIsRecording(false);

      const recorder = mediaRecorderRef.current;

      if (
        recorder &&
        recorder.state !== 'inactive'
      ) {
        /*
         * Do NOT overwrite recorder.onstop here.
         *
         * Just stop it.
         * The existing onstop handler will create
         * the Blob and preview.
         */

        recorder.stop();

        /*
         * Sending immediately after stop is unsafe
         * because Blob is created asynchronously.
         *
         * So we wait until onstop.
         */
        const originalOnStop = recorder.onstop;

        recorder.onstop = (event) => {
          if (originalOnStop) {
            originalOnStop.call(
              recorder,
              event
            );
          }

          /*
           * Blob is now available in audioBlob state
           * only on the next React render, so create
           * it directly here for sending.
           */
          const mimeType =
            recorder.mimeType ||
            getSupportedMimeType() ||
            'audio/webm';

       const blob = new Blob(chunksRef.current, { type: 'audio/webm' }); // not 'audio/webm;codecs=opus'

          if (blob.size > 0) {
            onSend(
              blob,
              finalDuration
            );
          }
        };

        /*
         * We already called stop above.
         * This branch is therefore problematic if
         * we assign onstop after stop.
         *
         * The safer path is handled below.
         */
        return;
      }
    }

    // ----------------------------------------------
    // Existing recorded audio
    // ----------------------------------------------
    if (audioBlob) {
      onSend(
        audioBlob,
        finalDuration
      );
    }
  };

  // --------------------------------------------------
  // Better send implementation
  // --------------------------------------------------
  const sendCurrentRecording = () => {
    const recorder = mediaRecorderRef.current;

    if (
      !recorder ||
      recorder.state === 'inactive'
    ) {
      if (audioBlob) {
        const finalDuration =
          durationRef.current ||
          duration ||
          1;

        onSend(
          audioBlob,
          finalDuration
        );
      }

      return;
    }

    const finalDuration =
      durationRef.current ||
      duration ||
      1;

    const mimeType =
      recorder.mimeType ||
      getSupportedMimeType() ||
      'audio/webm';

    /*
     * Create a one-time stop handler.
     */
    recorder.onstop = () => {
      const blob = new Blob(
        chunksRef.current,
        {
          type: mimeType,
        }
      );

      console.log(
        'Sending recording:',
        {
          size: blob.size,
          type: blob.type,
          duration: finalDuration,
        }
      );

      cleanupStream();

      if (blob.size > 0) {
        onSend(
          blob,
          finalDuration
        );
      } else {
        setError(
          'Could not send recording because audio data is empty.'
        );
      }
    };

    recorder.stop();
  };

  // --------------------------------------------------
  // Cancel
  // --------------------------------------------------
  const handleCancel = () => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }

    cleanupAudio();
    cleanupStream();

    const recorder = mediaRecorderRef.current;

    if (
      recorder &&
      recorder.state !== 'inactive'
    ) {
      recorder.onstop = null;
      recorder.stop();
    }

    if (audioUrl) {
      URL.revokeObjectURL(audioUrl);
    }

    setAudioUrl(null);
    setAudioBlob(null);
    setIsRecording(false);
    setDuration(0);
    setPreviewTime(0);

    onCancel();
  };

  // --------------------------------------------------
  // Mount
  // --------------------------------------------------
  useEffect(() => {
    startRecording();

    return () => {
      if (timerRef.current) {
        clearInterval(timerRef.current);
      }

      cleanupAudio();
      cleanupStream();

      if (audioUrl) {
        URL.revokeObjectURL(audioUrl);
      }
    };
  }, []);

  // --------------------------------------------------
  // Render
  // --------------------------------------------------
  return (
    <div className="flex items-center gap-2.5 py-2 px-3.5 w-full bg-slate-100 border border-slate-300/80 rounded-2xl animate-fade-in select-none shadow-xs">
      {error ? (
        <div className="flex items-center justify-between w-full text-xs text-red-600 gap-2">
          <div className="flex items-center gap-1.5">
            <AlertCircle
              size={15}
              className="flex-shrink-0"
            />

            <span className="font-semibold">
              {error}
            </span>
          </div>

          <button
            type="button"
            onClick={handleCancel}
            className="px-2.5 py-1 text-xs font-bold text-slate-700 bg-white border border-slate-200 rounded-lg transition-colors cursor-pointer"
          >
            Close
          </button>
        </div>
      ) : (
        <>
          {/* -------------------------------------- */}
          {/* Waveform / Timer / Preview */}
          {/* -------------------------------------- */}

          <div className="flex items-center gap-3 flex-1 min-w-0">
            {isRecording ? (
              <>
                {/* Recording timer */}
                <div className="flex items-center gap-2 flex-shrink-0">
                  <span className="w-3 h-3 rounded-full bg-red-500 animate-ping" />

                  <span className="text-xs font-extrabold text-red-600 tabular-nums">
                    {formatDuration(duration)}
                  </span>
                </div>

                {/* Animated waveform */}
                <div className="flex items-center gap-1 flex-1 max-w-[130px] h-4">
                  {[
                    40,
                    80,
                    55,
                    95,
                    70,
                    30,
                    85,
                    60,
                    100,
                    45,
                    75,
                    50,
                  ].map(
                    (height, i) => (
                      <span
                        key={i}
                        className="flex-1 bg-red-500 rounded-full animate-pulse"
                        style={{
                          height: `${height}%`,
                          animationDelay: `${i * 0.08}s`,
                          animationDuration: '0.7s',
                        }}
                      />
                    )
                  )}
                </div>

                <span className="text-2xs text-slate-500 font-medium truncate hidden sm:inline">
                  Recording audio…
                </span>
              </>
            ) : audioUrl ? (
              <div className="flex items-center gap-3 flex-1">
                {/* Play button */}
                <button
                  type="button"
                  onClick={togglePreviewPlay}
                  className="w-8 h-8 rounded-full bg-teal-600 hover:bg-teal-700 text-white flex items-center justify-center flex-shrink-0 cursor-pointer shadow-xs transition-transform active:scale-95"
                  title={
                    isPlaying
                      ? 'Pause preview'
                      : 'Play voice note preview'
                  }
                >
                  {isPlaying ? (
                    <Pause
                      size={14}
                      className="fill-current"
                    />
                  ) : (
                    <Play
                      size={14}
                      className="fill-current ml-0.5"
                    />
                  )}
                </button>

                {/* Audio information */}
                <div className="flex flex-col min-w-0">
                  <span className="text-xs font-bold text-slate-800 tabular-nums leading-tight">
                    {isPlaying
                      ? `Playing: ${formatDuration(
                          previewTime
                        )} / ${formatDuration(
                          duration
                        )}`
                      : `Voice Note (${formatDuration(
                          duration
                        )})`}
                  </span>

                  <span className="text-2xs text-teal-700 font-semibold">
                    {isPlaying
                      ? '● Audio previewing'
                      : 'Ready to listen or send'}
                  </span>
                </div>
              </div>
            ) : null}
          </div>

          {/* -------------------------------------- */}
          {/* Action buttons */}
          {/* -------------------------------------- */}

          <div className="flex items-center gap-1.5 flex-shrink-0">
            {/* Stop */}
            {isRecording && (
              <button
                type="button"
                onClick={stopRecording}
                className="px-3 py-1.5 rounded-xl bg-white hover:bg-slate-200 border border-slate-300 text-slate-800 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer shadow-2xs"
                title="Stop recording and listen"
              >
                <Square
                  size={11}
                  className="fill-current text-red-500"
                />

                <span>
                  Stop & Listen
                </span>
              </button>
            )}

            {/* Delete */}
            <button
              type="button"
              onClick={handleCancel}
              className="p-2 rounded-xl text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
              title="Discard recording"
            >
              <Trash2 size={16} />
            </button>

            {/* Send */}
            <button
              type="button"
              onClick={() => {
                if (isRecording) {
                  if (timerRef.current) {
                    clearInterval(
                      timerRef.current
                    );

                    timerRef.current = null;
                  }

                  setIsRecording(false);

                  /*
                   * Send after MediaRecorder finishes.
                   */
                  const recorder =
                    mediaRecorderRef.current;

                  if (
                    recorder &&
                    recorder.state !==
                      'inactive'
                  ) {
                    const finalDuration =
                      durationRef.current ||
                      duration ||
                      1;

                    const mimeType =
                      recorder.mimeType ||
                      getSupportedMimeType() ||
                      'audio/webm';

                    recorder.onstop = () => {
                      const blob =
                        new Blob(
                          chunksRef.current,
                          {
                            type: mimeType,
                          }
                        );

                      cleanupStream();

                      console.log(
                        'Sending voice recording:',
                        {
                          size: blob.size,
                          type: blob.type,
                          duration:
                            finalDuration,
                        }
                      );

                      if (
                        blob.size > 0
                      ) {
                        onSend(
                          blob,
                          finalDuration
                        );
                      } else {
                        setError(
                          'Audio recording is empty.'
                        );
                      }
                    };

                    recorder.stop();
                  }
                } else if (audioBlob) {
                  const finalDuration =
                    durationRef.current ||
                    duration ||
                    1;

                  onSend(
                    audioBlob,
                    finalDuration
                  );
                }
              }}
              className="px-3.5 py-1.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold flex items-center gap-1.5 shadow-xs transition-all cursor-pointer active:scale-95"
              title="Send voice note"
              id="send-voice-note-btn"
            >
              <Send size={13} />

              <span>
                Send
              </span>
            </button>
          </div>
        </>
      )}
    </div>
  );
}