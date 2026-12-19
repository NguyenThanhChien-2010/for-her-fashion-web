export function PaymentLogo({ method }: { method: "VNPAY" | "MOMO" | "COD" }) {
  if (method === "VNPAY") {
    return <span className="text-sm font-extrabold italic tracking-[-0.04em]"><span className="text-[#17468f]">VN</span><span className="text-[#e31d35]">PAY</span></span>;
  }
  if (method === "MOMO") {
    return <span className="flex size-9 items-center justify-center rounded bg-[#a50064] text-[0.62rem] font-extrabold leading-none text-white">mo<br />mo</span>;
  }
  return <span className="text-[0.65rem] font-bold text-neutral-500">COD</span>;
}
