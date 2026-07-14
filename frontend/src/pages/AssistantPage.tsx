import { FormEvent, useEffect, useRef, useState } from 'react';
import { RotateCcw, Send, Sparkles } from 'lucide-react';
import { api } from '../api';
import type { ChatMessage } from '../types';
import { Badge, PageTitle } from '../components/ui';

const SUGGESTIONS = [
  'Was steht heute an?',
  'Welche Aufgaben sind offen?',
  'Was könnten wir heute kochen?',
  'Welche Erinnerungen sind fällig?',
];

export default function AssistantPage() {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [mode, setMode] = useState<'lokal' | 'claude'>('lokal');
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    api.get<{ mode: 'lokal' | 'claude'; messages: ChatMessage[] }>('/assistant/messages')
      .then((d) => { setMessages(d.messages); setMode(d.mode); })
      .catch(console.error);
  }, []);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, busy]);

  const send = (text: string) => {
    const message = text.trim();
    if (!message || busy) return;
    setInput('');
    setBusy(true);
    setMessages((m) => [...m, { id: Date.now(), role: 'user', content: message, created_at: '' }]);
    api.post<{ reply: string; mode: 'lokal' | 'claude' }>('/assistant/chat', { message })
      .then((d) => {
        setMode(d.mode);
        setMessages((m) => [...m, { id: Date.now() + 1, role: 'assistant', content: d.reply, created_at: '' }]);
      })
      .catch((err) => {
        setMessages((m) => [...m, { id: Date.now() + 1, role: 'assistant', content: `Entschuldigung, da ist etwas schiefgelaufen: ${err.message}`, created_at: '' }]);
      })
      .finally(() => setBusy(false));
  };

  const submit = (e: FormEvent) => { e.preventDefault(); send(input); };

  const clear = () => {
    if (confirm('Chatverlauf löschen?')) api.delete('/assistant/messages').then(() => setMessages([]));
  };

  return (
    <div className="flex flex-col" style={{ minHeight: 'calc(100dvh - 10rem)' }}>
      <PageTitle
        title="KI-Assistent"
        subtitle="Erinnert, fasst zusammen und macht Vorschläge – Entscheidungen trifft die Familie"
        action={
          <div className="flex items-center gap-2">
            <Badge color={mode === 'claude' ? 'green' : 'sage'}>{mode === 'claude' ? 'Claude' : 'Lokaler Modus'}</Badge>
            {messages.length > 0 && (
              <button onClick={clear} className="rounded-full p-2.5 text-gray-400 hover:bg-gray-100" aria-label="Verlauf löschen">
                <RotateCcw className="h-4 w-4" />
              </button>
            )}
          </div>
        }
      />

      <div className="flex-1 space-y-3 overflow-y-auto pb-4">
        {messages.length === 0 && (
          <div className="rounded-2xl bg-white border border-sage-100 p-5">
            <p className="flex items-center gap-2 font-medium"><Sparkles className="h-5 w-5 text-sage-600" />Hallo! Ich bin euer Familienassistent.</p>
            <p className="mt-1 text-sm text-gray-500">
              Ich sehe Kalender, Aufgaben, Einkaufslisten, Dokument-Metadaten und Erinnerungen.
              Ich erinnere, fasse zusammen und schlage vor – was ihr daraus macht, entscheidet ihr.
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              {SUGGESTIONS.map((s) => (
                <button key={s} onClick={() => send(s)}
                  className="rounded-xl bg-sage-100 px-3.5 py-2.5 text-sm text-sage-800 hover:bg-sage-200 min-h-11">
                  {s}
                </button>
              ))}
            </div>
          </div>
        )}

        {messages.map((m) => (
          <div key={m.id} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
            <div className={`max-w-[85%] whitespace-pre-wrap rounded-2xl px-4 py-3 text-sm leading-relaxed ${
              m.role === 'user' ? 'bg-sage-600 text-white rounded-br-md' : 'bg-white border border-sage-100 rounded-bl-md'
            }`}>
              {m.content.split(/\*\*(.+?)\*\*/g).map((part, i) => (i % 2 === 1 ? <strong key={i}>{part}</strong> : part))}
            </div>
          </div>
        ))}

        {busy && (
          <div className="flex justify-start">
            <div className="rounded-2xl bg-white border border-sage-100 px-4 py-3 text-sm text-gray-400">denkt nach…</div>
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      <form onSubmit={submit} className="sticky bottom-20 lg:bottom-4 flex gap-2 rounded-2xl bg-white border border-sage-200 p-2 shadow-sm">
        <input
          className="flex-1 bg-transparent px-3 text-sm focus:outline-none min-h-11"
          placeholder="Frag den Assistenten…"
          value={input}
          onChange={(e) => setInput(e.target.value)}
        />
        <button type="submit" disabled={busy || !input.trim()}
          className="rounded-xl bg-sage-600 p-3 text-white hover:bg-sage-700 disabled:opacity-40" aria-label="Senden">
          <Send className="h-5 w-5" />
        </button>
      </form>
    </div>
  );
}
