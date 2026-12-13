import type { ReactNode } from 'react'
import { closestCenter, DndContext, KeyboardSensor, PointerSensor, useSensor, useSensors } from '@dnd-kit/core'
import { SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'

function Row({id,label,children}: {id:string;label:string;children:(handle:ReactNode)=>ReactNode}) {
  const {attributes,listeners,setNodeRef,setActivatorNodeRef,transform,transition,isDragging} = useSortable({id})
  return <div ref={setNodeRef} className={'sort-row' + (isDragging ? ' sorting' : '')}
    style={{transform:CSS.Translate.toString(transform),transition}}>
    {children(<button ref={setActivatorNodeRef} {...attributes} {...listeners} className="handle"
      aria-label={'Reorder ' + label} title="Drag or press Space, then use arrows and Space">⠿</button>)}
  </div>
}

export function SortableList<T extends {id:string}>({items,label,move,children}: {
  items:T[];label:(item:T,index:number)=>string;move:(from:string,to:string)=>void
  children:(item:T,index:number,handle:ReactNode)=>ReactNode
}) {
  const sensors = useSensors(
    useSensor(PointerSensor,{activationConstraint:{distance:5}}),
    useSensor(KeyboardSensor,{coordinateGetter:sortableKeyboardCoordinates})
  )
  return <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={({active,over})=>{
    if (over && active.id !== over.id) move(String(active.id),String(over.id))
  }}>
    <SortableContext items={items} strategy={verticalListSortingStrategy}>
      {items.map((item,index)=><Row key={item.id} id={item.id} label={label(item,index)}>
        {handle=>children(item,index,handle)}
      </Row>)}
    </SortableContext>
  </DndContext>
}
