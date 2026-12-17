import { useState, type ReactNode } from "react"
import { Link, useNavigate } from "react-router"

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
import { Button } from "@/components/ui/button"
import {
    ContextMenu,
    ContextMenuContent,
    ContextMenuItem,
    ContextMenuSeparator,
    ContextMenuSub,
    ContextMenuSubContent,
    ContextMenuSubTrigger,
    ContextMenuTrigger,
} from "@/components/ui/context-menu"
import {
    downloadAudioResult,
    downloadAudioTranscript,
    getAudioDisplayName,
    trashAudioFile,
    type AudioFile,
    type TranscriptExportFormat,
} from "@/lib/audio-files"

export function AudioFileMenu({
    file,
    className,
    children,
    onRenamed,
    onDeleted,
    selecting = false,
    selected = false,
    onSelect,
}: {
    file: AudioFile
    className: string
    children: ReactNode
    onRenamed: (id: string, title: string) => void
    onDeleted: (id: string) => void
    selecting?: boolean
    selected?: boolean
    onSelect?: (id: string) => void
}) {
    const navigate = useNavigate()
    const [renameOpen, setRenameOpen] = useState(false)
    const [deleteOpen, setDeleteOpen] = useState(false)
    const [deleting, setDeleting] = useState(false)
    const [deleteError, setDeleteError] = useState<string | null>(null)
    const [downloading, setDownloading] = useState(false)
    const [downloadError, setDownloadError] = useState<string | null>(null)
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

    async function handleDownload(format: "json" | TranscriptExportFormat) {
        if (downloading) return
        setDownloading(true)
        setDownloadError(null)
        try {
            if (format === "json") {
                await downloadAudioResult(file.id, file.resultFilename)
            } else {
                await downloadAudioTranscript(
                    file.id,
                    format,
                    file.originalFilename
                )
            }
        } catch (cause) {
            setDownloadError(
                cause instanceof Error
                    ? cause.message
                    : "Не удалось скачать результат"
            )
        } finally {
            setDownloading(false)
        }
    }

    return (
        <>
            <ContextMenu>
                <ContextMenuTrigger
                    render={
                        <Link
                            to={to}
                            state={state}
                            draggable={false}
                            role={selecting ? "button" : undefined}
                            aria-pressed={selecting ? selected : undefined}
                            aria-label={
                                selecting
                                    ? `${selected ? "Снять выделение" : "Выбрать"} ${name}`
                                    : `Открыть ${name}`
                            }
                            onClick={(event) => {
                                if (!selecting) return
                                event.preventDefault()
                                onSelect?.(file.id)
                            }}
                            onKeyDown={(event) => {
                                if (!selecting || event.key !== " ") return
                                event.preventDefault()
                                onSelect?.(file.id)
                            }}
                        />
                    }
                    draggable={false}
                    className={className}
                >
                    {children}
                </ContextMenuTrigger>
                <ContextMenuContent>
                    <ContextMenuItem onClick={() => navigate(to, { state })}>
                        Открыть
                    </ContextMenuItem>
                    {onSelect && (
                        <ContextMenuItem onClick={() => onSelect(file.id)}>
                            {selected ? "Снять выделение" : "Выбрать"}
                        </ContextMenuItem>
                    )}
                    <ContextMenuItem onClick={() => setRenameOpen(true)}>
                        Переименовать
                    </ContextMenuItem>
                    <ContextMenuSub>
                        <ContextMenuSubTrigger
                            disabled={!file.resultAvailable || downloading}
                            className="normal-case"
                        >
                            Скачать результат
                        </ContextMenuSubTrigger>
                        <ContextMenuSubContent>
                            {(["json", "txt", "srt", "vtt"] as const).map(
                                (format) => (
                                    <ContextMenuItem
                                        key={format}
                                        onClick={() =>
                                            void handleDownload(format)
                                        }
                                    >
                                        {format.toUpperCase()}
                                    </ContextMenuItem>
                                )
                            )}
                        </ContextMenuSubContent>
                    </ContextMenuSub>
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
                open={downloadError !== null}
                onOpenChange={(open) => !open && setDownloadError(null)}
            >
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>
                            Не удалось скачать результат
                        </AlertDialogTitle>
                        <AlertDialogDescription>
                            {downloadError}
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel>Закрыть</AlertDialogCancel>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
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
