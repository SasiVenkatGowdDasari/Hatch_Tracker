export default function Button({
    children,
    variant = "primary",
    className = "",
    type = "button",
    ...props
}) {

    const variants = {
        primary: "bg-brand-700 text-white hover:bg-brand-800",

        secondary: "border border-slate-300 bg-white text-slate-700 hover:bg-slate-100",

        danger: "bg-red-600 text-white hover:bg-red-700",

        outline: "border border-brand-700 text-brand-700 hover:bg-brand-50"
    };

    return (
        <button
            type={type}
            className={`
                inline-flex min-h-11 items-center
                justify-center gap-2 rounded-xl
                px-4 py-3 text-sm font-semibold
                motion-button transition-colors disabled:opacity-50
                focus-visible:outline-2
                focus-visible:outline-offset-2
                focus-visible:outline-brand-600
                ${variants[variant] || variants.primary}
                ${className}
            `}
            {...props}
        >
            {children}
        </button>
    );
}