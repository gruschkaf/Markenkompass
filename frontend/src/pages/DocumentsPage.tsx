import { FormEvent, useEffect, useState } from 'react';
import { FileText, Plus, Trash2, Upload } from 'lucide-react';
import { api, formatDateShort, todayIso } from '../api';
import type { Doc, DocCategory } from '../types';
import { Badge, Button, Card, EmptyState, Field, inputCls, Modal, PageTitle } from '../components/ui';

const CATEGORIES: Array<{ value: DocCategory; label: string; color: string }> = [
  { value: 'schule', label: 'Schule', color: 'blue' },
  { value: 'gesundheit', label: 'Gesundheit', color: 'green' },
  { value: 'vertraege', label: 'Verträge', color: 'amber' },
  { value: 'haushalt', label: 'Haushalt', color: 'sage' },
  { value: 'finanzen', label: 'Finanzen', color: 'red' },
];

export default function DocumentsPage() {
  const [docs, setDocs] = useState<Doc[]>([]);
  const [category, setCategory] = useState<DocCategory | ''>('');
  const [showForm, setShowForm] = useState(false);

  const load = () =>
    api.get<Doc[]>(`/documents${category ? `?category=${category}` : ''}`).then(setDocs).catch(console.error);
  useEffect(() => { load(); }, [category]);

  return (
    <div>
      <PageTitle
        title="Dokumente"
        subtitle="Aktuell nur Metadaten – der Datei-Upload folgt in einer späteren Version"
        action={<Button onClick={() => setShowForm(true)}><span className="inline-flex items-center gap-1.5"><Plus className="h-4 w-4" />Dokument</span></Button>}
      />

      <div className="mb-4 flex flex-wrap gap-1.5">
        <button onClick={() => setCategory('')}
          className={`rounded-full px-3.5 py-2 text-sm font-medium min-h-10 ${category === '' ? 'bg-sage-600 text-white' : 'bg-white border border-sage-200 hover:bg-sage-100'}`}>
          Alle
        </button>
        {CATEGORIES.map((c) => (
          <button key={c.value} onClick={() => setCategory(c.value)}
            className={`rounded-full px-3.5 py-2 text-sm font-medium min-h-10 ${category === c.value ? 'bg-sage-600 text-white' : 'bg-white border border-sage-200 hover:bg-sage-100'}`}>
            {c.label}
          </button>
        ))}
      </div>

      <Card>
        {docs.length === 0 && <EmptyState text="Keine Dokumente in dieser Kategorie." />}
        <ul className="divide-y divide-sage-100">
          {docs.map((d) => {
            const cat = CATEGORIES.find((c) => c.value === d.category)!;
            const reviewDue = d.review_date && d.review_date <= todayIso();
            return (
              <li key={d.id} className="flex items-center gap-3 px-4 sm:px-5 py-3">
                <FileText className="h-6 w-6 shrink-0 text-sage-500" />
                <div className="min-w-0 flex-1">
                  <p className="font-medium">{d.title}</p>
                  <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-gray-500">
                    <Badge color={cat.color}>{cat.label}</Badge>
                    {d.description && <span className="truncate">{d.description}</span>}
                    {d.review_date && (
                      <span className={reviewDue ? 'text-red-600 font-medium' : ''}>
                        prüfen bis {formatDateShort(d.review_date)}
                      </span>
                    )}
                  </div>
                </div>
                <button
                  title="Upload folgt in einer späteren Version"
                  className="rounded-full p-2 text-gray-300 cursor-not-allowed"
                  aria-label="Upload (Platzhalter)"
                >
                  <Upload className="h-4 w-4" />
                </button>
                <button onClick={() => api.delete(`/documents/${d.id}`).then(load)}
                  className="rounded-full p-2 text-gray-400 hover:bg-red-50 hover:text-red-600" aria-label="Dokument löschen">
                  <Trash2 className="h-4 w-4" />
                </button>
              </li>
            );
          })}
        </ul>
      </Card>

      {showForm && <DocForm onClose={() => setShowForm(false)} onSaved={() => { setShowForm(false); load(); }} />}
    </div>
  );
}

function DocForm({ onClose, onSaved }: { onClose: () => void; onSaved: () => void }) {
  const [form, setForm] = useState({ title: '', category: 'haushalt', description: '', review_date: '' });
  const set = (k: string, v: string) => setForm((f) => ({ ...f, [k]: v }));

  const submit = (e: FormEvent) => {
    e.preventDefault();
    api.post('/documents', {
      ...form,
      description: form.description || null,
      review_date: form.review_date || null,
    }).then(onSaved).catch((err) => alert(err.message));
  };

  return (
    <Modal title="Neues Dokument (Metadaten)" onClose={onClose}>
      <form onSubmit={submit}>
        <Field label="Titel *">
          <input className={inputCls} required value={form.title} onChange={(e) => set('title', e.target.value)} />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Kategorie *">
            <select className={inputCls} value={form.category} onChange={(e) => set('category', e.target.value)}>
              {CATEGORIES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
            </select>
          </Field>
          <Field label="Prüfen bis">
            <input type="date" className={inputCls} value={form.review_date} onChange={(e) => set('review_date', e.target.value)} />
          </Field>
        </div>
        <Field label="Beschreibung">
          <textarea className={inputCls} rows={2} value={form.description} onChange={(e) => set('description', e.target.value)} />
        </Field>
        <p className="mb-3 rounded-xl bg-sage-50 px-3 py-2 text-xs text-gray-500">
          Der Datei-Upload ist im MVP noch ein Platzhalter. Es werden nur Metadaten gespeichert.
        </p>
        <div className="mt-2 flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose}>Abbrechen</Button>
          <Button type="submit">Speichern</Button>
        </div>
      </form>
    </Modal>
  );
}
