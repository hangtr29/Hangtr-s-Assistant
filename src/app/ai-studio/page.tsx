import { UpcomingSection } from '@/components/UpcomingSection';

export default function AiStudioPage() {
  return (
    <UpcomingSection
      stepLabel="Mục 2"
      title="AI Studio biên tập nội dung BDU"
      description="Biên tập nhanh bài viết & tin Story theo 2 phương thức chuẩn JD Trường Đại học Bình Dương bằng Gemini API qua Route Handler phía server."
      highlights={[
        'Phương thức 1 (Theo sự kiện/thông báo): nhập văn bản chính thức + caption tham khảo từ đầu mối để tinh gọn kèm icon giáo dục.',
        'Phương thức 2 (Tổng hợp từ Fanpage Khoa): dán nội dung bài Khoa để xuất tóm tắt, brief thiết kế poster, caption và text Story.',
        'Tự động áp dụng văn phong mẫu (few-shot) từ bảng style_samples.',
      ]}
    />
  );
}
