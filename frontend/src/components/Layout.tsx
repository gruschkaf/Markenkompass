import { NavLink, Outlet } from 'react-router-dom';
import {
  LayoutDashboard, CalendarDays, CheckSquare, ShoppingCart,
  FolderOpen, Lightbulb, Bell, Sparkles, LogOut,
} from 'lucide-react';
import { api } from '../api';

function logout() {
  api.post('/auth/logout').finally(() => window.location.reload());
}

const NAV = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/kalender', label: 'Kalender', icon: CalendarDays },
  { to: '/aufgaben', label: 'Aufgaben', icon: CheckSquare },
  { to: '/shopping', label: 'Shopping', icon: ShoppingCart },
  { to: '/dokumente', label: 'Dokumente', icon: FolderOpen },
  { to: '/ideen', label: 'Ideen', icon: Lightbulb },
  { to: '/reminder', label: 'Reminder', icon: Bell },
  { to: '/ki', label: 'KI', icon: Sparkles },
];

export default function Layout() {
  return (
    <div className="min-h-dvh bg-sage-50 text-ink-900 font-sans">
      {/* Sidebar (Desktop) */}
      <aside className="hidden lg:flex fixed inset-y-0 left-0 w-60 flex-col bg-sage-800 text-white">
        <div className="px-6 py-6">
          <h1 className="text-xl font-semibold tracking-tight">Family Life OS</h1>
          <p className="text-sage-200 text-sm mt-1">Familie Muster</p>
        </div>
        <nav className="flex-1 px-3 space-y-1">
          {NAV.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/'}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-xl px-4 py-3 text-[15px] transition-colors ${
                  isActive ? 'bg-sage-600 text-white font-medium' : 'text-sage-100 hover:bg-sage-700'
                }`
              }
            >
              <Icon className="h-5 w-5 shrink-0" />
              {label}
            </NavLink>
          ))}
        </nav>
        <button
          onClick={logout}
          className="mx-3 mb-2 flex items-center gap-3 rounded-xl px-4 py-3 text-[15px] text-sage-100 transition-colors hover:bg-sage-700"
        >
          <LogOut className="h-5 w-5 shrink-0" />
          Abmelden
        </button>
        <p className="px-6 pb-4 text-xs text-sage-200">
          Der Assistent erinnert und schlägt vor – entschieden wird in der Familie.
        </p>
      </aside>

      {/* Mobile Kopfleiste mit Abmelden */}
      <header className="lg:hidden sticky top-0 z-20 flex items-center justify-between border-b border-sage-200 bg-white/95 px-4 py-3 backdrop-blur">
        <span className="font-semibold tracking-tight">Family Life OS</span>
        <button onClick={logout} className="rounded-full p-2 text-gray-500 hover:bg-gray-100" aria-label="Abmelden">
          <LogOut className="h-5 w-5" />
        </button>
      </header>

      {/* Inhalt */}
      <main className="lg:pl-60 pb-24 lg:pb-8">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 pt-4 lg:pt-6">
          <Outlet />
        </div>
      </main>

      {/* Bottom-Navigation (Smartphone & Tablet) */}
      <nav
        className="lg:hidden fixed bottom-0 inset-x-0 z-20 border-t border-sage-200 bg-white/95 backdrop-blur"
        style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
      >
        <div className="grid grid-cols-8">
          {NAV.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/'}
              className={({ isActive }) =>
                `flex flex-col items-center gap-1 py-2.5 text-[10px] sm:text-xs ${
                  isActive ? 'text-sage-700 font-semibold' : 'text-gray-500'
                }`
              }
            >
              <Icon className="h-6 w-6" />
              {label}
            </NavLink>
          ))}
        </div>
      </nav>
    </div>
  );
}
