export interface CareerInput {
  title: string;
  note: string;
  phone: string;
  sortOrder: number;
  isActive: boolean;
  sections: { title: string; items: string[] }[];
}

export interface Career extends CareerInput {
  id: number;
  updatedAt: string;
}

export type CareerChange =
  | { action: "create"; input: CareerInput }
  | { action: "edit"; id: number; input: CareerInput }
  | { action: "visibility"; id: number; input: Pick<CareerInput, "isActive"> }
  | { action: "delete"; id: number };
