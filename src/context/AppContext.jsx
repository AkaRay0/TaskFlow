
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { emptyWorkspace, loadCloudWorkspace, saveCloudWorkspace, workspaceHash } from '../services/cloudWorkspace'
import { clearData, createInitialData, loadData, saveData, uid } from '../services/storage'
import { useAuth } from './AuthContext'

const AppContext = createContext(null)

const entityLabel = { project: 'проект', task: 'задача', wishlist: 'список желаний', wish: 'желание' }
const defaultColumns = ['Бэклог', 'К выполнению', 'В работе', 'На проверке', 'Готово']

export function AppProvider({ children }) {
  const { user } = useAuth()
  const localRef = useRef(loadData())
  const [data, setData] = useState(localRef.current)
  const [toasts, setToasts] = useState([])
  const [workspaceStatus, setWorkspaceStatus] = useState('loading')
  const [syncStatus, setSyncStatus] = useState('idle')
  const [syncError, setSyncError] = useState('')

  useEffect(() => { document.documentElement.dataset.theme = data.settings.theme }, [data.settings.theme])

  const toast = useCallback((message, tone = 'success') => {
    const id = uid('toast')
    setToasts((items) => [...items, { id, message, tone }])
    setTimeout(() => setToasts((items) => items.filter((item) => item.id !== id)), 3500)
  }, [])

  const sync = useCallback(async (snapshot, migrationHash = null) => {
    if (!user) return false
    setSyncStatus('syncing')
    setSyncError('')
    try {
      await saveCloudWorkspace(snapshot, migrationHash)
      setSyncStatus('saved')
      return true
    } catch (error) {
      setSyncStatus('error')
      setSyncError(error.message)
      return false
    }
  }, [user])

  useEffect(() => {
    let active = true

    if (!user) {
      setWorkspaceStatus('loading')
      return () => { active = false }
    }

    setWorkspaceStatus('loading')
    setSyncStatus('idle')

    loadCloudWorkspace().then(({ data: cloudData, exists }) => {
      if (!active) return

      if (exists) {
        setData(cloudData)
        localRef.current = cloudData
        saveData(cloudData)
      } else {
        const freshWorkspace = emptyWorkspace()
        setData(freshWorkspace)
        localRef.current = freshWorkspace
        saveData(freshWorkspace)
      }

      setWorkspaceStatus('ready')
    }).catch((error) => {
      if (active) {
        setWorkspaceStatus('error')
        setSyncError(error.message)
      }
    })

    return () => { active = false }
  }, [user])

  useEffect(() => {
    if (!user || workspaceStatus !== 'ready') return undefined
    const timer = setTimeout(() => sync(data), 650)
    return () => clearTimeout(timer)
  }, [data, user, workspaceStatus, sync])

  const update = (recipe) => setData((previous) => {
    const draft = structuredClone(previous)
    const next = recipe(draft) || draft
    saveData(next)
    localRef.current = next
    return next
  })

  const activity = (draft, text) => draft.activity.unshift({ id: uid('activity'), text, createdAt: new Date().toISOString() })

  const resolveMigration = async (useLocal) => {
    const snapshot = useLocal ? structuredClone(localRef.current) : emptyWorkspace()
    const saved = await sync(snapshot, useLocal ? workspaceHash(snapshot) : null)
    if (!saved) {
      toast(useLocal ? 'Не удалось перенести локальные данные. Они остались на устройстве.' : 'Не удалось создать облачное пространство.', 'error')
      return false
    }
    setData(snapshot)
    localRef.current = snapshot
    saveData(snapshot)
    setWorkspaceStatus('ready')
    if (useLocal) toast('Локальные данные перенесены в аккаунт.')
    return true
  }

  const api = useMemo(() => ({
    data, toasts, workspaceStatus, syncStatus, syncError, resolveMigration, syncNow: () => sync(data), dismissToast: (id) => setToasts((items) => items.filter((item) => item.id !== id)), toast,
    updateSettings: (patch) => update((draft) => { Object.assign(draft.settings, patch) }),
    addProject: (fields) => { const project = { id: uid('project'), name: fields.name, description: fields.description || '', color: fields.color || '#8b7cff', favorite: false, createdAt: new Date().toISOString(), columns: defaultColumns.map((name, order) => ({ id: uid('column'), name, order })) }; update((draft) => { draft.projects.push(project); activity(draft, `Создан проект «${project.name}».`) }); toast('Проект создан'); return project },
    updateProject: (id, fields) => update((draft) => { const item = draft.projects.find((project) => project.id === id); if (item) Object.assign(item, fields) }),
    deleteProject: (id) => update((draft) => { const name = draft.projects.find((p) => p.id === id)?.name; draft.projects = draft.projects.filter((p) => p.id !== id); draft.tasks = draft.tasks.filter((task) => task.projectId !== id); draft.favorites = draft.favorites.filter((ref) => !ref.endsWith(`:${id}`)); activity(draft, `Удалён проект «${name || 'Без названия'}».`) }),
    addColumn: (projectId, name) => update((draft) => { const project = draft.projects.find((item) => item.id === projectId); if (project) project.columns.push({ id: uid('column'), name, order: project.columns.length }) }),
    updateColumn: (projectId, columnId, name) => update((draft) => { const column = draft.projects.find((p) => p.id === projectId)?.columns.find((c) => c.id === columnId); if (column) column.name = name }),
    removeColumn: (projectId, columnId) => update((draft) => { const project = draft.projects.find((p) => p.id === projectId); if (!project || project.columns.length <= 1) return; project.columns = project.columns.filter((column) => column.id !== columnId); const target = project.columns[0].id; draft.tasks.forEach((task) => { if (task.columnId === columnId) task.columnId = target }) }),
    reorderColumns: (projectId, columns) => update((draft) => { const project = draft.projects.find((item) => item.id === projectId); if (project) project.columns = columns.map((column, index) => ({ ...column, order: index })) }),
    addTask: (fields) => { const task = { id: uid('task'), title: fields.title, description: fields.description || '', projectId: fields.projectId, columnId: fields.columnId, priority: fields.priority || 'medium', dueDate: fields.dueDate || '', tags: fields.tags || [], checklist: fields.checklist || [], completed: false, favorite: false, createdAt: new Date().toISOString(), order: Date.now() }; update((draft) => { draft.tasks.push(task); activity(draft, `Создана задача «${task.title}».`) }); toast('Задача создана'); return task },
    updateTask: (id, fields) => update((draft) => { const task = draft.tasks.find((item) => item.id === id); if (task) { const wasCompleted = task.completed; Object.assign(task, fields); if (!wasCompleted && fields.completed) activity(draft, `Завершена задача «${task.title}».`) } }),
    deleteTask: (id) => update((draft) => { const task = draft.tasks.find((item) => item.id === id); draft.tasks = draft.tasks.filter((item) => item.id !== id); draft.favorites = draft.favorites.filter((ref) => ref !== `task:${id}`); activity(draft, `Удалена задача «${task?.title || 'Без названия'}».`) }),
    moveTask: (id, columnId, order = Date.now()) => update((draft) => { const task = draft.tasks.find((item) => item.id === id); if (task) { task.columnId = columnId; task.order = order } }),
    reorderTasks: (projectId, columnId, taskIds) => update((draft) => { taskIds.forEach((id, index) => { const task = draft.tasks.find((item) => item.id === id && item.projectId === projectId); if (task) { task.columnId = columnId; task.order = index } }) }),
    addWishlist: (fields) => { const list = { id: uid('wishlist'), name: fields.name, description: fields.description || '', color: fields.color || '#ec8f5e', favorite: false, createdAt: new Date().toISOString() }; update((draft) => { draft.wishlists.push(list); activity(draft, `Создан список желаний «${list.name}».`) }); toast('Список желаний создан'); return list },
    updateWishlist: (id, fields) => update((draft) => { const list = draft.wishlists.find((item) => item.id === id); if (list) Object.assign(list, fields) }),
    deleteWishlist: (id) => update((draft) => { const name = draft.wishlists.find((w) => w.id === id)?.name; draft.wishlists = draft.wishlists.filter((item) => item.id !== id); draft.wishes = draft.wishes.filter((item) => item.wishlistId !== id); draft.favorites = draft.favorites.filter((ref) => ref !== `wishlist:${id}`); activity(draft, `Удалён список желаний «${name || 'Без названия'}».`) }),
    addWish: (fields) => { const wish = { id: uid('wish'), title: fields.title, description: fields.description || '', wishlistId: fields.wishlistId, image: fields.image || '', url: fields.url || '', price: Number(fields.price) || 0, currency: fields.currency || data.settings.currency, priority: fields.priority || 'medium', status: fields.status || 'wanted', favorite: false, createdAt: new Date().toISOString() }; update((draft) => { draft.wishes.push(wish); activity(draft, `Добавлено желание «${wish.title}».`) }); toast('Желание добавлено'); return wish },
    updateWish: (id, fields) => update((draft) => { const wish = draft.wishes.find((item) => item.id === id); if (wish) { const becamePurchased = wish.status !== 'purchased' && fields.status === 'purchased'; Object.assign(wish, fields); if (becamePurchased) { activity(draft, `Отмечена покупка «${wish.title}».`); toast('Отмечено как купленное') } } }),
    deleteWish: (id) => update((draft) => { draft.wishes = draft.wishes.filter((item) => item.id !== id); draft.favorites = draft.favorites.filter((ref) => ref !== `wish:${id}`) }),
    toggleFavorite: (type, id) => update((draft) => { const ref = `${type}:${id}`; const entity = type === 'project' ? draft.projects.find((x) => x.id === id) : type === 'task' ? draft.tasks.find((x) => x.id === id) : type === 'wishlist' ? draft.wishlists.find((x) => x.id === id) : draft.wishes.find((x) => x.id === id); if (!entity) return; entity.favorite = !entity.favorite; draft.favorites = entity.favorite ? [...new Set([...draft.favorites, ref])] : draft.favorites.filter((item) => item !== ref) }),
    importData: (payload) => { if (!payload || !Array.isArray(payload.projects) || !Array.isArray(payload.tasks)) throw new Error('Этот файл не похож на резервную копию TaskFlow.'); setData(payload); localRef.current = payload; saveData(payload); toast('Резервная копия импортирована') },
    resetData: () => { clearData(); const next = createInitialData(); setData(next); localRef.current = next; saveData(next); toast('Рабочее пространство сброшено') },
    label: (type) => entityLabel[type] || type,
  }), [data, toasts, workspaceStatus, syncStatus, syncError, sync, toast])

  return <AppContext.Provider value={api}>{children}</AppContext.Provider>
}

export const useApp = () => {
  const value = useContext(AppContext)
  if (!value) throw new Error('useApp must be inside AppProvider')
  return value
}
