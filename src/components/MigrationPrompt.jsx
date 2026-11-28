import { CloudUpload, ShieldCheck } from 'lucide-react'
import { useState } from 'react'
import { useApp } from '../context/AppContext'

export default function MigrationPrompt() {
  const { data, resolveMigration, syncError } = useApp(); const [busy, setBusy] = useState(false)
  const transfer = async (useLocal) => { setBusy(true); await resolveMigration(useLocal); setBusy(false) }
  const amount = data.projects.length + data.tasks.length + data.wishlists.length + data.wishes.length
  return <main className="setup-shell"><section className="setup-card migration-card"><div className="auth-icon"><CloudUpload size={23}/></div><p className="eyebrow">ПЕРЕНОС ДАННЫХ</p><h1>Найдено локальное пространство</h1><p>На этом устройстве есть {amount} {amount === 1 ? 'запись' : 'записей'} TaskFlow. Можно безопасно перенести их в ваш аккаунт.</p>{syncError && <p className="error-copy">{syncError}</p>}<div className="migration-actions"><button className="button button-primary" disabled={busy} onClick={() => transfer(true)}>{busy ? 'Переносим…' : 'Перенести в аккаунт'}</button><button className="button button-ghost" disabled={busy} onClick={() => transfer(false)}>Начать с чистого пространства</button></div><p className="setup-note"><ShieldCheck size={15}/>Локальные данные не будут удалены, если перенос не завершится успешно.</p></section></main>
}
