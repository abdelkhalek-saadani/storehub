export interface UserProfile {
  id: string;
  keycloakId: string;
  email: string;
  firstName: string | null;
  lastName: string | null;
  address: string | null;
  phoneNumber: string | null;
  preferredStoreId: string | null;
  dateOfBirth: string | null; // yyyy-MM-dd
  gender: string | null;
  country: string | null;
  city: string | null;
  postalCode: string | null;
  avatarUpdatedAt: string | null; // null = no photo
}

export interface UpdateProfile {
  firstName: string;
  lastName: string;
  phoneNumber: string | null;
  address: string | null;
  city: string | null;
  postalCode: string | null;
  country: string | null;
  dateOfBirth: string | null;
}

export const AVATAR_SIZE = 256;
export const MAX_SOURCE_BYTES = 10_000_000; // the original file, before it is resized
