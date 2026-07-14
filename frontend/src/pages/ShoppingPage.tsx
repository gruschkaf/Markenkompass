import { FormEvent, useEffect, useState } from 'react';
import { CircleCheck, Circle, Clock, Plus, Trash2, UtensilsCrossed } from 'lucide-react';
import { api } from '../api';
import type { Meal, MealCategory, ShoppingList } from '../types';
import { Badge, Button, Card, CardHeader, EmptyState, inputCls, PageTitle } from '../components/ui';

const MEAL_CATEGORIES: Array<{ value: MealCategory | ''; label: string }> = [
  { value: '', label: 'Alle' },
  { value: 'schnell', label: 'Schnell' },
  { value: 'einfach', label: 'Einfach' },
  { value: 'wenig_zutaten', label: 'Wenig Zutaten' },
  { value: 'familienklassiker', label: 'Familienklassiker' },
  { value: 'vegetarisch', label: 'Vegetarisch' },
];

export default function ShoppingPage() {
  const [lists, setLists] = useState<ShoppingList[]>([]);
  const [activeList, setActiveList] = useState<number | null>(null);
  const [meals, setMeals] = useState<Meal[]>([]);
  const [mealCategory, setMealCategory] = useState<MealCategory | ''>('');
  const [newItem, setNewItem] = useState({ name: '', quantity: '', unit: '' });
  const [feedback, setFeedback] = useState('');

  const load = () =>
    api.get<ShoppingList[]>('/shopping/lists').then((ls) => {
      setLists(ls);
      setActiveList((cur) => (cur != null && ls.some((l) => l.id === cur) ? cur : ls[0]?.id ?? null));
    }).catch(console.error);
  useEffect(() => { load(); }, []);
  useEffect(() => {
    api.get<Meal[]>(`/meals${mealCategory ? `?category=${mealCategory}` : ''}`).then(setMeals).catch(console.error);
  }, [mealCategory]);

  const list = lists.find((l) => l.id === activeList);

  const toggleItem = (id: number, done: boolean) =>
    api.put(`/shopping/items/${id}`, { done: !done }).then(load);

  const addItem = (e: FormEvent) => {
    e.preventDefault();
    if (!list || !newItem.name.trim()) return;
    api.post(`/shopping/lists/${list.id}/items`, {
      name: newItem.name.trim(),
      quantity: newItem.quantity ? Number(newItem.quantity) : null,
      unit: newItem.unit || null,
    }).then(() => { setNewItem({ name: '', quantity: '', unit: '' }); load(); });
  };

  const addList = () => {
    const name = prompt('Name der neuen Liste:');
    if (name?.trim()) api.post('/shopping/lists', { name: name.trim() }).then(load);
  };

  const mealToList = (meal: Meal) => {
    if (!list) return;
    api.post(`/meals/${meal.id}/to-list/${list.id}`).then(() => {
      setFeedback(`Zutaten für "${meal.name}" wurden zu "${list.name}" hinzugefügt.`);
      setTimeout(() => setFeedback(''), 4000);
      load();
    });
  };

  return (
    <div>
      <PageTitle title="Einkaufslisten" subtitle="Für 2 Erwachsene und 2 Kinder geplant" />

      {/* Listen-Tabs */}
      <div className="mb-4 flex flex-wrap items-center gap-2">
        {lists.map((l) => (
          <button
            key={l.id}
            onClick={() => setActiveList(l.id)}
            className={`rounded-xl px-4 py-2.5 text-sm font-medium min-h-11 ${
              l.id === activeList ? 'bg-sage-600 text-white' : 'bg-white border border-sage-200 hover:bg-sage-100'
            }`}
          >
            {l.name} ({l.items.filter((i) => !i.done).length})
          </button>
        ))}
        <button onClick={addList} className="rounded-xl px-3 py-2.5 min-h-11 text-sage-600 hover:bg-sage-100" aria-label="Neue Liste">
          <Plus className="h-5 w-5" />
        </button>
      </div>

      {feedback && <p className="mb-3 rounded-xl bg-emerald-50 px-4 py-2.5 text-sm text-emerald-800">{feedback}</p>}

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader
            title={list ? list.name : 'Keine Liste'}
            action={list && (
              <button onClick={() => { if (confirm(`Liste "${list.name}" löschen?`)) api.delete(`/shopping/lists/${list.id}`).then(load); }}
                className="rounded-full p-2 text-gray-400 hover:bg-red-50 hover:text-red-600" aria-label="Liste löschen">
                <Trash2 className="h-4 w-4" />
              </button>
            )}
          />
          {list && (
            <>
              <form onSubmit={addItem} className="flex gap-2 px-5 pb-3">
                <input className={inputCls} placeholder="Neuer Eintrag…" value={newItem.name}
                  onChange={(e) => setNewItem({ ...newItem, name: e.target.value })} />
                <input className={`${inputCls} w-20`} placeholder="Menge" inputMode="decimal" value={newItem.quantity}
                  onChange={(e) => setNewItem({ ...newItem, quantity: e.target.value })} />
                <input className={`${inputCls} w-20`} placeholder="Einheit" value={newItem.unit}
                  onChange={(e) => setNewItem({ ...newItem, unit: e.target.value })} />
                <Button type="submit" className="shrink-0 px-3"><Plus className="h-5 w-5" /></Button>
              </form>
              {list.items.length === 0 && <EmptyState text="Diese Liste ist leer." />}
              <ul className="divide-y divide-sage-100">
                {list.items.map((i) => (
                  <li key={i.id} className={`flex items-center gap-3 px-4 sm:px-5 py-2.5 ${i.done ? 'opacity-50' : ''}`}>
                    <button onClick={() => toggleItem(i.id, !!i.done)} className="shrink-0 p-1.5" aria-label="Abhaken">
                      {i.done ? <CircleCheck className="h-6 w-6 text-sage-600" /> : <Circle className="h-6 w-6 text-gray-300" />}
                    </button>
                    <span className={`flex-1 ${i.done ? 'line-through' : ''}`}>{i.name}</span>
                    {(i.quantity || i.unit) && (
                      <span className="text-sm text-gray-500">{i.quantity ?? ''} {i.unit ?? ''}</span>
                    )}
                    <button onClick={() => api.delete(`/shopping/items/${i.id}`).then(load)}
                      className="rounded-full p-2 text-gray-400 hover:bg-red-50 hover:text-red-600" aria-label="Eintrag löschen">
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </li>
                ))}
              </ul>
            </>
          )}
        </Card>

        <Card>
          <CardHeader title="Gerichtsvorschläge" />
          <div className="flex flex-wrap gap-1.5 px-5 pb-3">
            {MEAL_CATEGORIES.map((c) => (
              <button key={c.value} onClick={() => setMealCategory(c.value)}
                className={`rounded-full px-3 py-1.5 text-xs font-medium ${
                  mealCategory === c.value ? 'bg-sage-600 text-white' : 'bg-sage-100 text-sage-800 hover:bg-sage-200'
                }`}>
                {c.label}
              </button>
            ))}
          </div>
          <ul className="divide-y divide-sage-100">
            {meals.map((m) => (
              <li key={m.id} className="px-5 py-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-medium inline-flex items-center gap-2">
                      <UtensilsCrossed className="h-4 w-4 text-sage-500" />{m.name}
                    </p>
                    <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-gray-500">
                      <Badge color="sage">{MEAL_CATEGORIES.find((c) => c.value === m.category)?.label}</Badge>
                      <span className="inline-flex items-center gap-1"><Clock className="h-3.5 w-3.5" />{m.time_minutes} Min.</span>
                    </div>
                    <p className="mt-1 text-xs text-gray-500">{m.ingredients.join(' · ')}</p>
                    {m.notes && <p className="mt-0.5 text-xs text-gray-400 italic">{m.notes}</p>}
                  </div>
                  <Button variant="secondary" className="shrink-0 text-xs px-3" onClick={() => mealToList(m)}>
                    Auf die Liste
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </div>
  );
}
