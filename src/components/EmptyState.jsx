import { Plus } from 'lucide-react'

export default function EmptyState({ icon: Icon, title, text, action }) {
  return <div className="empty-state">{Icon && <div className="empty-icon"><Icon size={25} /></div>}<h3>{title}</h3><p>{text}</p>{action && <button className="button button-primary" onClick={action.onClick}><Plus size={16} />{action.label}</button>}</div>
}
