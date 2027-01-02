import { Pencil, Trash2 } from "lucide-react";
import { useState } from "react";
import { useNavigate } from "react-router";
import { useRemoveProduct, useUpdateProduct } from "../hooks/useProducts";
import { useText } from "../lib/i18n";
import ConfirmDialog from "./ConfirmDialog";
import ErrorMessage from "./ErrorMessage";
import Modal from "./Modal";
import ProductForm from "./ProductForm";

export default function ProductControls({ product, compact = false }) {
  const t = useText();
  const navigate = useNavigate();
  const [editing, setEditing] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const update = useUpdateProduct();
  const remove = useRemoveProduct();

  function edit() {
    update.reset();
    setEditing(true);
  }

  return (
    <div className={compact ? "product-controls compact" : "product-controls"}>
      <button className={compact ? "icon" : "outline"} onClick={edit} title={t.editProduct}
        aria-label={t.editNamed(product.name)}>
        <Pencil aria-hidden="true" />{!compact && t.editProduct}
      </button>
      <button className={compact ? "icon danger" : "outline danger"} disabled={remove.isPending}
        onClick={() => setConfirming(true)} title={t.removeProduct} aria-label={t.removeNamed(product.name)}>
        <Trash2 aria-hidden="true" />{!compact && t.removeProduct}
      </button>
      {remove.error && <ErrorMessage>{remove.error.message}</ErrorMessage>}
      <Modal open={editing} onClose={() => setEditing(false)} label={t.editNamed(product.name)} className="center">
        <ProductForm product={product} title={t.editProduct} action={t.save} save={update}
          onSaved={() => setEditing(false)} onClose={() => setEditing(false)} />
      </Modal>
      <ConfirmDialog open={confirming} title={t.removeTitle} action={t.removeProduct}
        onConfirm={() => remove.mutate(product.id, { onSuccess: () => navigate("/") })}
        onClose={() => setConfirming(false)}>
        {t.removeText(product.name)}
      </ConfirmDialog>
    </div>
  );
}
