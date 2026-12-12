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
export type BoardTemplate = 'blank' | 'study' | 'project' | 'content';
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
  byPriority: Record<Priority, number>;
  byColumn: Array<{ title: string; count: number }>;
  boards: BoardSummary[];
  upcoming: UpcomingItem[];
}
