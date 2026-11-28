import { Menu } from 'lucide-react'
import { useState } from 'react'
import Header from './components/Header'
import Sidebar from './components/Sidebar'
import TaskModal from './components/TaskModal'
import ToastStack from './components/Toast'
import WishModal from './components/WishModal'
import { AppProvider, useApp } from './context/AppContext'
import { useAuth } from './context/AuthContext'
import Dashboard from './pages/Dashboard'
import Favorites from './pages/Favorites'
import MyTasks from './pages/MyTasks'
import Projects from './pages/Projects'
import Settings from './pages/Settings'
import Wishlists from './pages/Wishlists'
import AuthPage from './pages/AuthPage'
import Profile from './pages/Profile'
import SetupRequired from './pages/SetupRequired'
import MigrationPrompt from './components/MigrationPrompt'

export default function App() {
  const { configured, loading, user } = useAuth()
  if (!configured) return <SetupRequired />
  if (loading) return <main className="app-loading"><span className="brand-mark">T</span><p>Подключаем ваше пространство…</p></main>
  if (!user) return <AuthPage />
  return <AppProvider><TaskFlowApp /></AppProvider>
}

function TaskFlowApp() {
  const { data } = useApp(); const [page, setPage] = useState('dashboard'); const [collapsed, setCollapsed] = useState(false); const [taskModal, setTaskModal] = useState(null); const [wishModal, setWishModal] = useState(null); const [mobileNav, setMobileNav] = useState(false)
  const { workspaceStatus } = useApp()
  const createTask = (projectId, columnId) => setTaskModal({ projectId: projectId || data.projects[0]?.id, columnId: columnId || data.projects[0]?.columns[0]?.id })
  const openTask = (task) => setTaskModal({ task })
  const openEntity = ({ type, item }) => { if (type === 'task') return openTask(item); if (type === 'wish') return setWishModal(item); if (type === 'project') return setPage('projects'); if (type === 'wishlist') return setPage('wishlists') }
  const navigate = (next) => { setPage(next); setMobileNav(false) }
  const content = page === 'dashboard' ? <Dashboard openTask={openTask} navigate={navigate}/> : page === 'projects' ? <Projects openTask={openTask} createTask={createTask}/> : page === 'tasks' ? <MyTasks openTask={openTask} createTask={createTask}/> : page === 'wishlists' ? <Wishlists/> : page === 'favorites' ? <Favorites openTask={openTask} openProject={() => navigate('projects')} openWishlist={() => navigate('wishlists')} openWish={(wish) => setWishModal(wish)}/> : page === 'profile' ? <Profile/> : <Settings/>
  if (workspaceStatus === 'loading') return <main className="app-loading"><span className="brand-mark">T</span><p>Загружаем данные из облака…</p></main>
  if (workspaceStatus === 'migration') return <MigrationPrompt />
  if (workspaceStatus === 'error') return <main className="setup-shell"><section className="setup-card"><p className="eyebrow">ОШИБКА СИНХРОНИЗАЦИИ</p><h1>Не удалось загрузить пространство</h1><p>Проверьте подключение к интернету и настройки Supabase, затем обновите страницу.</p></section></main>
  return <div className={`app-shell ${collapsed ? 'sidebar-is-collapsed' : ''}`}><Sidebar page={page} navigate={navigate} collapsed={collapsed} setCollapsed={setCollapsed}/><main className="main"><Header onQuickCreate={() => createTask()} onOpenEntity={openEntity} onProfile={() => navigate('profile')}/><button className="mobile-menu icon-button" onClick={() => setMobileNav(!mobileNav)} aria-label="Открыть навигацию"><Menu size={20}/></button>{mobileNav && <div className="mobile-nav"><Sidebar page={page} navigate={navigate} collapsed={false} setCollapsed={() => {}}/></div>}<div className="content">{content}</div></main>{taskModal && <TaskModal task={taskModal.task} projectId={taskModal.projectId} columnId={taskModal.columnId} onClose={() => setTaskModal(null)}/>} {wishModal && <WishModal wish={wishModal} onClose={() => setWishModal(null)}/>}<ToastStack/></div>
}
