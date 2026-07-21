export interface Member {
  id: number;
  name: string;
  role: 'adult' | 'child';
  color: string;
}

export interface Event {
  id: number;
  title: string;
  date: string;
  start_time: string | null;
  end_time: string | null;
  location: string | null;
  member_id: number | null;
  notes: string | null;
  member_name?: string | null;
  member_color?: string | null;
  source?: 'local' | 'feed';
  feed_name?: string | null;
  feed_color?: string | null;
}

export interface CalendarFeed {
  id: number;
  name: string;
  url: string;
  color: string;
  last_synced: string | null;
  last_status: string | null;
  event_count: number;
}

export type TaskStatus = 'open' | 'in_progress' | 'done';
export type TaskPriority = 'low' | 'medium' | 'high';

export interface Task {
  id: number;
  title: string;
  status: TaskStatus;
  priority: TaskPriority;
  due_date: string | null;
  assignee_id: number | null;
  notes: string | null;
  assignee_name?: string | null;
  assignee_color?: string | null;
}

export interface ShoppingItem {
  id: number;
  list_id: number;
  name: string;
  quantity: number | null;
  unit: string | null;
  done: 0 | 1;
}

export interface ShoppingList {
  id: number;
  name: string;
  items: ShoppingItem[];
}

export type MealCategory = 'schnell' | 'einfach' | 'wenig_zutaten' | 'familienklassiker' | 'vegetarisch';

export interface Meal {
  id: number;
  name: string;
  category: MealCategory;
  time_minutes: number;
  ingredients: string[];
  notes: string | null;
}

export type DocCategory = 'schule' | 'gesundheit' | 'vertraege' | 'haushalt' | 'finanzen';

export interface Doc {
  id: number;
  title: string;
  category: DocCategory;
  description: string | null;
  review_date: string | null;
  file_name: string | null;
  created_at: string;
}

export type IdeaStatus = 'open' | 'in_progress' | 'done' | 'discarded';

export interface IdeaVote {
  id: number;
  idea_id: number;
  member_id: number;
  vote: -1 | 0 | 1;
  member_name: string;
  member_color: string;
}

export interface Idea {
  id: number;
  title: string;
  description: string | null;
  status: IdeaStatus;
  created_at: string;
  votes: IdeaVote[];
}

export type Recurrence = 'none' | 'daily' | 'weekly' | 'monthly';

export interface Reminder {
  id: number;
  title: string;
  due_date: string;
  due_time: string | null;
  recurrence: Recurrence;
  notes: string | null;
  done: 0 | 1;
}

export interface ChatMessage {
  id: number;
  role: 'user' | 'assistant';
  content: string;
  created_at: string;
}

export interface Dashboard {
  date: string;
  todayEvents: Event[];
  upcomingEvents: Event[];
  openTasks: Task[];
  dueReminders: Reminder[];
  stats: { openShoppingItems: number; openIdeas: number };
}
