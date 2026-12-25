import { UpcomingSection } from '@/components/UpcomingSection';

export default function SchedulePage() {
  return (
    <UpcomingSection
      stepLabel="Mục 3"
      title="Takenote & Lịch nội dung"
      description="Quản lý vòng đời nội dung theo bảng Kanban 5 cột, lịch đăng theo ngày/tuần và gắn media ấn phẩm truyền thông."
      highlights={[
        'Kanban 5 trạng thái: Ý tưởng · Đang biên tập · Chờ thiết kế · Đã lên lịch · Đã đăng.',
        'Lịch đăng đồng bộ 4 khung giờ vàng (10:00, 14:00, 16:00, 19:00) và kiểm soát hạn mức 3 Post/ngày.',
        'Gắn link media, đầu mối thiết kế và nút Xem thêm cho Story.',
      ]}
    />
  );
}
