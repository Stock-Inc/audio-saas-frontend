import { RiFileMusicLine } from "@remixicon/react"
import { useState } from "react"
import { Link, useNavigate } from "react-router"

import type { FolderPathItem } from "@/components/file-browser/file-browser"
import { DragHandle } from "@/components/file-browser/drag-handle"
import { FolderRow } from "@/components/file-browser/folder-row"
import { ParentFolderRow } from "@/components/file-browser/parent-folder-row"
import { RenameAudioDialog } from "@/components/file-browser/rename-audio-dialog"
import {
    AlertDialog,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
    ContextMenu,
    ContextMenuContent,
    ContextMenuItem,
    ContextMenuSeparator,
    ContextMenuTrigger,
} from "@/components/ui/context-menu"
import {
    getAudioDisplayName,
    trashAudioFile,
    type AudioFile,
    type Folder,
} from "@/lib/audio-files"
import type { DraggedItem } from "@/lib/file-browser-drag"
import { formatFileSize } from "@/lib/format-file-size"

const statusLabels: Record<AudioFile["status"], string> = {
    RECEIVED: "Файл сохранён",
    FORWARDED: "Задание принято",
    PROCESSING: "Идёт обработка",
    COMPLETED: "Готово",
    FAILED: "Ошибка",
}

export function AudioRow({
    file,
    currentFolderId,
    onRenamed,
    onDeleted,
    showDragHandle = true,
}: {
    file: AudioFile
    currentFolderId: string | null
    onRenamed: (id: string, title: string) => void
    onDeleted: (id: string) => void
    showDragHandle?: boolean
}) {
    const navigate = useNavigate()
    const [renameOpen, setRenameOpen] = useState(false)
    const [deleteOpen, setDeleteOpen] = useState(false)
    const [deleting, setDeleting] = useState(false)
    const [deleteError, setDeleteError] = useState<string | null>(null)
    const name = getAudioDisplayName(file)
    const to = `/recordings/${file.id}`
    const state = { fileName: name }

    async function handleDelete() {
        if (deleting) return
        setDeleting(true)
        setDeleteError(null)
        try {
            await trashAudioFile(file.id)
            setDeleteOpen(false)
            onDeleted(file.id)
        } catch (cause) {
            setDeleteError(
                cause instanceof Error
                    ? cause.message
                    : "Не удалось переместить файл в корзину"
            )
        } finally {
            setDeleting(false)
        }
    }

    return (
        <>
            <ContextMenu>
                <div
                    className={`flex items-center gap-1 border border-border/60 bg-card pr-3 transition-colors hover:border-primary/50 hover:bg-muted/50 ${showDragHandle ? "pl-1" : "pl-3"}`}
                >
                    {showDragHandle && (
                        <DragHandle
                            name={name}
                            item={{
                                kind: "audio",
                                id: file.id,
                                sourceFolderId: currentFolderId,
                            }}
                        />
                    )}
                    <ContextMenuTrigger
                        render={
                            <Link
                                to={to}
                                state={state}
                                draggable={false}
                                aria-label={`Открыть ${name}`}
                            />
                        }
                        draggable={false}
                        className="flex min-w-0 flex-1 items-center gap-3 py-3"
                    >
                        <RiFileMusicLine
                            className="size-5 shrink-0 text-muted-foreground"
                            aria-hidden="true"
                        />
                        <div className="min-w-0 flex-1">
                            <p className="truncate text-sm">{name}</p>
                            <p className="font-mono text-xs text-muted-foreground">
                                {formatFileSize(file.sizeBytes)}
                            </p>
                            {file.status === "FAILED" && file.errorMessage && (
                                <p className="font-mono text-xs text-destructive">
                                    {file.errorMessage}
                                </p>
                            )}
                        </div>
                        <Badge
                            variant={
                                file.status === "FAILED"
                                    ? "destructive"
                                    : "secondary"
                            }
                            className="shrink-0 font-normal tracking-normal normal-case"
                        >
                            {statusLabels[file.status] ?? file.status}
                        </Badge>
                    </ContextMenuTrigger>
                </div>
                <ContextMenuContent>
                    <ContextMenuItem onClick={() => navigate(to, { state })}>
                        Открыть
                    </ContextMenuItem>
                    <ContextMenuItem onClick={() => setRenameOpen(true)}>
                        Переименовать
                    </ContextMenuItem>
                    <ContextMenuSeparator />
                    <ContextMenuItem
                        variant="destructive"
                        onClick={() => setDeleteOpen(true)}
                    >
                        Удалить
                    </ContextMenuItem>
                </ContextMenuContent>
            </ContextMenu>
            {renameOpen && (
                <RenameAudioDialog
                    file={file}
                    onClose={() => setRenameOpen(false)}
                    onRenamed={(title) => onRenamed(file.id, title)}
                />
            )}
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
                            Переместить файл "{name}" в корзину?
                        </AlertDialogTitle>
                        <AlertDialogDescription>
                            Файл можно восстановить из корзины в течение 30
                            дней.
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
                            disabled={deleting}
                            onClick={() => void handleDelete()}
                        >
                            {deleting ? "Перемещаем..." : "В корзину"}
                        </Button>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </>
    )
}

export function FileBrowserList({
    folders,
    files,
    path,
    parentFolderId,
    onChanged,
    onRenameAudio,
    onDeleteAudio,
    currentFolderId,
    onMove,
}: {
    folders: Folder[]
    files: AudioFile[]
    path: FolderPathItem[]
    parentFolderId: string | null | undefined
    onChanged: () => void
    onRenameAudio: (id: string, title: string) => void
    onDeleteAudio: (id: string) => void
    currentFolderId: string | null
    onMove: (item: DraggedItem, targetFolderId: string | null) => Promise<void>
}) {
    if (
        parentFolderId === undefined &&
        folders.length === 0 &&
        files.length === 0
    ) {
        return (
            <p className="w-full border border-border/60 bg-card p-5 font-mono text-sm text-muted-foreground">
                В этой папке пока ничего нет.
            </p>
        )
    }

    return (
        <div className="app-scrollbar min-h-0 w-full flex-1 space-y-6 overflow-y-auto overscroll-contain">
            {(parentFolderId !== undefined || folders.length > 0) && (
                <section aria-labelledby="folder-list-title">
                    <h2
                        id="folder-list-title"
                        className="mb-2 font-mono text-xs tracking-wide text-muted-foreground uppercase"
                    >
                        Папки{folders.length > 0 && ` · ${folders.length}`}
                    </h2>
                    <div className="space-y-1.5">
                        {parentFolderId !== undefined && (
                            <ParentFolderRow
                                parentFolderId={parentFolderId}
                                path={path}
                                onMove={onMove}
                            />
                        )}
                        {folders.map((folder) => (
                            <FolderRow
                                key={folder.id}
                                folder={folder}
                                path={path}
                                onChanged={onChanged}
                                onMove={onMove}
                            />
                        ))}
                    </div>
                </section>
            )}
            {files.length > 0 && (
                <section aria-labelledby="recording-list-title">
                    <h2
                        id="recording-list-title"
                        className="mb-2 font-mono text-xs tracking-wide text-muted-foreground uppercase"
                    >
                        Записи · {files.length}
                    </h2>
                    <div className="space-y-1.5">
                        {files.map((file) => (
                            <AudioRow
                                key={file.id}
                                file={file}
                                currentFolderId={currentFolderId}
                                onRenamed={onRenameAudio}
                                onDeleted={onDeleteAudio}
                            />
                        ))}
                    </div>
                </section>
            )}
            {folders.length === 0 && files.length === 0 && (
                <p className="border border-border/60 bg-card p-5 font-mono text-sm text-muted-foreground">
                    В этой папке пока ничего нет.
                </p>
            )}
        </div>
    )
}
