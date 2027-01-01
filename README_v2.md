# Piano Sight-Reading Trainer — Đặc tả nâng cấp v2 (Rhythm, Flow Mode & Polyphonic Web MIDI)

Tài liệu này mô tả bản nâng cấp **v2** dựa trên mã nguồn **v1** hiện có. Mục tiêu của v2 là mở rộng ứng dụng từ luyện nốt đơn âm (Wait Mode) sang:
1. **Nhận diện đa âm & hợp âm chuẩn xác qua Web MIDI API** (cắm đàn piano điện vào laptop).
2. **Engine đếm nhịp & Flow Mode** (Metronome chuẩn Audio Clock, chạy liên tục không dừng, chấm độ chính xác sớm/trễ và chế độ luyện nhịp thuần kiểu Paul Harris).
3. **Mở rộng giáo trình Tuần 3–6** (nốt trắng, móc đơn, dấu lặng, nhịp 4/4 & 3/4, hợp âm khối tay trái, ghép 2 tay đồng thời, quãng 4–5 và giọng Sol trưởng / Fa trưởng).

> **Nguyên tắc bắt buộc:** Giữ nguyên toàn bộ tính năng v1 (Audio đơn âm qua Mic/Line-in, Wait Mode, Level 1–6 và các tinh chỉnh UI/UX đã hoàn thiện ở v1) hoạt động ổn định, không phá vỡ luồng cũ. Code/comment bằng **tiếng Anh**, toàn bộ UI bằng **tiếng Việt**.

---

## 1. Nâng cấp tầng Input (Hỗ trợ Đa âm & Note Off)

Mở rộng `InputProvider` để hỗ trợ đầy đủ trạng thái nhấn/nhả nhiều phím cùng lúc mà vẫn tương thích ngược với `PitchAudioInput` (v1):

- **Mở rộng interface `InputProvider`:**
  - Giữ `onNoteAttack(cb)` (bắn ra sự kiện khi có phím mới nhấn xuống).
  - Bổ sung `onNoteRelease?(cb)` và `getActiveNotes?(): Set<number>` (trả về tập hợp các mã MIDI đang được giữ xuống).
  - Bổ sung metadata `supportsPolyphony: boolean` để UI biết nguồn hiện tại có đánh được hợp âm / 2 tay đồng thời hay không.
- **`WebMidiInput.ts` (Mới):**
  - Sử dụng `navigator.requestMIDIAccess()`.
  - Liệt kê danh sách cổng MIDI Input, hỗ trợ tự động cập nhật khi cắm/rút dây (`onstatechange`).
  - Xử lý chuẩn thông điệp MIDI:
    - `Note On`: status `0x90..0x9F` với `velocity > 0` → thêm vào `activeNotes`, phát `onNoteAttack`.
    - `Note Off`: status `0x80..0x8F` **HOẶC** `Note On` với `velocity === 0` (phổ biến trên đàn Roland/Yamaha) → xóa khỏi `activeNotes`, phát `onNoteRelease`.
  - Hiển thị thông báo tiếng Việt thân thiện nếu trình duyệt không hỗ trợ Web MIDI (VD: Safari) và gợi ý dùng Chrome/Edge.
  - Thêm thanh **MIDI Debug** gọn nhẹ (hiển thị tên thiết bị đang nối và danh sách nốt đang giữ real-time, VD: `[C3, E3, G3]`).
- **Nâng cấp `MockKeyboardInput.ts`:**
  - Theo dõi sự kiện `keydown` (bỏ qua `e.repeat`) và `keyup` để duy trì `activeNotes: Set<number>`, cho phép bấm nhiều phím máy tính cùng lúc để test hợp âm và 2 tay mà không cần cắm đàn.
- **Bảo vệ trải nghiệm khi dùng Audio v1:**
  - Các bài đa âm (Level 9, 10) yêu cầu `supportsPolyphony === true`. Nếu người dùng đang chọn nguồn Audio (Mic/Line-in), hiển thị banner nhắc chuyển sang **Web MIDI** hoặc **Bàn phím giả lập**.

---

## 2. Nâng cấp Data Model & Hiển thị VexFlow

- **Thông số bài tập (`Exercise`):**
  - Thêm `timeSignature: '4/4' | '3/4'`
  - Thêm `keySignature: 'C' | 'G' | 'F'` (mặc định `'C'`, mở khóa `'G'` 1 thăng và `'F'` 1 giáng ở Level 11).
  - Thêm `practiceMode: 'wait' | 'flow' | 'rhythm_only'`
- **Trường độ & Dấu lặng:**
  - Hỗ trợ đầy đủ: nốt tròn (`'w'` = 4 phách), nốt trắng (`'h'` = 2 phách), nốt đen (`'q'` = 1 phách), nốt móc đơn (`'8'` = 0.5 phách) và dấu lặng tương ứng (`'qr'`, `'hr'`).
  - VexFlow tự động nối đuôi (`Beam.generateBeams`) cho các cặp nốt móc đơn theo từng phách cho dễ đọc.
- **Đồng bộ 2 tay khác trường độ (VD: tay trái giữ hợp âm trắng 2 phách, tay phải đánh 2 nốt đen):**
  - Mỗi sự kiện/nốt cần gắn `beatOffset` (vị trí tính theo phách từ đầu bài, VD: `0, 0.5, 1, 2...`) để Engine nhịp tính chính xác `expectedTime` và VexFlow render đúng hai bè độc lập trên Grand Staff.

---

## 3. Đặc tả Engine Đếm Nhịp & Flow Mode (`v2.1`)

### 3.1. Bộ đếm nhịp chuẩn Audio Clock (`src/audio/MetronomeEngine.ts`)
- **Tuyệt đối không dùng `setInterval` để phát âm thanh trực tiếp** (dễ trôi nhịp).
- Sử dụng mẫu **Web Audio API Lookahead Scheduler** dựa trên `audioContext.currentTime` (đặt lịch phát Oscillator trước ~100ms, vòng lặp kiểm tra mỗi 25ms).
- Phân biệt rõ tiếng phách mạnh (phách 1: tần số cao hơn, âm lượng lớn hơn) và các phách yếu (phách 2, 3, 4).
- Cho phép chỉnh **BPM** trên giao diện (`40 – 120 BPM`, mặc định `55 BPM` cho người mới).

### 3.2. Đếm vào (Count-in) & Con trỏ chạy liên tục
- Trước khi bắt đầu ô nhịp 1 trong Flow Mode, luôn chạy **1 ô nhịp Count-in** (`1 – 2 – 3 – 4` hoặc `1 – 2 – 3`) kèm số đếm lớn nhấp nháy trên màn hình và tiếng metronome.
- Tùy chọn công tắc **"30 giây quét bài"** (có nút *Bỏ qua / Đánh ngay*) giúp người dùng tập thói quen nhìn nhanh nhịp, khóa và vị trí tay trước khi bấm Start.
- Khi vào bài, con trỏ (playhead) chạy đều theo `audioContext.currentTime`. Đánh sai hoặc bỏ lỡ nốt **không dừng bài lại** — nốt đó chuyển đỏ và nhạc tiếp tục trôi.

### 3.3. Cửa sổ chấm nhịp (Timing Window)
Với mỗi bước có thời điểm chuẩn `expectedTime` và thời điểm người dùng nhấn `actualTime`, tính `delta = actualTime - expectedTime`:
- `|delta| <= 75ms` và đúng nốt: **Chuẩn** (Xanh lá đậm).
- `75ms < |delta| <= 160ms` và đúng nốt: **Hơi sớm** (`delta < 0`) hoặc **Hơi trễ** (`delta > 0`) — tô vàng/cam + hiện nhãn nhỏ *"Sớm"* / *"Trễ"*.
- `|delta| > 160ms`, đánh sai cao độ, bỏ lỡ nốt, hoặc **phát tiếng vào khoảng dấu lặng**: **Miss** (Đỏ).

### 3.4. Chế độ Luyện nhịp thuần (Rhythm-Only Mode — kiểu Paul Harris)
- Hiển thị khuông nhạc 1 dòng (hoặc khóa Sol cố định trên 1 cao độ duy nhất là C4) gồm tổ hợp nốt đen, nốt trắng, cặp móc đơn và dấu lặng đen.
- Chấp nhận **bất kỳ phím đàn nào** (hoặc riêng C4), chỉ chấm độ chuẩn xác của thời điểm nhấn (Timing Window) và độ sạch ở dấu lặng. Hoạt động tốt với cả Audio v1, MIDI và bàn phím giả lập.

---

## 4. Đặc tả Chấm Hợp Âm & Đa Âm (`v2.2`)

Mỗi bước cần đánh một tập hợp các nốt mục tiêu `targetMidis: Set<number>` (gồm cả `trebleMidi` và `bassMidi` tại cùng `beatOffset`):

- **Trong Wait Mode (chờ đánh đúng):**
  - Sử dụng cơ chế **Cửa sổ gom nốt (`CHORD_WINDOW_MS = 120ms`, chỉnh được 80–200ms)** kết hợp `activeNotes`.
  - Khi tất cả các nốt trong `targetMidis` đều đang có mặt trong `activeNotes` (hoặc được bấm trong cùng `CHORD_WINDOW_MS`) **và** không có nốt sai thừa nào bị giữ cùng lúc → công nhận **Đúng** và mở bước tiếp theo.
  - Nếu người dùng bấm thiếu 1 nốt trong hợp âm sau khi hết `CHORD_WINDOW_MS`, báo rõ nốt còn thiếu hoặc nốt bị bấm nhầm (VD: *"Thiếu G3"* hoặc *"Dư F3"*).
- **Trong Flow Mode (chạy theo nhịp):**
  - Tất cả nốt thuộc `targetMidis` phải có sự kiện `Note On` rơi vào trong cửa sổ dung sai quanh `expectedTime` (`±160ms`).
  - Độ lệch thời gian của hợp âm được tính theo trung bình (hoặc độ lệch lớn nhất) của các nốt trong hợp âm đó.

---

## 5. Bảng mở rộng Giáo trình v2 (Level 7 – 11)

Giữ nguyên Level 1–6 từ v1 (nhưng cho phép chọn chơi ở cả **Wait Mode** lẫn **Flow Mode**), bổ sung thêm 5 Level mới bám sát lộ trình Tuần 3–6:

| Level | Tên hiển thị | Chế độ mặc định | Yêu cầu Input | Nội dung bài tập |
| :---: | :--- | :--- | :--- | :--- |
| **7** | Luyện nhịp thuần (Paul Harris) | Flow (Rhythm-Only) | Audio / MIDI / Phím | 1 cao độ, nhịp 4/4 & 3/4, phối nốt đen, trắng, móc đơn, dấu lặng đen |
| **8** | Giai điệu giữ nhịp | Flow Mode | Audio / MIDI / Phím | Vị trí 5 ngón (Sol hoặc Fa), nhịp 4/4 & 3/4, có nốt trắng & dấu lặng |
| **9** | Dáng hợp âm tay trái | Wait / Flow | **MIDI / Phím** | Khóa Fa: 3 hợp âm khối cơ bản của Đô trưởng (`C: C3-E3-G3`, `F/C: C3-F3-A3`, `G7 rút gọn: B2-F3-G3` hoặc `G: B2-D3-G3`) |
| **10** | Ghép 2 tay đồng thời | Wait / Flow | **MIDI / Phím** | Grand Staff: Tay trái đánh hợp âm khối (nốt trắng/tròn), tay phải đánh giai điệu 5 ngón (nốt đen/trắng) |
| **11** | Quãng 4–5 & Dấu hóa (G / F trưởng) | Wait / Flow | Audio / MIDI / Phím | Mở rộng bước nhảy lên quãng 4–5, chọn hóa biểu Sol trưởng (`F#`) hoặc Fa trưởng (`Bb`) |

---

## 6. Nâng cấp `SummaryModal` (Tổng kết sau bài)

- Giữ nguyên luật tối đa 2 lượt/bài từ v1.
- Khi kết thúc bài ở **Flow Mode**, hiển thị thêm:
  - **Độ chính xác cao độ (%)** và **Độ chính xác nhịp điệu (%)**.
  - **Xu hướng nhịp trung bình:** VD *"Trung bình hơi sớm 35ms"* hoặc *"Rất đều nhịp (+12ms)"*.

---

## 7. Lộ trình triển khai v2 (Chia 4 chặng)

1. **Chặng 1 – Tầng Web MIDI & Đa âm giả lập:**
   - Nâng cấp `InputProvider`, `MockKeyboardInput` (đa âm) và xây dựng `WebMidiInput.ts` + thanh MIDI Debug.
2. **Chặng 2 – Metronome, Trường độ mới & Luyện nhịp thuần (Level 7):**
   - Xây dựng `MetronomeEngine.ts` (Web Audio Clock + Count-in + BPM).
   - Nâng cấp Data Model & `StaffCanvas` hỗ trợ nhịp 4/4 – 3/4, nốt trắng, móc đơn (beam), dấu lặng.
   - Hoàn thiện **Level 7 (Rhythm-Only Mode)** với chấm điểm Sớm / Chuẩn / Trễ / Miss.
3. **Chặng 3 – Flow Mode hoàn chỉnh & Level 8:**
   - Bật chuyển đổi Wait Mode ↔ Flow Mode cho Level 1–6 và thêm **Level 8**.
   - Playhead chạy mượt, tùy chọn 30s quét bài, nâng cấp `SummaryModal` thêm chỉ số nhịp điệu.
4. **Chặng 4 – Hợp âm, Ghép 2 tay đồng thời & Level 9–11:**
   - Xây dựng bộ khớp hợp âm (`CHORD_WINDOW_MS` + `activeNotes`) cho cả Wait Mode và Flow Mode.
   - Render VexFlow đa âm (hợp âm + 2 tay khác trường độ đồng thời trên Grand Staff).
   - Thêm **Level 9, 10, 11** (hợp âm tay trái, 2 tay đồng thời, quãng 4–5 & hóa biểu Sol/Fa trưởng) + kiểm thử toàn bộ `npm run build`.

---

## 8. Quy tắc làm việc cho AI Agent

- Đọc kỹ mã nguồn **v1 hiện tại** trước khi thiết kế để đảm bảo nâng cấp mượt, không phá vỡ code cũ.
- **Không tự đoán khi mơ hồ:** Mọi chỗ chưa rõ hoặc có nhiều cách thiết kế (đặc biệt là cấu trúc data cho 2 tay khác trường độ trên VexFlow, hay bộ thế bấm hợp âm ở Level 9) đều phải nêu rõ lý do (justify) kèm đề xuất và hỏi lại người dùng trước khi lên plan/code.
- Tuân thủ nghiêm ngặt quy trình 3 giai đoạn: **Hỏi đáp → Viết `PLAN_v2.md` chờ duyệt → Code cuốn chiếu từng chặng**.