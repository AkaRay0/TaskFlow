const STORAGE_KEY = 'taskflow:data'
const VERSION = 2

export const uid = (prefix = 'id') => `${prefix}-${crypto.randomUUID?.() || `${Date.now()}-${Math.random().toString(16).slice(2)}`}`

const starterData = () => {
  const now = new Date()
  const iso = (days) => new Date(now.getFullYear(), now.getMonth(), now.getDate() + days).toISOString()
  const projectId = uid('project')
  const wishlistId = uid('wishlist')
  return {
    version: VERSION,
    projects: [{ id: projectId, name: 'Запуск TaskFlow', description: 'Планирование, разработка и подготовка первого релиза.', color: '#8b7cff', favorite: true, createdAt: iso(-5), columns: [
      { id: uid('column'), name: 'Бэклог', order: 0 }, { id: uid('column'), name: 'К выполнению', order: 1 },
      { id: uid('column'), name: 'В работе', order: 2 }, { id: uid('column'), name: 'На проверке', order: 3 }, { id: uid('column'), name: 'Готово', order: 4 },
    ] }],
    tasks: [],
    wishlists: [{ id: wishlistId, name: 'Будущие покупки', description: 'Идеи, на которые хочется накопить.', color: '#ec8f5e', favorite: false, createdAt: iso(-2) }],
    wishes: [],
    favorites: [],
    settings: { theme: 'dark', currency: 'USD', dateFormat: 'locale', compact: false },
    activity: [],
  }
}

const firstProject = (data) => data.projects[0]

export const createInitialData = () => {
  const data = starterData()
  const project = firstProject(data)
  const [backlog, todo, progress, review, done] = project.columns
  const addTask = (title, columnId, priority, dueDays, completed = false) => data.tasks.push({
    id: uid('task'), projectId: project.id, columnId, title, description: '', priority, tags: [],
    checklist: [], createdAt: new Date().toISOString(), dueDate: new Date(Date.now() + dueDays * 86400000).toISOString(),
    completed, favorite: false, order: data.tasks.length,
  })
  addTask('Подготовить макет дашборда', done.id, 'medium', -1, true)
  addTask('Настроить слой хранения данных', progress.id, 'high', 1)
  addTask('Проверить мобильную навигацию', review.id, 'medium', 2)
  addTask('Написать текст для онбординга', todo.id, 'low', 4)
  addTask('Изучить интеграции', backlog.id, 'low', 8)
  data.wishes.push({ id: uid('wish'), wishlistId: data.wishlists[0].id, title: 'Механическая клавиатура', description: 'Тихие переключатели и компактная раскладка.', image: '', url: '', price: 129, currency: 'USD', priority: 'high', status: 'planning', createdAt: new Date().toISOString(), favorite: false })
  data.wishes.push({ id: uid('wish'), wishlistId: data.wishlists[0].id, title: 'Настольная лампа', description: 'Регулируемый тёплый свет.', image: '', url: '', price: 42, currency: 'USD', priority: 'medium', status: 'wanted', createdAt: new Date().toISOString(), favorite: false })
  data.activity = [{ id: uid('activity'), type: 'welcome', text: 'Добро пожаловать в TaskFlow — стартовые данные готовы к работе.', createdAt: new Date().toISOString() }]
  return data
}

function migrate(data) {
  if (!data || typeof data !== 'object') return createInitialData()
  const oldColumns = { Backlog: 'Бэклог', 'To Do': 'К выполнению', 'In Progress': 'В работе', Review: 'На проверке', Done: 'Готово' }
  const localizedProjects = Array.isArray(data.projects) ? data.projects.map((project) => ({ ...project, columns: Array.isArray(project.columns) ? project.columns.map((column) => ({ ...column, name: oldColumns[column.name] || column.name })) : [] })) : []
  if (!data.version || data.version < VERSION) return { ...createInitialData(), ...data, projects: localizedProjects, version: VERSION }
  return data
}

export function loadData() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    return raw ? migrate(JSON.parse(raw)) : createInitialData()
  } catch (error) {
    console.warn('Could not read TaskFlow data', error)
    return createInitialData()
  }
}

export function saveData(data) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...data, version: VERSION }))
    return true
  } catch (error) {
    console.warn('Could not save TaskFlow data', error)
    return false
  }
}

export function clearData() {
  try { localStorage.removeItem(STORAGE_KEY); return true } catch { return false }
}

export const storageInfo = { key: STORAGE_KEY, version: VERSION }
