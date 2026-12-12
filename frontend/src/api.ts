import type { AuthResponse, BoardComment, BoardDetail, BoardSummary, BoardTemplate, Priority, SearchResults, Stats, User } from './types';

const TOKEN_KEY = 'flowboard-token';

export class ApiError extends Error {
  status: number;
  code: string;
  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export function getToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}
export function setToken(token: string | null) {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
}

interface Envelope<T> {
  success: boolean;
  data?: T;
  error?: { code: string; message: string };
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = getToken();
  const res = await fetch(`/api${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(init.headers || {}),
    },
  });
  const body = (await res.json().catch(() => null)) as Envelope<T> | null;
  if (!res.ok || !body?.success) {
    throw new ApiError(res.status, body?.error?.code || 'REQUEST_FAILED', body?.error?.message || `Request failed (${res.status})`);
  }
  return body.data as T;
}

const json = (data: unknown): RequestInit => ({ method: 'POST', body: JSON.stringify(data) });

export const api = {
  async register(name: string, email: string, password: string): Promise<AuthResponse> {
    const data = await request<AuthResponse>('/auth/register', json({ name, email, password }));
    setToken(data.accessToken);
    return data;
  },
  async login(email: string, password: string): Promise<AuthResponse> {
    const data = await request<AuthResponse>('/auth/login', json({ email, password }));
    setToken(data.accessToken);
    return data;
  },
  me(): Promise<User> {
    return request<User>('/auth/me');
  },
  updateMe(name: string): Promise<User> {
    return request<User>('/auth/me', { method: 'PATCH', body: JSON.stringify({ name }) });
  },
  resetDemo(): Promise<BoardDetail> {
    return request<BoardDetail>('/auth/me/reset-demo', json({}));
  },
  getStats(): Promise<Stats> {
    return request<Stats>('/stats');
  },
  changePassword(currentPassword: string, newPassword: string): Promise<{ updated: boolean }> {
    return request<{ updated: boolean }>('/auth/me/password', { method: 'PATCH', body: JSON.stringify({ currentPassword, newPassword }) });
  },
  deleteAccount(): Promise<{ deleted: boolean }> {
    return request<{ deleted: boolean }>('/auth/me', { method: 'DELETE' });
  },
  search(q: string): Promise<SearchResults> {
    return request<SearchResults>(`/search?q=${encodeURIComponent(q)}`);
  },
  getPublicBoard(token: string): Promise<BoardDetail> {
    return request<BoardDetail>(`/public/boards/${encodeURIComponent(token)}`);
  },
  listBoards(): Promise<BoardSummary[]> {
    return request<BoardSummary[]>('/boards');
  },
  createBoard(name: string, description: string, template: BoardTemplate = 'blank'): Promise<BoardDetail> {
    return request<BoardDetail>('/boards', json({ name, description, template }));
  },
  getBoard(boardId: string): Promise<BoardDetail> {
    return request<BoardDetail>(`/boards/${boardId}`);
  },
  updateBoard(boardId: string, name: string, description: string): Promise<BoardDetail> {
    return request<BoardDetail>(`/boards/${boardId}`, { method: 'PATCH', body: JSON.stringify({ name, description }) });
  },
  deleteBoard(boardId: string): Promise<{ deleted: boolean }> {
    return request<{ deleted: boolean }>(`/boards/${boardId}`, { method: 'DELETE' });
  },
  createColumn(boardId: string, title: string): Promise<BoardDetail> {
    return request<BoardDetail>(`/boards/${boardId}/columns`, json({ title }));
  },
  renameColumn(boardId: string, columnId: string, title: string): Promise<BoardDetail> {
    return request<BoardDetail>(`/boards/${boardId}/columns/${columnId}`, { method: 'PATCH', body: JSON.stringify({ title }) });
  },
  deleteColumn(boardId: string, columnId: string): Promise<BoardDetail> {
    return request<BoardDetail>(`/boards/${boardId}/columns/${columnId}`, { method: 'DELETE' });
  },
  duplicateBoard(boardId: string): Promise<BoardDetail> {
    return request<BoardDetail>(`/boards/${boardId}/duplicate`, json({}));
  },
  setShare(boardId: string, enabled: boolean): Promise<{ shareToken: string | null; hasShareLink: boolean }> {
    return request<{ shareToken: string | null; hasShareLink: boolean }>(`/boards/${boardId}/share`, json({ enabled }));
  },
  clearDone(boardId: string): Promise<BoardDetail> {
    return request<BoardDetail>(`/boards/${boardId}/cards/clear-done`, json({}));
  },
  sortColumn(boardId: string, columnId: string, by: 'dueDate' | 'priority'): Promise<BoardDetail> {
    return request<BoardDetail>(`/boards/${boardId}/columns/${columnId}/sort`, json({ by }));
  },
  moveColumn(boardId: string, columnId: string, direction: -1 | 1): Promise<BoardDetail> {
    return request<BoardDetail>(`/boards/${boardId}/columns/${columnId}/move`, json({ direction }));
  },
  createCard(boardId: string, columnId: string, title: string): Promise<BoardDetail> {
    return request<BoardDetail>(`/boards/${boardId}/cards`, json({ columnId, title }));
  },
  updateCard(
    boardId: string,
    cardId: string,
    fields: { title: string; description: string; priority: Priority; dueDate: string | null; labels: string[]; points: number; columnId: string },
  ): Promise<BoardDetail> {
    return request<BoardDetail>(`/boards/${boardId}/cards/${cardId}`, { method: 'PATCH', body: JSON.stringify(fields) });
  },
  deleteCard(boardId: string, cardId: string): Promise<BoardDetail> {
    return request<BoardDetail>(`/boards/${boardId}/cards/${cardId}`, { method: 'DELETE' });
  },
  createComment(boardId: string, cardId: string, body: string): Promise<BoardComment> {
    return request<BoardComment>(`/boards/${boardId}/cards/${cardId}/comments`, json({ body }));
  },
  deleteComment(boardId: string, cardId: string, commentId: string): Promise<{ deleted: boolean }> {
    return request<{ deleted: boolean }>(`/boards/${boardId}/cards/${cardId}/comments/${commentId}`, { method: 'DELETE' });
  },
  duplicateCard(boardId: string, cardId: string): Promise<BoardDetail> {
    return request<BoardDetail>(`/boards/${boardId}/cards/${cardId}/duplicate`, json({}));
  },
  moveCard(boardId: string, cardId: string, targetColumnId: string, targetIndex: number): Promise<BoardDetail> {
    return request<BoardDetail>(`/boards/${boardId}/cards/${cardId}/move`, json({ targetColumnId, targetIndex }));
  },
};
