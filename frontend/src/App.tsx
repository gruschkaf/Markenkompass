import { Routes, Route } from 'react-router-dom';
import Layout from './components/Layout';
import DashboardPage from './pages/DashboardPage';
import CalendarPage from './pages/CalendarPage';
import TasksPage from './pages/TasksPage';
import ShoppingPage from './pages/ShoppingPage';
import DocumentsPage from './pages/DocumentsPage';
import IdeasPage from './pages/IdeasPage';
import RemindersPage from './pages/RemindersPage';
import AssistantPage from './pages/AssistantPage';

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<DashboardPage />} />
        <Route path="kalender" element={<CalendarPage />} />
        <Route path="aufgaben" element={<TasksPage />} />
        <Route path="shopping" element={<ShoppingPage />} />
        <Route path="dokumente" element={<DocumentsPage />} />
        <Route path="ideen" element={<IdeasPage />} />
        <Route path="reminder" element={<RemindersPage />} />
        <Route path="ki" element={<AssistantPage />} />
      </Route>
    </Routes>
  );
}
