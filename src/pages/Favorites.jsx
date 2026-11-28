import { FolderKanban, Heart, ListTodo, Sparkles, Star } from 'lucide-react'
import EmptyState from '../components/EmptyState'
import { useApp } from '../context/AppContext'
import { formatMoney } from '../utils/format'

const IconFor = ({ type }) => type === 'project' ? <FolderKanban size={18}/> : type === 'task' ? <ListTodo size={18}/> : <Sparkles size={18}/>

export default function Favorites({ openTask, openProject, openWishlist, openWish }) {
  const { data, toggleFavorite } = useApp()
  const all = [
    ...data.projects.filter((item) => item.favorite).map((item) => ({ type: 'project', item })), ...data.tasks.filter((item) => item.favorite).map((item) => ({ type: 'task', item })),
    ...data.wishlists.filter((item) => item.favorite).map((item) => ({ type: 'wishlist', item })), ...data.wishes.filter((item) => item.favorite).map((item) => ({ type: 'wish', item })),
  ]
  const click = ({ type, item }) => type === 'project' ? openProject(item) : type === 'task' ? openTask(item) : type === 'wishlist' ? openWishlist(item) : openWish(item)
  const typeLabel = { project: 'проект', task: 'задача', wishlist: 'список желаний', wish: 'желание' }
  return <div className="page"><section className="page-heading"><div><p className="eyebrow">БЫСТРЫЙ ДОСТУП</p><h1>Избранное</h1><p className="muted">Отмеченные проекты, задачи и желания.</p></div></section>{all.length ? <section className="favorites-list">{all.map(({ type, item }) => <article className="favorite-row" key={`${type}-${item.id}`} onClick={() => click({ type, item })}><div className={`favorite-icon ${type}`}><IconFor type={type}/></div><div><span className="caps-label">{typeLabel[type]}</span><h2>{item.name || item.title}</h2><p>{item.description || (type === 'wish' ? formatMoney(item.price, item.currency) : 'Без описания')}</p></div><button className="tiny-button favorite-toggle selected" onClick={(event) => { event.stopPropagation(); toggleFavorite(type, item.id) }} aria-label="Убрать из избранного"><Star size={18} fill="currentColor"/></button></article>)}</section> : <EmptyState icon={Heart} title="Избранного пока нет" text="Добавьте в избранное проекты, задачи или желания — они появятся здесь." />}</div>
}
