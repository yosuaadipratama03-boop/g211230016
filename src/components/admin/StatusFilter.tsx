import type { ReviewFilter } from "@/lib/adminApi";
import { SegmentedControl } from "./SegmentedControl";

const options: { value: ReviewFilter; label: string }[] = [
  { value: "pending", label: "Menunggu" },
  { value: "approved", label: "Disetujui" },
  { value: "rejected", label: "Ditolak" },
  { value: "all", label: "Semua" },
];

interface StatusFilterProps {
  value: ReviewFilter;
  onChange: (value: ReviewFilter) => void;
}

export const StatusFilter = ({ value, onChange }: StatusFilterProps) => (
  <SegmentedControl label="Filter status" value={value} options={options} onChange={onChange} />
);
