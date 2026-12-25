import { UpcomingSection } from '@/components/UpcomingSection';

export default function StyleMetricsPage() {
  return (
    <UpcomingSection
      stepLabel="Mục 5"
      title="Kho văn phong & Chỉ số hiệu quả"
      description="Lưu trữ các bài viết chuẩn giọng điệu Fanpage BDU làm mẫu few-shot cho AI và theo dõi hiệu quả tương tác."
      highlights={[
        'Quản lý bảng style_samples với nút bật/tắt (is_active) đưa vào prompt AI Studio.',
        'Ghi nhận likes, comments, shares, reach vào bảng metrics theo từng bài viết.',
        'Chừa sẵn điểm mở rộng kết nối Meta Graph API cho Fanpage chính thức của Trường.',
      ]}
    />
  );
}
