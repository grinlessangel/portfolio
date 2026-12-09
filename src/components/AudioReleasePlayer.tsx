import React, { useEffect, useRef, useState } from 'react';
import { ExternalLink, Pause, Play, Volume2 } from 'lucide-react';
import { useSite } from '../context/SiteContext';
import { safeHref } from '../lib/api';
import { resolveSoundCloudExternalUrl, resolveSoundCloudWidgetSrc } from '../lib/soundcloud';
import type { MusicRelease } from '../types/cms';
import { MediaFallback } from './MediaFallback';

interface AudioReleasePlayerProps {
  release: MusicRelease;
  compact?: boolean;
}

export const AudioReleasePlayer: React.FC<AudioReleasePlayerProps> = ({ release, compact = false }) => {
  const { data } = useSite();
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const synthCtxRef = useRef<AudioContext | null>(null);
  const synthOscRef = useRef<OscillatorNode[]>([]);
  const [playing, setPlaying] = useState(false);
  const [activeTrackIdx, setActiveTrackIdx] = useState(0);
  const [progress, setProgress] = useState(0);

  const accentColor = data?.settings?.theme?.accentColor || '#D9381E';
  const scStyle = release.soundcloud_style === 'visual' ? 'visual' : 'classic';
  const soundcloudWidgetSrc = resolveSoundCloudWidgetSrc(
    release.soundcloud_url,
    release.soundcloud_embed_url,
    accentColor,
    scStyle
  );
  const soundcloudExternalUrl = resolveSoundCloudExternalUrl(
    release.soundcloud_url,
    release.soundcloud_embed_url
  );

  const stopSynth = () => {
    synthOscRef.current.forEach((osc) => {
      try {
        osc.stop();
        osc.disconnect();
      } catch {
        // already stopped
      }
    });
    synthOscRef.current = [];
    if (synthCtxRef.current) {
      synthCtxRef.current.close().catch(() => {});
      synthCtxRef.current = null;
    }
  };

  useEffect(() => {
    return () => {
      stopSynth();
    };
  }, []);

  const togglePlay = () => {
    if (release.audio_url && audioRef.current) {
      if (playing) {
        audioRef.current.pause();
        setPlaying(false);
      } else {
        audioRef.current.play().then(() => setPlaying(true)).catch(() => setPlaying(false));
      }
      return;
    }

    if (playing) {
      stopSynth();
      setPlaying(false);
      return;
    }

    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new AudioCtx();
      const master = ctx.createGain();
      master.gain.setValueAtTime(0.001, ctx.currentTime);
      master.gain.exponentialRampToValueAtTime(0.08, ctx.currentTime + 0.4);
      master.connect(ctx.destination);

      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(340 + activeTrackIdx * 90, ctx.currentTime);
      filter.connect(master);

      const baseFreq = [55, 65.41, 73.42, 82.41][activeTrackIdx % 4];
      const osc1 = ctx.createOscillator();
      osc1.type = 'sawtooth';
      osc1.frequency.setValueAtTime(baseFreq, ctx.currentTime);

      const osc2 = ctx.createOscillator();
      osc2.type = 'triangle';
      osc2.frequency.setValueAtTime(baseFreq * 1.5, ctx.currentTime);

      osc1.connect(filter);
      osc2.connect(filter);
      osc1.start();
      osc2.start();

      synthCtxRef.current = ctx;
      synthOscRef.current = [osc1, osc2];
      setPlaying(true);
    } catch {
      setPlaying(false);
    }
  };

  const handleTrackSelect = (idx: number) => {
    setActiveTrackIdx(idx);
    if (playing && !release.audio_url) {
      stopSynth();
      setPlaying(false);
    }
  };

  return (
    <article className="rounded-2xl border border-[var(--border)] bg-[var(--bg)]/85 p-5 backdrop-blur-md transition-colors hover:border-[var(--fg)]/45 sm:p-6">
      <div className={`grid grid-cols-1 gap-6 ${compact ? 'md:grid-cols-12' : 'lg:grid-cols-12'}`}>
        <div className={compact ? 'md:col-span-4' : 'lg:col-span-4'}>
          <MediaFallback
            src={release.cover_url}
            alt={release.title}
            aspectClass="aspect-square w-full rounded-xl object-cover border border-[var(--border)]"
            fallbackTitle={release.title}
          />
        </div>

        <div className={`${compact ? 'md:col-span-8' : 'lg:col-span-8'} flex flex-col justify-between gap-4`}>
          <div>
            <div className="flex flex-wrap items-center gap-2 font-mono-tabular text-xs text-[var(--muted)]">
              <span>{release.artist_name}</span>
              <span aria-hidden="true">·</span>
              <span>{release.release_type}</span>
              {release.release_date && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{release.release_date}</span>
                </>
              )}
            </div>
            <h3 className="mt-2 font-heading text-xl font-bold tracking-tight text-[var(--fg)] sm:text-2xl">
              {release.title}
            </h3>
            {release.description && (
              <p className="mt-2 text-sm leading-relaxed text-[var(--muted)]">{release.description}</p>
            )}
          </div>

          {/* Official SoundCloud Embedded Widget when configured */}
          {soundcloudWidgetSrc ? (
            <div className="overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--surface)]/50">
              <iframe
                title={`${release.title} SoundCloud Player`}
                width="100%"
                height={scStyle === 'visual' ? 300 : 166}
                scrolling="no"
                frameBorder="no"
                allow="autoplay"
                src={soundcloudWidgetSrc}
              />
            </div>
          ) : (
            /* Fallback Native HTML5 / Web Audio Studio Player */
            <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)]/65 p-3.5">
              {release.audio_url && (
                <audio
                  ref={audioRef}
                  src={release.audio_url}
                  onTimeUpdate={() => {
                    if (!audioRef.current || !audioRef.current.duration) return;
                    setProgress((audioRef.current.currentTime / audioRef.current.duration) * 100);
                  }}
                  onEnded={() => {
                    setPlaying(false);
                    setProgress(0);
                  }}
                />
              )}
              <div className="flex items-center gap-3.5">
                <button
                  type="button"
                  onClick={togglePlay}
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--fg)] text-[var(--bg)] transition-transform hover:scale-105"
                  aria-label={playing ? `Pause ${release.title}` : `Play ${release.title}`}
                >
                  {playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4 translate-x-0.5" />}
                </button>

                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="truncate font-medium text-[var(--fg)]">
                      {release.tracks[activeTrackIdx]?.title || release.title}
                    </span>
                    <span className="font-mono-tabular text-[var(--muted)]">
                      {release.audio_url ? `${Math.round(progress)}%` : playing ? 'SYNTH PREVIEW' : 'PREVIEW'}
                    </span>
                  </div>
                  <div className="mt-2 h-1 w-full overflow-hidden rounded-full bg-[var(--border)]">
                    <div
                      className="h-full bg-[var(--accent)] transition-all duration-150"
                      style={{ width: `${release.audio_url ? progress : playing ? 100 : 0}%` }}
                    />
                  </div>
                </div>

                <Volume2 className="hidden h-4 w-4 shrink-0 text-[var(--muted)] sm:block" />
              </div>
            </div>
          )}

          {/* Tracklist */}
          {!compact && release.tracks.length > 0 && (
            <div className="divide-y divide-[var(--border)] border-t border-b border-[var(--border)]">
              {release.tracks.map((tr, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => handleTrackSelect(idx)}
                  className={`flex w-full items-center justify-between gap-4 py-2.5 text-left text-xs transition-colors hover:text-[var(--accent)] ${
                    activeTrackIdx === idx ? 'font-semibold text-[var(--fg)]' : 'text-[var(--muted)]'
                  }`}
                >
                  <span className="flex items-center gap-3">
                    <span className="font-mono-tabular">{tr.number}</span>
                    <span>{tr.title}</span>
                  </span>
                  <span className="font-mono-tabular">
                    {tr.bpm ? `${tr.bpm} BPM · ` : ''}
                    {tr.duration}
                  </span>
                </button>
              ))}
            </div>
          )}

          {/* Streaming Links */}
          <div className="flex flex-wrap items-center gap-5 pt-1 text-xs font-medium">
            {soundcloudExternalUrl && (
              <a
                href={safeHref(soundcloudExternalUrl)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-[var(--fg)] underline-offset-4 hover:text-[var(--accent)] hover:underline"
              >
                SoundCloud <ExternalLink className="h-3 w-3" />
              </a>
            )}
            {release.spotify_url && (
              <a
                href={safeHref(release.spotify_url)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-[var(--fg)] underline-offset-4 hover:text-[var(--accent)] hover:underline"
              >
                Spotify <ExternalLink className="h-3 w-3" />
              </a>
            )}
            {release.youtube_url && (
              <a
                href={safeHref(release.youtube_url)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-[var(--fg)] underline-offset-4 hover:text-[var(--accent)] hover:underline"
              >
                YouTube <ExternalLink className="h-3 w-3" />
              </a>
            )}
          </div>
        </div>
      </div>
    </article>
  );
};
