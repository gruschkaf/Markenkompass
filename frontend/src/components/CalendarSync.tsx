import { FormEvent, useEffect, useState } from 'react';
import { Check, Copy, Download, RefreshCw, Rss, Trash2, Upload } from 'lucide-react';
import { api } from '../api';
import type { CalendarFeed } from '../types';
import { Button, Field, inputCls, Modal } from './ui';

const FEED_COLORS = ['#5B6FA8', '#4A7A6F', '#C08552', '#8A6FA8', '#B4654A', '#3B6359'];

export default function CalendarSync({ onClose, onChanged }: { onClose: () => void; onChanged: () => void }) {
  const [feeds, setFeeds] = useState<CalendarFeed[]>([]);
  const [copied, setCopied] = useState(false);
  const [syncing, setSyncing] = useState<number | null>(null);
  const [msg, setMsg] = useState<string>('');
  const [exportToken, setExportToken] = useState<string>('');

  // Das Token erlaubt externen Kalender-Apps den Zugriff auf den Export trotz Login.
  const tokenParam = exportToken ? `?token=${encodeURIComponent(exportToken)}` : '';
  const exportUrl = `${window.location.origin}/api/calendar/export.ics${tokenParam}`;
  const webcalUrl = exportUrl.replace(/^https?:\/\//, 'webcal://');

  const loadFeeds = () => api.get<CalendarFeed[]>('/calendar/feeds').then(setFeeds).catch(console.error);
  useEffect(() => {
    loadFeeds();
    api.get<{ exportToken: string | null }>('/auth/me').then((r) => setExportToken(r.exportToken ?? '')).catch(() => {});
  }, []);

  const copy = () => {
    navigator.clipboard?.writeText(exportUrl).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  };

  const sync = (id: number) => {
    setSyncing(id);
    api.post<{ event_count: number }>(`/calendar/feeds/${id}/sync`)
      .then((r) => setMsg(`Synchronisiert: ${r.event_count} Termine.`))
      .catch((e) => setMsg(e.message))
      .finally(() => { setSyncing(null); loadFeeds(); onChanged(); });
  };

  const removeFeed = (id: number) => {
    if (!confirm('Kalender-Abo entfernen? Die daraus importierten Termine werden gelöscht.')) return;
    api.delete(`/calendar/feeds/${id}`).then(() => { loadFeeds(); onChanged(); });
  };

  return (
    <Modal title="Kalender synchronisieren" onClose={onClose}>
      {/* Export: eigenen Kalender abonnieren */}
      <section className="mb-6">
        <h4 className="mb-1 flex items-center gap-2 font-semibold"><Rss className="h-4 w-4 text-sage-600" />Diesen Kalender abonnieren</h4>
        <p className="mb-2 text-sm text-gray-500">
          Füge diese Adresse in Google Kalender, Apple Kalender oder Outlook als abonnierten Kalender („per URL") ein.
          Neue Termine erscheinen dann automatisch dort.
        </p>
        <div className="flex gap-2">
          <input readOnly value={exportUrl} className={`${inputCls} font-mono text-xs`} onFocus={(e) => e.target.select()} />
          <Button variant="secondary" className="shrink-0 px-3" onClick={copy}>
            {copied ? <Check className="h-5 w-5" /> : <Copy className="h-5 w-5" />}
          </Button>
        </div>
        <div className="mt-2 flex flex-wrap gap-2">
          <a href={exportUrl} download="family-life-os.ics"
            className="inline-flex items-center gap-1.5 rounded-xl bg-sage-100 px-3.5 py-2 text-sm font-medium text-sage-800 hover:bg-sage-200 min-h-10">
            <Download className="h-4 w-4" />.ics herunterladen
          </a>
          <a href={webcalUrl}
            className="inline-flex items-center gap-1.5 rounded-xl bg-sage-100 px-3.5 py-2 text-sm font-medium text-sage-800 hover:bg-sage-200 min-h-10">
            In Kalender-App öffnen
          </a>
        </div>
      </section>

      {/* Abonnierte externe Kalender */}
      <section className="mb-6 border-t border-sage-100 pt-5">
        <h4 className="mb-1 flex items-center gap-2 font-semibold"><Download className="h-4 w-4 text-sage-600" />Externe Kalender abonnieren</h4>
        <p className="mb-3 text-sm text-gray-500">
          Füge die geheime iCal-Adresse eines Google-Kalenders (Einstellungen → „Geheime Adresse im iCal-Format") oder
          eines anderen Kalenders ein. Die Termine erscheinen im Familienkalender.
        </p>

        {feeds.length > 0 && (
          <ul className="mb-3 space-y-2">
            {feeds.map((f) => (
              <li key={f.id} className="flex items-center gap-3 rounded-xl border border-sage-100 px-3 py-2.5">
                <span className="h-3 w-3 shrink-0 rounded-full" style={{ backgroundColor: f.color }} />
                <div className="min-w-0 flex-1">
                  <p className="font-medium truncate">{f.name}</p>
                  <p className="text-xs text-gray-400 truncate">
                    {f.event_count} Termine
                    {f.last_status ? ` · ${f.last_status}` : ''}
                  </p>
                </div>
                <button onClick={() => sync(f.id)} disabled={syncing === f.id}
                  className="rounded-full p-2 text-gray-400 hover:bg-sage-100 hover:text-sage-700 disabled:opacity-40" aria-label="Synchronisieren">
                  <RefreshCw className={`h-4 w-4 ${syncing === f.id ? 'animate-spin' : ''}`} />
                </button>
                <button onClick={() => removeFeed(f.id)}
                  className="rounded-full p-2 text-gray-400 hover:bg-red-50 hover:text-red-600" aria-label="Abo entfernen">
                  <Trash2 className="h-4 w-4" />
                </button>
              </li>
            ))}
          </ul>
        )}

        <FeedForm onAdded={(warning) => { setMsg(warning ?? 'Kalender abonniert.'); loadFeeds(); onChanged(); }} />
      </section>

      {/* Einmaliger Import */}
      <section className="border-t border-sage-100 pt-5">
        <h4 className="mb-1 flex items-center gap-2 font-semibold"><Upload className="h-4 w-4 text-sage-600" />Termine einmalig importieren</h4>
        <p className="mb-2 text-sm text-gray-500">
          Inhalt einer .ics-Datei einfügen. Die Termine werden als lokale Familientermine übernommen (kein Abo).
        </p>
        <ImportForm onImported={(n) => { setMsg(`${n} Termine importiert.`); onChanged(); }} />
      </section>

      {msg && <p className="mt-4 rounded-xl bg-emerald-50 px-4 py-2.5 text-sm text-emerald-800">{msg}</p>}
    </Modal>
  );
}

function FeedForm({ onAdded }: { onAdded: (warning?: string) => void }) {
  const [form, setForm] = useState({ name: '', url: '', color: FEED_COLORS[0] });
  const [busy, setBusy] = useState(false);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!form.name.trim() || !form.url.trim()) return;
    setBusy(true);
    api.post<{ warning?: string }>('/calendar/feeds', form)
      .then((r) => { setForm({ name: '', url: '', color: FEED_COLORS[0] }); onAdded(r.warning); })
      .catch((err) => alert(err.message))
      .finally(() => setBusy(false));
  };

  return (
    <form onSubmit={submit}>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Name"><input className={inputCls} placeholder="z.B. Bens Arbeit" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></Field>
        <Field label="Farbe">
          <div className="flex gap-1.5 pt-1">
            {FEED_COLORS.map((c) => (
              <button key={c} type="button" onClick={() => setForm({ ...form, color: c })}
                className={`h-8 w-8 rounded-full ${form.color === c ? 'ring-2 ring-offset-2 ring-sage-600' : ''}`}
                style={{ backgroundColor: c }} aria-label={`Farbe ${c}`} />
            ))}
          </div>
        </Field>
      </div>
      <Field label="iCal-URL (.ics oder webcal://)">
        <input className={`${inputCls} font-mono text-xs`} placeholder="https://calendar.google.com/…/basic.ics"
          value={form.url} onChange={(e) => setForm({ ...form, url: e.target.value })} />
      </Field>
      <Button type="submit" className="w-full">{busy ? 'Synchronisiere…' : 'Kalender abonnieren'}</Button>
    </form>
  );
}

function ImportForm({ onImported }: { onImported: (n: number) => void }) {
  const [ics, setIcs] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!ics.trim()) return;
    setBusy(true);
    api.post<{ imported: number }>('/calendar/import', { ics })
      .then((r) => { setIcs(''); onImported(r.imported); })
      .catch((err) => alert(err.message))
      .finally(() => setBusy(false));
  };

  return (
    <form onSubmit={submit}>
      <textarea className={`${inputCls} font-mono text-xs`} rows={3}
        placeholder="BEGIN:VCALENDAR…" value={ics} onChange={(e) => setIcs(e.target.value)} />
      <div className="mt-2 flex justify-end">
        <Button type="submit" variant="secondary">{busy ? 'Importiere…' : 'Importieren'}</Button>
      </div>
    </form>
  );
}
