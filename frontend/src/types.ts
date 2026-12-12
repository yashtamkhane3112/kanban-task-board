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

export interface BoardDetail {
  id: string;
  ownerId: string;
  name: string;
  description: string;
  createdAt: string;
  updatedAt: string;
  columns: ColumnWithCards[];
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
}

export interface AuthResponse {
  accessToken: string;
  user: User;
}

export type Accent = 'lime' | 'coral' | 'sky' | 'amber';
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
