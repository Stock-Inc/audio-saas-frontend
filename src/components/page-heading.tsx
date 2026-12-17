import type { ReactNode } from "react"

type PageHeadingProps = {
    title: string
    action?: ReactNode
}

export function PageHeading({ title, action }: PageHeadingProps) {
    return (
        <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
            <div>
                <h1 className="text-2xl font-normal tracking-tight">{title}</h1>
            </div>
            {action}
        </div>
    )
}
