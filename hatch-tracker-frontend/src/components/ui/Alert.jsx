import {
    AlertCircle,
    CheckCircle,
    Info
} from "lucide-react";


export default function Alert({
    children,
    variant = "error"
}) {

    const variants = {

        error: {
            style: "bg-red-50 text-red-700 border-red-200",
            icon: AlertCircle
        },

        success: {
            style: "bg-green-50 text-green-700 border-green-200",
            icon: CheckCircle
        },

        info: {
            style: "bg-blue-50 text-blue-700 border-blue-200",
            icon: Info
        }
    };

    const selected = variants[variant] || variants.error;

    const Icon = selected.icon;

    return (

        <div
            role={variant === "error" ? "alert" : "status"}
            className={`
                flex items-start gap-3 rounded-xl
                border p-3 text-sm
                ${selected.style}
            `}
        >

            <Icon size={19} className="mt-0.5 shrink-0" />

            <div>{children}</div>

        </div>
    );
}