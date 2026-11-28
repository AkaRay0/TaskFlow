import { requireSupabase } from './supabase'

export const emptyWorkspace = () => ({
  version: 2, projects: [], tasks: [], wishlists: [], wishes: [], favorites: [],
  settings: { theme: 'dark', currency: 'USD', dateFormat: 'locale', compact: false }, activity: [],
})

const normalizeArray = (value) => Array.isArray(value) ? value : []
const errorText = (error) => error?.message || 'Не удалось выполнить запрос к облачному хранилищу.'

export async function loadCloudWorkspace() {
  const client = requireSupabase()
  const queries = await Promise.all([
    client.from('projects').select('*').order('created_at'),
    client.from('kanban_columns').select('*').order('order_index'),
    client.from('tasks').select('*').order('order_index'),
    client.from('wishlists').select('*').order('created_at'),
    client.from('wishes').select('*').order('created_at'),
    client.from('favorites').select('*'),
    client.from('user_settings').select('*').maybeSingle(),
    client.from('activity').select('*').order('created_at', { ascending: false }),
  ])
  const failed = queries.find((result) => result.error)
  if (failed?.error) throw new Error(errorText(failed.error))
  const [projectsResult, columnsResult, tasksResult, listsResult, wishesResult, favoritesResult, settingsResult, activityResult] = queries
  const columns = normalizeArray(columnsResult.data)
  const projects = normalizeArray(projectsResult.data).map((project) => ({
    id: project.id, name: project.name, description: project.description || '', color: project.color,
    favorite: project.favorite, createdAt: project.created_at,
    columns: columns.filter((column) => column.project_id === project.id).map((column) => ({ id: column.id, name: column.name, order: column.order_index })),
  }))
  const data = {
    version: 2,
    projects,
    tasks: normalizeArray(tasksResult.data).map((task) => ({ id: task.id, projectId: task.project_id, columnId: task.column_id, title: task.title, description: task.description || '', priority: task.priority, dueDate: task.due_date || '', tags: task.tags || [], checklist: task.checklist || [], completed: task.completed, favorite: task.favorite, createdAt: task.created_at, order: task.order_index })),
    wishlists: normalizeArray(listsResult.data).map((list) => ({ id: list.id, name: list.name, description: list.description || '', color: list.color, favorite: list.favorite, createdAt: list.created_at })),
    wishes: normalizeArray(wishesResult.data).map((wish) => ({ id: wish.id, wishlistId: wish.wishlist_id, title: wish.title, description: wish.description || '', image: wish.image || '', url: wish.url || '', price: Number(wish.price || 0), currency: wish.currency, priority: wish.priority, status: wish.status, favorite: wish.favorite, createdAt: wish.created_at })),
    favorites: normalizeArray(favoritesResult.data).map((favorite) => favorite.entity_ref),
    settings: settingsResult.data?.data || emptyWorkspace().settings,
    activity: normalizeArray(activityResult.data).map((entry) => ({ id: entry.id, text: entry.text, createdAt: entry.created_at })),
  }
  const exists = Boolean(settingsResult.data || projects.length || data.tasks.length || data.wishlists.length || data.wishes.length || data.activity.length)
  return { data, exists }
}

function snapshot(data) {
  const userData = data || emptyWorkspace()
  const columns = normalizeArray(userData.projects).flatMap((project) => normalizeArray(project.columns).map((column) => ({ id: column.id, project_id: project.id, name: column.name, order_index: column.order || 0 })))
  return {
    projects: normalizeArray(userData.projects).map((project) => ({ id: project.id, name: project.name, description: project.description || '', color: project.color || '#8b7cff', favorite: Boolean(project.favorite), created_at: project.createdAt || new Date().toISOString() })),
    columns,
    tasks: normalizeArray(userData.tasks).map((task) => ({ id: task.id, project_id: task.projectId, column_id: task.columnId, title: task.title, description: task.description || '', priority: task.priority || 'medium', due_date: task.dueDate || null, tags: task.tags || [], checklist: task.checklist || [], completed: Boolean(task.completed), favorite: Boolean(task.favorite), created_at: task.createdAt || new Date().toISOString(), order_index: Number(task.order || 0) })),
    wishlists: normalizeArray(userData.wishlists).map((list) => ({ id: list.id, name: list.name, description: list.description || '', color: list.color || '#ec8f5e', favorite: Boolean(list.favorite), created_at: list.createdAt || new Date().toISOString() })),
    wishes: normalizeArray(userData.wishes).map((wish) => ({ id: wish.id, wishlist_id: wish.wishlistId, title: wish.title, description: wish.description || '', image: wish.image || '', url: wish.url || '', price: Number(wish.price || 0), currency: wish.currency || 'USD', priority: wish.priority || 'medium', status: wish.status || 'wanted', favorite: Boolean(wish.favorite), created_at: wish.createdAt || new Date().toISOString() })),
    favorites: normalizeArray(userData.favorites).map((entity_ref) => ({ entity_ref })),
    settings: userData.settings || emptyWorkspace().settings,
    activity: normalizeArray(userData.activity).map((entry) => ({ id: entry.id, text: entry.text, created_at: entry.createdAt || new Date().toISOString() })),
  }
}

export async function saveCloudWorkspace(data, importHash = null) {
  const client = requireSupabase()
  const { data: saved, error } = await client.rpc('replace_taskflow_workspace', { p_snapshot: snapshot(data), p_import_hash: importHash })
  if (error) throw new Error(errorText(error))
  return saved
}

export function workspaceHash(data) {
  const value = JSON.stringify(data)
  let hash = 2166136261
  for (let i = 0; i < value.length; i += 1) { hash ^= value.charCodeAt(i); hash = Math.imul(hash, 16777619) }
  return `local-v2-${(hash >>> 0).toString(36)}-${value.length}`
}
