import React, { useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import { collection, doc, limit, onSnapshot, query, where } from 'firebase/firestore';
import {
  ArrowRight,
  BookOpen,
  Check,
  Copy,
  Edit3,
  ExternalLink,
  MessageCircle,
  Phone,
  Search,
  Lock,
  Volume2,
} from 'lucide-react';
import { auth, db, handleFirestoreError } from './lib/firebase';
import {
  AccessRole,
  GroupContact,
  GroupSettings,
  OperationType,
  SpiritualTip,
  TipCategory,
  VoiceNote,
} from './types';
import { DEFAULT_GROUP_SETTINGS, REFERENCE_TIPS } from './lib/defaultTips';
import { APP_LOGO, HERO_IMAGE, TIP_IMAGES } from './lib/images';
import {
  CATEGORY_LABELS,
  CATEGORY_ORDER,
  emailToKey,
  formatShortDate,
  isSafeHttpsUrl,
  OWNER_EMAIL,
  toTelHref,
  toWhatsappHref,
} from './lib/validation';
import { EditorialImage } from './components/EditorialImage';
import { TipReaderModal } from './components/TipReaderModal';
import { AdminDrawer } from './components/AdminDrawer';
import { PWAInstallButton } from './components/PWAInstallButton';
import { OfflineBanner } from './components/OfflineBanner';
import { VoiceNotesSection } from './components/VoiceNotesSection';

type AdminTab = 'link' | 'contacts' | 'tips' | 'voices' | 'team';

export default function App() {
  // Auth & RBAC state
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [role, setRole] = useState<AccessRole>('visitor');

  // Firestore synced state
  const [settings, setSettings] = useState<GroupSettings>(DEFAULT_GROUP_SETTINGS);
  const [settingsExists, setSettingsExists] = useState(false);
  const [contacts, setContacts] = useState<GroupContact[]>([]);
  const [dbTips, setDbTips] = useState<SpiritualTip[]>([]);
  const [voices, setVoices] = useState<VoiceNote[]>([]);

  // UI state
  const [activeCategory, setActiveCategory] = useState<'all' | TipCategory>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedTip, setSelectedTip] = useState<SpiritualTip | null>(null);
  const [adminOpen, setAdminOpen] = useState(false);
  const [adminTab, setAdminTab] = useState<AdminTab>('link');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const canEdit = role === 'owner' || role === 'editor';

  // 1. Subscribe to Auth state & verify exact RBAC role against owner email or /authorizedEditors/{emailKey}
  useEffect(() => {
    let editorUnsub: (() => void) | null = null;

    const authUnsub = onAuthStateChanged(auth, (currentUser) => {
      if (editorUnsub) {
        editorUnsub();
        editorUnsub = null;
      }

      setUser(currentUser);

      if (!currentUser) {
        setRole('visitor');
        setAuthReady(true);
        return;
      }

      const email = currentUser.email?.trim().toLowerCase() ?? '';
      if (currentUser.emailVerified && email === OWNER_EMAIL.toLowerCase()) {
        setRole('owner');
        setAuthReady(true);
        return;
      }

      if (!currentUser.emailVerified || !email) {
        setRole('member');
        setAuthReady(true);
        return;
      }

      const key = emailToKey(email);
      const editorRef = doc(db, 'authorizedEditors', key);
      editorUnsub = onSnapshot(
        editorRef,
        (snap) => {
          if (snap.exists()) {
            const data = snap.data() as { active?: boolean; email?: string };
            if (data.active === true && data.email === email) {
              setRole('editor');
            } else {
              setRole('member');
            }
          } else {
            setRole('member');
          }
          setAuthReady(true);
        },
        (error) => {
          // Non-editors cannot read other docs; fail closed to read-only member
          console.warn('Vérification des droits éditeur:', error);
          setRole('member');
          setAuthReady(true);
        }
      );
    });

    return () => {
      authUnsub();
      if (editorUnsub) editorUnsub();
    };
  }, []);

  // 2. Subscribe to public group settings (/settings/group)
  useEffect(() => {
    const path = 'settings/group';
    const unsubscribe = onSnapshot(
      doc(db, 'settings', 'group'),
      (snap) => {
        if (snap.exists()) {
          const data = snap.data() as GroupSettings;
          setSettings({
            ...DEFAULT_GROUP_SETTINGS,
            ...data,
          });
          setSettingsExists(true);
        } else {
          setSettings(DEFAULT_GROUP_SETTINGS);
          setSettingsExists(false);
        }
      },
      (error) => {
        handleFirestoreError(error, OperationType.GET, path);
      }
    );
    return unsubscribe;
  }, []);

  // 3. Subscribe to contacts (public sees published only; editors see all to manage)
  useEffect(() => {
    if (!authReady) return;
    const path = 'contacts';
    const contactsQuery = canEdit
      ? query(collection(db, path), limit(100))
      : query(collection(db, path), where('isPublished', '==', true), limit(100));

    const unsubscribe = onSnapshot(
      contactsQuery,
      (snap) => {
        const list = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<GroupContact, 'id'>),
        }));
        list.sort((a, b) => {
          if (a.isPrimary !== b.isPrimary) return a.isPrimary ? -1 : 1;
          return a.sortOrder - b.sortOrder;
        });
        setContacts(list);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, path);
      }
    );
    return unsubscribe;
  }, [authReady, canEdit]);

  // 4. Subscribe to spiritual tips (public sees published only; editors see all)
  useEffect(() => {
    if (!authReady) return;
    const path = 'tips';
    const tipsQuery = canEdit
      ? query(collection(db, path), limit(250))
      : query(collection(db, path), where('isPublished', '==', true), limit(250));

    const unsubscribe = onSnapshot(
      tipsQuery,
      (snap) => {
        const list = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<SpiritualTip, 'id'>),
        }));
        list.sort((a, b) => {
          if (a.featured !== b.featured) return a.featured ? -1 : 1;
          const timeA = a.updatedAt?.toMillis?.() ?? 0;
          const timeB = b.updatedAt?.toMillis?.() ?? 0;
          return timeB - timeA;
        });
        setDbTips(list);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, path);
      }
    );
    return unsubscribe;
  }, [authReady, canEdit]);

  // 5. Subscribe to voice notes (public sees published only; editors see all)
  useEffect(() => {
    if (!authReady) return;
    const path = 'voices';
    const voicesQuery = canEdit
      ? query(collection(db, path), limit(250))
      : query(collection(db, path), where('isPublished', '==', true), limit(250));

    const unsubscribe = onSnapshot(
      voicesQuery,
      (snap) => {
        const list = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<VoiceNote, 'id'>),
        }));
        list.sort((a, b) => {
          const timeA = a.createdAt?.toMillis?.() ?? 0;
          const timeB = b.createdAt?.toMillis?.() ?? 0;
          return timeB - timeA;
        });
        setVoices(list);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, path);
      }
    );
    return unsubscribe;
  }, [authReady, canEdit]);

  const publishedContacts = useMemo(
    () => contacts.filter((c) => c.isPublished),
    [contacts]
  );

  const publishedVoicesCount = useMemo(
    () => voices.filter((v) => v.isPublished).length,
    [voices]
  );

  // Use published Firestore tips if any exist; otherwise display curated reference archive
  const visibleTips = useMemo(() => {
    const publishedDb = dbTips.filter((t) => t.isPublished);
    return publishedDb.length > 0 ? publishedDb : REFERENCE_TIPS;
  }, [dbTips]);

  const isUsingReferenceArchive = useMemo(
    () => dbTips.filter((t) => t.isPublished).length === 0,
    [dbTips]
  );

  const filteredTips = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return visibleTips.filter((tip) => {
      if (activeCategory !== 'all' && tip.category !== activeCategory) return false;
      if (!q) return true;
      return (
        tip.title.toLowerCase().includes(q) ||
        tip.excerpt.toLowerCase().includes(q) ||
        tip.tradition.toLowerCase().includes(q) ||
        CATEGORY_LABELS[tip.category].toLowerCase().includes(q)
      );
    });
  }, [visibleTips, activeCategory, searchQuery]);

  const isUnfiltered = activeCategory === 'all' && searchQuery.trim() === '';
  const leadTip = isUnfiltered ? filteredTips[0] : undefined;
  const secondaryTips = isUnfiltered ? filteredTips.slice(1, 3) : [];
  const archiveTips = isUnfiltered ? filteredTips.slice(3) : filteredTips;

  const hasValidGroupLink = isSafeHttpsUrl(settings.groupLink);
  const primaryContact = publishedContacts[0];
  const secondaryContact = publishedContacts[1];
  const lastUpdatedLabel = formatShortDate(settings.updatedAt?.toDate?.() ?? null);

  const handleCopy = async (text: string, key: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => {
        setCopiedKey((prev) => (prev === key ? null : prev));
      }, 2000);
    } catch {
      setCopiedKey(null);
    }
  };

  const openAdmin = (targetTab: AdminTab = 'link') => {
    setAdminTab(targetTab);
    setAdminOpen(true);
  };

  return (
    <div id="accueil" className="min-h-screen bg-[#FBF9F5] text-[#1B1917] flex flex-col">
      {/* Top Bar — Strict 3-Zone Contract */}
      <header className="sticky top-0 z-30 bg-[#FBF9F5]/95 backdrop-blur-md border-b border-[#E2DBD0]">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single brand link with emblem + wordmark */}
          <a
            href="#accueil"
            className="inline-flex items-center gap-2.5 font-serif text-xl sm:text-2xl font-semibold tracking-[0.06em] text-[#1B1917] hover:text-[#8F0C12] transition-colors whitespace-nowrap shrink-0"
          >
            <img
              src={APP_LOGO}
              alt="Logo AZIZAGBASSA"
              className="w-9 h-9 rounded-lg object-cover ring-1 ring-[#C99A3B]/60 shadow-sm shrink-0"
            />
            <span>{settings.groupName || 'AZIZAGBASSA'}</span>
          </a>

          {/* Zone 2: 4 concise single-line nav links */}
          <nav
            aria-label="Navigation principale"
            className="hidden md:flex items-center gap-7 text-sm text-[#5C564E]"
          >
            <a
              href="#astuces"
              className="hover:text-[#8F0C12] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Astuces
            </a>
            <a
              href="#vocaux"
              className="hover:text-[#8F0C12] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Vocaux
            </a>
            <a
              href="#contacts"
              className="hover:text-[#8F0C12] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Contacts
            </a>
            <button
              type="button"
              onClick={() => openAdmin('link')}
              className="hover:text-[#8F0C12] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {canEdit ? 'Gérer' : 'Administration'}
            </button>
          </nav>

          {/* Zone 3: 1 primary action */}
          <div className="flex items-center shrink-0">
            {hasValidGroupLink ? (
              <a
                href={settings.groupLink}
                target="_blank"
                rel="noopener noreferrer"
                className="px-4 py-2 rounded-md bg-[#8F0C12] text-white text-xs sm:text-sm font-medium hover:bg-[#6B080D] shadow-sm transition-colors whitespace-nowrap shrink-0"
              >
                Rejoindre
              </a>
            ) : (
              <a
                href="#groupe"
                className="px-4 py-2 rounded-md bg-[#8F0C12] text-white text-xs sm:text-sm font-medium hover:bg-[#6B080D] shadow-sm transition-colors whitespace-nowrap shrink-0"
              >
                Rejoindre
              </a>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* Institutional Hero Split */}
        <section className="bg-gradient-to-b from-[#F8F1E7] via-[#FBF8F3] to-[#FBF9F5] border-b border-[#E2DBD0]">
          <div className="max-w-7xl mx-auto px-5 sm:px-8 py-12 sm:py-16 lg:py-20">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-stretch">
              <div className="lg:col-span-6 flex flex-col justify-center space-y-6">
                <div className="flex items-center gap-4">
                  <img
                    src={APP_LOGO}
                    alt="Emblème AZIZAGBASSA"
                    className="w-16 h-16 sm:w-20 sm:h-20 rounded-xl object-cover ring-1 ring-[#C99A3B]/70 shadow-[0_12px_28px_-10px_rgba(143,12,18,0.42)] shrink-0"
                  />
                  <div className="space-y-1">
                    <p className="text-xs uppercase tracking-[0.2em] text-[#8F0C12] font-medium">
                      Cercle de sagesse
                    </p>
                    <p className="font-serif italic text-sm text-[#7C5826]">
                      Tradition, écoute &amp; transmission
                    </p>
                  </div>
                </div>
                <h1 className="font-serif text-5xl sm:text-6xl lg:text-[4.25rem] font-semibold tracking-[0.01em] leading-[1.04] text-[#1B1917]">
                  {settings.groupName || 'AZIZAGBASSA'}
                </h1>
                <div className="w-16 h-0.5 bg-[#C99A3B]" aria-hidden="true" />
                <p className="font-serif italic text-xl sm:text-2xl text-[#8F0C12] leading-snug max-w-xl">
                  {settings.tagline}
                </p>
                <p className="text-[15px] sm:text-base leading-[1.78] text-[#5C564E] max-w-xl">
                  {settings.description}
                </p>
                <div className="flex flex-wrap items-center gap-4 sm:gap-5 pt-2">
                  {hasValidGroupLink ? (
                    <a
                      href={settings.groupLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 px-6 py-3 rounded-md bg-[#8F0C12] text-white text-sm font-medium hover:bg-[#6B080D] shadow-[0_8px_20px_-8px_rgba(143,12,18,0.55)] transition-all duration-200 whitespace-nowrap shrink-0"
                    >
                      <span>{settings.groupLinkLabel || 'Rejoindre le groupe'}</span>
                      <ExternalLink className="w-4 h-4" aria-hidden="true" />
                    </a>
                  ) : (
                    <a
                      href="#contacts"
                      className="inline-flex items-center gap-2 px-6 py-3 rounded-md bg-[#8F0C12] text-white text-sm font-medium hover:bg-[#6B080D] shadow-[0_8px_20px_-8px_rgba(143,12,18,0.55)] transition-all duration-200 whitespace-nowrap shrink-0"
                    >
                      <span>Voir les contacts du groupe</span>
                      <ArrowRight className="w-4 h-4" aria-hidden="true" />
                    </a>
                  )}
                  <a
                    href="#astuces"
                    className="inline-flex items-center gap-1.5 text-sm font-medium text-[#1B1917] underline underline-offset-4 decoration-[#C99A3B] hover:text-[#8F0C12] hover:decoration-[#8F0C12] transition-colors whitespace-nowrap shrink-0"
                  >
                    <span>Explorer les astuces</span>
                  </a>
                  <PWAInstallButton variant="subtle" />
                </div>
              </div>

              <div className="lg:col-span-6 flex flex-col">
                <div className="flex-1 min-h-[280px] lg:min-h-[430px] rounded-2xl border border-[#D6C296]/70 shadow-[0_20px_48px_-24px_rgba(107,8,13,0.28)] overflow-hidden bg-[#F1EDE4]">
                  <EditorialImage
                    src={HERO_IMAGE}
                    alt="Table sacrée d’AZIZAGBASSA drapée de lin rouge profond avec encensoir en laiton, épis dorés et résine d’ambre"
                    className="w-full h-full lg:h-full"
                    fallbackTitle="AZIZAGBASSA"
                  />
                </div>
                <p className="mt-3 font-serif italic text-xs text-[#5C564E] text-center lg:text-right">
                  Fig. 1 — Encensoir en laiton, lin rouge et résine d’ambre à la lumière du matin.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Operational Utility Ribbon — Full Width directly beneath Hero */}
        <section
          aria-label="Accès rapide aux contacts et au lien du groupe"
          className="bg-white border-b border-[#E2DBD0] shadow-[0_8px_24px_-20px_rgba(107,8,13,0.18)]"
        >
          <div className="max-w-7xl mx-auto px-5 sm:px-8">
            <div className="grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-[#E2DBD0]">
              {/* Primary Phone */}
              <div className="py-5 md:pr-8 flex items-center justify-between gap-4">
                <div className="flex items-center gap-3.5 min-w-0">
                  <span
                    className="w-10 h-10 rounded-full bg-[#FAF0F0] text-[#8F0C12] flex items-center justify-center shrink-0"
                    aria-hidden="true"
                  >
                    <Phone className="w-4 h-4" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs text-[#7C5826] mb-0.5">
                      {primaryContact ? primaryContact.label : 'Numéro principal'}
                    </p>
                    {primaryContact ? (
                      <a
                        href={toTelHref(primaryContact.phoneNumber)}
                        className="font-medium text-base text-[#1B1917] hover:text-[#8F0C12] tabular-nums whitespace-nowrap block truncate transition-colors"
                      >
                        {primaryContact.phoneNumber}
                      </a>
                    ) : (
                      <p className="text-sm text-[#5C564E]">
                        À renseigner par l’administration
                      </p>
                    )}
                  </div>
                </div>
                {primaryContact && (
                  <button
                    type="button"
                    onClick={() => handleCopy(primaryContact.phoneNumber, 'util-c1')}
                    aria-label="Copier le numéro principal"
                    className="p-2 rounded-md text-[#5C564E] hover:text-[#8F0C12] hover:bg-[#FAF0F0] transition-colors shrink-0 cursor-pointer"
                  >
                    {copiedKey === 'util-c1' ? (
                      <Check className="w-4 h-4 text-[#8F0C12]" />
                    ) : (
                      <Copy className="w-4 h-4" />
                    )}
                  </button>
                )}
              </div>

              {/* Secondary Phone */}
              <div className="py-5 md:px-8 flex items-center justify-between gap-4">
                <div className="flex items-center gap-3.5 min-w-0">
                  <span
                    className="w-10 h-10 rounded-full bg-[#FAF0F0] text-[#8F0C12] flex items-center justify-center shrink-0"
                    aria-hidden="true"
                  >
                    <MessageCircle className="w-4 h-4" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs text-[#7C5826] mb-0.5">
                      {secondaryContact ? secondaryContact.label : 'Contact secondaire'}
                    </p>
                    {secondaryContact ? (
                      <a
                        href={
                          secondaryContact.isWhatsapp
                            ? toWhatsappHref(secondaryContact.phoneNumber)
                            : toTelHref(secondaryContact.phoneNumber)
                        }
                        target={secondaryContact.isWhatsapp ? '_blank' : undefined}
                        rel={secondaryContact.isWhatsapp ? 'noopener noreferrer' : undefined}
                        className="font-medium text-base text-[#1B1917] hover:text-[#8F0C12] tabular-nums whitespace-nowrap block truncate transition-colors"
                      >
                        {secondaryContact.phoneNumber}
                      </a>
                    ) : (
                      <p className="text-sm text-[#5C564E]">
                        Disponible dès l’ajout dans le groupe
                      </p>
                    )}
                  </div>
                </div>
                {secondaryContact && (
                  <button
                    type="button"
                    onClick={() => handleCopy(secondaryContact.phoneNumber, 'util-c2')}
                    aria-label="Copier le numéro secondaire"
                    className="p-2 rounded-md text-[#5C564E] hover:text-[#8F0C12] hover:bg-[#FAF0F0] transition-colors shrink-0 cursor-pointer"
                  >
                    {copiedKey === 'util-c2' ? (
                      <Check className="w-4 h-4 text-[#8F0C12]" />
                    ) : (
                      <Copy className="w-4 h-4" />
                    )}
                  </button>
                )}
              </div>

              {/* Group Link */}
              <div className="py-5 md:pl-8 flex items-center justify-between gap-4">
                <div className="flex items-center gap-3.5 min-w-0">
                  <span
                    className="w-10 h-10 rounded-full bg-[#FAF5EB] text-[#7C5826] flex items-center justify-center shrink-0"
                    aria-hidden="true"
                  >
                    <ExternalLink className="w-4 h-4" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs text-[#7C5826] mb-0.5">
                      {settings.platformName || 'Lien du groupe'}
                    </p>
                    {hasValidGroupLink ? (
                      <a
                        href={settings.groupLink}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 font-medium text-sm text-[#8F0C12] hover:underline underline-offset-4 truncate max-w-full"
                      >
                        <span className="truncate">
                          {settings.groupLinkLabel || 'Ouvrir le lien du groupe'}
                        </span>
                      </a>
                    ) : (
                      <p className="text-sm text-[#5C564E]">Lien en attente de publication</p>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  {hasValidGroupLink && (
                    <button
                      type="button"
                      onClick={() => handleCopy(settings.groupLink, 'util-link')}
                      aria-label="Copier le lien du groupe"
                      className="p-2 rounded-md text-[#5C564E] hover:text-[#8F0C12] hover:bg-[#FAF0F0] transition-colors cursor-pointer"
                    >
                      {copiedKey === 'util-link' ? (
                        <Check className="w-4 h-4 text-[#8F0C12]" />
                      ) : (
                        <Copy className="w-4 h-4" />
                      )}
                    </button>
                  )}
                  {canEdit && (
                    <button
                      type="button"
                      onClick={() => openAdmin('link')}
                      aria-label="Modifier le lien du groupe"
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-medium text-[#8F0C12] border border-[#D6C296] hover:bg-[#FAF5EB] transition-colors whitespace-nowrap cursor-pointer"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      <span>Modifier</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Three Framed Quick-Access Cards — White / Black / Red */}
        <section
          aria-label="Accès rapide aux rubriques principales"
          className="border-b border-[#E2DBD0] bg-[#FAF5EE]/65 py-7 sm:py-9"
        >
          <div className="max-w-7xl mx-auto px-5 sm:px-8 space-y-4">
            <div className="grid grid-cols-3 gap-2.5 sm:gap-5">
              {/* White Frame: Astuces */}
              <a
                href="#astuces"
                className="group rounded-xl bg-white text-[#1B1917] border-2 border-[#1B1917] px-3 py-4 sm:p-6 shadow-[0_10px_24px_-16px_rgba(27,25,23,0.22)] hover:-translate-y-0.5 transition-all duration-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2 sm:gap-4"
              >
                <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-3.5 min-w-0">
                  <span
                    className="w-8 h-8 sm:w-11 sm:h-11 rounded-lg bg-[#F1EDE4] text-[#1B1917] flex items-center justify-center shrink-0"
                    aria-hidden="true"
                  >
                    <BookOpen className="w-4 h-4 sm:w-5 sm:h-5" />
                  </span>
                  <div className="min-w-0">
                    <p className="font-serif text-lg sm:text-2xl font-semibold leading-tight truncate">
                      Astuces
                    </p>
                    <p className="hidden sm:block text-xs text-[#5C564E] tabular-nums mt-0.5">
                      {visibleTips.length} enseignements
                    </p>
                  </div>
                </div>
                <ArrowRight
                  className="hidden sm:block w-5 h-5 text-[#1B1917] transition-transform group-hover:translate-x-1 shrink-0"
                  aria-hidden="true"
                />
              </a>

              {/* Black Frame: Vocaux */}
              <a
                href="#vocaux"
                className="group rounded-xl bg-[#1B1917] text-white border-2 border-[#1B1917] px-3 py-4 sm:p-6 shadow-[0_10px_24px_-16px_rgba(27,25,23,0.45)] hover:-translate-y-0.5 hover:bg-[#0D0C0B] transition-all duration-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2 sm:gap-4"
              >
                <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-3.5 min-w-0">
                  <span
                    className="w-8 h-8 sm:w-11 sm:h-11 rounded-lg bg-white/12 text-[#E8D5A8] flex items-center justify-center shrink-0"
                    aria-hidden="true"
                  >
                    <Volume2 className="w-4 h-4 sm:w-5 sm:h-5" />
                  </span>
                  <div className="min-w-0">
                    <p className="font-serif text-lg sm:text-2xl font-semibold leading-tight truncate">
                      Vocaux
                    </p>
                    <p className="hidden sm:block text-xs text-white/75 tabular-nums mt-0.5">
                      {publishedVoicesCount} {publishedVoicesCount > 1 ? 'audios' : 'audio'}
                    </p>
                  </div>
                </div>
                <ArrowRight
                  className="hidden sm:block w-5 h-5 text-[#E8D5A8] transition-transform group-hover:translate-x-1 shrink-0"
                  aria-hidden="true"
                />
              </a>

              {/* Red Frame: Contacts */}
              <a
                href="#contacts"
                className="group rounded-xl bg-[#8F0C12] text-white border-2 border-[#8F0C12] px-3 py-4 sm:p-6 shadow-[0_10px_24px_-16px_rgba(143,12,18,0.55)] hover:-translate-y-0.5 hover:bg-[#6B080D] hover:border-[#6B080D] transition-all duration-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2 sm:gap-4"
              >
                <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-3.5 min-w-0">
                  <span
                    className="w-8 h-8 sm:w-11 sm:h-11 rounded-lg bg-white/15 text-white flex items-center justify-center shrink-0"
                    aria-hidden="true"
                  >
                    <Phone className="w-4 h-4 sm:w-5 sm:h-5" />
                  </span>
                  <div className="min-w-0">
                    <p className="font-serif text-lg sm:text-2xl font-semibold leading-tight truncate">
                      Contacts
                    </p>
                    <p className="hidden sm:block text-xs text-white/80 tabular-nums mt-0.5">
                      {publishedContacts.length} {publishedContacts.length > 1 ? 'numéros' : 'numéro'}
                    </p>
                  </div>
                </div>
                <ArrowRight
                  className="hidden sm:block w-5 h-5 text-white transition-transform group-hover:translate-x-1 shrink-0"
                  aria-hidden="true"
                />
              </a>
            </div>

            <div className="md:hidden flex justify-end">
              <button
                type="button"
                onClick={() => openAdmin('link')}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#8F0C12] underline underline-offset-4 cursor-pointer"
              >
                <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{canEdit ? 'Gérer l’espace' : 'Accès administration'}</span>
              </button>
            </div>
          </div>
        </section>

        {/* Section: Astuces Spirituelles de Tous les Temps */}
        <section id="astuces" className="py-16 sm:py-24 border-b border-[#E2DBD0]">
          <div className="max-w-7xl mx-auto px-5 sm:px-8 space-y-12">
            {/* Section Header + Search */}
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 border-b border-[#E2DBD0] pb-8">
              <div className="space-y-3 max-w-2xl">
                <p className="text-xs uppercase tracking-[0.18em] text-[#7C5826]">
                  Bibliothèque spirituelle
                </p>
                <h2 className="font-serif text-3xl sm:text-5xl font-semibold text-[#1B1917] leading-tight">
                  Astuces spirituelles de tous les temps
                </h2>
                <p className="text-sm sm:text-base text-[#5C564E] leading-relaxed">
                  Des pratiques sobres, transmises de génération en génération pour cultiver la
                  paix du foyer, la protection intérieure et la clarté de l’esprit.
                  {isUsingReferenceArchive &&
                    ' Sélections de référence présentées en attendant les publications propres du cercle.'}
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
                    placeholder="Rechercher une astuce..."
                    aria-label="Rechercher une astuce spirituelle"
                    className="w-full pl-9 pr-3 py-2.5 rounded-lg bg-white border border-[#D6CEBE] text-sm text-[#1B1917] placeholder:text-[#8C8479] focus:outline-none focus:border-[#8F0C12] transition-colors"
                  />
                </div>
                {canEdit && (
                  <button
                    type="button"
                    onClick={() => openAdmin('tips')}
                    className="px-4 py-2.5 rounded-md bg-[#8F0C12] text-white text-xs sm:text-sm font-medium hover:bg-[#6B080D] shadow-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Gérer les astuces
                  </button>
                )}
              </div>
            </div>

            {/* Interactive Category Filter Segmented Controls */}
            <div
              role="tablist"
              aria-label="Filtrer les astuces par thème"
              className="flex flex-wrap items-center gap-2"
            >
              <button
                type="button"
                role="tab"
                aria-selected={activeCategory === 'all'}
                onClick={() => setActiveCategory('all')}
                className={`px-3.5 py-2 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeCategory === 'all'
                    ? 'bg-[#8F0C12] text-white shadow-sm'
                    : 'bg-[#F1EDE4] text-[#5C564E] hover:text-[#1B1917] hover:bg-[#E7E0D3]'
                }`}
              >
                Toutes ({visibleTips.length})
              </button>
              {CATEGORY_ORDER.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  role="tab"
                  aria-selected={activeCategory === cat}
                  onClick={() => setActiveCategory(cat)}
                  className={`px-3.5 py-2 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    activeCategory === cat
                      ? 'bg-[#8F0C12] text-white shadow-sm'
                      : 'bg-[#F1EDE4] text-[#5C564E] hover:text-[#1B1917] hover:bg-[#E7E0D3]'
                  }`}
                >
                  {CATEGORY_LABELS[cat]}
                </button>
              ))}
            </div>

            {/* Empty Search State */}
            {filteredTips.length === 0 && (
              <div className="py-16 text-center border border-[#E2DBD0] bg-white px-6 space-y-3">
                <p className="font-serif text-2xl text-[#1B1917]">
                  Aucune astuce ne correspond à cette recherche
                </p>
                <p className="text-sm text-[#5C564E]">
                  Essayez un autre mot-clé ou revenez à l’ensemble des thèmes.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setActiveCategory('all');
                    setSearchQuery('');
                  }}
                  className="px-4 py-2 text-xs font-medium border border-[#D6CEBE] text-[#1B1917] hover:bg-[#F1EDE4] transition-colors cursor-pointer"
                >
                  Réinitialiser les filtres
                </button>
              </div>
            )}

            {/* Tier 1: Lead Story */}
            {leadTip && (
              <article
                onClick={() => setSelectedTip(leadTip)}
                className="group cursor-pointer grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch bg-white rounded-2xl border border-[#E2DBD0] shadow-[0_14px_36px_-22px_rgba(107,8,13,0.22)] hover:-translate-y-0.5 transition-all duration-200 p-6 sm:p-8"
              >
                <div className="lg:col-span-7 rounded-xl overflow-hidden bg-[#F1EDE4] aspect-[16/10] lg:aspect-auto lg:min-h-[340px]">
                  <EditorialImage
                    src={leadTip.imageKey !== 'none' ? TIP_IMAGES[leadTip.imageKey] : undefined}
                    alt={leadTip.title}
                    className="w-full h-full transition-transform duration-300 group-hover:scale-[1.03]"
                    fallbackTitle={leadTip.title}
                  />
                </div>
                <div className="lg:col-span-5 flex flex-col justify-between gap-6 py-1">
                  <div className="space-y-4">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#5C564E]">
                      <span className="text-[#8F0C12] font-medium">
                        {CATEGORY_LABELS[leadTip.category]}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{leadTip.tradition || 'Intemporel'}</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">{leadTip.readMinutes} min</span>
                    </div>
                    <h3 className="font-serif text-3xl sm:text-4xl font-semibold text-[#1B1917] leading-tight group-hover:text-[#8F0C12] transition-colors">
                      {leadTip.title}
                    </h3>
                    <p className="drop-cap text-[15px] leading-[1.78] text-[#5C564E]">
                      {leadTip.excerpt}
                    </p>
                  </div>
                  <div className="flex items-center justify-between pt-4 border-t border-[#E2DBD0]">
                    <span className="inline-flex items-center gap-2 text-sm font-medium text-[#8F0C12]">
                      <span>Lire l’astuce complète</span>
                      <ArrowRight
                        className="w-4 h-4 transition-transform group-hover:translate-x-1"
                        aria-hidden="true"
                      />
                    </span>
                    <span className="font-serif italic text-xs text-[#7C5826]">Sélection n° 01</span>
                  </div>
                </div>
              </article>
            )}

            {/* Tier 2: Secondary Features */}
            {secondaryTips.length > 0 && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                {secondaryTips.map((tip) => (
                  <article
                    key={tip.id}
                    onClick={() => setSelectedTip(tip)}
                    className="group cursor-pointer flex flex-col bg-white rounded-2xl border border-[#E2DBD0] shadow-[0_10px_28px_-20px_rgba(107,8,13,0.18)] hover:-translate-y-0.5 transition-all duration-200 overflow-hidden"
                  >
                    <div className="aspect-[16/10] w-full overflow-hidden bg-[#F1EDE4] border-b border-[#E2DBD0]">
                      <EditorialImage
                        src={tip.imageKey !== 'none' ? TIP_IMAGES[tip.imageKey] : undefined}
                        alt={tip.title}
                        className="w-full h-full transition-transform duration-300 group-hover:scale-[1.03]"
                        fallbackTitle={tip.title}
                      />
                    </div>
                    <div className="p-6 sm:p-7 flex-1 flex flex-col justify-between gap-5">
                      <div className="space-y-3">
                        <div className="flex flex-wrap items-center gap-2 text-xs text-[#5C564E]">
                          <span className="text-[#8F0C12] font-medium">
                            {CATEGORY_LABELS[tip.category]}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{tip.tradition || 'Intemporel'}</span>
                          <span aria-hidden="true">·</span>
                          <span className="tabular-nums">{tip.readMinutes} min</span>
                        </div>
                        <h3 className="font-serif text-2xl sm:text-[1.75rem] font-semibold text-[#1B1917] leading-snug group-hover:text-[#8F0C12] transition-colors">
                          {tip.title}
                        </h3>
                        <p className="text-sm leading-relaxed text-[#5C564E]">{tip.excerpt}</p>
                      </div>
                      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#8F0C12]">
                        <span>Consulter</span>
                        <ArrowRight
                          className="w-3.5 h-3.5 transition-transform group-hover:translate-x-1"
                          aria-hidden="true"
                        />
                      </span>
                    </div>
                  </article>
                ))}
              </div>
            )}

            {/* Tier 3: Editorial Archive Catalog Rows */}
            {archiveTips.length > 0 && (
              <div className="space-y-4">
                {isUnfiltered && (
                  <p className="text-xs uppercase tracking-[0.16em] text-[#5C564E] pt-2">
                    Index des enseignements
                  </p>
                )}
                <div className="border-t border-[#E2DBD0] divide-y divide-[#E2DBD0]">
                  {archiveTips.map((tip, idx) => {
                    const displayIndex = isUnfiltered ? idx + 4 : idx + 1;
                    return (
                      <article
                        key={tip.id}
                        onClick={() => setSelectedTip(tip)}
                        className="group cursor-pointer py-6 flex flex-col sm:flex-row sm:items-center justify-between gap-5 hover:bg-white/70 sm:px-4 -mx-0 sm:-mx-4 transition-colors"
                      >
                        <div className="flex items-start gap-5 min-w-0">
                          <span className="font-serif text-2xl font-semibold text-[#7C5826] tabular-nums shrink-0 leading-none pt-1">
                            {String(displayIndex).padStart(2, '0')}
                          </span>
                          <div className="space-y-1.5 min-w-0">
                            <div className="flex flex-wrap items-center gap-2 text-xs text-[#5C564E]">
                              <span className="text-[#8F0C12] font-medium">
                                {CATEGORY_LABELS[tip.category]}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span>{tip.tradition || 'Intemporel'}</span>
                              <span aria-hidden="true">·</span>
                              <span className="tabular-nums">{tip.readMinutes} min</span>
                            </div>
                            <h3 className="font-serif text-2xl font-semibold text-[#1B1917] leading-snug group-hover:text-[#8F0C12] transition-colors">
                              {tip.title}
                            </h3>
                            <p className="text-sm text-[#5C564E] max-w-2xl leading-relaxed">
                              {tip.excerpt}
                            </p>
                          </div>
                        </div>
                        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#8F0C12] shrink-0 self-start sm:self-center">
                          <span>Lire</span>
                          <ArrowRight
                            className="w-3.5 h-3.5 transition-transform group-hover:translate-x-1"
                            aria-hidden="true"
                          />
                        </span>
                      </article>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </section>

        {/* Serene Editorial Pull Quote */}
        <section aria-label="Parole de sagesse" className="bg-[#F8F1E7]/70 border-b border-[#E2DBD0] py-14 sm:py-16">
          <div className="max-w-3xl mx-auto px-5 sm:px-8 text-center space-y-5">
            <div className="ornament-rule w-32 mx-auto" aria-hidden="true" />
            <blockquote className="font-serif italic text-2xl sm:text-3xl text-[#6B080D] leading-snug">
              « Ce qui est transmis avec humilité et droiture porte des fruits qui traversent le temps. »
            </blockquote>
            <p className="text-xs uppercase tracking-[0.2em] text-[#7C5826]">
              Esprit du cercle · {settings.groupName || 'AZIZAGBASSA'}
            </p>
            <div className="ornament-rule w-32 mx-auto" aria-hidden="true" />
          </div>
        </section>

        {/* Section: Notes Vocales & Messages Audio */}
        <VoiceNotesSection
          voices={voices}
          canEdit={canEdit}
          onOpenAdminVoices={() => openAdmin('voices')}
        />

        {/* Section: Contacts Officiels & Lien du Groupe */}
        <section id="contacts" className="py-16 sm:py-24">
          <div className="max-w-7xl mx-auto px-5 sm:px-8">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-start">
              {/* Left: Phone Numbers */}
              <div className="lg:col-span-6 space-y-6">
                <div className="flex items-end justify-between gap-4 border-b border-[#E2DBD0] pb-4">
                  <div className="space-y-1.5">
                    <p className="text-xs uppercase tracking-[0.18em] text-[#7C5826]">
                      Contacts directs
                    </p>
                    <h2 className="font-serif text-3xl sm:text-4xl font-semibold text-[#1B1917]">
                      Numéros de téléphone
                    </h2>
                  </div>
                  {canEdit && (
                    <button
                      type="button"
                      onClick={() => openAdmin('contacts')}
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-[#8F0C12] underline underline-offset-4 hover:text-[#6B080D] whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      <span>Gérer</span>
                    </button>
                  )}
                </div>

                {publishedContacts.length === 0 ? (
                  <div className="bg-white rounded-xl border border-[#E2DBD0] shadow-[0_10px_28px_-20px_rgba(107,8,13,0.16)] p-8 space-y-3">
                    <p className="font-serif text-xl text-[#1B1917]">
                      Aucun numéro publié pour l’instant
                    </p>
                    <p className="text-sm text-[#5C564E] leading-relaxed">
                      Les numéros de téléphone officiels d’AZIZAGBASSA s’afficheront ici dès que le
                      propriétaire ou un éditeur autorisé les aura ajoutés.
                    </p>
                    {canEdit && (
                      <button
                        type="button"
                        onClick={() => openAdmin('contacts')}
                        className="mt-2 px-4 py-2 rounded-md bg-[#8F0C12] text-white text-xs font-medium hover:bg-[#6B080D] transition-colors cursor-pointer"
                      >
                        Ajouter un numéro
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="divide-y divide-[#E2DBD0] rounded-xl overflow-hidden border border-[#E2DBD0] shadow-[0_12px_32px_-20px_rgba(107,8,13,0.18)] bg-white">
                    {publishedContacts.map((contact) => (
                      <div key={contact.id} className="p-6 space-y-4">
                        <div className="flex items-start justify-between gap-4">
                          <div>
                            <div className="flex flex-wrap items-center gap-2 text-xs text-[#5C564E]">
                              <span className="text-[#8F0C12] font-medium">{contact.label}</span>
                              {contact.isPrimary && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span>Ligne principale</span>
                                </>
                              )}
                              {contact.isWhatsapp && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span>WhatsApp</span>
                                </>
                              )}
                            </div>
                            <p className="mt-1.5 text-xl sm:text-2xl font-medium text-[#1B1917] tabular-nums tracking-tight">
                              {contact.phoneNumber}
                            </p>
                            {contact.role && (
                              <p className="mt-1 text-xs text-[#5C564E]">{contact.role}</p>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() => handleCopy(contact.phoneNumber, `contact-${contact.id}`)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium text-[#1B1917] border border-[#E2DBD0] hover:bg-[#FAF0F0] hover:border-[#E5BFC1] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            {copiedKey === `contact-${contact.id}` ? (
                              <>
                                <Check className="w-3.5 h-3.5 text-[#8F0C12]" />
                                <span>Copié</span>
                              </>
                            ) : (
                              <>
                                <Copy className="w-3.5 h-3.5" />
                                <span>Copier</span>
                              </>
                            )}
                          </button>
                        </div>
                        <div className="flex flex-wrap items-center gap-3">
                          <a
                            href={toTelHref(contact.phoneNumber)}
                            className="inline-flex items-center gap-2 px-4 py-2 rounded-md bg-[#8F0C12] text-white text-xs font-medium hover:bg-[#6B080D] shadow-sm transition-colors whitespace-nowrap"
                          >
                            <Phone className="w-3.5 h-3.5" />
                            <span>Appeler</span>
                          </a>
                          {contact.isWhatsapp && (
                            <a
                              href={toWhatsappHref(contact.phoneNumber)}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-2 px-4 py-2 rounded-md border border-[#D6CEBE] bg-[#FBF9F5] text-[#1B1917] text-xs font-medium hover:bg-[#FAF5EB] transition-colors whitespace-nowrap"
                            >
                              <MessageCircle className="w-3.5 h-3.5 text-[#8F0C12]" />
                              <span>Écrire sur WhatsApp</span>
                            </a>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Right: Editable Group Link */}
              <div id="groupe" className="lg:col-span-6 space-y-6">
                <div className="flex items-end justify-between gap-4 border-b border-[#E2DBD0] pb-4">
                  <div className="space-y-1.5">
                    <p className="text-xs uppercase tracking-[0.18em] text-[#7C5826]">
                      Lien officiel
                    </p>
                    <h2 className="font-serif text-3xl sm:text-4xl font-semibold text-[#1B1917]">
                      Rejoindre le groupe
                    </h2>
                  </div>
                  {canEdit && (
                    <button
                      type="button"
                      onClick={() => openAdmin('link')}
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-[#8F0C12] underline underline-offset-4 hover:text-[#6B080D] whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      <span>Changer le lien</span>
                    </button>
                  )}
                </div>

                <div className="bg-white rounded-xl border border-[#E2DBD0] shadow-[0_12px_32px_-20px_rgba(107,8,13,0.18)] p-7 sm:p-8 space-y-6">
                  <div className="flex items-start gap-4">
                    <img
                      src={APP_LOGO}
                      alt="Emblème AZIZAGBASSA"
                      className="w-16 h-16 rounded-xl object-cover ring-1 ring-[#C99A3B]/60 shadow-sm shrink-0"
                    />
                    <div className="space-y-2 min-w-0">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-[#5C564E]">
                        <span className="text-[#8F0C12] font-medium">
                          {settings.platformName || 'Lien du groupe'}
                        </span>
                        {lastUpdatedLabel && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>Mis à jour le {lastUpdatedLabel}</span>
                          </>
                        )}
                      </div>
                      <h3 className="font-serif text-2xl sm:text-3xl font-semibold text-[#1B1917]">
                        {settings.groupName}
                      </h3>
                      <p className="text-sm leading-relaxed text-[#5C564E]">
                        {settings.welcomeNote}
                      </p>
                    </div>
                  </div>

                  {hasValidGroupLink ? (
                    <div className="space-y-4 pt-2">
                      <div className="px-4 py-3 rounded-lg bg-[#FBF9F5] border border-[#E2DBD0] text-xs text-[#5C564E] break-all">
                        {settings.groupLink}
                      </div>
                      <div className="flex flex-wrap items-center gap-3">
                        <a
                          href={settings.groupLink}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-2 px-6 py-3 rounded-md bg-[#8F0C12] text-white text-sm font-medium hover:bg-[#6B080D] shadow-[0_8px_20px_-8px_rgba(143,12,18,0.55)] transition-colors whitespace-nowrap"
                        >
                          <span>{settings.groupLinkLabel || 'Ouvrir le groupe'}</span>
                          <ExternalLink className="w-4 h-4" />
                        </a>
                        <button
                          type="button"
                          onClick={() => handleCopy(settings.groupLink, 'section-link')}
                          className="inline-flex items-center gap-2 px-4 py-3 rounded-md border border-[#D6CEBE] bg-white text-sm font-medium text-[#1B1917] hover:bg-[#FAF5EB] transition-colors whitespace-nowrap cursor-pointer"
                        >
                          {copiedKey === 'section-link' ? (
                            <>
                              <Check className="w-4 h-4 text-[#8F0C12]" />
                              <span>Lien copié</span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-4 h-4" />
                              <span>Copier le lien</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="px-4 py-4 rounded-lg bg-[#FBF9F5] border border-[#E2DBD0] space-y-3">
                      <p className="text-sm text-[#5C564E]">
                        Le lien d’invitation du groupe n’est pas encore renseigné. Il apparaîtra ici
                        dès sa publication par l’administration autorisée.
                      </p>
                      {canEdit && (
                        <button
                          type="button"
                          onClick={() => openAdmin('link')}
                          className="px-4 py-2 rounded-md bg-[#8F0C12] text-white text-xs font-medium hover:bg-[#6B080D] transition-colors cursor-pointer"
                        >
                          Configurer le lien maintenant
                        </button>
                      )}
                    </div>
                  )}

                  <div className="pt-5 border-t border-[#E2DBD0] flex flex-wrap items-center justify-between gap-3 text-xs text-[#5C564E]">
                    <div className="flex items-center gap-2">
                      <Lock className="w-3.5 h-3.5 text-[#7C5826] shrink-0" aria-hidden="true" />
                      <span>
                        Modification réservée au propriétaire et aux personnes autorisées.
                      </span>
                    </div>
                    <PWAInstallButton variant="subtle" />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Royal Crimson & Gold Footer */}
      <footer className="border-t-2 border-[#C99A3B] bg-[#6B080D] text-[#FBF9F5]">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 py-12 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-8">
          <div className="flex items-center gap-4">
            <img
              src={APP_LOGO}
              alt="Logo AZIZAGBASSA"
              className="w-12 h-12 rounded-xl object-cover ring-1 ring-[#C99A3B]/75 shadow-sm shrink-0"
            />
            <div className="space-y-1">
              <p className="font-serif text-2xl font-semibold tracking-[0.06em] text-[#FBF9F5]">
                {settings.groupName || 'AZIZAGBASSA'}
              </p>
              <p className="text-xs text-[#E8D5A8]">
                © {new Date().getFullYear()} {settings.groupName || 'AZIZAGBASSA'} — Tous droits
                réservés.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-6 text-xs text-[#FBF9F5]/85">
            <a href="#astuces" className="hover:text-[#E8D5A8] transition-colors whitespace-nowrap">
              Astuces
            </a>
            <a href="#vocaux" className="hover:text-[#E8D5A8] transition-colors whitespace-nowrap">
              Vocaux
            </a>
            <a href="#contacts" className="hover:text-[#E8D5A8] transition-colors whitespace-nowrap">
              Contacts
            </a>
            <a href="#groupe" className="hover:text-[#E8D5A8] transition-colors whitespace-nowrap">
              Lien du groupe
            </a>
            <button
              type="button"
              onClick={() => openAdmin('link')}
              className="text-[#E8D5A8] hover:text-white underline underline-offset-4 transition-colors whitespace-nowrap cursor-pointer"
            >
              {canEdit ? 'Gérer l’espace' : 'Accès administration'}
            </button>
          </div>
        </div>
      </footer>

      {/* Spiritual Tip Reader Modal */}
      <TipReaderModal tip={selectedTip} onClose={() => setSelectedTip(null)} />

      {/* Owner & Authorized Editors Drawer */}
      <AdminDrawer
        open={adminOpen}
        initialTab={adminTab}
        onClose={() => setAdminOpen(false)}
        user={user}
        role={role}
        settings={settings}
        settingsExists={settingsExists}
        contacts={contacts}
        tips={dbTips}
        voices={voices}
      />

      {/* Offline Connectivity Indicator */}
      <OfflineBanner />
    </div>
  );
}
