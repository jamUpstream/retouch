import { useState } from 'react'
import { closestCenter, DndContext, KeyboardSensor, PointerSensor, useSensor, useSensors } from '@dnd-kit/core'
import { arrayMove, SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'

function Row({ label }: { label: string }) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id: label })
  return (
    <li ref={setNodeRef} className={isDragging ? 'moving' : ''}
        style={{ transform: CSS.Transform.toString(transform), transition }}>
      <button ref={setActivatorNodeRef} {...attributes} {...listeners}
        aria-label={'Reorder ' + label} title="Drag or press Space, use arrow keys and press Space again">
        <svg width="18" height="20" viewBox="0 0 18 20" fill="currentColor" aria-hidden="true">
          {[4,10,16].map(y => <g key={y}><circle cx="6" cy={y} r="1.6"/><circle cx="12" cy={y} r="1.6"/></g>)}
        </svg>
      </button>
      {label}
    </li>
  )
}

export function ReorderDemo() {
  const [items, setItems] = useState(['Summary', 'Experience', 'Education', 'Skills'])
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  )
  return (
    <div className="example-card reorder">
      <div>
        <h3>Move things until it reads right</h3>
        <p>Drag sections into the order that tells your story. Try it here.</p>
      </div>
      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={({ active, over }) => {
        if (over && active.id !== over.id) {
          setItems(arrayMove(items, items.indexOf(String(active.id)), items.indexOf(String(over.id))))
        }
      }}>
        <SortableContext items={items} strategy={verticalListSortingStrategy}>
          <ol className="panel" aria-label="Resume sections">
            {items.map(label => <Row key={label} label={label} />)}
          </ol>
        </SortableContext>
      </DndContext>
    </div>
  )
}
