export const AVATAR_SIZE = 512;
export const MAX_SOURCE_BYTES = 10 * 1024 * 1024;

export interface Store {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  address: string | null;
  avatarUpdatedAt: string | null;
}

export type UpdateStore = Pick<Store, 'name' | 'description' | 'address'>;

// I will use this in frontend too
export const storeAvatarUrl = (s: { slug: string; avatarUpdatedAt: string | null }) =>
  s.avatarUpdatedAt
    ? `/api/stores/by-slug/${s.slug}/avatar?v=${encodeURIComponent(s.avatarUpdatedAt)}`
    : null;
