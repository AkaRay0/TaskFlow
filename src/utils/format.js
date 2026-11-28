export const priorities = ['low', 'medium', 'high', 'urgent']
export const wishStatuses = ['wanted', 'planning', 'purchased']
export const priorityLabel = (value) => ({ low: 'Низкий', medium: 'Средний', high: 'Высокий', urgent: 'Срочный' })[value] || value
export const wishStatusLabel = (value) => ({ wanted: 'Желаю', planning: 'Планирую', purchased: 'Куплено' })[value] || value

export function formatDate(value, settings = {}) {
  if (!value) return 'Без дедлайна'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return 'Без дедлайна'
  return new Intl.DateTimeFormat('ru-RU', settings.dateFormat === 'iso' ? { year: 'numeric', month: '2-digit', day: '2-digit' } : { month: 'short', day: 'numeric', year: 'numeric' }).format(date)
}

export function formatMoney(amount, currency = 'USD') {
  try { return new Intl.NumberFormat('ru-RU', { style: 'currency', currency, maximumFractionDigits: 0 }).format(Number(amount) || 0) } catch { return `${amount} ${currency}` }
}

export function isOverdue(task) {
  return Boolean(task.dueDate && !task.completed && new Date(task.dueDate).setHours(23, 59, 59, 999) < Date.now())
}

export function taskProgress(task) {
  const list = task.checklist || []
  return list.length ? Math.round((list.filter((item) => item.done).length / list.length) * 100) : 0
}

export function todayInput(value) {
  if (!value) return ''
  const date = new Date(value)
  const offset = date.getTimezoneOffset()
  return new Date(date.getTime() - offset * 60000).toISOString().slice(0, 10)
}

export const initials = (value = '') => value.split(' ').map((part) => part[0]).join('').slice(0, 2).toUpperCase()
