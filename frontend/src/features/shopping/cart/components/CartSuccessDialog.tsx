import { SuccessDialog } from "@/shared/components/SuccessDialog";

interface CartSuccessDialogProps {
  open: boolean;
  quantity?: number;
  onClose: () => void;
}

export function CartSuccessDialog({ open, quantity = 1, onClose }: CartSuccessDialogProps) {
  return <SuccessDialog open={open} onClose={onClose} icon="bag"
    message={`Đã thêm ${quantity} sản phẩm vào giỏ hàng`}
    title="Thêm vào giỏ hàng thành công!" />;
}
