import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CalendarPlus, ListPlus, ShoppingCart, Sparkles, MapPin } from 'lucide-react';
import { api, formatDate, formatDateShort } from '../api';
import type { Dashboard } from '../types';
import { Card, CardHeader, Badge, MemberChip, EmptyState } from '../components/ui';

const PRIORITY_BADGE: Record<string, { label: string; color: string }> = {
  high: { label: 'hoch', color: 'red' },
  medium: { label: 'mittel', color: 'amber' },
  low: { label: 'niedrig', color: 'gray' },
};

export default function DashboardPage() {
  const [data, setData] = useState<Dashboard | null>(null);

  useEffect(() => {
    api.get<Dashboard>('/dashboard').then(setData).catch(console.error);
  }, []);

  if (!data) return <p className="text-gray-400">Lade Dashboard…</p>;

  return (
    <div>
      <div className="mb-5">
        <h1 className="text-2xl font-semibold tracking-tight">Guten Tag, Familie Muster</h1>
        <p className="text-sm text-gray-500 mt-0.5">{formatDate(data.date)}</p>
      </div>

      {/* Schnelle Aktionen */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6">
        <QuickAction to="/kalender" icon={<CalendarPlus className="h-5 w-5" />} label="Termin anlegen" />
        <QuickAction to="/aufgaben" icon={<ListPlus className="h-5 w-5" />} label="Aufgabe anlegen" />
        <QuickAction to="/shopping" icon={<ShoppingCart className="h-5 w-5" />} label={`Einkauf (${data.stats.openShoppingItems} offen)`} />
        <QuickAction to="/ki" icon={<Sparkles className="h-5 w-5" />} label="Assistent fragen" />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader title="Heute" />
          {data.todayEvents.length === 0 && <EmptyState text="Heute stehen keine Termine an." />}
          <ul className="divide-y divide-sage-100">
            {data.todayEvents.map((e) => (
              <li key={e.id} className="flex items-start gap-3 px-5 py-3">
                <span className="mt-0.5 w-12 shrink-0 text-sm font-semibold text-sage-700">{e.start_time ?? '—'}</span>
                <div className="min-w-0">
                  <p className="font-medium">{e.title}</p>
                  <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-gray-500">
                    {e.location && <span className="inline-flex items-center gap-1"><MapPin className="h-3.5 w-3.5" />{e.location}</span>}
                    {e.member_name && <MemberChip name={e.member_name} color={e.member_color ?? '#888'} />}
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </Card>

        <Card>
          <CardHeader title="Anstehende Termine" action={<Link to="/kalender" className="text-sm text-sage-600 hover:underline">Kalender</Link>} />
          {data.upcomingEvents.length === 0 && <EmptyState text="Keine weiteren Termine." />}
          <ul className="divide-y divide-sage-100">
            {data.upcomingEvents.map((e) => (
              <li key={e.id} className="flex items-start gap-3 px-5 py-3">
                <span className="mt-0.5 w-12 shrink-0 text-sm font-semibold text-sage-700">{formatDateShort(e.date)}</span>
                <div className="min-w-0">
                  <p className="font-medium">{e.title}</p>
                  <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-gray-500">
                    {e.start_time && <span>{e.start_time} Uhr</span>}
                    {e.member_name && <MemberChip name={e.member_name} color={e.member_color ?? '#888'} />}
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </Card>

        <Card>
          <CardHeader title="Offene Aufgaben" action={<Link to="/aufgaben" className="text-sm text-sage-600 hover:underline">Alle Aufgaben</Link>} />
          {data.openTasks.length === 0 && <EmptyState text="Alles erledigt!" />}
          <ul className="divide-y divide-sage-100">
            {data.openTasks.map((t) => (
              <li key={t.id} className="flex items-center justify-between gap-3 px-5 py-3">
                <div className="min-w-0">
                  <p className="font-medium truncate">{t.title}</p>
                  <div className="mt-0.5 flex flex-wrap items-center gap-x-3 text-xs text-gray-500">
                    {t.due_date && <span>fällig {formatDateShort(t.due_date)}</span>}
                    {t.assignee_name && <MemberChip name={t.assignee_name} color={t.assignee_color ?? '#888'} />}
                  </div>
                </div>
                <Badge color={PRIORITY_BADGE[t.priority].color}>{PRIORITY_BADGE[t.priority].label}</Badge>
              </li>
            ))}
          </ul>
        </Card>

        <Card>
          <CardHeader title="Wichtige Erinnerungen" action={<Link to="/reminder" className="text-sm text-sage-600 hover:underline">Alle Reminder</Link>} />
          {data.dueReminders.length === 0 && <EmptyState text="Nichts fällig – alles im grünen Bereich." />}
          <ul className="divide-y divide-sage-100">
            {data.dueReminders.map((r) => (
              <li key={r.id} className="flex items-center justify-between gap-3 px-5 py-3">
                <p className="font-medium">{r.title}</p>
                <span className="text-xs text-gray-500 shrink-0">
                  {formatDateShort(r.due_date)}{r.due_time ? `, ${r.due_time}` : ''}
                </span>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </div>
  );
}

function QuickAction({ to, icon, label }: { to: string; icon: React.ReactNode; label: string }) {
  return (
    <Link
      to={to}
      className="flex items-center gap-2.5 rounded-2xl bg-white border border-sage-100 px-4 py-3.5 text-sm font-medium shadow-sm hover:bg-sage-100 transition-colors min-h-14"
    >
      <span className="text-sage-600">{icon}</span>
      <span className="truncate">{label}</span>
    </Link>
  );
}
