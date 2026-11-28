import { CheckCircle2, AlertCircle, X } from 'lucide-react'
import { useApp } from '../context/AppContext'

export default function ToastStack() {
  const { toasts, dismissToast } = useApp()
  return <aside className="toast-stack" aria-live="polite">{toasts.map((toast) => <div className={`toast ${toast.tone}`} key={toast.id}><span>{toast.tone === 'error' ? <AlertCircle size={17} /> : <CheckCircle2 size={17} />}</span><p>{toast.message}</p><button className="icon-button" onClick={() => dismissToast(toast.id)} aria-label="Закрыть"><X size={15} /></button></div>)}</aside>
}
