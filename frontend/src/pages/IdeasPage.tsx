import { FormEvent, useEffect, useState } from 'react';
import { Minus, Plus, ThumbsDown, ThumbsUp } from 'lucide-react';
import { api } from '../api';
import type { Idea, IdeaStatus, Member } from '../types';
import { Badge, Button, Card, EmptyState, Field, inputCls, Modal, PageTitle } from '../components/ui';

const STATUS: Record<IdeaStatus, { label: string; color: string }> = {
  open: { label: 'offen', color: 'blue' },
  in_progress: { label: 'in Arbeit', color: 'amber' },
  done: { label: 'erledigt', color: 'green' },
  discarded: { label: 'verworfen', color: 'gray' },
};

export default function IdeasPage() {
  const [ideas, setIdeas] = useState<Idea[]>([]);
  const [members, setMembers] = useState<Member[]>([]);
  const [activeMember, setActiveMember] = useState<number | null>(null);
  const [showForm, setShowForm] = useState(false);

  const load = () => api.get<Idea[]>('/ideas').then(setIdeas).catch(console.error);
  useEffect(() => { load(); }, []);
  useEffect(() => {
    api.get<Member[]>('/members').then((ms) => {
      setMembers(ms);
      setActiveMember((cur) => cur ?? ms[0]?.id ?? null);
    }).catch(console.error);
  }, []);

  const vote = (ideaId: number, value: -1 | 0 | 1) => {
    if (activeMember == null) return;
    api.post(`/ideas/${ideaId}/vote`, { member_id: activeMember, vote: value }).then(load);
  };

  const setStatus = (idea: Idea, status: IdeaStatus) =>
    api.put(`/ideas/${idea.id}`, { status }).then(load);

  return (
    <div>
      <PageTitle
        title="Ideen & Entscheidungen"
        subtitle="Jedes Familienmitglied stimmt ab – entschieden wird gemeinsam"
        action={<Button onClick={() => setShowForm(true)}><span className="inline-flex items-center gap-1.5"><Plus className="h-4 w-4" />Idee</span></Button>}
      />

      {/* Wer stimmt gerade ab? */}
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <span className="text-sm text-gray-500">Ich stimme ab als:</span>
        {members.map((m) => (
          <button key={m.id} onClick={() => setActiveMember(m.id)}
            className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-sm font-medium min-h-10 ${
              activeMember === m.id ? 'bg-sage-600 text-white' : 'bg-white border border-sage-200 hover:bg-sage-100'
            }`}>
            <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: m.color }} />
            {m.name}
          </button>
        ))}
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {ideas.length === 0 && <EmptyState text="Noch keine Ideen gesammelt." />}
        {ideas.map((idea) => {
          const pro = idea.votes.filter((v) => v.vote === 1);
          const neutral = idea.votes.filter((v) => v.vote === 0);
          const contra = idea.votes.filter((v) => v.vote === -1);
          const myVote = idea.votes.find((v) => v.member_id === activeMember)?.vote;
          return (
            <Card key={idea.id} className="p-5">
              <div className="flex items-start justify-between gap-2">
                <h2 className="font-semibold">{idea.title}</h2>
                <Badge color={STATUS[idea.status].color}>{STATUS[idea.status].label}</Badge>
              </div>
              {idea.description && <p className="mt-1 text-sm text-gray-500">{idea.description}</p>}

              <div className="mt-3 flex items-center gap-2">
                <VoteButton active={myVote === 1} onClick={() => vote(idea.id, 1)} label="Dafür" activeCls="bg-emerald-600 text-white">
                  <ThumbsUp className="h-4 w-4" /> {pro.length}
                </VoteButton>
                <VoteButton active={myVote === 0} onClick={() => vote(idea.id, 0)} label="Neutral" activeCls="bg-gray-500 text-white">
                  <Minus className="h-4 w-4" /> {neutral.length}
                </VoteButton>
                <VoteButton active={myVote === -1} onClick={() => vote(idea.id, -1)} label="Dagegen" activeCls="bg-red-600 text-white">
                  <ThumbsDown className="h-4 w-4" /> {contra.length}
                </VoteButton>
              </div>

              {idea.votes.length > 0 && (
                <p className="mt-2 text-xs text-gray-400">
                  {[
                    pro.length ? `Dafür: ${pro.map((v) => v.member_name).join(', ')}` : '',
                    neutral.length ? `Neutral: ${neutral.map((v) => v.member_name).join(', ')}` : '',
                    contra.length ? `Dagegen: ${contra.map((v) => v.member_name).join(', ')}` : '',
                  ].filter(Boolean).join(' · ')}
                </p>
              )}

              <div className="mt-3 border-t border-sage-100 pt-3">
                <select
                  className="rounded-xl border border-sage-200 px-3 py-2 text-sm min-h-10"
                  value={idea.status}
                  onChange={(e) => setStatus(idea, e.target.value as IdeaStatus)}
                >
                  {Object.entries(STATUS).map(([value, s]) => (
                    <option key={value} value={value}>Status: {s.label}</option>
                  ))}
                </select>
              </div>
            </Card>
          );
        })}
      </div>

      {showForm && <IdeaForm onClose={() => setShowForm(false)} onSaved={() => { setShowForm(false); load(); }} />}
    </div>
  );
}

function VoteButton({ active, onClick, label, activeCls, children }: {
  active: boolean; onClick: () => void; label: string; activeCls: string; children: React.ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      aria-label={label}
      className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2.5 text-sm font-medium min-h-11 transition-colors ${
        active ? activeCls : 'bg-sage-100 text-sage-800 hover:bg-sage-200'
      }`}
    >
      {children}
    </button>
  );
}

function IdeaForm({ onClose, onSaved }: { onClose: () => void; onSaved: () => void }) {
  const [form, setForm] = useState({ title: '', description: '' });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    api.post('/ideas', { title: form.title, description: form.description || null })
      .then(onSaved).catch((err) => alert(err.message));
  };

  return (
    <Modal title="Neue Idee" onClose={onClose}>
      <form onSubmit={submit}>
        <Field label="Titel *">
          <input className={inputCls} required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
        </Field>
        <Field label="Beschreibung">
          <textarea className={inputCls} rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
        </Field>
        <div className="mt-2 flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose}>Abbrechen</Button>
          <Button type="submit">Speichern</Button>
        </div>
      </form>
    </Modal>
  );
}
