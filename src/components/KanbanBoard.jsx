import { DndContext, DragOverlay, PointerSensor, useDraggable, useDroppable, useSensor, useSensors } from '@dnd-kit/core'
import { CSS } from '@dnd-kit/utilities'
import { ArrowLeft, ArrowRight, Ellipsis, Plus, Star } from 'lucide-react'
import { useState } from 'react'
import { useApp } from '../context/AppContext'
import { formatDate, isOverdue, priorityLabel, taskProgress } from '../utils/format'

function TaskCard({ task, onOpen }) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({ id: `task:${task.id}`, data: { kind: 'task', task } })
  const { setNodeRef: setDropRef } = useDroppable({ id: `task-target:${task.id}`, data: { kind: 'task-target', task } })
  const { toggleFavorite, updateTask, data } = useApp()
  const style = { transform: CSS.Translate.toString(transform) }
  return <article ref={(node) => { setNodeRef(node); setDropRef(node) }} style={style} {...listeners} {...attributes} className={`kanban-card ${isDragging ? 'dragging' : ''}`} onDoubleClick={() => onOpen(task)} tabIndex="0" onKeyDown={(event) => { if (event.key === 'Enter') onOpen(task) }}>
    <div className="card-line"><span className={`priority-label ${task.priority}`}>{priorityLabel(task.priority)}</span><button className={`tiny-button favorite-toggle ${task.favorite ? 'selected' : ''}`} onPointerDown={(event) => event.stopPropagation()} onClick={(event) => { event.stopPropagation(); toggleFavorite('task', task.id) }} aria-label="Переключить избранное"><Star size={14} fill={task.favorite ? 'currentColor' : 'none'} /></button></div>
    <h4>{task.title}</h4>{task.description && <p>{task.description}</p>}
    <div className="card-tags">{task.tags?.slice(0, 3).map((tag) => <span key={tag}>{tag}</span>)}</div>
    <footer>{task.checklist?.length > 0 && <button className="check-count" onPointerDown={(event) => event.stopPropagation()} onClick={(event) => { event.stopPropagation(); updateTask(task.id, { completed: !task.completed }) }}>{taskProgress(task)}%</button>}<time className={isOverdue(task) ? 'overdue' : ''}>{task.dueDate ? formatDate(task.dueDate, data.settings) : 'Без даты'}</time></footer>
  </article>
}

function BoardColumn({ column, tasks, onOpen, onAdd, onRename, onRemove, onMove, isFirst, isLast }) {
  const { setNodeRef, isOver } = useDroppable({ id: `column:${column.id}`, data: { kind: 'column', column } })
  const [menuOpen, setMenuOpen] = useState(false)
  const [rename, setRename] = useState(false)
  const [name, setName] = useState(column.name)
  return <section ref={setNodeRef} className={`board-column ${isOver ? 'over' : ''}`}>
    <header><div className="column-name">{rename ? <input autoFocus value={name} onChange={(event) => setName(event.target.value)} onBlur={() => { if (name.trim()) onRename(column.id, name.trim()); setRename(false) }} onKeyDown={(event) => { if (event.key === 'Enter') event.currentTarget.blur() }} /> : <><span className="column-dot"/><b>{column.name}</b></>}<small>{tasks.length}</small></div><div className="column-actions"><button className="tiny-button" onClick={() => onMove(-1)} disabled={isFirst} aria-label="Переместить колонку влево"><ArrowLeft size={13}/></button><button className="tiny-button" onClick={() => onMove(1)} disabled={isLast} aria-label="Переместить колонку вправо"><ArrowRight size={13}/></button><button className="tiny-button" onClick={() => onAdd(column.id)} aria-label="Добавить задачу"><Plus size={15}/></button><button className="tiny-button" onClick={() => setMenuOpen(!menuOpen)} aria-label="Меню колонки"><Ellipsis size={16}/></button>{menuOpen && <div className="column-menu"><button onClick={() => { setRename(true); setMenuOpen(false) }}>Переименовать</button><button className="danger" onClick={() => { onRemove(column.id); setMenuOpen(false) }}>Удалить колонку</button></div>}</div></header><div className="column-cards">{tasks.map((task) => <TaskCard key={task.id} task={task} onOpen={onOpen} />)}{!tasks.length && <button className="empty-drop" onClick={() => onAdd(column.id)}>Переместите задачу сюда</button>}</div></section>
}

export default function KanbanBoard({ project, openTask, createTask }) {
  const { data, reorderTasks, reorderColumns, updateColumn, removeColumn, addColumn } = useApp()
  const [activeTask, setActiveTask] = useState(null)
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }))
  const orderedColumns = [...project.columns].sort((a, b) => a.order - b.order)
  const taskGroups = Object.fromEntries(orderedColumns.map((column) => [column.id, data.tasks.filter((task) => task.projectId === project.id && task.columnId === column.id).sort((a, b) => a.order - b.order)]))
  const finish = ({ active, over }) => {
    setActiveTask(null)
    if (!over || active.id === over.id) return
    const taskId = String(active.id).replace('task:', '')
    const task = data.tasks.find((item) => item.id === taskId)
    if (!task) return
    const overId = String(over.id)
    const targetTask = overId.startsWith('task-target:') ? data.tasks.find((item) => item.id === overId.replace('task-target:', '')) : null
    const targetColumnId = targetTask?.columnId || (overId.startsWith('column:') ? overId.replace('column:', '') : null)
    if (!targetColumnId) return
    const sourceIds = (taskGroups[task.columnId] || []).filter((item) => item.id !== task.id).map((item) => item.id)
    const targetIds = task.columnId === targetColumnId ? sourceIds : (taskGroups[targetColumnId] || []).map((item) => item.id)
    const insertion = targetTask ? Math.max(0, targetIds.indexOf(targetTask.id)) : targetIds.length
    targetIds.splice(insertion, 0, task.id)
    if (task.columnId !== targetColumnId) reorderTasks(project.id, task.columnId, sourceIds)
    reorderTasks(project.id, targetColumnId, targetIds)
  }
  const moveColumn = (columnId, direction) => { const index = orderedColumns.findIndex((column) => column.id === columnId); const target = index + direction; if (target < 0 || target >= orderedColumns.length) return; const next = [...orderedColumns]; [next[index], next[target]] = [next[target], next[index]]; reorderColumns(project.id, next) }
  return <><DndContext sensors={sensors} onDragStart={({ active }) => setActiveTask(active.data.current?.task || null)} onDragCancel={() => setActiveTask(null)} onDragEnd={finish}><div className="kanban-board">{orderedColumns.map((column, index) => <BoardColumn key={column.id} column={column} tasks={taskGroups[column.id]} onOpen={openTask} onAdd={(columnId) => createTask(columnId)} onRename={(columnId, name) => updateColumn(project.id, columnId, name)} onRemove={(columnId) => removeColumn(project.id, columnId)} onMove={(direction) => moveColumn(column.id, direction)} isFirst={index === 0} isLast={index === orderedColumns.length - 1} />)}<button className="add-column" onClick={() => { const name = window.prompt('Название колонки'); if (name?.trim()) addColumn(project.id, name.trim()) }}><Plus size={17}/>Добавить колонку</button></div><DragOverlay>{activeTask && <div className="kanban-card overlay"><h4>{activeTask.title}</h4></div>}</DragOverlay></DndContext></>
}
