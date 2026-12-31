import React, { useEffect, useRef, useState } from 'react';
import {
  deleteDoc,
  doc,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { User } from 'firebase/auth';
import {
  Download,
  Edit3,
  Mic,
  Plus,
  Square,
  Trash2,
  Volume2,
} from 'lucide-react';
import { db, handleFirestoreError } from '../lib/firebase';
import { OperationType, TipCategory, VoiceNote } from '../types';
import {
  CATEGORY_LABELS,
  CATEGORY_ORDER,
  clampText,
  formatSeconds,
  isSafeHttpsUrl,
  LIMITS,
  slugifyId,
} from '../lib/validation';

interface AdminVoicesTabProps {
  user: User;
  canEdit: boolean;
  voices: VoiceNote[];
  notify: (kind: 'ok' | 'err', text: string) => void;
}

export function AdminVoicesTab({ user, canEdit, voices, notify }: AdminVoicesTabProps) {
  const [busy, setBusy] = useState(false);

  // Voice note form state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [speaker, setSpeaker] = useState('');
  const [category, setCategory] = useState<TipCategory>('sagesse');
  const [description, setDescription] = useState('');
  const [audioUrl, setAudioUrl] = useState('');
  const [durationLabel, setDurationLabel] = useState('');
  const [isPublished, setIsPublished] = useState(true);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Built-in microphone recorder (saves file locally for free upload to Vocaroo/Drive)
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);
  const [recording, setRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [recordedBlobUrl, setRecordedBlobUrl] = useState<string | null>(null);
  const [recordedExt, setRecordedExt] = useState('webm');
  const [micError, setMicError] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }
      if (recordedBlobUrl) URL.revokeObjectURL(recordedBlobUrl);
    };
  }, [recordedBlobUrl]);

  const startRecording = async () => {
    setMicError(null);
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setMicError('L’enregistrement micro n’est pas disponible sur ce navigateur.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      const mimeType = MediaRecorder.isTypeSupported('audio/mp4')
        ? 'audio/mp4'
        : MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
        ? 'audio/webm;codecs=opus'
        : '';

      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType })
        : new MediaRecorder(stream);

      chunksRef.current = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };
      recorder.onstop = () => {
        const finalType = recorder.mimeType || 'audio/webm';
        const blob = new Blob(chunksRef.current, { type: finalType });
        if (recordedBlobUrl) URL.revokeObjectURL(recordedBlobUrl);
        const url = URL.createObjectURL(blob);
        setRecordedBlobUrl(url);
        setRecordedExt(finalType.includes('mp4') ? 'm4a' : finalType.includes('ogg') ? 'ogg' : 'webm');
        if (streamRef.current) {
          streamRef.current.getTracks().forEach((t) => t.stop());
          streamRef.current = null;
        }
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setRecordSeconds(0);
      setRecording(true);
      timerRef.current = window.setInterval(() => {
        setRecordSeconds((s) => {
          const next = s + 1;
          setDurationLabel(formatSeconds(next));
          return next;
        });
      }, 1000);
    } catch {
      setMicError('Accès au microphone refusé. Autorisez le micro dans votre navigateur.');
    }
  };

  const stopRecording = () => {
    if (timerRef.current) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
    setRecording(false);
  };

  const resetForm = () => {
    setEditingId(null);
    setTitle('');
    setSpeaker('');
    setCategory('sagesse');
    setDescription('');
    setAudioUrl('');
    setDurationLabel('');
    setIsPublished(true);
  };

  const startEdit = (v: VoiceNote) => {
    setEditingId(v.id);
    setTitle(v.title);
    setSpeaker(v.speaker);
    setCategory(v.category);
    setDescription(v.description);
    setAudioUrl(v.audioUrl);
    setDurationLabel(v.durationLabel);
    setIsPublished(v.isPublished);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEdit) return;

    const cleanTitle = clampText(title, LIMITS.voiceTitle.max);
    const cleanUrl = clampText(audioUrl, LIMITS.voiceAudioUrl.max);

    if (cleanTitle.length < LIMITS.voiceTitle.min) {
      notify('err', 'Le titre du vocal doit contenir au moins 3 caractères.');
      return;
    }
    if (!isSafeHttpsUrl(cleanUrl)) {
      notify('err', 'Le lien audio doit être une adresse sécurisée commençant par https://');
      return;
    }

    setBusy(true);
    const voiceId = editingId || slugifyId('voice');
    const docRef = doc(db, 'voices', voiceId);

    const commonPayload = {
      title: cleanTitle,
      speaker: clampText(speaker, LIMITS.voiceSpeaker.max),
      category,
      description: clampText(description, LIMITS.voiceDescription.max),
      audioUrl: cleanUrl,
      durationLabel: clampText(durationLabel, LIMITS.voiceDurationLabel.max),
      isPublished,
      updatedAt: serverTimestamp(),
    };

    try {
      if (editingId) {
        await updateDoc(docRef, commonPayload);
        notify('ok', 'Note vocale mise à jour.');
      } else {
        await setDoc(docRef, {
          ...commonPayload,
          ownerId: user.uid,
          createdAt: serverTimestamp(),
        });
        notify('ok', 'Note vocale publiée pour les membres.');
      }
      resetForm();
    } catch (error) {
      notify('err', 'Erreur lors de l’enregistrement du vocal.');
      handleFirestoreError(error, OperationType.WRITE, `voices/${voiceId}`);
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!canEdit) return;
    setBusy(true);
    try {
      await deleteDoc(doc(db, 'voices', id));
      setConfirmDeleteId(null);
      if (editingId === id) resetForm();
      notify('ok', 'Note vocale supprimée.');
    } catch (error) {
      notify('err', 'Impossible de supprimer cette note vocale.');
      handleFirestoreError(error, OperationType.DELETE, `voices/${id}`);
    } finally {
      setBusy(false);
    }
  };

  const inputClass =
    'w-full px-3.5 py-2.5 bg-white border border-[#D6CEBE] text-sm text-[#1B1917] placeholder:text-[#8C8479] focus:outline-none focus:border-[#8F0C12] transition-colors';
  const labelClass = 'block text-xs font-medium text-[#5C564E] mb-1.5';

  return (
    <div className="space-y-6">
      {/* Free Microphone Recorder Helper */}
      <div className="bg-[#F1EDE4] border border-[#E2DBD0] p-5 space-y-3">
        <div className="flex items-center justify-between gap-3">
          <div className="space-y-0.5">
            <h3 className="font-serif text-lg font-semibold text-[#1B1917]">
              Enregistrer un vocal depuis votre téléphone
            </h3>
            <p className="text-xs text-[#5C564E] leading-relaxed">
              Enregistrez ici, téléchargez l’audio, puis déposez-le gratuitement sur{' '}
              <strong>Vocaroo</strong> (vocaroo.com) ou <strong>Google Drive</strong> (partage
              public) et collez le lien ci-dessous.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-1">
          {!recording ? (
            <button
              type="button"
              onClick={() => void startRecording()}
              className="inline-flex items-center gap-2 px-4 py-2 bg-[#8F0C12] text-white text-xs font-medium hover:bg-[#6B080D] transition-colors cursor-pointer"
            >
              <Mic className="w-3.5 h-3.5" />
              <span>Enregistrer</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={stopRecording}
              className="inline-flex items-center gap-2 px-4 py-2 bg-[#991B1B] text-white text-xs font-medium hover:bg-[#7F1D1D] transition-colors cursor-pointer"
            >
              <Square className="w-3.5 h-3.5" />
              <span className="tabular-nums">Arrêter ({formatSeconds(recordSeconds)})</span>
            </button>
          )}

          {recordedBlobUrl && !recording && (
            <a
              href={recordedBlobUrl}
              download={`azizagbassa-vocal-${Date.now()}.${recordedExt}`}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 border border-[#D6CEBE] bg-white text-xs font-medium text-[#1B1917] hover:bg-[#FBF9F5] transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Télécharger le fichier audio</span>
            </a>
          )}
        </div>

        {recordedBlobUrl && !recording && (
          <audio controls src={recordedBlobUrl} className="w-full h-9 mt-2" />
        )}

        {micError && (
          <p className="text-xs text-[#991B1B] bg-[#FEF2F2] border border-[#FECACA] px-3 py-2">
            {micError}
          </p>
        )}
      </div>

      {/* Add / Edit Voice Note Form */}
      <form onSubmit={handleSave} className="bg-white border border-[#E2DBD0] p-5 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-serif text-xl font-semibold text-[#1B1917]">
            {editingId ? 'Modifier la note vocale' : 'Publier une note vocale'}
          </h3>
          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className="text-xs text-[#5C564E] underline hover:text-[#1B1917] cursor-pointer"
            >
              Annuler
            </button>
          )}
        </div>

        <div>
          <label htmlFor="v-title" className={labelClass}>
            Titre du vocal
          </label>
          <input
            id="v-title"
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            maxLength={LIMITS.voiceTitle.max}
            placeholder="Ex. : Prière du matin et bénédiction du foyer"
            className={inputClass}
          />
        </div>

        <div>
          <label htmlFor="v-url" className={labelClass}>
            Lien audio sécurisé (https:// — Vocaroo, Google Drive, Dropbox ou .mp3)
          </label>
          <input
            id="v-url"
            type="url"
            required
            value={audioUrl}
            onChange={(e) => setAudioUrl(e.target.value)}
            maxLength={LIMITS.voiceAudioUrl.max}
            placeholder="https://voca.ro/... ou https://drive.google.com/file/d/..."
            className={inputClass}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label htmlFor="v-cat" className={labelClass}>
              Catégorie
            </label>
            <select
              id="v-cat"
              value={category}
              onChange={(e) => setCategory(e.target.value as TipCategory)}
              className={inputClass}
            >
              {CATEGORY_ORDER.map((cat) => (
                <option key={cat} value={cat}>
                  {CATEGORY_LABELS[cat]}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="v-speaker" className={labelClass}>
              Intervenant
            </label>
            <input
              id="v-speaker"
              type="text"
              value={speaker}
              onChange={(e) => setSpeaker(e.target.value)}
              maxLength={LIMITS.voiceSpeaker.max}
              placeholder="AZIZAGBASSA"
              className={inputClass}
            />
          </div>
          <div>
            <label htmlFor="v-duration" className={labelClass}>
              Durée (ex. 2:35)
            </label>
            <input
              id="v-duration"
              type="text"
              value={durationLabel}
              onChange={(e) => setDurationLabel(e.target.value)}
              maxLength={LIMITS.voiceDurationLabel.max}
              placeholder="2:35"
              className={`${inputClass} tabular-nums`}
            />
          </div>
        </div>

        <div>
          <label htmlFor="v-desc" className={labelClass}>
            Courte description (facultatif)
          </label>
          <textarea
            id="v-desc"
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            maxLength={LIMITS.voiceDescription.max}
            placeholder="Résumé rapide du message vocal..."
            className={inputClass}
          />
        </div>

        <label className="inline-flex items-center gap-2 text-xs text-[#1B1917] cursor-pointer">
          <input
            type="checkbox"
            checked={isPublished}
            onChange={(e) => setIsPublished(e.target.checked)}
            className="accent-[#8F0C12]"
          />
          <span>Visible publiquement pour tous les membres</span>
        </label>

        <button
          type="submit"
          disabled={busy}
          className="inline-flex items-center justify-center gap-2 w-full py-2.5 px-5 bg-[#8F0C12] text-white text-sm font-medium hover:bg-[#6B080D] transition-colors disabled:opacity-60 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>{editingId ? 'Mettre à jour le vocal' : 'Publier ce vocal'}</span>
        </button>
      </form>

      {/* Existing Voice Notes List */}
      <div className="space-y-3">
        <h3 className="text-xs uppercase tracking-[0.14em] text-[#5C564E]">
          Vocaux enregistrés ({voices.length})
        </h3>
        {voices.length === 0 ? (
          <p className="text-sm text-[#5C564E] py-6 text-center border border-[#E2DBD0] bg-white">
            Aucune note vocale ajoutée pour le moment.
          </p>
        ) : (
          <div className="divide-y divide-[#E2DBD0] border border-[#E2DBD0] bg-white">
            {voices.map((v) => (
              <div key={v.id} className="p-4 flex items-center justify-between gap-4">
                <div className="flex items-start gap-3 min-w-0">
                  <Volume2 className="w-4 h-4 text-[#7C5826] shrink-0 mt-1" aria-hidden="true" />
                  <div className="min-w-0">
                    <p className="font-serif text-lg font-semibold text-[#1B1917] truncate">
                      {v.title}
                    </p>
                    <p className="text-xs text-[#5C564E] truncate mt-0.5">
                      {[
                        CATEGORY_LABELS[v.category],
                        v.speaker,
                        v.durationLabel,
                        v.isPublished ? 'Publié' : 'Brouillon',
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  {confirmDeleteId === v.id ? (
                    <>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleDelete(v.id)}
                        className="px-2.5 py-1 text-xs bg-[#991B1B] text-white cursor-pointer"
                      >
                        Confirmer
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="px-2.5 py-1 text-xs border border-[#D6CEBE] text-[#5C564E] cursor-pointer"
                      >
                        Non
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => startEdit(v)}
                        aria-label={`Modifier ${v.title}`}
                        className="p-2 text-[#5C564E] hover:text-[#8F0C12] hover:bg-[#F1EDE4] transition-colors cursor-pointer"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(v.id)}
                        aria-label={`Supprimer ${v.title}`}
                        className="p-2 text-[#5C564E] hover:text-[#991B1B] hover:bg-[#FEF2F2] transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
