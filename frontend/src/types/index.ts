/* Shared TypeScript types for the Hibacu application. */

export interface User {
  id: number;
  name: string;
  family_name?: string | null;
  email: string;
  phone?: string | null;
  avatar_url?: string | null;
  is_active: boolean;
  is_superadmin?: boolean;
  role?: string | null;
  churches?: ChurchRole[];
}

export interface ChurchRole {
  church_id: number;
  church_name: string;
  role: string;
}

export interface Church {
  id: number;
  name: string;
  location?: string | null;
  diocese?: string | null;
  phone?: string | null;
  email?: string | null;
  description?: string | null;
  invite_code: string;
  member_count?: number;
  role?: string;
}

export interface MemberProfile {
  id: number;
  user_id: number;
  church_id: number;
  address?: string | null;
  occupation?: string | null;
  date_of_birth?: string | null;
  marital_status?: "single" | "married" | null;
  anniversary_date?: string | null;
  notes?: string | null;
}

export interface Member {
  id: number;
  name: string;
  family_name?: string | null;
  family_id?: number | null;
  email: string;
  phone?: string | null;
  role?: string | null;
  profile?: MemberProfile | null;
}

export interface DirectoryFamily {
  id: number;
  name: string;
  member_count: number;
}

export interface Family {
  id: number;
  name: string;
  church_id: number;
  members: FamilyMember[];
}

export interface FamilyMember {
  id: number;
  user_id: number;
  user_name?: string | null;
  relationship_type?: string | null;
}

export interface Event {
  id: number;
  church_id: number;
  title: string;
  description?: string | null;
  event_date: string;
  event_time?: string | null;
  end_time?: string | null;
  location?: string | null;
  capacity?: number | null;
  created_by: number;
  event_type: 'global' | 'personal';
  is_private: boolean;
  registration_count?: number;
  is_registered?: boolean;
  creator_name?: string | null;
}

export interface CalendarEvent {
  id: number;
  title: string;
  event_date: string;
  event_time?: string | null;
  end_time?: string | null;
  location?: string | null;
  event_type: 'global' | 'personal';
  is_private: boolean;
  is_registered?: boolean;
  created_by: number;
}

export interface Committee {
  id: number;
  church_id: number;
  name: string;
  description?: string | null;
  member_count?: number;
}

export interface CommitteeMember {
  id: number;
  user_id: number;
  user_name?: string | null;
  role_in_committee: string;
}

export interface FeedPost {
  id: number;
  church_id: number;
  user_id: number;
  author_name?: string | null;
  content: string;
  like_count: number;
  comment_count: number;
  is_liked: boolean;
  created_at?: string | null;
}

export interface FeedComment {
  id: number;
  post_id: number;
  user_id: number;
  author_name?: string | null;
  content: string;
  created_at?: string | null;
}

export interface PrayerRequest {
  id: number;
  church_id: number;
  user_id: number;
  author_name?: string | null;
  title: string;
  content: string;
  is_answered: boolean;
  comment_count: number;
  created_at?: string | null;
}

export interface Message {
  id: number;
  sender_id: number;
  receiver_id: number;
  content: string;
  is_read: boolean;
  created_at?: string | null;
}

export interface Conversation {
  user_id: number;
  user_name: string;
  last_message: string;
  last_message_at?: string | null;
  unread_count: number;
}

export interface Notification {
  id: number;
  church_id?: number | null;
  type: string;
  title: string;
  message?: string | null;
  is_read: boolean;
  reference_id?: number | null;
  created_at?: string | null;
}

export interface Announcement {
  id: number;
  church_id?: number | null;
  committee_id?: number | null;
  committee_name?: string | null;
  user_id: number;
  author_name?: string | null;
  title: string;
  content: string;
  type: string;
  priority: string;
  is_pinned: boolean;
  expiry_date?: string | null;
  created_at?: string | null;
}

export interface NotificationsResponse {
  items: Notification[];
  total: number;
  unread: number;
  page: number;
  per_page: number;
}

export interface ChurchReport {
  total_members: number;
  total_families: number;
  total_events: number;
  total_committees: number;
  total_posts: number;
  total_prayers: number;
}

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  per_page: number;
}

export interface AuthTokens {
  access_token: string;
  refresh_token: string;
  token_type: string;
  user: User;
}

export interface BibleBook {
  id: number;
  book_number: number;
  name: string;
  malayalam_name?: string | null;
  testament: "Old" | "New";
  total_chapters?: number | null;
}

export interface BibleBooksResponse {
  old_testament: BibleBook[];
  new_testament: BibleBook[];
}

export interface BibleVerse {
  id: number;
  book_id: number;
  chapter: number;
  verse: number;
  content: string;
}

export interface BibleChapter {
  book_id: number;
  book_name: string;
  malayalam_name?: string | null;
  testament: "Old" | "New";
  chapter: number;
  total_verses: number;
  verses: BibleVerse[];
}

export interface BibleSearchResult {
  id: number;
  book_id: number;
  book_name: string;
  chapter: number;
  verse: number;
  content: string;
}

export interface BibleSearchResponse {
  items: BibleSearchResult[];
  total: number;
  page: number;
  per_page: number;
  query: string;
}

export interface BibleRandomVerse {
  book_name: string;
  malayalam_name?: string | null;
  chapter: number;
  verse: number;
  content: string;
}

export interface BibleReadingProgress {
  id: number;
  book_id: number;
  book_name: string;
  book_name_malayalam?: string | null;
  testament: string;
  chapter: number;
  verse: number;
  is_completed: boolean;
  last_read_at?: string | null;
  total_chapters?: number | null;
  progress_percent?: number | null;
}

export interface BibleProgressResponse {
  items: BibleReadingProgress[];
  total: number;
  completed_books: number;
  total_books: number;
}

export interface DonationCategory {
  id: string;
  church_id: number;
  name: string;
  description: string | null;
  created_at: string | null;
}

export interface Donation {
  id: string;
  church_id: number;
  member_id: number;
  member_name: string | null;
  family_name: string | null;
  category_id: string;
  category_name: string | null;
  amount: number;
  payment_method: string;
  payment_status: string;
  transaction_id: string | null;
  notes: string | null;
  created_by: number;
  creator_name: string | null;
  created_at: string | null;
  has_receipt: boolean;
  receipt_number: string | null;
}

export interface MyDonation {
  id: string;
  category_name: string;
  amount: number;
  payment_method: string;
  payment_status: string;
  created_at: string | null;
  has_receipt: boolean;
  receipt_number: string | null;
}

export interface DonationStats {
  total_donations: number;
  total_amount: number;
  this_month: number;
  this_month_amount: number;
}
