import { RiFileMusicLine } from "@remixicon/react"
import type { FolderPathItem } from "@/components/file-browser/file-browser"
import { AudioFileMenu } from "@/components/file-browser/audio-file-menu"
import { DragHandle } from "@/components/file-browser/drag-handle"
import { FolderRow } from "@/components/file-browser/folder-row"
import { ParentFolderRow } from "@/components/file-browser/parent-folder-row"
import { Badge } from "@/components/ui/badge"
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

export function AudioRow({
    file,
    currentFolderId,
    onRenamed,
    onDeleted,
    showDragHandle = true,
    selecting = false,
    selected = false,
    onSelect,
}: {
    file: AudioFile
    currentFolderId: string | null
    onRenamed: (id: string, title: string) => void
    onDeleted: (id: string) => void
    showDragHandle?: boolean
    selecting?: boolean
    selected?: boolean
    onSelect?: (id: string) => void
}) {
    const name = getAudioDisplayName(file)

    return (
        <div
            className={`flex items-center gap-1 border pr-3 transition-colors ${selected ? "border-primary bg-primary/20 hover:bg-primary/25" : "border-border/60 bg-card hover:border-primary/50 hover:bg-muted/50"} ${showDragHandle ? "pl-1" : "pl-3"}`}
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
            <AudioFileMenu
                file={file}
                className="flex min-w-0 flex-1 items-center gap-3 py-3"
                onRenamed={onRenamed}
                onDeleted={onDeleted}
                selecting={selecting}
                selected={selected}
                onSelect={onSelect}
            >
                <RiFileMusicLine
                    className={`size-5 shrink-0 ${selected ? "text-primary" : "text-muted-foreground"}`}
                    aria-hidden="true"
                />
                <div className="min-w-0 flex-1">
                    <p
                        className={`truncate text-sm ${selected ? "text-[color:color-mix(in_srgb,var(--primary)_35%,var(--foreground))]" : ""}`}
                    >
                        {name}
                    </p>
                    <p
                        className={`font-mono text-xs ${selected ? "text-foreground/80" : "text-muted-foreground"}`}
                    >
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
                        file.status === "FAILED" ? "destructive" : "secondary"
                    }
                    className="shrink-0 font-normal tracking-normal normal-case"
                >
                    {statusLabels[file.status] ?? file.status}
                </Badge>
            </AudioFileMenu>
        </div>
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
    selecting,
    selectedIds,
    onSelect,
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
    selecting: boolean
    selectedIds: ReadonlySet<string>
    onSelect: (id: string) => void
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
                                selecting={selecting}
                                selected={selectedIds.has(file.id)}
                                onSelect={onSelect}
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
