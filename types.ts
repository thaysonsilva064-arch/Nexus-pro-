
export interface User {
  id: string;
  username: string;
  email: string;
  bio: string;
  avatar: string;
  followers: string[]; // array of user IDs
  following: string[]; // array of user IDs
  likes: number;
  isOnline: boolean;
  isDeleted: boolean;
  blockedUsers: string[];
  lastSeen: number;
}

export interface Message {
  id: string;
  senderId: string;
  receiverId: string;
  text: string;
  timestamp: number;
  isRead: boolean;
  deletedFor: string[]; // Array of IDs who deleted it
}

export interface BanInfo {
  userId: string;
  reason: string;
  bannedAt: number;
  expiresAt: number | 'permanent';
}

export interface Announcement {
  id: string;
  text: string;
  expiresAt: number;
  active: boolean;
}

export interface AppConfig {
  theme: 'default' | 'christmas' | 'halloween';
  musicUrl: string;
  isPlayingMusic: boolean;
  adminPassword: string;
}

export type AppEvent = 'NONE' | 'CHRISTMAS' | 'HALLOWEEN';
