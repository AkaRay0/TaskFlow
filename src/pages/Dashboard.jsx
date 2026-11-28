import { CheckCircle2, CircleDashed, Clock3, FolderKanban, ListTodo, Sparkles } from 'lucide-react'
import { useApp } from '../context/AppContext'
import { formatDate, isOverdue } from '../utils/format'

const Stat = ({ icon: Icon, label, value, tone }) => <article className="stat-card"><div className={`stat-icon ${tone}`}><Icon size={19} /></div><div><p>{label}</p><strong>{value}</strong></div></article>

export default function Dashboard({ openTask, navigate }) {
  const { data } = useApp()
  const { tasks, projects, wishes, activity, settings } = data
  const complete = tasks.filter((task) => task.completed).length
  const overdue = tasks.filter(isOverdue).length
  const upcoming = tasks.filter((task) => !task.completed && task.dueDate).sort((a, b) => new Date(a.dueDate) - new Date(b.dueDate)).slice(0, 6)
  const projectName = (id) => projects.find((project) => project.id === id)?.name || 'Без проекта'
  return <div className="page dashboard"><section className="page-heading"><div><p className="eyebrow">ОБЗОР</p><h1>Рады вас видеть.</h1><p className="muted">Спокойный обзор того, что требует внимания.</p></div><button className="button button-primary" onClick={() => navigate('tasks')}>Мои задачи</button></section>
    <section className="stats-grid"><Stat icon={ListTodo} label="Всего задач" value={tasks.length} tone="violet"/><Stat icon={CheckCircle2} label="Завершено" value={complete} tone="green"/><Stat icon={CircleDashed} label="В работе" value={tasks.filter((task) => !task.completed).length} tone="blue"/><Stat icon={Clock3} label="Просрочено" value={overdue} tone="red"/><Stat icon={FolderKanban} label="Проектов" value={projects.length} tone="orange"/><Stat icon={Sparkles} label="Желаний" value={wishes.length} tone="pink"/></section>
    <section className="dashboard-grid"><article className="surface upcoming"><div className="section-title"><div><h2>Ближайшие задачи</h2><p>По ближайшему дедлайну</p></div><button className="text-button" onClick={() => navigate('tasks')}>Все задачи</button></div>{upcoming.length ? <div className="compact-list">{upcoming.map((task) => <button key={task.id} className="task-row" onClick={() => openTask(task)}><span className={`priority-dot ${task.priority}`} /><span className="task-row-main"><b>{task.title}</b><small>{projectName(task.projectId)}</small></span><time className={isOverdue(task) ? 'overdue' : ''}>{formatDate(task.dueDate, settings)}</time></button>)}</div> : <div className="empty-inline">Ближайших дедлайнов нет. Отличная работа.</div>}</article>
      <article className="surface activity"><div className="section-title"><div><h2>Недавняя активность</h2><p>Последние изменения</p></div></div><div className="activity-list">{activity.slice(0, 7).map((entry) => <div key={entry.id} className="activity-item"><span className="activity-bullet"/><div><p>{entry.text}</p><time>{formatDate(entry.createdAt, settings)}</time></div></div>)}</div></article></section>
  </div>
}
