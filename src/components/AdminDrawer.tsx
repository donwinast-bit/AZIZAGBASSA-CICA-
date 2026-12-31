import React, { useEffect, useState } from 'react';
import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  limit,
} from 'firebase/firestore';
import { signInWithPopup, signOut, User } from 'firebase/auth';
import {
  Check,
  Edit3,
  Link2,
  LogOut,
  Phone,
  Plus,
  Shield,
  Trash2,
  UserCheck,
  UserX,
  X,
  BookOpen,
  Download,
  Mic,
} from 'lucide-react';
import { auth, db, googleProvider, handleFirestoreError } from '../lib/firebase';
import {
  AccessRole,
  AuthorizedEditor,
  GroupContact,
  GroupSettings,
  ImageKey,
  OperationType,
  SpiritualTip,
  TipCategory,
  VoiceNote,
} from '../types';
import {
  CATEGORY_LABELS,
  CATEGORY_ORDER,
  clampText,
  emailToKey,
  isSafeHttpsUrl,
  LIMITS,
  OWNER_EMAIL,
  PATTERNS,
  sanitizeList,
  slugifyId,
} from '../lib/validation';
import { REFERENCE_TIPS } from '../lib/defaultTips';
import { AdminVoicesTab } from './AdminVoicesTab';

type AdminTab = 'link' | 'contacts' | 'tips' | 'voices' | 'team';

interface AdminDrawerProps {
  open: boolean;
  initialTab?: AdminTab;
  onClose: () => void;
  user: User | null;
  role: AccessRole;
  settings: GroupSettings;
  settingsExists: boolean;
  contacts: GroupContact[];
  tips: SpiritualTip[];
  voices: VoiceNote[];
}

export function AdminDrawer({
  open,
  initialTab = 'link',
  onClose,
  user,
  role,
  settings,
  settingsExists,
  contacts,
  tips,
  voices,
}: AdminDrawerProps) {
  const [tab, setTab] = useState<AdminTab>(initialTab);
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  // Settings form state
  const [groupName, setGroupName] = useState(settings.groupName);
  const [tagline, setTagline] = useState(settings.tagline);
  const [description, setDescription] = useState(settings.description);
  const [groupLink, setGroupLink] = useState(settings.groupLink);
  const [groupLinkLabel, setGroupLinkLabel] = useState(settings.groupLinkLabel);
  const [platformName, setPlatformName] = useState(settings.platformName);
  const [welcomeNote, setWelcomeNote] = useState(settings.welcomeNote);

  // Contacts form state
  const [editingContactId, setEditingContactId] = useState<string | null>(null);
  const [contactLabel, setContactLabel] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [contactRole, setContactRole] = useState('');
  const [contactWhatsapp, setContactWhatsapp] = useState(true);
  const [contactPrimary, setContactPrimary] = useState(false);
  const [contactPublished, setContactPublished] = useState(true);
  const [contactOrder, setContactOrder] = useState(1);
  const [confirmDeleteContactId, setConfirmDeleteContactId] = useState<string | null>(null);

  // Tips form state
  const [editingTipId, setEditingTipId] = useState<string | null>(null);
  const [showTipForm, setShowTipForm] = useState(false);
  const [tipTitle, setTipTitle] = useState('');
  const [tipCategory, setTipCategory] = useState<TipCategory>('purification');
  const [tipTradition, setTipTradition] = useState('');
  const [tipReadMinutes, setTipReadMinutes] = useState(3);
  const [tipExcerpt, setTipExcerpt] = useState('');
  const [tipContent, setTipContent] = useState('');
  const [tipElements, setTipElements] = useState('');
  const [tipSteps, setTipSteps] = useState('');
  const [tipClosingQuote, setTipClosingQuote] = useState('');
  const [tipImageKey, setTipImageKey] = useState<ImageKey>('none');
  const [tipFeatured, setTipFeatured] = useState(false);
  const [tipPublished, setTipPublished] = useState(true);
  const [confirmDeleteTipId, setConfirmDeleteTipId] = useState<string | null>(null);

  // Authorized editors state (owner only)
  const [editors, setEditors] = useState<AuthorizedEditor[]>([]);
  const [editorEmail, setEditorEmail] = useState('');
  const [editorName, setEditorName] = useState('');
  const [editorRoleLabel, setEditorRoleLabel] = useState('Modérateur');
  const [confirmDeleteEditorId, setConfirmDeleteEditorId] = useState<string | null>(null);

  const canEdit = role === 'owner' || role === 'editor';
  const isOwner = role === 'owner';

  useEffect(() => {
    setTab(initialTab === 'team' && !isOwner ? 'link' : initialTab);
  }, [initialTab, open, isOwner]);

  useEffect(() => {
    setGroupName(settings.groupName);
    setTagline(settings.tagline);
    setDescription(settings.description);
    setGroupLink(settings.groupLink);
    setGroupLinkLabel(settings.groupLinkLabel);
    setPlatformName(settings.platformName);
    setWelcomeNote(settings.welcomeNote);
  }, [settings]);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handleKey);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', handleKey);
      document.body.style.overflow = '';
    };
  }, [open, onClose]);

  // Owner-only subscription to authorizedEditors list
  useEffect(() => {
    if (!open || !isOwner || !user) {
      setEditors([]);
      return;
    }
    const path = 'authorizedEditors';
    const q = query(collection(db, path), limit(50));
    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const list = snapshot.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<AuthorizedEditor, 'id'>),
        }));
        list.sort((a, b) => a.displayName.localeCompare(b.displayName, 'fr'));
        setEditors(list);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, path);
      }
    );
    return unsubscribe;
  }, [open, isOwner, user]);

  if (!open) return null;

  const notify = (kind: 'ok' | 'err', text: string) => {
    setFeedback({ kind, text });
    if (kind === 'ok') {
      setTimeout(() => {
        setFeedback((prev) => (prev?.text === text ? null : prev));
      }, 4000);
    }
  };

  const handleGoogleSignIn = async () => {
    setBusy(true);
    setFeedback(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (error) {
      console.error(error);
      notify('err', 'La connexion Google a été annulée ou refusée.');
    } finally {
      setBusy(false);
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
    setFeedback(null);
  };

  // Save Group Link & Presentation
  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !canEdit) return;

    const cleanName = clampText(groupName, LIMITS.groupName.max);
    const cleanLink = clampText(groupLink, LIMITS.groupLink.max);

    if (cleanName.length < LIMITS.groupName.min) {
      notify('err', 'Le nom du groupe doit contenir au moins 2 caractères.');
      return;
    }
    if (cleanLink && !isSafeHttpsUrl(cleanLink)) {
      notify('err', 'Le lien du groupe doit commencer par https://');
      return;
    }

    setBusy(true);
    setFeedback(null);
    const docRef = doc(db, 'settings', 'group');
    const payload = {
      groupName: cleanName,
      tagline: clampText(tagline, LIMITS.tagline.max),
      description: clampText(description, LIMITS.description.max),
      groupLink: cleanLink,
      groupLinkLabel: clampText(groupLinkLabel, LIMITS.groupLinkLabel.max),
      platformName: clampText(platformName, LIMITS.platformName.max),
      welcomeNote: clampText(welcomeNote, LIMITS.welcomeNote.max),
      updatedAt: serverTimestamp(),
    };

    try {
      if (settingsExists) {
        await updateDoc(docRef, payload);
      } else {
        await setDoc(docRef, {
          ...payload,
          ownerId: user.uid,
        });
      }
      notify('ok', 'Les informations et le lien du groupe ont été enregistrés.');
    } catch (error) {
      notify('err', 'Impossible d’enregistrer les modifications. Vérifiez vos droits d’accès.');
      handleFirestoreError(error, OperationType.WRITE, 'settings/group');
    } finally {
      setBusy(false);
    }
  };

  // Reset contact form
  const resetContactForm = () => {
    setEditingContactId(null);
    setContactLabel('');
    setContactPhone('');
    setContactRole('');
    setContactWhatsapp(true);
    setContactPrimary(false);
    setContactPublished(true);
    setContactOrder(Math.min(contacts.length + 1, LIMITS.sortOrder.max));
  };

  const startEditContact = (c: GroupContact) => {
    setEditingContactId(c.id);
    setContactLabel(c.label);
    setContactPhone(c.phoneNumber);
    setContactRole(c.role);
    setContactWhatsapp(c.isWhatsapp);
    setContactPrimary(c.isPrimary);
    setContactPublished(c.isPublished);
    setContactOrder(c.sortOrder);
  };

  const handleSaveContact = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !canEdit) return;

    const cleanLabel = clampText(contactLabel, LIMITS.contactLabel.max);
    const cleanPhone = clampText(contactPhone, LIMITS.phoneNumber.max);
    const cleanRole = clampText(contactRole, LIMITS.contactRole.max);
    const orderNum = Math.max(0, Math.min(LIMITS.sortOrder.max, Math.round(Number(contactOrder) || 0)));

    if (cleanLabel.length < LIMITS.contactLabel.min) {
      notify('err', 'Veuillez indiquer un intitulé (ex. : Ligne principale).');
      return;
    }
    if (cleanPhone.length < LIMITS.phoneNumber.min || !PATTERNS.phone.test(cleanPhone)) {
      notify('err', 'Numéro invalide. Utilisez uniquement chiffres, +, espaces, parenthèses ou tirets.');
      return;
    }

    setBusy(true);
    setFeedback(null);
    const contactId = editingContactId || slugifyId('contact');
    const docRef = doc(db, 'contacts', contactId);

    try {
      if (editingContactId) {
        await updateDoc(docRef, {
          label: cleanLabel,
          phoneNumber: cleanPhone,
          role: cleanRole,
          isWhatsapp: contactWhatsapp,
          isPrimary: contactPrimary,
          isPublished: contactPublished,
          sortOrder: orderNum,
          updatedAt: serverTimestamp(),
        });
        notify('ok', 'Numéro mis à jour.');
      } else {
        await setDoc(docRef, {
          label: cleanLabel,
          phoneNumber: cleanPhone,
          role: cleanRole,
          isWhatsapp: contactWhatsapp,
          isPrimary: contactPrimary,
          isPublished: contactPublished,
          sortOrder: orderNum,
          ownerId: user.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        notify('ok', 'Nouveau numéro ajouté.');
      }
      resetContactForm();
    } catch (error) {
      notify('err', 'Erreur lors de l’enregistrement du numéro.');
      handleFirestoreError(error, OperationType.WRITE, `contacts/${contactId}`);
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteContact = async (id: string) => {
    if (!canEdit) return;
    setBusy(true);
    try {
      await deleteDoc(doc(db, 'contacts', id));
      setConfirmDeleteContactId(null);
      if (editingContactId === id) resetContactForm();
      notify('ok', 'Numéro supprimé.');
    } catch (error) {
      notify('err', 'Impossible de supprimer ce numéro.');
      handleFirestoreError(error, OperationType.DELETE, `contacts/${id}`);
    } finally {
      setBusy(false);
    }
  };

  // Tips form helpers
  const resetTipForm = () => {
    setEditingTipId(null);
    setShowTipForm(false);
    setTipTitle('');
    setTipCategory('purification');
    setTipTradition('Tradition universelle · Intemporel');
    setTipReadMinutes(3);
    setTipExcerpt('');
    setTipContent('');
    setTipElements('');
    setTipSteps('');
    setTipClosingQuote('');
    setTipImageKey('none');
    setTipFeatured(false);
    setTipPublished(true);
  };

  const startEditTip = (t: SpiritualTip) => {
    setEditingTipId(t.id);
    setShowTipForm(true);
    setTipTitle(t.title);
    setTipCategory(t.category);
    setTipTradition(t.tradition);
    setTipReadMinutes(t.readMinutes);
    setTipExcerpt(t.excerpt);
    setTipContent(t.content);
    setTipElements(t.elements.join('\n'));
    setTipSteps(t.steps.join('\n'));
    setTipClosingQuote(t.closingQuote);
    setTipImageKey(t.imageKey);
    setTipFeatured(t.featured);
    setTipPublished(t.isPublished);
  };

  const handleSaveTip = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !canEdit) return;

    const cleanTitle = clampText(tipTitle, LIMITS.tipTitle.max);
    const cleanExcerpt = clampText(tipExcerpt, LIMITS.tipExcerpt.max);
    const cleanContent = clampText(tipContent, LIMITS.tipContent.max);
    const readMin = Math.max(1, Math.min(LIMITS.readMinutes.max, Math.round(Number(tipReadMinutes) || 3)));

    if (cleanTitle.length < LIMITS.tipTitle.min) {
      notify('err', 'Le titre doit contenir au moins 3 caractères.');
      return;
    }
    if (cleanExcerpt.length < LIMITS.tipExcerpt.min) {
      notify('err', 'Le résumé doit contenir au moins 10 caractères.');
      return;
    }
    if (cleanContent.length < LIMITS.tipContent.min) {
      notify('err', 'Le texte de l’astuce doit contenir au moins 20 caractères.');
      return;
    }

    setBusy(true);
    setFeedback(null);
    const tipId = editingTipId || slugifyId('tip');
    const docRef = doc(db, 'tips', tipId);

    const commonPayload = {
      title: cleanTitle,
      category: tipCategory,
      tradition: clampText(tipTradition, LIMITS.tipTradition.max),
      readMinutes: readMin,
      excerpt: cleanExcerpt,
      content: cleanContent,
      steps: sanitizeList(tipSteps),
      elements: sanitizeList(tipElements),
      closingQuote: clampText(tipClosingQuote, LIMITS.tipClosingQuote.max),
      imageKey: tipImageKey,
      featured: tipFeatured,
      isPublished: tipPublished,
      updatedAt: serverTimestamp(),
    };

    try {
      if (editingTipId) {
        await updateDoc(docRef, commonPayload);
        notify('ok', 'Astuce spirituelle mise à jour.');
      } else {
        await setDoc(docRef, {
          ...commonPayload,
          ownerId: user.uid,
          createdAt: serverTimestamp(),
        });
        notify('ok', 'Nouvelle astuce publiée dans la bibliothèque.');
      }
      resetTipForm();
    } catch (error) {
      notify('err', 'Erreur lors de l’enregistrement de l’astuce.');
      handleFirestoreError(error, OperationType.WRITE, `tips/${tipId}`);
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteTip = async (id: string) => {
    if (!canEdit) return;
    setBusy(true);
    try {
      await deleteDoc(doc(db, 'tips', id));
      setConfirmDeleteTipId(null);
      if (editingTipId === id) resetTipForm();
      notify('ok', 'Astuce supprimée.');
    } catch (error) {
      notify('err', 'Impossible de supprimer cette astuce.');
      handleFirestoreError(error, OperationType.DELETE, `tips/${id}`);
    } finally {
      setBusy(false);
    }
  };

  const handleImportReferenceTips = async () => {
    if (!user || !canEdit) return;
    setBusy(true);
    setFeedback(null);
    try {
      for (const ref of REFERENCE_TIPS) {
        const docId = ref.id.replace(/[^a-zA-Z0-9_\-]/g, '_');
        await setDoc(doc(db, 'tips', docId), {
          title: ref.title,
          category: ref.category,
          tradition: ref.tradition,
          readMinutes: ref.readMinutes,
          excerpt: ref.excerpt,
          content: ref.content,
          steps: ref.steps,
          elements: ref.elements,
          closingQuote: ref.closingQuote,
          imageKey: ref.imageKey,
          featured: ref.featured,
          isPublished: true,
          ownerId: user.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      notify('ok', 'Les 6 astuces de référence ont été enregistrées dans votre base.');
    } catch (error) {
      notify('err', 'Erreur lors de l’importation des astuces de référence.');
      handleFirestoreError(error, OperationType.WRITE, 'tips');
    } finally {
      setBusy(false);
    }
  };

  // Owner-only: Add chosen editor by Gmail address
  const handleAddEditor = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !isOwner) return;

    const cleanEmail = clampText(editorEmail, LIMITS.editorEmail.max).toLowerCase();
    const cleanName = clampText(editorName, LIMITS.editorDisplayName.max);
    const cleanRole = clampText(editorRoleLabel, LIMITS.editorRoleLabel.max);

    if (!PATTERNS.email.test(cleanEmail)) {
      notify('err', 'Veuillez saisir une adresse e-mail Google valide.');
      return;
    }
    if (cleanEmail === OWNER_EMAIL.toLowerCase()) {
      notify('err', 'Cette adresse est déjà celle du propriétaire principal.');
      return;
    }
    if (cleanName.length < LIMITS.editorDisplayName.min) {
      notify('err', 'Veuillez indiquer le nom de la personne autorisée.');
      return;
    }

    setBusy(true);
    setFeedback(null);
    const key = emailToKey(cleanEmail);

    try {
      await setDoc(doc(db, 'authorizedEditors', key), {
        email: cleanEmail,
        displayName: cleanName,
        roleLabel: cleanRole || 'Éditeur',
        active: true,
        addedBy: user.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setEditorEmail('');
      setEditorName('');
      setEditorRoleLabel('Modérateur');
      notify('ok', `${cleanName} peut désormais modifier le contenu du groupe.`);
    } catch (error) {
      notify('err', 'Impossible d’ajouter cette personne.');
      handleFirestoreError(error, OperationType.CREATE, `authorizedEditors/${key}`);
    } finally {
      setBusy(false);
    }
  };

  const handleToggleEditor = async (ed: AuthorizedEditor) => {
    if (!isOwner) return;
    setBusy(true);
    try {
      await updateDoc(doc(db, 'authorizedEditors', ed.id), {
        active: !ed.active,
        updatedAt: serverTimestamp(),
      });
      notify(
        'ok',
        !ed.active
          ? `Accès réactivé pour ${ed.displayName}.`
          : `Accès suspendu pour ${ed.displayName}.`
      );
    } catch (error) {
      notify('err', 'Impossible de modifier le statut de cet éditeur.');
      handleFirestoreError(error, OperationType.UPDATE, `authorizedEditors/${ed.id}`);
    } finally {
      setBusy(false);
    }
  };

  const handleRemoveEditor = async (ed: AuthorizedEditor) => {
    if (!isOwner) return;
    setBusy(true);
    try {
      await deleteDoc(doc(db, 'authorizedEditors', ed.id));
      setConfirmDeleteEditorId(null);
      notify('ok', `${ed.displayName} a été retiré de la liste autorisée.`);
    } catch (error) {
      notify('err', 'Impossible de retirer cet éditeur.');
      handleFirestoreError(error, OperationType.DELETE, `authorizedEditors/${ed.id}`);
    } finally {
      setBusy(false);
    }
  };

  const inputClass =
    'w-full px-3.5 py-2.5 bg-white border border-[#D6CEBE] text-sm text-[#1B1917] placeholder:text-[#8C8479] focus:outline-none focus:border-[#8F0C12] transition-colors';
  const labelClass = 'block text-xs font-medium text-[#5C564E] mb-1.5';

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-[#1B1917]/50 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="admin-drawer-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl h-full bg-[#FBF9F5] border-l border-[#E2DBD0] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-4 px-6 py-5 border-b border-[#E2DBD0] bg-white">
          <div className="min-w-0">
            <h2 id="admin-drawer-title" className="font-serif text-2xl font-semibold text-[#1B1917]">
              Espace d’administration
            </h2>
            <p className="text-xs text-[#5C564E] truncate mt-0.5">
              {role === 'owner' && 'Propriétaire principal · Contrôle total'}
              {role === 'editor' && 'Éditeur autorisé · Modification du contenu'}
              {role === 'member' && 'Compte en lecture seule'}
              {role === 'visitor' && 'Accès réservé au propriétaire et aux personnes choisies'}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {user && (
              <button
                type="button"
                onClick={handleSignOut}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#5C564E] border border-[#E2DBD0] hover:bg-[#F1EDE4] hover:text-[#1B1917] transition-colors cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Déconnexion</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Fermer l’administration"
              className="p-2 text-[#5C564E] hover:text-[#1B1917] hover:bg-[#F1EDE4] transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Auth Gate: Visitor */}
        {!user && (
          <div className="flex-1 flex items-center justify-center p-8">
            <div className="max-w-md w-full bg-white border border-[#E2DBD0] p-8 space-y-6">
              <div className="space-y-2">
                <p className="text-xs uppercase tracking-[0.16em] text-[#7C5826]">
                  Accès restreint
                </p>
                <h3 className="font-serif text-3xl font-semibold text-[#1B1917]">
                  Connexion réservée
                </h3>
                <p className="text-sm leading-relaxed text-[#5C564E]">
                  Seuls le propriétaire du groupe <strong>AZIZAGBASSA</strong> et les personnes
                  expressément autorisées peuvent modifier le lien du groupe, les numéros de
                  téléphone ou les astuces spirituelles.
                </p>
              </div>
              {feedback && (
                <p className="text-xs text-[#991B1B] bg-[#FEF2F2] border border-[#FECACA] px-3.5 py-2.5">
                  {feedback.text}
                </p>
              )}
              <button
                type="button"
                disabled={busy}
                onClick={handleGoogleSignIn}
                className="w-full py-3 px-5 bg-[#8F0C12] text-white text-sm font-medium hover:bg-[#6B080D] transition-colors disabled:opacity-60 cursor-pointer"
              >
                {busy ? 'Connexion en cours...' : 'Se connecter avec Google'}
              </button>
            </div>
          </div>
        )}

        {/* Auth Gate: Signed-in non-authorized member */}
        {user && !canEdit && (
          <div className="flex-1 flex items-center justify-center p-8">
            <div className="max-w-md w-full bg-white border border-[#E2DBD0] p-8 space-y-5">
              <div className="space-y-2">
                <p className="text-xs uppercase tracking-[0.16em] text-[#7C5826]">
                  Lecture seule
                </p>
                <h3 className="font-serif text-2xl font-semibold text-[#1B1917]">
                  Modification non autorisée
                </h3>
                <p className="text-sm leading-relaxed text-[#5C564E]">
                  Votre compte (<span className="text-[#1B1917] font-medium">{user.email}</span>)
                  n’est pas inscrit dans la liste des éditeurs autorisés d’AZIZAGBASSA. Vous
                  pouvez consulter librement toutes les astuces, les numéros et le lien du groupe,
                  mais seul le propriétaire peut vous accorder un droit de modification.
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="w-full py-2.5 px-5 border border-[#D6CEBE] bg-white text-sm font-medium text-[#1B1917] hover:bg-[#F1EDE4] transition-colors cursor-pointer"
              >
                Retourner à l’accueil
              </button>
            </div>
          </div>
        )}

        {/* Authorized Panel */}
        {user && canEdit && (
          <>
            {/* Navigation Tabs */}
            <div className="flex items-center gap-1 px-6 pt-3 pb-0 border-b border-[#E2DBD0] bg-white overflow-x-auto">
              <button
                type="button"
                onClick={() => {
                  setTab('link');
                  setFeedback(null);
                }}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  tab === 'link'
                    ? 'border-[#8F0C12] text-[#8F0C12]'
                    : 'border-transparent text-[#5C564E] hover:text-[#1B1917]'
                }`}
              >
                <Link2 className="w-3.5 h-3.5" />
                <span>Lien du groupe</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setTab('contacts');
                  setFeedback(null);
                }}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  tab === 'contacts'
                    ? 'border-[#8F0C12] text-[#8F0C12]'
                    : 'border-transparent text-[#5C564E] hover:text-[#1B1917]'
                }`}
              >
                <Phone className="w-3.5 h-3.5" />
                <span>Numéros ({contacts.length})</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setTab('tips');
                  setFeedback(null);
                }}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  tab === 'tips'
                    ? 'border-[#8F0C12] text-[#8F0C12]'
                    : 'border-transparent text-[#5C564E] hover:text-[#1B1917]'
                }`}
              >
                <BookOpen className="w-3.5 h-3.5" />
                <span>Astuces ({tips.length})</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setTab('voices');
                  setFeedback(null);
                }}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  tab === 'voices'
                    ? 'border-[#8F0C12] text-[#8F0C12]'
                    : 'border-transparent text-[#5C564E] hover:text-[#1B1917]'
                }`}
              >
                <Mic className="w-3.5 h-3.5" />
                <span>Vocaux ({voices.length})</span>
              </button>
              {isOwner && (
                <button
                  type="button"
                  onClick={() => {
                    setTab('team');
                    setFeedback(null);
                  }}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    tab === 'team'
                      ? 'border-[#8F0C12] text-[#8F0C12]'
                      : 'border-transparent text-[#5C564E] hover:text-[#1B1917]'
                  }`}
                >
                  <Shield className="w-3.5 h-3.5" />
                  <span>Équipe autorisée</span>
                </button>
              )}
            </div>

            {/* Feedback Banner */}
            {feedback && (
              <div
                className={`mx-6 mt-4 px-4 py-2.5 text-xs border flex items-center justify-between gap-3 ${
                  feedback.kind === 'ok'
                    ? 'bg-[#FAF5EB] border-[#D6C296] text-[#5C4118]'
                    : 'bg-[#FEF2F2] border-[#FECACA] text-[#991B1B]'
                }`}
              >
                <span className="flex items-center gap-2">
                  {feedback.kind === 'ok' && <Check className="w-3.5 h-3.5 shrink-0" />}
                  {feedback.text}
                </span>
                <button
                  type="button"
                  onClick={() => setFeedback(null)}
                  aria-label="Fermer le message"
                  className="opacity-70 hover:opacity-100 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {/* Tab Content */}
            <div className="flex-1 overflow-y-auto p-6 space-y-6">
              {/* TAB: GROUP LINK & SETTINGS */}
              {tab === 'link' && (
                <form onSubmit={handleSaveSettings} className="space-y-5">
                  <div className="bg-white border border-[#E2DBD0] p-5 space-y-4">
                    <h3 className="font-serif text-xl font-semibold text-[#1B1917]">
                      Lien officiel du groupe
                    </h3>
                    <p className="text-xs text-[#5C564E] leading-relaxed">
                      Modifiez ce lien à tout moment : il est immédiatement mis à jour sur tout le
                      site pour tous les membres.
                    </p>
                    <div>
                      <label htmlFor="cfg-link" className={labelClass}>
                        URL du groupe (https://...)
                      </label>
                      <input
                        id="cfg-link"
                        type="url"
                        value={groupLink}
                        onChange={(e) => setGroupLink(e.target.value)}
                        maxLength={LIMITS.groupLink.max}
                        placeholder="https://chat.whatsapp.com/..."
                        className={inputClass}
                      />
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label htmlFor="cfg-platform" className={labelClass}>
                          Plateforme
                        </label>
                        <input
                          id="cfg-platform"
                          type="text"
                          value={platformName}
                          onChange={(e) => setPlatformName(e.target.value)}
                          maxLength={LIMITS.platformName.max}
                          placeholder="WhatsApp, Telegram, Signal..."
                          className={inputClass}
                        />
                      </div>
                      <div>
                        <label htmlFor="cfg-link-label" className={labelClass}>
                          Texte du bouton
                        </label>
                        <input
                          id="cfg-link-label"
                          type="text"
                          value={groupLinkLabel}
                          onChange={(e) => setGroupLinkLabel(e.target.value)}
                          maxLength={LIMITS.groupLinkLabel.max}
                          placeholder="Rejoindre le groupe WhatsApp"
                          className={inputClass}
                        />
                      </div>
                    </div>
                  </div>

                  <div className="bg-white border border-[#E2DBD0] p-5 space-y-4">
                    <h3 className="font-serif text-xl font-semibold text-[#1B1917]">
                      Présentation du groupe
                    </h3>
                    <div>
                      <label htmlFor="cfg-name" className={labelClass}>
                        Nom du groupe
                      </label>
                      <input
                        id="cfg-name"
                        type="text"
                        required
                        value={groupName}
                        onChange={(e) => setGroupName(e.target.value)}
                        maxLength={LIMITS.groupName.max}
                        className={inputClass}
                      />
                    </div>
                    <div>
                      <label htmlFor="cfg-tagline" className={labelClass}>
                        Phrase d’accroche
                      </label>
                      <input
                        id="cfg-tagline"
                        type="text"
                        value={tagline}
                        onChange={(e) => setTagline(e.target.value)}
                        maxLength={LIMITS.tagline.max}
                        className={inputClass}
                      />
                    </div>
                    <div>
                      <label htmlFor="cfg-desc" className={labelClass}>
                        Description
                      </label>
                      <textarea
                        id="cfg-desc"
                        rows={4}
                        value={description}
                        onChange={(e) => setDescription(e.target.value)}
                        maxLength={LIMITS.description.max}
                        className={inputClass}
                      />
                    </div>
                    <div>
                      <label htmlFor="cfg-welcome" className={labelClass}>
                        Note d’accueil (affichée près du lien)
                      </label>
                      <textarea
                        id="cfg-welcome"
                        rows={2}
                        value={welcomeNote}
                        onChange={(e) => setWelcomeNote(e.target.value)}
                        maxLength={LIMITS.welcomeNote.max}
                        className={inputClass}
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={busy}
                    className="w-full py-3 px-6 bg-[#8F0C12] text-white text-sm font-medium hover:bg-[#6B080D] transition-colors disabled:opacity-60 cursor-pointer"
                  >
                    {busy ? 'Enregistrement...' : 'Enregistrer les modifications'}
                  </button>
                </form>
              )}

              {/* TAB: CONTACTS */}
              {tab === 'contacts' && (
                <div className="space-y-6">
                  <form
                    onSubmit={handleSaveContact}
                    className="bg-white border border-[#E2DBD0] p-5 space-y-4"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="font-serif text-xl font-semibold text-[#1B1917]">
                        {editingContactId ? 'Modifier le numéro' : 'Ajouter un numéro'}
                      </h3>
                      {editingContactId && (
                        <button
                          type="button"
                          onClick={resetContactForm}
                          className="text-xs text-[#5C564E] underline hover:text-[#1B1917] cursor-pointer"
                        >
                          Annuler
                        </button>
                      )}
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label htmlFor="c-label" className={labelClass}>
                          Intitulé
                        </label>
                        <input
                          id="c-label"
                          type="text"
                          required
                          value={contactLabel}
                          onChange={(e) => setContactLabel(e.target.value)}
                          maxLength={LIMITS.contactLabel.max}
                          placeholder="Ligne principale"
                          className={inputClass}
                        />
                      </div>
                      <div>
                        <label htmlFor="c-phone" className={labelClass}>
                          Numéro de téléphone
                        </label>
                        <input
                          id="c-phone"
                          type="tel"
                          required
                          value={contactPhone}
                          onChange={(e) => setContactPhone(e.target.value)}
                          maxLength={LIMITS.phoneNumber.max}
                          placeholder="+228 90 00 00 00"
                          className={`${inputClass} tabular-nums`}
                        />
                      </div>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                      <div className="sm:col-span-2">
                        <label htmlFor="c-role" className={labelClass}>
                          Fonction / précision
                        </label>
                        <input
                          id="c-role"
                          type="text"
                          value={contactRole}
                          onChange={(e) => setContactRole(e.target.value)}
                          maxLength={LIMITS.contactRole.max}
                          placeholder="Accueil & renseignements"
                          className={inputClass}
                        />
                      </div>
                      <div>
                        <label htmlFor="c-order" className={labelClass}>
                          Ordre
                        </label>
                        <input
                          id="c-order"
                          type="number"
                          min={0}
                          max={LIMITS.sortOrder.max}
                          value={contactOrder}
                          onChange={(e) => setContactOrder(Number(e.target.value))}
                          className={`${inputClass} tabular-nums`}
                        />
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-5 pt-1 text-xs text-[#1B1917]">
                      <label className="inline-flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={contactWhatsapp}
                          onChange={(e) => setContactWhatsapp(e.target.checked)}
                          className="accent-[#8F0C12]"
                        />
                        <span>WhatsApp disponible</span>
                      </label>
                      <label className="inline-flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={contactPrimary}
                          onChange={(e) => setContactPrimary(e.target.checked)}
                          className="accent-[#8F0C12]"
                        />
                        <span>Numéro principal</span>
                      </label>
                      <label className="inline-flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={contactPublished}
                          onChange={(e) => setContactPublished(e.target.checked)}
                          className="accent-[#8F0C12]"
                        />
                        <span>Visible publiquement</span>
                      </label>
                    </div>
                    <button
                      type="submit"
                      disabled={busy}
                      className="inline-flex items-center justify-center gap-2 w-full py-2.5 px-5 bg-[#8F0C12] text-white text-sm font-medium hover:bg-[#6B080D] transition-colors disabled:opacity-60 cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                      <span>{editingContactId ? 'Mettre à jour' : 'Ajouter ce numéro'}</span>
                    </button>
                  </form>

                  <div className="space-y-3">
                    <h3 className="text-xs uppercase tracking-[0.14em] text-[#5C564E]">
                      Numéros enregistrés
                    </h3>
                    {contacts.length === 0 ? (
                      <p className="text-sm text-[#5C564E] py-6 text-center border border-[#E2DBD0] bg-white">
                        Aucun numéro enregistré pour le moment.
                      </p>
                    ) : (
                      <div className="divide-y divide-[#E2DBD0] border border-[#E2DBD0] bg-white">
                        {contacts.map((c) => (
                          <div
                            key={c.id}
                            className="p-4 flex items-center justify-between gap-4"
                          >
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-sm font-medium text-[#1B1917]">
                                <span>{c.label}</span>
                                <span className="text-[#5C564E] font-normal tabular-nums">
                                  {c.phoneNumber}
                                </span>
                              </div>
                              <p className="text-xs text-[#5C564E] mt-0.5">
                                {[
                                  c.role,
                                  c.isPrimary ? 'Principal' : '',
                                  c.isWhatsapp ? 'WhatsApp' : '',
                                  c.isPublished ? 'Publié' : 'Masqué',
                                ]
                                  .filter(Boolean)
                                  .join(' · ')}
                              </p>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                              {confirmDeleteContactId === c.id ? (
                                <>
                                  <button
                                    type="button"
                                    disabled={busy}
                                    onClick={() => handleDeleteContact(c.id)}
                                    className="px-2.5 py-1 text-xs bg-[#991B1B] text-white cursor-pointer"
                                  >
                                    Confirmer
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteContactId(null)}
                                    className="px-2.5 py-1 text-xs border border-[#D6CEBE] text-[#5C564E] cursor-pointer"
                                  >
                                    Non
                                  </button>
                                </>
                              ) : (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => startEditContact(c)}
                                    aria-label={`Modifier ${c.label}`}
                                    className="p-2 text-[#5C564E] hover:text-[#8F0C12] hover:bg-[#F1EDE4] transition-colors cursor-pointer"
                                  >
                                    <Edit3 className="w-4 h-4" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteContactId(c.id)}
                                    aria-label={`Supprimer ${c.label}`}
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
              )}

              {/* TAB: SPIRITUAL TIPS */}
              {tab === 'tips' && (
                <div className="space-y-6">
                  {!showTipForm && (
                    <div className="flex flex-wrap items-center gap-3">
                      <button
                        type="button"
                        onClick={() => {
                          resetTipForm();
                          setShowTipForm(true);
                        }}
                        className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#8F0C12] text-white text-sm font-medium hover:bg-[#6B080D] transition-colors cursor-pointer"
                      >
                        <Plus className="w-4 h-4" />
                        <span>Nouvelle astuce</span>
                      </button>
                      {tips.length === 0 && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={handleImportReferenceTips}
                          className="inline-flex items-center gap-2 px-4 py-2.5 border border-[#D6CEBE] bg-white text-sm font-medium text-[#1B1917] hover:bg-[#F1EDE4] transition-colors cursor-pointer disabled:opacity-60"
                        >
                          <Download className="w-4 h-4" />
                          <span>Importer les 6 astuces de référence</span>
                        </button>
                      )}
                    </div>
                  )}

                  {showTipForm && (
                    <form
                      onSubmit={handleSaveTip}
                      className="bg-white border border-[#E2DBD0] p-5 space-y-4"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="font-serif text-xl font-semibold text-[#1B1917]">
                          {editingTipId ? 'Modifier l’astuce' : 'Publier une astuce spirituelle'}
                        </h3>
                        <button
                          type="button"
                          onClick={resetTipForm}
                          className="text-xs text-[#5C564E] underline hover:text-[#1B1917] cursor-pointer"
                        >
                          Annuler
                        </button>
                      </div>
                      <div>
                        <label htmlFor="t-title" className={labelClass}>
                          Titre
                        </label>
                        <input
                          id="t-title"
                          type="text"
                          required
                          value={tipTitle}
                          onChange={(e) => setTipTitle(e.target.value)}
                          maxLength={LIMITS.tipTitle.max}
                          className={inputClass}
                        />
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                        <div>
                          <label htmlFor="t-cat" className={labelClass}>
                            Catégorie
                          </label>
                          <select
                            id="t-cat"
                            value={tipCategory}
                            onChange={(e) => setTipCategory(e.target.value as TipCategory)}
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
                          <label htmlFor="t-img" className={labelClass}>
                            Illustration
                          </label>
                          <select
                            id="t-img"
                            value={tipImageKey}
                            onChange={(e) => setTipImageKey(e.target.value as ImageKey)}
                            className={inputClass}
                          >
                            <option value="none">Aucune (texte sobre)</option>
                            <option value="purification">Eau &amp; sel</option>
                            <option value="paix">Bougie &amp; aube</option>
                            <option value="protection">Sauge &amp; laurier</option>
                            <option value="prosperite">Miel &amp; cannelle</option>
                          </select>
                        </div>
                        <div>
                          <label htmlFor="t-min" className={labelClass}>
                            Lecture (min)
                          </label>
                          <input
                            id="t-min"
                            type="number"
                            min={1}
                            max={60}
                            value={tipReadMinutes}
                            onChange={(e) => setTipReadMinutes(Number(e.target.value))}
                            className={`${inputClass} tabular-nums`}
                          />
                        </div>
                      </div>
                      <div>
                        <label htmlFor="t-tradition" className={labelClass}>
                          Origine / Tradition
                        </label>
                        <input
                          id="t-tradition"
                          type="text"
                          value={tipTradition}
                          onChange={(e) => setTipTradition(e.target.value)}
                          maxLength={LIMITS.tipTradition.max}
                          placeholder="Tradition universelle · Intemporel"
                          className={inputClass}
                        />
                      </div>
                      <div>
                        <label htmlFor="t-excerpt" className={labelClass}>
                          Résumé (affiché sur la carte)
                        </label>
                        <textarea
                          id="t-excerpt"
                          rows={2}
                          required
                          value={tipExcerpt}
                          onChange={(e) => setTipExcerpt(e.target.value)}
                          maxLength={LIMITS.tipExcerpt.max}
                          className={inputClass}
                        />
                      </div>
                      <div>
                        <label htmlFor="t-content" className={labelClass}>
                          Texte complet (séparez les paragraphes par une ligne vide)
                        </label>
                        <textarea
                          id="t-content"
                          rows={5}
                          required
                          value={tipContent}
                          onChange={(e) => setTipContent(e.target.value)}
                          maxLength={LIMITS.tipContent.max}
                          className={inputClass}
                        />
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                          <label htmlFor="t-elements" className={labelClass}>
                            Éléments (un par ligne, max 12)
                          </label>
                          <textarea
                            id="t-elements"
                            rows={3}
                            value={tipElements}
                            onChange={(e) => setTipElements(e.target.value)}
                            className={inputClass}
                          />
                        </div>
                        <div>
                          <label htmlFor="t-steps" className={labelClass}>
                            Étapes (une par ligne, max 12)
                          </label>
                          <textarea
                            id="t-steps"
                            rows={3}
                            value={tipSteps}
                            onChange={(e) => setTipSteps(e.target.value)}
                            className={inputClass}
                          />
                        </div>
                      </div>
                      <div>
                        <label htmlFor="t-quote" className={labelClass}>
                          Citation finale (facultatif)
                        </label>
                        <input
                          id="t-quote"
                          type="text"
                          value={tipClosingQuote}
                          onChange={(e) => setTipClosingQuote(e.target.value)}
                          maxLength={LIMITS.tipClosingQuote.max}
                          className={inputClass}
                        />
                      </div>
                      <div className="flex flex-wrap items-center gap-5 text-xs text-[#1B1917]">
                        <label className="inline-flex items-center gap-2 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={tipFeatured}
                            onChange={(e) => setTipFeatured(e.target.checked)}
                            className="accent-[#8F0C12]"
                          />
                          <span>Mettre à la une</span>
                        </label>
                        <label className="inline-flex items-center gap-2 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={tipPublished}
                            onChange={(e) => setTipPublished(e.target.checked)}
                            className="accent-[#8F0C12]"
                          />
                          <span>Publiée</span>
                        </label>
                      </div>
                      <button
                        type="submit"
                        disabled={busy}
                        className="w-full py-2.5 px-5 bg-[#8F0C12] text-white text-sm font-medium hover:bg-[#6B080D] transition-colors disabled:opacity-60 cursor-pointer"
                      >
                        {busy
                          ? 'Enregistrement...'
                          : editingTipId
                          ? 'Enregistrer l’astuce'
                          : 'Publier l’astuce'}
                      </button>
                    </form>
                  )}

                  <div className="space-y-3">
                    <h3 className="text-xs uppercase tracking-[0.14em] text-[#5C564E]">
                      Astuces enregistrées en ligne
                    </h3>
                    {tips.length === 0 ? (
                      <p className="text-sm text-[#5C564E] py-6 px-4 text-center border border-[#E2DBD0] bg-white leading-relaxed">
                        Aucune astuce personnalisée n’est encore enregistrée. Le site affiche
                        actuellement les 6 astuces de référence.
                      </p>
                    ) : (
                      <div className="divide-y divide-[#E2DBD0] border border-[#E2DBD0] bg-white">
                        {tips.map((t) => (
                          <div key={t.id} className="p-4 flex items-center justify-between gap-4">
                            <div className="min-w-0">
                              <p className="font-serif text-lg font-semibold text-[#1B1917] truncate">
                                {t.title}
                              </p>
                              <p className="text-xs text-[#5C564E] mt-0.5">
                                {[
                                  CATEGORY_LABELS[t.category],
                                  t.featured ? 'À la une' : '',
                                  t.isPublished ? 'Publiée' : 'Brouillon',
                                ]
                                  .filter(Boolean)
                                  .join(' · ')}
                              </p>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                              {confirmDeleteTipId === t.id ? (
                                <>
                                  <button
                                    type="button"
                                    disabled={busy}
                                    onClick={() => handleDeleteTip(t.id)}
                                    className="px-2.5 py-1 text-xs bg-[#991B1B] text-white cursor-pointer"
                                  >
                                    Confirmer
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteTipId(null)}
                                    className="px-2.5 py-1 text-xs border border-[#D6CEBE] text-[#5C564E] cursor-pointer"
                                  >
                                    Non
                                  </button>
                                </>
                              ) : (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => startEditTip(t)}
                                    aria-label={`Modifier ${t.title}`}
                                    className="p-2 text-[#5C564E] hover:text-[#8F0C12] hover:bg-[#F1EDE4] transition-colors cursor-pointer"
                                  >
                                    <Edit3 className="w-4 h-4" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteTipId(t.id)}
                                    aria-label={`Supprimer ${t.title}`}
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
              )}

              {/* TAB: VOICE NOTES */}
              {tab === 'voices' && (
                <AdminVoicesTab
                  user={user}
                  canEdit={canEdit}
                  voices={voices}
                  notify={notify}
                />
              )}

              {/* TAB: AUTHORIZED EDITORS (OWNER ONLY) */}
              {tab === 'team' && isOwner && (
                <div className="space-y-6">
                  <div className="bg-[#F1EDE4] border border-[#E2DBD0] p-4 space-y-1">
                    <p className="text-xs font-semibold text-[#8F0C12]">
                      Contrôle exclusif du propriétaire
                    </p>
                    <p className="text-xs text-[#5C564E] leading-relaxed">
                      Seules les personnes listées ci-dessous (en plus de{' '}
                      <span className="text-[#1B1917] font-medium">{OWNER_EMAIL}</span>) peuvent
                      modifier le lien, les numéros et les astuces. Tous les autres membres restent
                      strictement en lecture seule. Seul vous pouvez ajouter ou retirer des éditeurs.
                    </p>
                  </div>

                  <form
                    onSubmit={handleAddEditor}
                    className="bg-white border border-[#E2DBD0] p-5 space-y-4"
                  >
                    <h3 className="font-serif text-xl font-semibold text-[#1B1917]">
                      Autoriser une personne de confiance
                    </h3>
                    <div>
                      <label htmlFor="ed-email" className={labelClass}>
                        Adresse Google (Gmail)
                      </label>
                      <input
                        id="ed-email"
                        type="email"
                        required
                        value={editorEmail}
                        onChange={(e) => setEditorEmail(e.target.value)}
                        maxLength={LIMITS.editorEmail.max}
                        placeholder="prenom.nom@gmail.com"
                        className={inputClass}
                      />
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label htmlFor="ed-name" className={labelClass}>
                          Nom affiché
                        </label>
                        <input
                          id="ed-name"
                          type="text"
                          required
                          value={editorName}
                          onChange={(e) => setEditorName(e.target.value)}
                          maxLength={LIMITS.editorDisplayName.max}
                          placeholder="Nom complet"
                          className={inputClass}
                        />
                      </div>
                      <div>
                        <label htmlFor="ed-role" className={labelClass}>
                          Rôle
                        </label>
                        <input
                          id="ed-role"
                          type="text"
                          value={editorRoleLabel}
                          onChange={(e) => setEditorRoleLabel(e.target.value)}
                          maxLength={LIMITS.editorRoleLabel.max}
                          placeholder="Modérateur, Co-admin..."
                          className={inputClass}
                        />
                      </div>
                    </div>
                    <button
                      type="submit"
                      disabled={busy}
                      className="inline-flex items-center justify-center gap-2 w-full py-2.5 px-5 bg-[#8F0C12] text-white text-sm font-medium hover:bg-[#6B080D] transition-colors disabled:opacity-60 cursor-pointer"
                    >
                      <UserCheck className="w-4 h-4" />
                      <span>Accorder l’accès en modification</span>
                    </button>
                  </form>

                  <div className="space-y-3">
                    <h3 className="text-xs uppercase tracking-[0.14em] text-[#5C564E]">
                      Personnes autorisées ({editors.length + 1})
                    </h3>
                    <div className="divide-y divide-[#E2DBD0] border border-[#E2DBD0] bg-white">
                      {/* Primary Owner Row */}
                      <div className="p-4 flex items-center justify-between gap-4 bg-[#FBF9F5]">
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-[#1B1917]">Propriétaire principal</p>
                          <p className="text-xs text-[#5C564E] truncate">
                            {OWNER_EMAIL} · Droits complets permanents
                          </p>
                        </div>
                        <span className="text-xs font-medium text-[#8F0C12] whitespace-nowrap">
                          Actif
                        </span>
                      </div>

                      {editors.map((ed) => (
                        <div key={ed.id} className="p-4 flex items-center justify-between gap-4">
                          <div className="min-w-0">
                            <p className="text-sm font-medium text-[#1B1917]">{ed.displayName}</p>
                            <p className="text-xs text-[#5C564E] truncate">
                              {ed.email} · {ed.roleLabel} · {ed.active ? 'Actif' : 'Suspendu'}
                            </p>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            {confirmDeleteEditorId === ed.id ? (
                              <>
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() => handleRemoveEditor(ed)}
                                  className="px-2.5 py-1 text-xs bg-[#991B1B] text-white cursor-pointer"
                                >
                                  Retirer
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteEditorId(null)}
                                  className="px-2.5 py-1 text-xs border border-[#D6CEBE] text-[#5C564E] cursor-pointer"
                                >
                                  Non
                                </button>
                              </>
                            ) : (
                              <>
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() => handleToggleEditor(ed)}
                                  title={ed.active ? 'Suspendre l’accès' : 'Réactiver l’accès'}
                                  aria-label={
                                    ed.active
                                      ? `Suspendre ${ed.displayName}`
                                      : `Réactiver ${ed.displayName}`
                                  }
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs border border-[#D6CEBE] text-[#1B1917] hover:bg-[#F1EDE4] transition-colors cursor-pointer"
                                >
                                  {ed.active ? (
                                    <>
                                      <UserX className="w-3.5 h-3.5" />
                                      <span>Suspendre</span>
                                    </>
                                  ) : (
                                    <>
                                      <UserCheck className="w-3.5 h-3.5 text-[#8F0C12]" />
                                      <span>Réactiver</span>
                                    </>
                                  )}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteEditorId(ed.id)}
                                  aria-label={`Retirer ${ed.displayName}`}
                                  className="p-2 text-[#5C564E] hover:text-[#991B1B] hover:bg-[#FEF2F2] transition-colors cursor-pointer"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </>
                            )}
                          </div>
                        </div>
                      ))}

                      {editors.length === 0 && (
                        <div className="p-4 text-xs text-[#5C564E]">
                          Aucun autre éditeur n’a encore été ajouté. Seul vous pouvez modifier
                          l’application pour l’instant.
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
