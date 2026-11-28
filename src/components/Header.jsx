import { ChevronDown, Command, Moon, Plus, Search, Sun } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useApp } from '../context/AppContext'
import { useAuth } from '../context/AuthContext'
import { initials } from '../utils/format'

export default function Header({ onQuickCreate, onOpenEntity, onProfile }) {
  const { data, updateSettings, syncStatus } = useApp()
  const { user, profile, signOut } = useAuth()
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState(false)
  const searchRef = useRef(null)
  useEffect(() => {
    const shortcut = (event) => { if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') { event.preventDefault(); searchRef.current?.focus() } }
    window.addEventListener('keydown', shortcut)
    return () => window.removeEventListener('keydown', shortcut)
  }, [])
  const results = useMemo(() => {
    const q = query.trim().toLowerCase(); if (!q) return []
    const match = (item) => item.name?.toLowerCase().includes(q) || item.title?.toLowerCase().includes(q) || item.description?.toLowerCase().includes(q)
    return [
      ...data.projects.filter(match).map((item) => ({ type: 'project', item })), ...data.tasks.filter(match).map((item) => ({ type: 'task', item })),
      ...data.wishlists.filter(match).map((item) => ({ type: 'wishlist', item })), ...data.wishes.filter(match).map((item) => ({ type: 'wish', item })),
    ].slice(0, 8)
  }, [query, data])
  const choose = (result) => { setQuery(''); setOpen(false); onOpenEntity(result) }
  return <header className="header">
    <div className="global-search"><Search size={18} /><input ref={searchRef} value={query} onChange={(event) => { setQuery(event.target.value); setOpen(true) }} onFocus={() => setOpen(true)} placeholder="Поиск по TaskFlow…" aria-label="Поиск проектов, задач и списков желаний" /><kbd><Command size={11} />K</kbd>{open && query && <div className="search-results">{results.length ? results.map((result) => <button key={`${result.type}-${result.item.id}`} onMouseDown={(event) => { event.preventDefault(); choose(result) }}><span className={`result-dot ${result.type}`} /> <span><b>{result.item.name || result.item.title}</b><small>{result.type === 'wish' ? 'желание' : result.type === 'project' ? 'проект' : result.type === 'task' ? 'задача' : 'список желаний'}</small></span></button>) : <p>Ничего не найдено.</p>}</div>}</div>
    <div className="header-actions"><span className={`sync-state ${syncStatus}`} title={syncStatus === 'syncing' ? 'Синхронизация…' : syncStatus === 'error' ? 'Ошибка синхронизации' : 'Сохранено в облаке'}>{syncStatus === 'syncing' ? 'Синхронизация' : syncStatus === 'error' ? 'Ошибка' : 'Сохранено'}</span><button className="button button-primary quick-add" onClick={onQuickCreate}><Plus size={17} /> <span>Создать</span></button><button className="icon-button" onClick={() => updateSettings({ theme: data.settings.theme === 'dark' ? 'light' : 'dark' })} aria-label="Переключить тему">{data.settings.theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}</button><div className="profile-menu"><button className="profile-button" aria-label="Открыть меню профиля" onClick={() => setOpen((value) => !value)}><span className="avatar">{profile?.avatarUrl ? <img src={profile.avatarUrl} alt=""/> : initials(profile?.display_name || user?.email || '')}</span><ChevronDown size={15} /></button>{open && !query && <div className="profile-dropdown"><strong>{profile?.display_name || 'Пользователь'}</strong><small>{user?.email}</small><button onClick={onProfile}>Настройки профиля</button><button onClick={() => signOut()}>Выйти</button></div>}</div></div>
  </header>
}
