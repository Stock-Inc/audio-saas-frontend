import { RiDraggable } from "@remixicon/react"

import { startItemDrag, type DraggedItem } from "@/lib/file-browser-drag"

export function DragHandle({
    item,
    name,
}: {
    item: DraggedItem
    name: string
}) {
    return (
        <button
            type="button"
            draggable
            onDragStart={(event) => {
                startItemDrag(event.dataTransfer, item)

                const row = event.currentTarget.parentElement
                if (!row) return

                const bounds = row.getBoundingClientRect()
                const offsetX =
                    event.clientX >= bounds.left &&
                    event.clientX <= bounds.right
                        ? event.clientX - bounds.left
                        : bounds.width / 2
                const offsetY =
                    event.clientY >= bounds.top &&
                    event.clientY <= bounds.bottom
                        ? event.clientY - bounds.top
                        : bounds.height / 2
                event.dataTransfer.setDragImage(row, offsetX, offsetY)
            }}
            aria-label={`Перетащить ${name}`}
            title={`Перетащить ${name}`}
            className="flex size-9 shrink-0 cursor-grab items-center justify-center text-muted-foreground select-none hover:text-foreground active:cursor-grabbing"
        >
            <RiDraggable
                className="size-5"
                aria-hidden="true"
            />
        </button>
    )
}
