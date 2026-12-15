import type { FormEvent } from "react"

import { Input } from "@/components/ui/input"
import type { AudioTranscript } from "@/lib/audio-files"

function formatTime(seconds: number) {
    if (!Number.isFinite(seconds) || seconds < 0) return "00:00"
    const whole = Math.floor(seconds)
    const hours = Math.floor(whole / 3600)
    const minutes = Math.floor((whole % 3600) / 60)
    const rest = whole % 60
    return hours > 0
        ? `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}:${String(rest).padStart(2, "0")}`
        : `${String(minutes).padStart(2, "0")}:${String(rest).padStart(2, "0")}`
}

export function RecordingTranscript({
    transcript,
    editing,
    saving,
    formId,
    onSubmit,
}: {
    transcript: AudioTranscript
    editing: boolean
    saving: boolean
    formId: string
    onSubmit: (event: FormEvent<HTMLFormElement>) => void
}) {
    if (!editing) {
        return (
            <div className="space-y-3">
                {transcript.segments.map((segment) => (
                    <div
                        key={`${segment.index}-${segment.id}`}
                        className="font-mono text-sm leading-relaxed"
                    >
                        <p className="text-primary">
                            {formatTime(segment.start)} /{" "}
                            {segment.speaker || "Спикер"}
                        </p>
                        <p className="mt-0.5 whitespace-pre-wrap">
                            {segment.text}
                        </p>
                    </div>
                ))}
            </div>
        )
    }

    return (
        <form
            id={formId}
            onSubmit={onSubmit}
            className="space-y-4"
        >
            <fieldset
                disabled={saving}
                className="space-y-4"
            >
                {transcript.segments.map((segment) => (
                    <div
                        key={`${segment.index}-${segment.id}`}
                        className="space-y-2 border-b border-border/60 pb-4 last:border-b-0"
                    >
                        <p className="font-mono text-xs text-primary">
                            {formatTime(segment.start)}
                        </p>
                        <label className="block space-y-1 font-mono text-xs">
                            <span>Спикер</span>
                            <Input
                                name={`speaker:${segment.index}`}
                                defaultValue={segment.speaker}
                                className="h-9 border border-border/70 bg-card px-2 font-mono text-sm"
                            />
                        </label>
                        <label className="block space-y-1 font-mono text-xs">
                            <span>Текст фразы</span>
                            <textarea
                                name={`text:${segment.index}`}
                                defaultValue={segment.text}
                                rows={2}
                                className="app-scrollbar min-h-16 w-full resize-y border border-border/70 bg-card px-2 py-1.5 font-mono text-sm leading-relaxed outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/30"
                            />
                        </label>
                    </div>
                ))}
            </fieldset>
        </form>
    )
}
