
import OriginLink from "./OriginLink";

import { ChevronRight } from "lucide-react";


export default function ProfileMenuItem({

    icon: Icon,
    title,
    description,
    to,
    onClick,
    disabled = false,
    danger = false,
    comingSoon = false

}) {

    const className = `
        flex w-full items-center gap-3
        rounded-xl p-2.5 text-left profile-menu-action
        transition-colors
        focus-visible:outline-2
        focus-visible:outline-brand-600
        ${disabled || comingSoon
            ? "cursor-not-allowed opacity-60"
            : "hover:bg-slate-50"}
    `;


    const content = (

        <>

            <div className={`
                flex size-10 shrink-0 items-center
                justify-center rounded-xl
                ${danger
                    ? "bg-red-50 text-red-600"
                    : "bg-brand-50 text-brand-700"}
            `}>

                <Icon size={22} />

            </div>


            <div className="min-w-0 flex-1">

                <p className={`
                    text-sm font-semibold
                    ${danger
                        ? "text-red-600"
                        : "text-slate-900"}
                `}>

                    {title}

                </p>

                {description && (

                    <p className="mt-1 text-xs leading-relaxed text-slate-500">

                        {description}

                    </p>
                )}

                {comingSoon && (

                    <span className="mt-1 inline-block text-xs font-medium text-amber-700">

                        Coming soon

                    </span>
                )}

            </div>


            {!comingSoon && (

                <ChevronRight
                    size={18}
                    className="shrink-0 text-slate-400"
                />

            )}

        </>
    );


    if (to && !disabled && !comingSoon) {

        return (

            <OriginLink
                to={to}
                className={className}
            >

                {content}

            </OriginLink>

        );
    }


    return (

        <button
            type="button"
            onClick={onClick}
            disabled={disabled || comingSoon}
            className={className}
        >

            {content}

        </button>

    );
}
