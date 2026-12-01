import ConfirmAction from "./ConfirmAction";

import { useEffect, useRef, useId, useState } from "react";
import { X } from "lucide-react";


export default function Modal({

    open,
    onClose,
    title,
    children,
    closeDisabled = false,
    maxWidth = "max-w-md"

}) {

    const dialogRef = useRef(null);
    const titleId = useId();
    const dirty = useRef(false);
    const [confirming,setConfirming]=useState(false);
    const closing = useRef(false);
    const timer = useRef(null);


    useEffect(() => {

        const dialog = dialogRef.current;

        if (!dialog) {
            return;
        }

        if (open && !dialog.open) {

            dirty.current = false;
            setConfirming(false);
            closing.current = false;
            delete dialog.dataset.closing;
            dialog.showModal();

        } else if (!open && dialog.open) {

            dialog.close();
        }

        return () => {

            clearTimeout(timer.current);
            if (dialog.open) {
                dialog.close();
            }
        };

    }, [open]);


    useEffect(() => {

        if (!open) {
            return;
        }

        const previousOverflow = document.body.style.overflow;

        document.body.style.overflow = "hidden";

        return () => {

            document.body.style.overflow = previousOverflow;
        };

    }, [open]);


    function handleClose() {

        if (closeDisabled || closing.current) return;
        if (dirty.current) { setConfirming(true); return; }
        finishClose();
    }
    function finishClose() {
        setConfirming(false);
        closing.current = true;
        dialogRef.current.dataset.closing = "true";
        const reducedMotion =
            window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches ?? false;

        if (reducedMotion) {
            onClose();
        } else {
            timer.current = setTimeout(onClose, 160);
        }
    }


    function handleCancel(event) {

        event.preventDefault();

        handleClose();
    }


    function handleBackdropClick(event) {

        if (event.target === event.currentTarget) {

            const bounds =
                event.currentTarget.getBoundingClientRect();

            const outside =
                event.clientX < bounds.left ||
                event.clientX > bounds.right ||
                event.clientY < bounds.top ||
                event.clientY > bounds.bottom;

            if (outside) {
                handleClose();
            }
        }
    }


    return (

        <>
        <dialog
            ref={dialogRef}
            aria-labelledby={titleId}
            onCancel={handleCancel}
            onChangeCapture={e => { if (!e.target.closest("[data-ignore-dirty]")) dirty.current = true; }}
            onClick={handleBackdropClick}
            className={`
                fixed inset-0 m-auto
                w-[calc(100%-2rem)]
                ${maxWidth}
                max-h-[90dvh] overflow-y-auto
                rounded-2xl border border-slate-200
                bg-white p-0 text-slate-900
                shadow-2xl
                backdrop:bg-slate-950/50
                backdrop:backdrop-blur-sm
            `}
        >

            <div className="p-4 sm:p-6">

                <div className="mb-5 flex items-center justify-between gap-3">

                    <h2
                        id={titleId}
                        className="text-xl font-bold"
                    >

                        {title}

                    </h2>

                    <button
                        type="button"
                        onClick={handleClose}
                        disabled={closeDisabled}
                        aria-label="Close dialog"
                        className="
                            flex size-10 shrink-0
                            items-center justify-center
                            rounded-full text-slate-500
                            hover:bg-slate-100
                            disabled:opacity-50
                            focus-visible:outline-2
                            focus-visible:outline-brand-600
                        "
                    >

                        <X size={22} />

                    </button>

                </div>

                {children}

            </div>

        </dialog>
        <ConfirmAction request={confirming ? {title:"Discard changes?",message:"Your unsaved form changes will be lost.",cancel:"Keep editing",label:"Discard changes",danger:true}:null} onCancel={()=>setConfirming(false)} onAccept={finishClose}/>
        </>
    );
}
