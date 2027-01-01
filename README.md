# Piano Sight-Reading Trainer (Web App)

Ứng dụng web luyện đọc thị tấu (sight-reading) piano theo thời gian thực, lấy cảm hứng từ *Complete Music Reading Trainer* kết hợp phương pháp sư phạm **Nốt mốc + Quãng (Landmark Notes + Intervallic Reading)** và giáo trình 5 ngón kiểu **Hannah Smith**.

- **Phiên bản hiện tại (v1):** Nhận diện **đơn âm (1 nốt/lần)** qua Micro / Line-in (audio interface) để test thực tế nhanh và ổn định.
- **Định hướng mở rộng (v2):** Kiến trúc tách biệt sẵn tầng Input và Data Model để về sau gắn thêm **Web MIDI API** và/hoặc nhận diện **đa âm (2 tay đồng thời + hợp âm)** mà không cần đập đi xây lại lõi ứng dụng.
- **Ngôn ngữ:** Code/comment/tên biến bằng **tiếng Anh**; toàn bộ giao diện (UI) và hướng dẫn người dùng bằng **tiếng Việt**.

---

## 1. Cơ sở sư phạm tích hợp vào ứng dụng

1. **5 Nốt mốc (Landmark Notes):** `C3 (48)`, `F3 (53)`, `C4 (60)`, `G4 (67)`, `C5 (72)`.
2. **Đọc theo Quãng & Khung 5 ngón (Hannah Smith):** Không sinh nốt ngẫu nhiên bừa bãi. Mỗi bài tập ngắn (16 nốt = 4 ô nhịp 4/4), khóa trong một khung 5 phím trắng liền kề, giới hạn bước nhảy theo cấp độ (quãng 2 → quãng 3) và đổi khung 5 ngón sau mỗi bài.
3. **Wait Mode + Look-ahead:** Con trỏ đứng chờ ở nốt hiện tại; người chơi đánh đúng mới chuyển xanh và mở tiếp các nốt phía sau. Luôn hiển thị trước `LOOK_AHEAD = 3` nốt để luyện thói quen mắt đọc trước tay.
4. **Hạn chế nhìn phím đàn:** Khi đánh sai, hiển thị chỉ dẫn khoảng cách tương đối so với nốt cần đánh (VD: *"Vừa bấm: E4 — cần F4 (lên 1 phím trắng)"*) để tự chỉnh ngón bằng cảm giác phím.
5. **Luật tối đa 2 lượt/bài:** Hết lượt 1 cho chọn "Đánh lại (Lượt 2/2)" hoặc "Bài mới". Hết lượt 2 chỉ cho bấm "Bài mới" để tránh học thuộc lòng.

---

## 2. Tech Stack

- **Framework:** Vite + React + TypeScript + Tailwind CSS
- **Render khuông nhạc:** `vexflow` (v4.x)
- **Pitch Detection (v1):** Native `Web Audio API` + `pitchy` (McLeod Pitch Method)

---

## 3. Cấu trúc thư mục mục tiêu

```text
src/
├── core/
│   ├── types.ts              # Data model chuẩn dùng chung cho cả v1 & v2
│   ├── musicTheory.ts        # Chuyển đổi MIDI <-> VexFlow key, định nghĩa Nốt mốc & phím trắng
│   ├── curriculum.ts         # Cấu hình 6 Level cho v1 (Tuần 1–2)
│   └── exerciseGenerator.ts  # Thuật toán sinh bài (Nốt mốc + 5 ngón Hannah Smith)
├── input/
│   ├── InputProvider.ts      # Interface chung tách biệt nguồn tín hiệu khỏi game engine
│   ├── PitchAudioInput.ts    # v1: Web Audio API + Pitchy + Stability Buffer + Onset Detector
│   ├── MockKeyboardInput.ts  # Giả lập phím đàn bằng bàn phím máy tính để dev/test nhanh
│   └── WebMidiInput.ts       # (Placeholder/Interface sẵn cho v2)
├── engine/
│   └── usePracticeEngine.ts  # State machine: Wait Mode, look-ahead, chấm điểm, giới hạn 2 lượt
├── components/
│   ├── StaffCanvas.tsx       # Component bọc VexFlow: vẽ khuông, tô màu trạng thái, ẩn nốt chưa mở
│   ├── AudioSetupBar.tsx     # Chọn thiết bị mic/line-in, thanh Noise Gate, Debug Calibration Bar
│   ├── LevelSelector.tsx     # Chọn Level 1–6, bật/tắt gợi ý Nốt mốc, xem hướng dẫn vị trí đặt tay
│   └── SummaryModal.tsx      # Tổng kết sau bài (chính xác %, tốc độ trung bình, nút Lượt 2/Bài mới)
└── App.tsx
```

---

## 4. Data Model (`src/core/types.ts`)

Mọi logic nội bộ xử lý bằng **mã số MIDI** (`60` = C4), chỉ convert sang format VexFlow (`"c/4"`) ở tầng render.

```ts
export type ClefMode = 'treble' | 'bass' | 'grand_alternating';
export type StepStatus = 'hidden' | 'upcoming' | 'current' | 'correct' | 'wrong';

export interface PracticeStep {
  id: string;
  trebleMidi: number[];    // v1: tối đa 1 phần tử; v2: mảng hợp âm tay phải
  bassMidi: number[];      // v1: tối đa 1 phần tử; v2: mảng hợp âm tay trái
  duration: 'q' | 'h';     // v1 ưu tiên nốt đen ('q')
  isLandmark: boolean;     // true nếu thuộc {48, 53, 60, 67, 72}
  status: StepStatus;
}

export interface Exercise {
  id: string;
  levelId: string;
  clefMode: ClefMode;
  handPositionHint: string; // VD: "Tay phải: Đặt 5 ngón từ C4 đến G4"
  steps: PracticeStep[];
  attemptCount: number;     // 1 hoặc 2 (tối đa 2 lượt)
}

export interface NoteEvent {
  midiNotes: number[];      // v1 luôn có 1 phần tử
  timestamp: number;
  isNewAttack: boolean;
}

export interface InputProvider {
  start(deviceId?: string): Promise<void>;
  stop(): void;
  onNoteAttack(callback: (event: NoteEvent) => void): () => void;
}
```

---

## 5. Thuật toán sinh bài & 6 Level cho v1

- Chỉ sử dụng các phím trắng từ `C3 (48)` đến `B5 (83)` lưu trong mảng chỉ số `WHITE_KEYS_MIDI`.
- Bước nhảy tính trên chỉ số mảng: `delta = 0` (lặp nốt), `±1` (quãng 2), `±2` (quãng 3).
- **Quy trình `generateExercise(levelConfig)`:**
  1. Chọn khung 5 phím trắng liên tiếp `[startIdx .. startIdx + 4]` nằm trong vùng của level, đảm bảo **chứa ít nhất 1 Nốt mốc** của level đó.
  2. Nốt mở đầu (`steps[0]`) luôn là một **Nốt mốc** trong khung vừa chọn.
  3. Sinh đủ 16 bước (4 ô nhịp 4/4) bằng constrained random walk trong khung 5 phím:
     - Không lặp cùng 1 nốt quá 2 lần liên tiếp (`step[i-1] === step[i-2]` thì loại `delta = 0`).
     - Trọng số gợi ý: Quãng 2 (`65%`), Quãng 3 (`25%`), Lặp nốt (`10%`) tùy quãng được mở của level.
  4. Với `grand_alternating` (Level 6): luân phiên từng ô nhịp (4 nốt tay phải → 4 nốt tay trái); khi một tay đánh thì tay kia hiển thị dấu lặng tương ứng để VexFlow căn thẳng nhịp trên Grand Staff.
  5. Gán trạng thái ban đầu: `0` là `'current'`, `1..3` là `'upcoming'`, `4..15` là `'hidden'`.

### Bảng 6 Level v1

| Level | Tên hiển thị | Khóa nhạc | Nốt mốc neo | Quãng cho phép | Quy tắc khung 5 ngón |
| :---: | :--- | :--- | :--- | :--- | :--- |
| 1 | Định vị 5 Nốt mốc | Grand Staff (luân phiên) | C3, F3, C4, G4, C5 | Nhảy giữa 5 nốt mốc | Toàn bộ 5 nốt mốc (mặc định bật màu mốc) |
| 2 | Bước liền kề tay phải | Khóa Sol (`treble`) | C4, G4 | Lặp, Quãng 2 | Cố định `C4–G4` |
| 3 | Bước liền kề tay trái | Khóa Fa (`bass`) | F3, C4 | Lặp, Quãng 2 | Cố định `F3–C4` |
| 4 | Nhảy cách (Quãng 3) | Chọn Sol hoặc Fa | C4, G4 / F3, C3 | Lặp, Quãng 2, Quãng 3 | Cố định quanh mốc |
| 5 | Dịch chuyển 5 ngón (Hannah Smith) | Chọn Sol hoặc Fa | Đủ 5 mốc | Lặp, Quãng 2, Quãng 3 | Tự động đổi khung 5 ngón mới mỗi bài |
| 6 | Đối đáp 2 tay | Grand Staff (luân phiên) | Đủ 5 mốc | Lặp, Quãng 2, Quãng 3 | Đổi tay theo từng ô nhịp |

---

## 6. Đặc tả Audio Pitch & Onset Detection (`PitchAudioInput.ts`)

- **Cấu hình `getUserMedia` bắt buộc:** Tắt toàn bộ bộ xử lý giọng nói để không méo sóng piano:
  `echoCancellation: false`, `noiseSuppression: false`, `autoGainControl: false`.
- **Chọn nguồn vào:** Hỗ trợ liệt kê thiết bị qua `navigator.mediaDevices.enumerateDevices()` để chọn mic hoặc đường line-in từ audio interface.
- **Analyser:** `fftSize = 4096` để bắt chuẩn các nốt trầm ở khóa Fa (như C3 = 130.8 Hz), tránh lỗi nhảy quãng 8.
- **Pipeline trong vòng lặp `requestAnimationFrame`:**
  1. Tính `rms` và chạy `PitchDetector.forFloat32Array(4096)` từ `pitchy` lấy `[frequency, clarity]`.
  2. Bỏ qua nếu `rms < noiseGate` (mặc định `0.015`, chỉnh được trên UI), `clarity < 0.90`, hoặc `frequency` ngoài `[55, 2100] Hz`.
  3. Chuyển sang MIDI: `Math.round(69 + 12 * Math.log2(frequency / 440))`.
  4. **Stability Buffer:** Chỉ công nhận `stableMidi` khi cùng 1 mã MIDI lặp lại liên tiếp **3 frame**.
  5. **Onset Detection (xử lý 2 nốt giống nhau liên tiếp):**
     - Nếu `stableMidi !== lastActiveMidi` → trigger `onNoteAttack([stableMidi])`.
     - Nếu `stableMidi === lastActiveMidi` → chỉ trigger lại khi `rms > prevRms * onsetRatio` (mặc định `1.45`) **VÀ** đã qua `cooldown = 120ms`.
     - Reset `lastActiveMidi = null` khi `rms < noiseGate * 0.6` liên tục 3 frame.
- **Audio Debug / Calibration Bar:** Hiển thị real-time `Frequency (Hz)`, `MIDI`, `Tên nốt`, `Clarity`, thanh `RMS` kèm slider chỉnh nhanh `noiseGate` và `onsetRatio` để calibrate trực tiếp với tiếng đàn thật.

---

## 7. Đặc tả hiển thị VexFlow & UX

- Render cố định đủ 4 ô nhịp trên 1 hệ thống khuông để layout **không bị giật ngang** khi mở nốt mới.
- Nốt ở trạng thái `'hidden'` vẫn giữ vị trí trong formatter nhưng vẽ ẩn (`transparent` / `opacity: 0`).
- **Màu sắc trạng thái:**
  - `'correct'`: Xanh lá (`#16a34a`)
  - `'current'`: Xanh dương (`#2563eb`) + vạch đánh dấu phía trên
  - `'wrong'`: Đỏ (`#dc2626`) + hiệu ứng rung nhẹ
  - `'upcoming'`: Đen (riêng nốt có `isLandmark === true` tô tím/cam nhạt khi người dùng bật công tắc **"Gợi ý Nốt mốc"**)
- Cung cấp nút chuyển nguồn input nhanh trên giao diện: **Bàn phím máy tính (Mock)** ↔ **Micro / Line-in (Real-time)**.

---

## 8. Lộ trình triển khai theo từng chặng

1. **Chặng 1 – Core, Khuông nhạc & Mock Input:** Khởi tạo Vite + React + TS + Tailwind; code `types.ts`, `musicTheory.ts`, `curriculum.ts`, `exerciseGenerator.ts`, `StaffCanvas.tsx`, `usePracticeEngine.ts` và `MockKeyboardInput.ts` để test toàn bộ luồng Wait Mode bằng bàn phím.
2. **Chặng 2 – Audio Pitch & Onset Engine:** Code `PitchAudioInput.ts` + `AudioSetupBar.tsx` (chọn thiết bị, thanh calibration/debug real-time) để test thực tế với tiếng đàn thật.
3. **Chặng 3 – Hoàn thiện UX sư phạm:** Tích hợp hoàn chỉnh 6 Level (bao gồm Grand Staff luân phiên Level 6), phản hồi sai không cần nhìn phím, công tắc Nốt mốc, khóa tối đa 2 lượt & `SummaryModal`.
4. **Chặng 4 – Kiểm thử & Hoàn thiện build:** Kiểm tra responsive (laptop & tablet đặt trên giá nhạc), xử lý quyền micro/HTTPS warning, đảm bảo `npm run build` sạch lỗi TypeScript.

---

## 9. Quy tắc làm việc cho AI Agent

- **Không tự đoán khi mơ hồ:** Nếu bất kỳ yêu cầu nào chưa rõ ràng, còn thiếu trường hợp biên (edge case), hoặc có nhiều phương án thiết kế cần cân nhắc, **phải dừng lại, nêu rõ lý do cần làm rõ (justify) và hỏi lại người dùng trước khi code**.
- **Làm theo từng chặng:** Hoàn thành và xác nhận xong từng chặng rồi mới chuyển sang chặng kế tiếp.

---

## 10. Cách chạy, build & test

```bash
# Cài đặt dependencies
npm install

# Chạy dev trên máy tính (http://localhost:5173)
npm run dev

# Chạy dev có HTTPS qua mạng LAN để test micro trên iPad / tablet
npm run dev:https

# Chạy unit test (Vitest)
npm test

# Kiểm tra TypeScript và build bản production
npm run build

# Xem thử bản build production
npm run preview
```

---

## 11. Nâng cấp v2 đã tích hợp

Xem đặc tả đầy đủ tại `README_v2.md` và kế hoạch tại `PLAN_v2.md`:
- **Nguồn vào đa âm:** Hỗ trợ đầy đủ **Web MIDI API** (Note On/Off, hot-plug, MIDI Debug Bar) và **Bàn phím giả lập đa âm** (bấm nhiều phím cùng lúc, hỗ trợ dải `C2–B5`), giữ nguyên **Micro / Line-in (v1)** cho các bài đơn âm.
- **Metronome & Flow Mode:** Bộ đếm nhịp chuẩn Web Audio Clock (`40–120 BPM`), đếm vào 1 ô, công tắc *30 giây quét bài*, playhead 60fps, chấm *Chuẩn / Sớm / Trễ / Miss* và tổng kết cao độ + nhịp điệu.
- **Giáo trình mở rộng Level 1–11:** Thêm **Level 7** (Luyện nhịp thuần Paul Harris — khuông 1 dòng, 4/4 & 3/4, móc đơn nối đuôi), **Level 8** (Giai điệu giữ nhịp), **Level 9** (Hợp âm khối tay trái `C`, `F/C`, `G7`), **Level 10** (Ghép 2 tay đồng thời trên Grand Staff), và **Level 11** (Quãng 4–5 & hóa biểu Sol/Fa trưởng).

