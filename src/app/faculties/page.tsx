import { UpcomingSection } from '@/components/UpcomingSection';

export default function FacultiesPage() {
  return (
    <UpcomingSection
      stepLabel="Mục 4"
      title="Sổ tay Fanpage Khoa & Đầu mối"
      description="Danh bạ các Khoa/Đơn vị trực thuộc Trường Đại học Bình Dương hỗ trợ luồng rà soát bán tự động hằng ngày."
      highlights={[
        'CRUD đầy đủ bảng faculties (tên Khoa, link Fanpage, đầu mối, số điện thoại, ghi chú).',
        'Nút mở nhanh Fanpage từng Khoa để copy-paste tin nổi bật sang AI Studio.',
        'Đánh dấu thời điểm kiểm tra gần nhất (last_checked_at) để không bỏ sót Khoa nào.',
      ]}
    />
  );
}
