import Modal from '../ui/Modal.jsx';
import Button from '../ui/Button.jsx';

/** Asks for confirmation before an application is deleted. */
export default function DeleteConfirmModal({ open, company, deleting, onClose, onConfirm }) {
  return (
    <Modal open={open} onClose={onClose} title="Delete application?">
      <p className="text-sm text-slate-600">
        This permanently deletes your application to <strong>{company}</strong>. This can&apos;t be
        undone.
      </p>
      <div className="mt-5 flex justify-end gap-3">
        <Button variant="secondary" onClick={onClose} disabled={deleting}>
          Cancel
        </Button>
        <Button variant="danger" onClick={onConfirm} loading={deleting}>
          Delete
        </Button>
      </div>
    </Modal>
  );
}
