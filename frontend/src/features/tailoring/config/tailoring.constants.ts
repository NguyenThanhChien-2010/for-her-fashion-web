export const imageLabels = { SAMPLE: "Ảnh mẫu", FABRIC: "Ảnh vải" } as const;

export const basicMeasurements = {
  bustCm: "Vòng ngực", waistCm: "Vòng eo", heightCm: "Chiều cao", weightKg: "Cân nặng",
};
export const fittedMeasurements = {
  ...basicMeasurements, hipCm: "Vòng mông", underBustCm: "Hạ ben ngực",
  chestWidthCm: "Ngang ngực", armholeCm: "Vòng nách", bicepCm: "Vòng bắp tay",
  sleeveLengthCm: "Dài tay áo", waistLengthCm: "Hạ eo", garmentLengthCm: "Dài áo",
  pantsLengthCm: "Dài quần",
};

export const pantsMeasurements = {
  waistCm: "Vòng eo", legOpeningWidthCm: "Độ rộng ống", pantsLengthCm: "Dài quần",
};
export const fitLabels = { STRAIGHT: "From suông", FITTED: "From ôm", PANTS: "May quần" };

export const ticketStatuses = {
  NEW: "Đã tiếp nhận", CONTACTED: "Đã liên hệ", QUOTED: "Đã liên hệ và báo giá",
  DEPOSITED: "Đã cọc", PAID: "Đã thanh toán", COMPLETED: "Đã hoàn thành", CANCELLED: "Đã hủy",
};
