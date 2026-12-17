import {
    RiArrowRightSLine,
    RiCloseLine,
    RiDeleteBinLine,
} from "@remixicon/react"
import { useState, type DragEvent } from "react"
import { Link } from "react-router"

import { CreateFolderDialog } from "@/components/file-browser/create-folder-dialog"
import type { FolderPathItem } from "@/components/file-browser/file-browser"
import {
    AlertDialog,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Button, buttonVariants } from "@/components/ui/button"
import {
    fileBrowserDragType,
    readDraggedItem,
    type DraggedItem,
} from "@/lib/file-browser-drag"

function DropLink({
    label,
    to,
    state,
    folderId,
    onMove,
    current,
}: {
    label: string
    to: string
    state?: { folderPath: FolderPathItem[] }
    folderId: string | null
    onMove: (item: DraggedItem, targetFolderId: string | null) => Promise<void>
    current?: boolean
}) {
    const [dragOver, setDragOver] = useState(false)

    function handleDragOver(event: DragEvent<HTMLAnchorElement>) {
        if (!event.dataTransfer.types.includes(fileBrowserDragType)) return
        event.preventDefault()
        event.dataTransfer.dropEffect = "move"
        setDragOver(true)
    }

    function handleDrop(event: DragEvent<HTMLAnchorElement>) {
        event.preventDefault()
        setDragOver(false)
        const item = readDraggedItem(event.dataTransfer)
        if (item) void onMove(item, folderId)
    }

    return (
        <Link
            to={to}
            state={state}
            onDragOver={handleDragOver}
            onDragLeave={() => setDragOver(false)}
            onDrop={handleDrop}
            className={`${current ? "text-foreground" : "text-muted-foreground hover:text-foreground"} ${dragOver ? "bg-primary/10 text-primary ring-1 ring-primary" : ""}`}
            aria-current={current ? "page" : undefined}
        >
            {label}
        </Link>
    )
}

export function FileBrowserToolbar({
    path,
    folderId,
    onCreated,
    onMove,
    selecting,
    selectedCount,
    busy,
    onCancelSelection,
    onDeleteSelected,
}: {
    path: FolderPathItem[]
    folderId: string | null
    onCreated: () => void
    onMove: (item: DraggedItem, targetFolderId: string | null) => Promise<void>
    selecting: boolean
    selectedCount: number
    busy: boolean
    onCancelSelection: () => void
    onDeleteSelected: () => Promise<void>
}) {
    const [deleteOpen, setDeleteOpen] = useState(false)
    const [deleting, setDeleting] = useState(false)
    const [deleteError, setDeleteError] = useState<string | null>(null)

    async function handleDeleteSelected() {
        if (deleting || selectedCount === 0) return
        setDeleting(true)
        setDeleteError(null)
        try {
            await onDeleteSelected()
            setDeleteOpen(false)
        } catch (cause) {
            setDeleteError(
                cause instanceof Error
                    ? cause.message
                    : "Не удалось переместить файлы в корзину"
            )
        } finally {
            setDeleting(false)
        }
    }

    return (
        <>
            <div className="mb-7 flex flex-wrap items-center justify-between gap-4">
                <nav
                    aria-label="Путь"
                    className="flex flex-wrap items-center gap-1 font-mono text-sm"
                >
                    <DropLink
                        label="Записи"
                        to="/recordings"
                        folderId={null}
                        onMove={onMove}
                        current={path.length === 0}
                    />
                    {path.map((folder, index) => (
                        <span
                            key={folder.id}
                            className="flex min-w-0 items-center gap-1"
                        >
                            <RiArrowRightSLine className="size-4 shrink-0 text-muted-foreground" />
                            {index === path.length - 1 ? (
                                <span
                                    className="truncate text-foreground"
                                    aria-current="page"
                                >
                                    {folder.name}
                                </span>
                            ) : (
                                <DropLink
                                    label={folder.name}
                                    to={`/recordings/folders/${folder.id}`}
                                    state={{
                                        folderPath: path.slice(0, index + 1),
                                    }}
                                    folderId={folder.id}
                                    onMove={onMove}
                                />
                            )}
                        </span>
                    ))}
                </nav>
                <div className="flex items-center gap-2">
                    {selecting && (
                        <>
                            <span className="font-mono text-xs text-muted-foreground">
                                Выбрано: {selectedCount}
                            </span>
                            <Button
                                type="button"
                                variant="outline"
                                size="xs"
                                disabled={busy || deleting}
                                onClick={onCancelSelection}
                                className="tracking-normal normal-case"
                            >
                                <RiCloseLine
                                    className="size-4"
                                    aria-hidden="true"
                                />
                                Отмена выбора
                            </Button>
                            <Button
                                type="button"
                                variant="destructive"
                                size="xs"
                                disabled={
                                    selectedCount === 0 || busy || deleting
                                }
                                onClick={() => setDeleteOpen(true)}
                                className="tracking-normal normal-case"
                            >
                                <RiDeleteBinLine
                                    className="size-4"
                                    aria-hidden="true"
                                />
                                Удалить выбранные
                            </Button>
                        </>
                    )}
                    {!selecting && (
                        <Link
                            to="/recordings/trash"
                            className={buttonVariants({
                                variant: "outline",
                                size: "xs",
                                className: "tracking-normal normal-case",
                            })}
                        >
                            <RiDeleteBinLine
                                className="size-4"
                                aria-hidden="true"
                            />
                            Корзина
                        </Link>
                    )}
                    <CreateFolderDialog
                        parentId={folderId}
                        onCreated={onCreated}
                    />
                </div>
            </div>
            <AlertDialog
                open={deleteOpen}
                onOpenChange={(open) => {
                    if (deleting) return
                    setDeleteOpen(open)
                    if (!open) setDeleteError(null)
                }}
            >
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>
                            Переместить выбранные файлы в корзину?
                        </AlertDialogTitle>
                        <AlertDialogDescription>
                            Выбрано файлов: {selectedCount}. Их можно
                            восстановить из корзины в течение 30 дней.
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    {deleteError && (
                        <p
                            role="alert"
                            className="font-mono text-xs text-destructive"
                        >
                            {deleteError}
                        </p>
                    )}
                    <AlertDialogFooter>
                        <AlertDialogCancel disabled={deleting}>
                            Отмена
                        </AlertDialogCancel>
                        <Button
                            type="button"
                            variant="destructive"
                            disabled={deleting || selectedCount === 0}
                            onClick={() => void handleDeleteSelected()}
                        >
                            {deleting ? "Перемещаем..." : "В корзину"}
                        </Button>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </>
    )
}
