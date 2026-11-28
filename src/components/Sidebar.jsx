import { ChevronLeft, ChevronRight, FolderKanban, Heart, House, ListTodo, Settings, Sparkles } from 'lucide-react'

const items = [
  { id: 'dashboard', label: 'Обзор', icon: House }, { id: 'tasks', label: 'Мои задачи', icon: ListTodo },
  { id: 'projects', label: 'Проекты', icon: FolderKanban }, { id: 'wishlists', label: 'Списки желаний', icon: Sparkles },
  { id: 'favorites', label: 'Избранное', icon: Heart }, { id: 'settings', label: 'Настройки', icon: Settings },
]

export default function Sidebar({ page, navigate, collapsed, setCollapsed }) {
  return <aside className={`sidebar ${collapsed ? 'collapsed' : ''}`}>
    <div className="brand-row"><button className="brand" onClick={() => navigate('dashboard')} aria-label="Обзор TaskFlow"><span className="brand-mark">T</span>{!collapsed && <span>TaskFlow</span>}</button><button className="collapse-button icon-button" onClick={() => setCollapsed(!collapsed)} aria-label={collapsed ? 'Развернуть навигацию' : 'Свернуть навигацию'}>{collapsed ? <ChevronRight size={17} /> : <ChevronLeft size={17} />}</button></div>
    <nav aria-label="Основная навигация">{items.map(({ id, label, icon: Icon }) => <button key={id} className={`nav-item ${page === id ? 'active' : ''}`} onClick={() => navigate(id)} title={collapsed ? label : undefined}><Icon size={18} /><span>{label}</span></button>)}</nav>
    <div className="sidebar-foot">{!collapsed && <p>Личное облачное пространство</p>}<span className="sync-dot" title="Синхронизируется с облаком" /></div>
  </aside>
}
