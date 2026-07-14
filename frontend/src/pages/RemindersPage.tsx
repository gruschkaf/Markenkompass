import { FormEvent, useEffect, useState } from 'react';
import { BellRing, Check, Plus, RefreshCw, Trash2 } from 'lucide-react';
import { api, formatDate, todayIso } from '../api';
import type { Recurrence, Reminder } from '../types';
import { Badge, Button, Card, EmptyState, Field, inputCls, Modal, PageTitle } from '../components/ui';

const RECURRENCE: Record<Recurrence, string> = {
  none: 'einmalig',
  daily: 'täglich',
  weekly: 'wöchentlich',
  monthly: 'monatlich',
};

export default function RemindersPage() {
  const [reminders, setReminders] = useState<Reminder[]>([]);
  const [showForm, setShowForm] = useState(false);

  const load = () => api.get<Reminder[]>('/reminders').then(setReminders).catch(console.error);
  useEffect(() => { load(); }, []);

  const complete = (r: Reminder) => api.post(`/reminders/${r.id}/complete`).then(load);

  const active = reminders.filter((r) => !r.done);
  const done = reminders.filter((r) => r.done);

  return (
    <div>
      <PageTitle
        title="Erinnerungen"
        subtitle="Wiederkehrende Reminder springen nach dem Abhaken auf den nächsten Termin"
        action={<Button onClick={() => setShowForm(true)}><span className="inline-flex items-center gap-1.5"><Plus className="h-4 w-4" />Reminder</span></Button>}
      />

      <Card>
        {active.length === 0 && <EmptyState text="Keine aktiven Erinnerungen." />}
        <ul className="divide-y divide-sage-100">
          {active.map((r) => {
            const overdue = r.due_date <= todayIso();
            return (
              <li key={r.id} className="flex items-center gap-3 px-4 sm:px-5 py-3">
                <BellRing className={`h-6 w-6 shrink-0 ${overdue ? 'text-amber-500' : 'text-gray-300'}`} />
                <div className="min-w-0 flex-1">
                  <p className="font-medium">{r.title}</p>
                  <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-gray-500">
                    <span className={overdue ? 'text-amber-700 font-medium' : ''}>
                      {formatDate(r.due_date)}{r.due_time ? `, ${r.due_time} Uhr` : ''}
                    </span>
                    {r.recurrence !== 'none' && (
                      <Badge color="sage">
                        <span className="inline-flex items-center gap-1"><RefreshCw className="h-3 w-3" />{RECURRENCE[r.recurrence]}</span>
                      </Badge>
                    )}
                    {r.notes && <span className="truncate">{r.notes}</span>}
                  </div>
                </div>
                <Button variant="secondary" className="shrink-0 px-3" onClick={() => complete(r)}>
                  <span className="inline-flex items-center gap-1.5"><Check className="h-4 w-4" />Erledigt</span>
                </Button>
                <button onClick={() => api.delete(`/reminders/${r.id}`).then(load)}
                  className="rounded-full p-2 text-gray-400 hover:bg-red-50 hover:text-red-600" aria-label="Reminder löschen">
                  <Trash2 className="h-4 w-4" />
                </button>
              </li>
            );
          })}
        </ul>
      </Card>

      {done.length > 0 && (
        <Card className="mt-4">
          <p className="px-5 pt-4 text-sm font-medium text-gray-500">Erledigt</p>
          <ul className="divide-y divide-sage-100 opacity-60">
            {done.map((r) => (
              <li key={r.id} className="flex items-center gap-3 px-4 sm:px-5 py-2.5">
                <Check className="h-5 w-5 text-sage-500" />
                <span className="flex-1 line-through">{r.title}</span>
                <button onClick={() => api.delete(`/reminders/${r.id}`).then(load)}
                  className="rounded-full p-2 text-gray-400 hover:bg-red-50 hover:text-red-600" aria-label="Reminder löschen">
                  <Trash2 className="h-4 w-4" />
                </button>
              </li>
            ))}
          </ul>
        </Card>
      )}

      {showForm && <ReminderForm onClose={() => setShowForm(false)} onSaved={() => { setShowForm(false); load(); }} />}
    </div>
  );
}

function ReminderForm({ onClose, onSaved }: { onClose: () => void; onSaved: () => void }) {
  const [form, setForm] = useState({ title: '', due_date: todayIso(), due_time: '', recurrence: 'none', notes: '' });
  const set = (k: string, v: string) => setForm((f) => ({ ...f, [k]: v }));

  const submit = (e: FormEvent) => {
    e.preventDefault();
    api.post('/reminders', {
      ...form,
      due_time: form.due_time || null,
      notes: form.notes || null,
    }).then(onSaved).catch((err) => alert(err.message));
  };

  return (
    <Modal title="Neue Erinnerung" onClose={onClose}>
      <form onSubmit={submit}>
        <Field label="Titel *">
          <input className={inputCls} required value={form.title} onChange={(e) => set('title', e.target.value)} placeholder="z.B. Müll rausbringen" />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Fällig am *">
            <input type="date" className={inputCls} required value={form.due_date} onChange={(e) => set('due_date', e.target.value)} />
          </Field>
          <Field label="Uhrzeit">
            <input type="time" className={inputCls} value={form.due_time} onChange={(e) => set('due_time', e.target.value)} />
          </Field>
        </div>
        <Field label="Wiederholung">
          <select className={inputCls} value={form.recurrence} onChange={(e) => set('recurrence', e.target.value)}>
            {Object.entries(RECURRENCE).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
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
