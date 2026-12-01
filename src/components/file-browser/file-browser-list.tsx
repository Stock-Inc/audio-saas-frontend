import { RiFileMusicLine } from "@remixicon/react"
import { useState } from "react"
import { Link, useNavigate } from "react-router"

import type { FolderPathItem } from "@/components/file-browser/file-browser"
import { DragHandle } from "@/components/file-browser/drag-handle"
import { FolderRow } from "@/components/file-browser/folder-row"
import { ParentFolderRow } from "@/components/file-browser/parent-folder-row"
import { RenameAudioDialog } from "@/components/file-browser/rename-audio-dialog"
import { Badge } from "@/components/ui/badge"
import {
    ContextMenu,
    ContextMenuContent,
    ContextMenuItem,
    ContextMenuSeparator,
    ContextMenuTrigger,
} from "@/components/ui/context-menu"
import {
    getAudioDisplayName,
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

function AudioRow({
    file,
    currentFolderId,
    onRenamed,
}: {
    file: AudioFile
    currentFolderId: string | null
    onRenamed: (id: string, title: string) => void
}) {
    const navigate = useNavigate()
    const [renameOpen, setRenameOpen] = useState(false)
    const name = getAudioDisplayName(file)
    const to = `/recordings/${file.id}`
    const state = { fileName: name }

    return (
        <>
            <ContextMenu>
                <div className="flex items-center gap-1 border border-border/60 bg-card pr-3 pl-1 transition-colors hover:border-primary/50 hover:bg-muted/50">
                    <DragHandle
                        name={name}
                        item={{
                            kind: "audio",
                            id: file.id,
                            sourceFolderId: currentFolderId,
                        }}
                    />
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
                        disabled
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
    currentFolderId,
    onMove,
}: {
    folders: Folder[]
    files: AudioFile[]
    path: FolderPathItem[]
    parentFolderId: string | null | undefined
    onChanged: () => void
    onRenameAudio: (id: string, title: string) => void
    currentFolderId: string | null
    onMove: (item: DraggedItem, targetFolderId: string | null) => Promise<void>
}) {
    if (
        parentFolderId === undefined &&
        folders.length === 0 &&
        files.length === 0
    ) {
        return (
            <p className="max-w-lg border border-border/60 bg-card p-5 font-mono text-sm text-muted-foreground">
                В этой папке пока ничего нет.
            </p>
        )
    }

    return (
        <div className="max-w-lg space-y-6">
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
