import { Modal } from './Modal';

interface ConfirmDialogProps {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  description: string;
  confirmLabel?: string;
  destructive?: boolean;
}

export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title,
  description,
  confirmLabel = 'Confirm',
  destructive = false,
}: ConfirmDialogProps) {
  return (
    <Modal open={open} onClose={onClose} title={title} description={description} maxWidthClass="max-w-md">
      <div className="flex items-center justify-end gap-3 pt-2">
        <button
          type="button"
          onClick={onClose}
          className="px-4 py-2 text-sm font-medium rounded-xl text-[#423C58] dark:text-[#D1CBE3] bg-[#F3EFFB] dark:bg-[#2A243F] hover:bg-[#E8E1F7] dark:hover:bg-[#352E4F] transition-colors whitespace-nowrap shrink-0"
        >
          Cancel
        </button>
        <button
          type="button"
          onClick={() => {
            onConfirm();
            onClose();
          }}
          className={`px-4 py-2 text-sm font-medium rounded-xl text-white transition-colors whitespace-nowrap shrink-0 ${
            destructive
              ? 'bg-[#DC2626] hover:bg-[#B91C1C]'
              : 'bg-[#6D4AFF] hover:bg-[#5935EB]'
          }`}
        >
          {confirmLabel}
        </button>
      </div>
    </Modal>
  );
}
