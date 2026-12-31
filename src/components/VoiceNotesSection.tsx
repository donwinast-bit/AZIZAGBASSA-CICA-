import React, { useEffect, useRef, useState } from 'react';
import {
  Edit3,
  ExternalLink,
  Pause,
  Play,
  Search,
  Volume2,
} from 'lucide-react';
import { TipCategory, VoiceNote } from '../types';
import {
  CATEGORY_LABELS,
  formatSeconds,
  getGoogleDrivePreviewUrl,
  isSafeHttpsUrl,
  resolvePlayableAudioUrl,
} from '../lib/validation';

interface VoiceNotesSectionProps {
  voices: VoiceNote[];
  canEdit: boolean;
  onOpenAdminVoices: () => void;
}

const SPEEDS = [1, 1.25, 1.5] as const;

export function VoiceNotesSection({
  voices,
  canEdit,
  onOpenAdminVoices,
}: VoiceNotesSectionProps) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [playbackRate, setPlaybackRate] = useState<(typeof SPEEDS)[number]>(1);
  const [loadErrorId, setLoadErrorId] = useState<string | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<'all' | TipCategory>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const publishedVoices = voices.filter((v) => v.isPublished);
  const categoriesPresent = Array.from(
    new Set(publishedVoices.map((v) => v.category))
  ) as TipCategory[];

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const visibleVoices = publishedVoices.filter((v) => {
    if (selectedCategory !== 'all' && v.category !== selectedCategory) return false;
    if (!normalizedQuery) return true;
    return (
      v.title.toLowerCase().includes(normalizedQuery) ||
      v.speaker.toLowerCase().includes(normalizedQuery) ||
      v.description.toLowerCase().includes(normalizedQuery) ||
      CATEGORY_LABELS[v.category].toLowerCase().includes(normalizedQuery)
    );
  });

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    const onTimeUpdate = () => setCurrentTime(audio.currentTime);
    const onLoadedMetadata = () => setDuration(audio.duration || 0);
    const onEnded = () => {
      setIsPlaying(false);
      setCurrentTime(0);
    };
    const onError = () => {
      setIsPlaying(false);
      setLoadErrorId((prev) => prev || activeId);
    };

    audio.addEventListener('timeupdate', onTimeUpdate);
    audio.addEventListener('loadedmetadata', onLoadedMetadata);
    audio.addEventListener('ended', onEnded);
    audio.addEventListener('error', onError);

    return () => {
      audio.removeEventListener('timeupdate', onTimeUpdate);
      audio.removeEventListener('loadedmetadata', onLoadedMetadata);
      audio.removeEventListener('ended', onEnded);
      audio.removeEventListener('error', onError);
    };
  }, [activeId]);

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.playbackRate = playbackRate;
    }
  }, [playbackRate]);

  const handleTogglePlay = async (voice: VoiceNote) => {
    const drivePreview = getGoogleDrivePreviewUrl(voice.audioUrl);
    if (drivePreview) {
      if (audioRef.current) {
        audioRef.current.pause();
      }
      if (activeId === voice.id) {
        setActiveId(null);
        setIsPlaying(false);
      } else {
        setLoadErrorId(null);
        setActiveId(voice.id);
        setIsPlaying(false);
      }
      return;
    }

    const audio = audioRef.current;
    if (!audio) return;

    if (activeId === voice.id) {
      if (isPlaying) {
        audio.pause();
        setIsPlaying(false);
      } else {
        setLoadErrorId(null);
        try {
          await audio.play();
          setIsPlaying(true);
        } catch {
          setLoadErrorId(voice.id);
          setIsPlaying(false);
        }
      }
      return;
    }

    const playable = resolvePlayableAudioUrl(voice.audioUrl);
    if (!playable) {
      setLoadErrorId(voice.id);
      return;
    }

    setLoadErrorId(null);
    setActiveId(voice.id);
    setCurrentTime(0);
    setDuration(0);
    audio.src = playable;
    audio.playbackRate = playbackRate;
    audio.load();

    try {
      await audio.play();
      setIsPlaying(true);
    } catch {
      setLoadErrorId(voice.id);
      setIsPlaying(false);
    }
  };

  const handleSeek = (value: number) => {
    const audio = audioRef.current;
    if (!audio || !Number.isFinite(value)) return;
    audio.currentTime = value;
    setCurrentTime(value);
  };

  const cycleSpeed = () => {
    const idx = SPEEDS.indexOf(playbackRate);
    setPlaybackRate(SPEEDS[(idx + 1) % SPEEDS.length]);
  };

  return (
    <section id="vocaux" className="py-16 sm:py-24 border-b border-[#E2DBD0] bg-[#F6F2EA]/55">
      {/* Shared hidden HTML5 audio element */}
      <audio ref={audioRef} preload="none" />

      <div className="max-w-7xl mx-auto px-5 sm:px-8 space-y-10">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 border-b border-[#E2DBD0] pb-6">
          <div className="space-y-2 max-w-2xl">
            <p className="text-xs uppercase tracking-[0.18em] text-[#7C5826]">
              Enseignements audio
            </p>
            <h2 className="font-serif text-3xl sm:text-5xl font-semibold text-[#1B1917] leading-tight">
              Notes vocales &amp; messages
            </h2>
            <p className="text-sm sm:text-base text-[#5C564E] leading-relaxed">
              Écoutez les rappels spirituels et conseils partagés par le cercle directement depuis
              votre téléphone.
            </p>
          </div>

          <div className="flex items-center gap-3 w-full lg:w-auto">
            <div className="relative flex-1 lg:w-72">
              <Search
                className="w-4 h-4 text-[#8C8479] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Rechercher un vocal..."
                aria-label="Rechercher une note vocale"
                className="w-full pl-9 pr-3 py-2.5 rounded-lg bg-white border border-[#D6CEBE] text-sm text-[#1B1917] placeholder:text-[#8C8479] focus:outline-none focus:border-[#8F0C12] transition-colors"
              />
            </div>

            {canEdit && (
              <button
                type="button"
                onClick={onOpenAdminVoices}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-md bg-[#8F0C12] text-white text-xs sm:text-sm font-medium hover:bg-[#6B080D] shadow-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Edit3 className="w-4 h-4" />
                <span>Gérer les vocaux</span>
              </button>
            )}
          </div>
        </div>

        {/* Category filter tabs (shown when more than one category exists) */}
        {categoriesPresent.length > 1 && (
          <div
            role="tablist"
            aria-label="Filtrer les vocaux par thème"
            className="flex flex-wrap items-center gap-1.5"
          >
            <button
              type="button"
              role="tab"
              aria-selected={selectedCategory === 'all'}
              onClick={() => setSelectedCategory('all')}
              className={`px-3.5 py-2 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                selectedCategory === 'all'
                  ? 'bg-[#8F0C12] text-white shadow-sm'
                  : 'bg-[#EBE4D7] text-[#5C564E] hover:text-[#1B1917] hover:bg-[#E2DBD0]'
              }`}
            >
              Tous ({publishedVoices.length})
            </button>
            {categoriesPresent.map((cat) => (
              <button
                key={cat}
                type="button"
                role="tab"
                aria-selected={selectedCategory === cat}
                onClick={() => setSelectedCategory(cat)}
                className={`px-3.5 py-2 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  selectedCategory === cat
                    ? 'bg-[#8F0C12] text-white shadow-sm'
                    : 'bg-[#EBE4D7] text-[#5C564E] hover:text-[#1B1917] hover:bg-[#E2DBD0]'
                }`}
              >
                {CATEGORY_LABELS[cat]}
              </button>
            ))}
          </div>
        )}

        {/* Empty state */}
        {publishedVoices.length === 0 ? (
          <div className="bg-white rounded-xl border border-[#E2DBD0] shadow-[0_10px_28px_-18px_rgba(107,8,13,0.16)] p-8 sm:p-10 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
            <div className="space-y-2 max-w-xl">
              <div className="inline-flex items-center gap-2 text-xs text-[#7C5826]">
                <Volume2 className="w-4 h-4" aria-hidden="true" />
                <span>Espace audio prêt</span>
              </div>
              <p className="font-serif text-2xl text-[#1B1917]">
                Aucune note vocale publiée pour le moment
              </p>
              <p className="text-sm text-[#5C564E] leading-relaxed">
                Les vocaux ajoutés par le propriétaire ou les personnes autorisées apparaîtront ici
                avec un lecteur simple pour tous les membres.
              </p>
            </div>
            {canEdit && (
              <button
                type="button"
                onClick={onOpenAdminVoices}
                className="px-5 py-2.5 rounded-md bg-[#8F0C12] text-white text-sm font-medium hover:bg-[#6B080D] shadow-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Ajouter un vocal
              </button>
            )}
          </div>
        ) : visibleVoices.length === 0 ? (
          <div className="py-14 text-center rounded-xl border border-[#E2DBD0] bg-white shadow-[0_10px_28px_-20px_rgba(107,8,13,0.16)] px-6 space-y-3">
            <p className="font-serif text-2xl text-[#1B1917]">
              Aucun vocal ne correspond à cette recherche
            </p>
            <p className="text-sm text-[#5C564E]">
              Essayez un autre mot-clé (titre, intervenant ou thème) ou réinitialisez les filtres.
            </p>
            <button
              type="button"
              onClick={() => {
                setSelectedCategory('all');
                setSearchQuery('');
              }}
              className="px-4 py-2 rounded-md text-xs font-medium border border-[#D6CEBE] text-[#1B1917] hover:bg-[#FAF5EB] transition-colors cursor-pointer"
            >
              Réinitialiser les filtres
            </button>
          </div>
        ) : (
          <div className="rounded-xl overflow-hidden border border-[#E2DBD0] shadow-[0_12px_32px_-20px_rgba(107,8,13,0.18)] divide-y divide-[#E2DBD0] bg-white">
            {visibleVoices.map((voice, idx) => {
              const drivePreviewUrl = getGoogleDrivePreviewUrl(voice.audioUrl);
              const isActive = activeId === voice.id;
              const isThisPlaying = isActive && isPlaying;
              const hasErr = loadErrorId === voice.id;
              const safeUrl = isSafeHttpsUrl(voice.audioUrl);

              return (
                <article
                  key={voice.id}
                  className={`p-5 sm:p-7 space-y-4 transition-colors duration-200 ${
                    isActive ? 'bg-[#FAF5EB]/65' : 'hover:bg-[#FBF9F5]'
                  }`}
                >
                  <div className="flex items-start gap-4 sm:gap-6">
                    <button
                      type="button"
                      onClick={() => void handleTogglePlay(voice)}
                      aria-label={
                        drivePreviewUrl
                          ? isActive
                            ? `Fermer le lecteur ${voice.title}`
                            : `Ouvrir le lecteur audio ${voice.title}`
                          : isThisPlaying
                          ? `Mettre en pause ${voice.title}`
                          : `Écouter ${voice.title}`
                      }
                      className="w-12 h-12 rounded-full shrink-0 flex items-center justify-center bg-[#8F0C12] text-white hover:bg-[#6B080D] shadow-[0_6px_16px_-6px_rgba(143,12,18,0.55)] transition-all duration-200 hover:scale-105 cursor-pointer"
                    >
                      {drivePreviewUrl ? (
                        isActive ? (
                          <Pause className="w-5 h-5" />
                        ) : (
                          <Play className="w-5 h-5 ml-0.5" />
                        )
                      ) : isThisPlaying ? (
                        <Pause className="w-5 h-5" />
                      ) : (
                        <Play className="w-5 h-5 ml-0.5" />
                      )}
                    </button>

                    <div className="flex-1 min-w-0 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-[#5C564E]">
                        <span className="font-serif text-sm font-semibold text-[#7C5826] tabular-nums">
                          {String(idx + 1).padStart(2, '0')}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="text-[#8F0C12] font-medium">
                          {CATEGORY_LABELS[voice.category]}
                        </span>
                        {voice.speaker && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>{voice.speaker}</span>
                          </>
                        )}
                        {voice.durationLabel && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="tabular-nums">{voice.durationLabel}</span>
                          </>
                        )}
                      </div>
                      <h3 className="font-serif text-2xl font-semibold text-[#1B1917] leading-snug">
                        {voice.title}
                      </h3>
                      {voice.description && (
                        <p className="text-sm text-[#5C564E] leading-relaxed max-w-2xl">
                          {voice.description}
                        </p>
                      )}
                      {safeUrl && (
                        <div className="pt-1 sm:hidden">
                          <a
                            href={voice.audioUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#8F0C12] underline underline-offset-4 whitespace-nowrap"
                          >
                            <span>{drivePreviewUrl ? 'Ouvrir dans Drive' : 'Ouvrir l’audio'}</span>
                            <ExternalLink className="w-3.5 h-3.5" />
                          </a>
                        </div>
                      )}
                    </div>

                    {safeUrl && (
                      <a
                        href={voice.audioUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={`Ouvrir l’audio ${voice.title}`}
                        className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium text-[#5C564E] border border-[#E2DBD0] hover:bg-[#FAF0F0] hover:text-[#8F0C12] hover:border-[#E5BFC1] transition-colors whitespace-nowrap shrink-0"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        <span>{drivePreviewUrl ? 'Ouvrir dans Drive' : 'Ouvrir'}</span>
                      </a>
                    )}
                  </div>

                  {/* Active Player Bar (Google Drive embedded preview OR direct HTML5 audio) */}
                  {isActive && drivePreviewUrl && (
                    <div className="sm:pl-[4.5rem] space-y-2.5">
                      <div className="rounded-lg overflow-hidden border border-[#E2DBD0] bg-[#FBF9F5]">
                        <iframe
                          src={drivePreviewUrl}
                          title={`Lecteur audio : ${voice.title}`}
                          allow="autoplay"
                          loading="lazy"
                          className="w-full h-24 sm:h-28 border-0 block"
                        />
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#5C564E]">
                        <span>Appuyez sur lecture dans le lecteur Google Drive ci-dessus.</span>
                        {safeUrl && (
                          <a
                            href={voice.audioUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 font-medium text-[#8F0C12] underline underline-offset-4 whitespace-nowrap"
                          >
                            <span>Ouvrir dans Drive</span>
                            <ExternalLink className="w-3.5 h-3.5" />
                          </a>
                        )}
                      </div>
                    </div>
                  )}

                  {isActive && !drivePreviewUrl && !hasErr && (
                    <div className="sm:pl-[4.5rem] flex items-center gap-3">
                      <span className="text-xs text-[#5C564E] tabular-nums w-10 shrink-0">
                        {formatSeconds(currentTime)}
                      </span>
                      <input
                        type="range"
                        min={0}
                        max={duration > 0 ? duration : 100}
                        step={0.5}
                        value={duration > 0 ? Math.min(currentTime, duration) : 0}
                        onChange={(e) => handleSeek(Number(e.target.value))}
                        aria-label="Position de lecture"
                        className="flex-1 accent-[#8F0C12] h-1.5 bg-[#E2DBD0] cursor-pointer"
                      />
                      <span className="text-xs text-[#5C564E] tabular-nums w-10 text-right shrink-0">
                        {duration > 0 ? formatSeconds(duration) : voice.durationLabel || '--:--'}
                      </span>
                      <button
                        type="button"
                        onClick={cycleSpeed}
                        aria-label="Changer la vitesse de lecture"
                        className="px-2 py-1 text-xs font-medium border border-[#E2DBD0] text-[#1B1917] hover:bg-[#F1EDE4] tabular-nums shrink-0 cursor-pointer"
                      >
                        {playbackRate}x
                      </button>
                    </div>
                  )}

                  {/* Fallback when external host blocks inline streaming */}
                  {hasErr && (
                    <div className="sm:pl-[4.5rem] flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 bg-[#FBF9F5] border border-[#E2DBD0] text-xs text-[#5C564E]">
                      <span>
                        La lecture intégrée est bloquée par l’hébergeur audio. Vous pouvez écouter
                        ce vocal directement en ouvrant son lien.
                      </span>
                      {safeUrl && (
                        <a
                          href={voice.audioUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 font-medium text-[#8F0C12] underline underline-offset-4 whitespace-nowrap"
                        >
                          <span>Écouter via le lien</span>
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      )}
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
