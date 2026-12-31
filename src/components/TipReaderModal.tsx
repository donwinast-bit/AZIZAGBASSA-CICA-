import React, { useEffect, useState } from 'react';
import { Check, Copy, X } from 'lucide-react';
import { SpiritualTip } from '../types';
import { TIP_IMAGES } from '../lib/images';
import { CATEGORY_LABELS } from '../lib/validation';
import { EditorialImage } from './EditorialImage';

interface TipReaderModalProps {
  tip: SpiritualTip | null;
  onClose: () => void;
}

export function TipReaderModal({ tip, onClose }: TipReaderModalProps) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!tip) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handleKey);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', handleKey);
      document.body.style.overflow = '';
    };
  }, [tip, onClose]);

  if (!tip) return null;

  const imgSrc = tip.imageKey !== 'none' ? TIP_IMAGES[tip.imageKey] : undefined;
  const paragraphs = tip.content
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);

  const handleCopy = async () => {
    const text = [
      `AZIZAGBASSA — ${tip.title}`,
      `${CATEGORY_LABELS[tip.category]}${tip.tradition ? ` · ${tip.tradition}` : ''}`,
      '',
      tip.content,
      tip.elements.length ? `\nÉléments conseillés :\n${tip.elements.map((e) => `- ${e}`).join('\n')}` : '',
      tip.steps.length ? `\nÉtapes :\n${tip.steps.map((s, i) => `${i + 1}. ${s}`).join('\n')}` : '',
      tip.closingQuote ? `\n« ${tip.closingQuote} »` : '',
    ]
      .filter(Boolean)
      .join('\n');

    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1B1917]/55 backdrop-blur-[2px] p-0 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="tip-modal-title"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-3xl max-h-screen sm:max-h-[90vh] overflow-y-auto bg-[#FBF9F5] sm:rounded-2xl border border-[#D6C296]/70 shadow-[0_24px_64px_-20px_rgba(27,25,23,0.45)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sticky top-0 z-10 flex items-center justify-between gap-4 px-6 sm:px-8 py-4 bg-[#FBF9F5]/95 backdrop-blur-sm border-b border-[#E2DBD0]">
          <div className="flex items-center gap-2 text-xs text-[#5C564E] min-w-0">
            <span className="text-[#8F0C12] font-medium whitespace-nowrap">
              {CATEGORY_LABELS[tip.category]}
            </span>
            <span aria-hidden="true">·</span>
            <span className="truncate">{tip.readMinutes} min de lecture</span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium text-[#1B1917] border border-[#E2DBD0] bg-white hover:bg-[#FAF5EB] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-[#8F0C12]" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? 'Copiée' : 'Copier'}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Fermer la lecture"
              className="p-2 rounded-md text-[#5C564E] hover:text-[#1B1917] hover:bg-[#FAF0F0] transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <article className="px-6 sm:px-10 py-8 sm:py-10 space-y-8">
          <header className="space-y-3 border-b border-[#E2DBD0] pb-6">
            {tip.tradition && (
              <p className="text-xs uppercase tracking-[0.16em] text-[#7C5826]">
                {tip.tradition}
              </p>
            )}
            <h2
              id="tip-modal-title"
              className="font-serif text-3xl sm:text-4xl font-semibold leading-tight text-[#1B1917]"
            >
              {tip.title}
            </h2>
            <p className="text-base text-[#5C564E] leading-relaxed max-w-2xl">
              {tip.excerpt}
            </p>
          </header>

          {imgSrc && (
            <figure>
              <div className="aspect-[16/9] w-full rounded-xl overflow-hidden border border-[#E2DBD0]">
                <EditorialImage
                  src={imgSrc}
                  alt={tip.title}
                  className="w-full h-full"
                  fallbackTitle={tip.title}
                />
              </div>
              <figcaption className="mt-2 font-serif italic text-xs text-[#5C564E]">
                Archive AZIZAGBASSA — {CATEGORY_LABELS[tip.category]}
              </figcaption>
            </figure>
          )}

          <div className="space-y-5 max-w-2xl text-[15px] sm:text-base leading-[1.8] text-[#1B1917]">
            {paragraphs.map((paragraph, idx) => (
              <p key={idx} className={idx === 0 ? 'drop-cap' : ''}>
                {paragraph}
              </p>
            ))}
          </div>

          {(tip.elements.length > 0 || tip.steps.length > 0) && (
            <div className="grid grid-cols-1 md:grid-cols-12 gap-8 pt-6 border-t border-[#E2DBD0]">
              {tip.elements.length > 0 && (
                <div className="md:col-span-5 space-y-3">
                  <h3 className="font-serif text-xl font-semibold text-[#1B1917]">
                    Éléments recommandés
                  </h3>
                  <ul className="space-y-2 text-sm leading-relaxed text-[#5C564E]">
                    {tip.elements.map((item, idx) => (
                      <li key={idx} className="pb-2 border-b border-[#E2DBD0]/70 last:border-b-0">
                        {item}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {tip.steps.length > 0 && (
                <div className={tip.elements.length > 0 ? 'md:col-span-7 space-y-3' : 'md:col-span-12 space-y-3'}>
                  <h3 className="font-serif text-xl font-semibold text-[#1B1917]">
                    Déroulement conseillé
                  </h3>
                  <ol className="space-y-3 text-sm leading-relaxed text-[#1B1917]">
                    {tip.steps.map((step, idx) => (
                      <li key={idx} className="flex items-start gap-3">
                        <span className="font-serif text-base font-semibold text-[#7C5826] tabular-nums shrink-0 mt-0.5">
                          {String(idx + 1).padStart(2, '0')}.
                        </span>
                        <span>{step}</span>
                      </li>
                    ))}
                  </ol>
                </div>
              )}
            </div>
          )}

          {tip.closingQuote && (
            <blockquote className="py-6 text-center space-y-5">
              <div className="ornament-rule w-28 mx-auto" aria-hidden="true" />
              <p className="font-serif italic text-xl sm:text-2xl text-[#6B080D] leading-snug max-w-xl mx-auto">
                « {tip.closingQuote} »
              </p>
              <div className="ornament-rule w-28 mx-auto" aria-hidden="true" />
            </blockquote>
          )}
        </article>
      </div>
    </div>
  );
}
