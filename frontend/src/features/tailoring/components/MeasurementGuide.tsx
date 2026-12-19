import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { guideVideos } from "../api/guideVideos";
import { GuideVideo } from "./GuideVideo";
import { basicMeasurements, fittedMeasurements } from "../model/tailoring.constants";

const instructions: Record<keyof typeof fittedMeasurements, string> = {
  bustCm: "Vòng thước qua phần đầy nhất của ngực, giữ thước ngang lưng.",
  waistCm: "Đo quanh phần eo nhỏ nhất khi đứng thẳng và thả lỏng bụng.",
  heightCm: "Đứng chân trần sát tường, đo từ sàn đến đỉnh đầu.",
  weightKg: "Cân khi mặc đồ nhẹ và nhập cân nặng theo kg.",
  hipCm: "Khép chân, vòng thước ngang qua phần đầy nhất của mông.",
  underBustCm: "Đo từ điểm vai sát chân cổ xuống đỉnh ngực.",
  chestWidthCm: "Đo ngang phía trước ngực, từ nếp nách bên này đến nếp nách bên kia.",
  armholeCm: "Vòng thước từ đầu vai qua dưới nách rồi trở về điểm đầu vai.",
  bicepCm: "Thả lỏng tay, đo quanh phần lớn nhất của bắp tay.",
  sleeveLengthCm: "Hơi cong khuỷu tay, đo từ đầu vai dọc theo cánh tay đến vị trí muốn kết thúc tay áo.",
  waistLengthCm: "Đo từ điểm vai sát chân cổ qua đỉnh ngực xuống eo.",
  garmentLengthCm: "Đo từ điểm vai sát chân cổ xuống vị trí mong muốn của gấu áo.",
  pantsLengthCm: "Đo dọc bên ngoài chân từ vị trí cạp quần đến gấu quần mong muốn.",
};

export function MeasurementGuide({ fit }: { fit: "STRAIGHT" | "FITTED" }) {
  const fields = fit === "STRAIGHT" ? basicMeasurements : fittedMeasurements;
  const [open, setOpen] = useState(false);
  const source = useQuery({ ...guideVideos, enabled: open }).data?.[fit].source;
  return <details className="atelier-guide" onToggle={event => setOpen(event.currentTarget.open)}>
    <summary>
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
        <g transform="rotate(-45 12 12)">
          <rect x="2" y="8" width="20" height="8" rx="1.5"/>
          <path d="M6 8v4m4-4v3m4-3v4m4-4v3"/>
        </g>
      </svg>
      Xem hướng dẫn cách đo
    </summary>
    {open && source && <div className="mt-3"><GuideVideo source={source}/></div>}
    <dl>
      {Object.entries(fields).map(([key, label]) => <div key={key}>
        <dt>{label}</dt>
        <dd>{instructions[key as keyof typeof instructions]}</dd>
      </div>)}
    </dl>
  </details>;
}
