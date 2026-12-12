export type Priority = 'low' | 'medium' | 'high' | 'urgent';

export interface User {
  id: string;
  name: string;
  email: string;
  createdAt: string;
}

export interface Card {
  id: string;
  boardId: string;
  columnId: string;
  title: string;
  description: string;
  priority: Priority;
  dueDate: string | null;
  labels: string[];
  points: number;
  position: number;
  createdAt: string;
  updatedAt: string;
}

export interface ColumnWithCards {
  id: string;
  boardId: string;
  title: string;
  position: number;
  cards: Card[];
}

export interface BoardComment {
  id: string;
  boardId: string;
  cardId: string;
  authorId: string;
  authorName: string;
  body: string;
  createdAt: string;
}

export interface BoardDetail {
  id: string;
  ownerId: string;
  name: string;
  description: string;
  hasShareLink: boolean;
  createdAt: string;
  updatedAt: string;
  columns: ColumnWithCards[];
  comments: BoardComment[];
}

export interface BoardSummary {
  id: string;
  ownerId: string;
  name: string;
  description: string;
  createdAt: string;
  updatedAt: string;
  columnCount: number;
  cardCount: number;
  doneCount: number;
  hasShareLink?: boolean;
}

export interface SearchResults {
  cards: Array<Card & { boardName: string; columnTitle: string }>;
  boards: BoardSummary[];
}

export interface AuthResponse {
  accessToken: string;
  user: User;
}

export type Accent = 'mint' | 'coral' | 'sky' | 'amber';
export type DarkBg = 'midnight' | 'charcoal' | 'black' | 'forest' | 'teal';
export const DARK_BGS: Array<{ key: DarkBg; label: string; hex: string }> = [
  { key: 'midnight', label: 'Midnight Ink', hex: '#0B1220' },
  { key: 'charcoal', label: 'Warm Charcoal', hex: '#171512' },
  { key: 'black', label: 'True Black', hex: '#050505' },
  { key: 'forest', label: 'Deep Forest', hex: '#0B1F16' },
  { key: 'teal', label: 'Lighter Teal', hex: '#0E2E3B' },
];
export type BoardTemplate = 'blank' | 'study' | 'project' | 'content' | 'sprint';
export type AppView = 'overview' | 'board' | 'insights' | 'settings';

export interface UpcomingItem {
  id: string;
  title: string;
  dueDate: string;
  priority: Priority;
  boardId: string;
  boardName: string;
  columnTitle: string;
}

export interface Stats {
  totalBoards: number;
  totalCards: number;
  doneCount: number;
  overdueCount: number;
  totalPoints: number;
  donePoints: number;
  byPriority: Record<Priority, number>;
  byColumn: Array<{ title: string; count: number }>;
  boards: BoardSummary[];
  upcoming: UpcomingItem[];
}
