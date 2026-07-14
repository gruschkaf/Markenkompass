import { FormEvent, useEffect, useState } from 'react';
import { Circle, CircleCheck, CircleDot, Plus, Trash2 } from 'lucide-react';
import { api, formatDateShort, todayIso } from '../api';
import type { Member, Task, TaskStatus } from '../types';
import { Badge, Button, Card, EmptyState, Field, inputCls, MemberChip, Modal, PageTitle } from '../components/ui';

const STATUS: Record<TaskStatus, { label: string; next: TaskStatus }> = {
  open: { label: 'offen', next: 'in_progress' },
  in_progress: { label: 'in Arbeit', next: 'done' },
  done: { label: 'erledigt', next: 'open' },
};

const PRIORITY: Record<string, { label: string; color: string }> = {
  high: { label: 'hoch', color: 'red' },
  medium: { label: 'mittel', color: 'amber' },
  low: { label: 'niedrig', color: 'gray' },
};

export default function TasksPage() {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [members, setMembers] = useState<Member[]>([]);
  const [filter, setFilter] = useState({ assignee: '', status: '', priority: '' });
  const [showForm, setShowForm] = useState(false);

  const load = () => {
    const params = new URLSearchParams();
    if (filter.assignee) params.set('assignee', filter.assignee);
    if (filter.status) params.set('status', filter.status);
    if (filter.priority) params.set('priority', filter.priority);
    api.get<Task[]>(`/tasks?${params}`).then(setTasks).catch(console.error);
  };
  useEffect(load, [filter]);
  useEffect(() => {
    api.get<Member[]>('/members').then(setMembers).catch(console.error);
  }, []);

  const cycleStatus = (t: Task) => {
    api.put(`/tasks/${t.id}`, { status: STATUS[t.status].next }).then(load);
  };

  return (
    <div>
      <PageTitle
        title="Aufgaben"
        action={<Button onClick={() => setShowForm(true)}><span className="inline-flex items-center gap-1.5"><Plus className="h-4 w-4" />Aufgabe</span></Button>}
      />

      {/* Filter */}
      <div className="mb-4 grid grid-cols-3 gap-2 sm:max-w-xl">
        <select className={inputCls} value={filter.assignee} onChange={(e) => setFilter({ ...filter, assignee: e.target.value })}>
          <option value="">Alle Personen</option>
          {members.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
        </select>
        <select className={inputCls} value={filter.status} onChange={(e) => setFilter({ ...filter, status: e.target.value })}>
          <option value="">Alle Status</option>
          <option value="open">offen</option>
          <option value="in_progress">in Arbeit</option>
          <option value="done">erledigt</option>
        </select>
        <select className={inputCls} value={filter.priority} onChange={(e) => setFilter({ ...filter, priority: e.target.value })}>
          <option value="">Alle Prioritäten</option>
          <option value="high">hoch</option>
          <option value="medium">mittel</option>
          <option value="low">niedrig</option>
        </select>
      </div>

      <Card>
        {tasks.length === 0 && <EmptyState text="Keine Aufgaben für diese Filter." />}
        <ul className="divide-y divide-sage-100">
          {tasks.map((t) => (
            <li key={t.id} className={`flex items-center gap-3 px-4 sm:px-5 py-3 ${t.status === 'done' ? 'opacity-50' : ''}`}>
              <button onClick={() => cycleStatus(t)} className="shrink-0 p-1.5" aria-label={`Status: ${STATUS[t.status].label} – tippen zum Weiterschalten`}>
                {t.status === 'done' ? <CircleCheck className="h-6 w-6 text-sage-600" />
                  : t.status === 'in_progress' ? <CircleDot className="h-6 w-6 text-amber-500" />
                  : <Circle className="h-6 w-6 text-gray-300" />}
              </button>
              <div className="min-w-0 flex-1">
                <p className={`font-medium ${t.status === 'done' ? 'line-through' : ''}`}>{t.title}</p>
                <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-gray-500">
                  {t.due_date && (
                    <span className={t.due_date < todayIso() && t.status !== 'done' ? 'text-red-600 font-medium' : ''}>
                      fällig {formatDateShort(t.due_date)}
                    </span>
                  )}
                  {t.assignee_name && <MemberChip name={t.assignee_name} color={t.assignee_color ?? '#888'} />}
                  {t.notes && <span className="truncate max-w-48">{t.notes}</span>}
                </div>
              </div>
              <Badge color={PRIORITY[t.priority].color}>{PRIORITY[t.priority].label}</Badge>
              <button
                onClick={() => api.delete(`/tasks/${t.id}`).then(load)}
                className="rounded-full p-2 text-gray-400 hover:bg-red-50 hover:text-red-600"
                aria-label="Aufgabe löschen"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </li>
          ))}
        </ul>
      </Card>

      {showForm && (
        <TaskForm members={members} onClose={() => setShowForm(false)} onSaved={() => { setShowForm(false); load(); }} />
      )}
    </div>
  );
}

function TaskForm({ members, onClose, onSaved }: { members: Member[]; onClose: () => void; onSaved: () => void }) {
  const [form, setForm] = useState({ title: '', priority: 'medium', due_date: '', assignee_id: '', notes: '' });
  const set = (k: string, v: string) => setForm((f) => ({ ...f, [k]: v }));

  const submit = (e: FormEvent) => {
    e.preventDefault();
    api.post('/tasks', {
      title: form.title,
      priority: form.priority,
      due_date: form.due_date || null,
      assignee_id: form.assignee_id ? Number(form.assignee_id) : null,
      notes: form.notes || null,
    }).then(onSaved).catch((err) => alert(err.message));
  };

  return (
    <Modal title="Neue Aufgabe" onClose={onClose}>
      <form onSubmit={submit}>
        <Field label="Titel *">
          <input className={inputCls} required value={form.title} onChange={(e) => set('title', e.target.value)} />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Priorität">
            <select className={inputCls} value={form.priority} onChange={(e) => set('priority', e.target.value)}>
              <option value="high">hoch</option>
              <option value="medium">mittel</option>
              <option value="low">niedrig</option>
            </select>
          </Field>
          <Field label="Fällig am">
            <input type="date" className={inputCls} value={form.due_date} onChange={(e) => set('due_date', e.target.value)} />
          </Field>
        </div>
        <Field label="Zuständig">
          <select className={inputCls} value={form.assignee_id} onChange={(e) => set('assignee_id', e.target.value)}>
            <option value="">– niemand –</option>
            {members.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
          </select>
        </Field>
        <Field label="Notizen">
          <textarea className={inputCls} rows={2} value={form.notes} onChange={(e) => set('notes', e.target.value)} />
        </Field>
        <div className="mt-2 flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose}>Abbrechen</Button>
          <Button type="submit">Speichern</Button>
        </div>
      </form>
    </Modal>
  );
}
