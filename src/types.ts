import { Timestamp } from 'firebase/firestore';

export type TipCategory =
  | 'protection'
  | 'paix'
  | 'prosperite'
  | 'purification'
  | 'rituels'
  | 'sagesse';

export type ImageKey = 'purification' | 'paix' | 'protection' | 'prosperite' | 'none';

export interface GroupSettings {
  groupName: string;
  tagline: string;
  description: string;
  groupLink: string;
  groupLinkLabel: string;
  platformName: string;
  welcomeNote: string;
  ownerId: string;
  updatedAt?: Timestamp | null;
}

export interface GroupContact {
  id: string;
  label: string;
  phoneNumber: string;
  role: string;
  isWhatsapp: boolean;
  isPrimary: boolean;
  isPublished: boolean;
  sortOrder: number;
  ownerId: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface SpiritualTip {
  id: string;
  title: string;
  category: TipCategory;
  tradition: string;
  readMinutes: number;
  excerpt: string;
  content: string;
  steps: string[];
  elements: string[];
  closingQuote: string;
  imageKey: ImageKey;
  featured: boolean;
  isPublished: boolean;
  ownerId: string;
  isReference?: boolean;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface AuthorizedEditor {
  id: string;
  email: string;
  displayName: string;
  roleLabel: string;
  active: boolean;
  addedBy: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface VoiceNote {
  id: string;
  title: string;
  speaker: string;
  category: TipCategory;
  description: string;
  audioUrl: string;
  durationLabel: string;
  isPublished: boolean;
  ownerId: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export type AccessRole = 'visitor' | 'member' | 'editor' | 'owner';
