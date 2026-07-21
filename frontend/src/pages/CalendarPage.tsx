import { FormEvent, useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, MapPin, Plus, Rss, Trash2 } from 'lucide-react';
import { api, formatDate, MONTHS, todayIso } from '../api';
import type { Event, Member } from '../types';
import { Badge, Button, Card, EmptyState, Field, inputCls, MemberChip, Modal, PageTitle } from '../components/ui';
import CalendarSync from '../components/CalendarSync';

function monthRange(year: number, month: number) {
  const first = new Date(year, month, 1);
  const last = new Date(year, month + 1, 0);
  const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  return { from: iso(first), to: iso(last), days: last.getDate(), firstWeekday: (first.getDay() + 6) % 7 };
}

export default function CalendarPage() {
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth());
  const [events, setEvents] = useState<Event[]>([]);
  const [members, setMembers] = useState<Member[]>([]);
  const [selectedDay, setSelectedDay] = useState<string>(todayIso());
  const [showForm, setShowForm] = useState(false);
  const [showSync, setShowSync] = useState(false);

  const range = useMemo(() => monthRange(year, month), [year, month]);

  const load = () => {
    api.get<Event[]>(`/events?from=${range.from}&to=${range.to}`).then(setEvents).catch(console.error);
  };
  useEffect(load, [range.from, range.to]);
  useEffect(() => {
    api.get<Member[]>('/members').then(setMembers).catch(console.error);
  }, []);

  const byDay = useMemo(() => {
    const map = new Map<string, Event[]>();
    for (const e of events) {
      map.set(e.date, [...(map.get(e.date) ?? []), e]);
    }
    return map;
  }, [events]);

  const prevMonth = () => (month === 0 ? (setMonth(11), setYear(year - 1)) : setMonth(month - 1));
  const nextMonth = () => (month === 11 ? (setMonth(0), setYear(year + 1)) : setMonth(month + 1));

  const dayIso = (day: number) => `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  const dayEvents = byDay.get(selectedDay) ?? [];

  return (
    <div>
      <PageTitle
        title="Kalender"
        subtitle="Familienkalender mit iCal-Sync für Google, Apple & Outlook"
        action={
          <div className="flex gap-2">
            <Button variant="secondary" onClick={() => setShowSync(true)}>
              <span className="inline-flex items-center gap-1.5"><Rss className="h-4 w-4" />Sync</span>
            </Button>
            <Button onClick={() => setShowForm(true)}>
              <span className="inline-flex items-center gap-1.5"><Plus className="h-4 w-4" />Termin</span>
            </Button>
          </div>
        }
      />

      <div className="grid gap-4 lg:grid-cols-[1.4fr_1fr]">
        <Card className="p-4">
          <div className="flex items-center justify-between mb-3">
            <button onClick={prevMonth} className="rounded-full p-2.5 hover:bg-sage-100" aria-label="Voriger Monat"><ChevronLeft className="h-5 w-5" /></button>
            <h2 className="text-base font-semibold">{MONTHS[month]} {year}</h2>
            <button onClick={nextMonth} className="rounded-full p-2.5 hover:bg-sage-100" aria-label="Nächster Monat"><ChevronRight className="h-5 w-5" /></button>
          </div>
          <div className="grid grid-cols-7 text-center text-xs font-medium text-gray-500 mb-1">
            {['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'].map((d) => <div key={d} className="py-1">{d}</div>)}
          </div>
          <div className="grid grid-cols-7 gap-1">
            {Array.from({ length: range.firstWeekday }).map((_, i) => <div key={`pad-${i}`} />)}
            {Array.from({ length: range.days }).map((_, i) => {
              const day = i + 1;
              const iso = dayIso(day);
              const has = byDay.has(iso);
              const isToday = iso === todayIso();
              const isSelected = iso === selectedDay;
              return (
                <button
                  key={day}
                  onClick={() => setSelectedDay(iso)}
                  className={`relative aspect-square rounded-xl text-sm min-h-10 transition-colors ${
                    isSelected ? 'bg-sage-600 text-white font-semibold'
                    : isToday ? 'bg-sage-100 font-semibold'
                    : 'hover:bg-sage-100'
                  }`}
                >
                  {day}
                  {has && <span className={`absolute bottom-1.5 left-1/2 -translate-x-1/2 h-1.5 w-1.5 rounded-full ${isSelected ? 'bg-white' : 'bg-sage-500'}`} />}
                </button>
              );
            })}
          </div>
        </Card>

        <Card>
          <div className="px-5 pt-4 pb-2">
            <h2 className="text-base font-semibold">{formatDate(selectedDay)}</h2>
          </div>
          {dayEvents.length === 0 && <EmptyState text="Keine Termine an diesem Tag." />}
          <ul className="divide-y divide-sage-100">
            {dayEvents.map((e) => (
              <li key={e.id} className="px-5 py-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-start gap-2.5">
                    {e.source === 'feed' && (
                      <span className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: e.feed_color ?? '#5B6FA8' }} />
                    )}
                    <div>
                      <p className="font-medium">{e.title}</p>
                      <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-gray-500">
                        {e.start_time && <span>{e.start_time}{e.end_time ? `–${e.end_time}` : ''} Uhr</span>}
                        {e.location && <span className="inline-flex items-center gap-1"><MapPin className="h-3.5 w-3.5" />{e.location}</span>}
                        {e.member_name && <MemberChip name={e.member_name} color={e.member_color ?? '#888'} />}
                        {e.source === 'feed' && e.feed_name && <Badge color="sage">{e.feed_name}</Badge>}
                      </div>
                      {e.notes && <p className="mt-1 text-xs text-gray-500">{e.notes}</p>}
                    </div>
                  </div>
                  {e.source !== 'feed' && (
                    <button
                      onClick={() => api.delete(`/events/${e.id}`).then(load)}
                      className="rounded-full p-2 text-gray-400 hover:bg-red-50 hover:text-red-600"
                      aria-label="Termin löschen"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </Card>
      </div>

      {showForm && (
        <EventForm
          members={members}
          defaultDate={selectedDay}
          onClose={() => setShowForm(false)}
          onSaved={() => { setShowForm(false); load(); }}
        />
      )}

      {showSync && <CalendarSync onClose={() => setShowSync(false)} onChanged={load} />}
    </div>
  );
}

function EventForm({ members, defaultDate, onClose, onSaved }: {
  members: Member[]; defaultDate: string; onClose: () => void; onSaved: () => void;
}) {
  const [form, setForm] = useState({
    title: '', date: defaultDate, start_time: '', end_time: '', location: '', member_id: '', notes: '',
  });
  const set = (k: string, v: string) => setForm((f) => ({ ...f, [k]: v }));

  const submit = (e: FormEvent) => {
    e.preventDefault();
    api.post('/events', {
      ...form,
      start_time: form.start_time || null,
      end_time: form.end_time || null,
      location: form.location || null,
      member_id: form.member_id ? Number(form.member_id) : null,
      notes: form.notes || null,
    }).then(onSaved).catch((err) => alert(err.message));
  };

  return (
    <Modal title="Neuer Termin" onClose={onClose}>
      <form onSubmit={submit}>
        <Field label="Titel *">
          <input className={inputCls} required value={form.title} onChange={(e) => set('title', e.target.value)} />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Datum *">
            <input type="date" className={inputCls} required value={form.date} onChange={(e) => set('date', e.target.value)} />
          </Field>
          <Field label="Verantwortlich">
            <select className={inputCls} value={form.member_id} onChange={(e) => set('member_id', e.target.value)}>
              <option value="">– niemand –</option>
              {members.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
            </select>
          </Field>
          <Field label="Beginn">
            <input type="time" className={inputCls} value={form.start_time} onChange={(e) => set('start_time', e.target.value)} />
          </Field>
          <Field label="Ende">
            <input type="time" className={inputCls} value={form.end_time} onChange={(e) => set('end_time', e.target.value)} />
          </Field>
        </div>
        <Field label="Ort">
          <input className={inputCls} value={form.location} onChange={(e) => set('location', e.target.value)} />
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
