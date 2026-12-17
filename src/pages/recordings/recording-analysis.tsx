import type { ReactNode } from "react"

import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import type { AudioAnalysis } from "@/lib/audio-files"

function AnalysisCard({
    title,
    children,
    wide = false,
}: {
    title: string
    children: ReactNode
    wide?: boolean
}) {
    return (
        <Card
            className={`h-40 min-h-0 gap-2 border border-border/60 bg-card p-3 shadow-none ring-0 sm:h-44 lg:h-auto ${wide ? "sm:col-span-2" : ""}`}
        >
            <h2 className="shrink-0 text-base">{title}</h2>
            <div className="app-scrollbar min-h-0 flex-1 overflow-y-auto overscroll-contain font-mono text-xs leading-relaxed break-words text-muted-foreground">
                {children}
            </div>
        </Card>
    )
}

function TextList({ items, empty }: { items: string[]; empty: string }) {
    return items.length > 0 ? (
        <ul className="list-disc space-y-1 pl-4">
            {items.map((item, index) => (
                <li key={`${index}-${item}`}>{item}</li>
            ))}
        </ul>
    ) : (
        <p>{empty}</p>
    )
}

export function RecordingAnalysis({
    analysis,
    error,
    onRetry,
}: {
    analysis: AudioAnalysis | null | undefined
    error: string | null
    onRetry: () => void
}) {
    if (error) {
        return (
            <Card className="min-h-28 gap-3 border border-border/60 bg-card p-3 shadow-none ring-0">
                <h2 className="text-base">Анализ записи</h2>
                <p
                    role="alert"
                    className="font-mono text-xs text-destructive"
                >
                    {error}
                </p>
                <Button
                    type="button"
                    size="xs"
                    onClick={onRetry}
                >
                    Повторить
                </Button>
            </Card>
        )
    }

    const empty =
        analysis === null ? "Обработка завершена без анализа." : "Не указано."
    const pending = analysis === undefined

    function content(children: ReactNode) {
        return pending ? <Skeleton className="h-4 w-3/4" /> : children
    }

    return (
        <div className="grid min-h-0 auto-rows-min gap-2 sm:grid-cols-2 lg:h-full lg:grid-rows-3 lg:overflow-hidden">
            <AnalysisCard title="Краткое содержание">
                {content(analysis?.summary?.trim() || empty)}
            </AnalysisCard>
            <AnalysisCard title="Темы">
                {content(
                    analysis ? (
                        <TextList
                            items={analysis.topics}
                            empty={empty}
                        />
                    ) : (
                        empty
                    )
                )}
            </AnalysisCard>
            <AnalysisCard
                title="Ключевые моменты"
                wide
            >
                {content(
                    analysis ? (
                        <TextList
                            items={analysis.keyPoints}
                            empty={empty}
                        />
                    ) : (
                        empty
                    )
                )}
            </AnalysisCard>
            <AnalysisCard title="Задачи">
                {content(
                    analysis?.tasks.length ? (
                        <ul className="list-disc space-y-1 pl-4">
                            {analysis.tasks.map((task, index) => (
                                <li key={`${index}-${task.text}`}>
                                    {task.text}
                                    {task.assignee && ` — ${task.assignee}`}
                                </li>
                            ))}
                        </ul>
                    ) : (
                        empty
                    )
                )}
            </AnalysisCard>
            <AnalysisCard title="Решения">
                {content(
                    analysis ? (
                        <TextList
                            items={analysis.decisions}
                            empty={empty}
                        />
                    ) : (
                        empty
                    )
                )}
            </AnalysisCard>
        </div>
    )
}
