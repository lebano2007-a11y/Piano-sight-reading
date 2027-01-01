# PLAN.md — Piano Sight-Reading Trainer (v1)

Kế hoạch triển khai chi tiết, bám sát `README.md` và các quyết định đã chốt ở Giai đoạn 1.

## Tiến độ

| Chặng | Nội dung | Trạng thái |
| :---: | :--- | :--- |
| 1 | Core, Khuông nhạc & Mock Input | ✅ Hoàn thành |
| 2 | Audio Pitch & Onset Engine | ⏳ Chưa bắt đầu |
| 3 | Hoàn thiện UX sư phạm | ⏳ Chưa bắt đầu |
| 4 | Kiểm thử & Hoàn thiện build | ⏳ Chưa bắt đầu |

---

## 0. Tóm tắt các quyết định đã chốt (Giai đoạn 1)

### A. Sinh bài & Level
| # | Quyết định |
| :-: | :--- |
| 1 | **Level 1** miễn luật khung 5 phím & giới hạn quãng. Grand Staff luân phiên theo ô nhịp: ô tay phải chọn ngẫu nhiên trong `{C4, G4, C5}`, ô tay trái trong `{C3, F3, C4}`; không lặp 1 nốt quá 2 lần liên tiếp. Mọi nốt đều `isLandmark = true`. |
| 2 | **Level 4**: khóa Sol cố định `C4–G4`, khóa Fa cố định `C3–G3`. |
| 3 | **Level 5/6** – khung hợp lệ (chứa ≥ 1 mốc, khác khung bài liền trước). Sol: `C4–G4, D4–A4, E4–B4, F4–C5, G4–D5, A4–E5, B4–F5, C5–G5`. Fa: `C3–G3, D3–A3, E3–B3, F3–C4`. |
| 4 | Level 4/5 có công tắc khóa **Sol / Fa / Ngẫu nhiên** (mặc định Sol). |
| 5 | **Level 6**: tay phải ô 1 & 3, tay trái ô 2 & 4; mỗi tay 1 khung riêng; nốt đầu mỗi tay là mốc; random walk của mỗi tay nối tiếp qua các ô của tay đó. |
| 6 | Trọng số quãng được **chuẩn hóa lại** sau khi loại các delta không hợp lệ (mép khung, luật lặp, quãng chưa mở). |
| 7 | 100% nốt đen (`'q'`), giọng Đô trưởng, không dấu hóa, hiển thị 4/4. |

### B. Practice Engine
| # | Quyết định |
| :-: | :--- |
| 8 | Sai → nháy đỏ + rung ~400 ms rồi về `'current'`; đúng → `'correct'`. Số lần sai lưu trong state engine (không thêm field vào `PracticeStep`). |
| 9 | Chính xác = số nốt đúng ngay lần đầu / 16. Tốc độ = (t nốt 16 − t nốt 1) / 15, hiển thị "giây/nốt". Đồng hồ chạy từ nốt đúng đầu tiên. |
| 10 | Chấm đúng tuyệt đối theo mã MIDI. Phản hồi: lệch phím trắng / phím đen (nửa cung) / đúng tên nốt sai quãng tám. |
| 11 | Đúng nốt i → mở nốt i+4; nốt đã đúng giữ hiển thị xanh; khóa, nhịp, vạch nhịp luôn hiển thị. |
| 12 | "Bài mới" luôn bấm được; không có "Làm lại" giữa chừng; bỏ qua input khi modal mở. |
| 13 | Gợi ý Nốt mốc: Level 1 mặc định bật, các level khác tắt. Lưu `localStorage`: level, khóa, công tắc mốc, nguồn input, deviceId, noiseGate, onsetRatio, clarity. |

### C. Mock Keyboard
| # | Quyết định |
| :-: | :--- |
| 14 | `Z X C V B N M` = C3–B3, `A S D F G H J` = C4–B4, `Q W E R T Y U` = C5–B5; **Shift** = thăng nửa cung. Bỏ qua `event.repeat` và khi focus ô nhập liệu. Hiển thị sơ đồ phím khi ở chế độ Mock. |
| 15 | Không làm đàn ảo bấm chuột/cảm ứng ở v1. |

### D. VexFlow & UX
| # | Quyết định |
| :-: | :--- |
| 16 | Nốt ẩn: `setStyle({ fillStyle: 'transparent', strokeStyle: 'transparent' })` + `setLedgerLineStyle(...)`; vẫn nằm trong Formatter. Vẽ lại toàn bộ SVG mỗi lần state đổi. Rung bằng `addClass()` + CSS keyframes. |
| 17 | Grand Staff: tay nghỉ hiển thị **1 dấu lặng tròn (`wr`) mỗi ô**, màu xám, luôn hiện. |
| 18 | Nốt `'current'`: tô xanh dương + tam giác ▼ xanh phía trên khuông, thẳng cột với nốt. |
| 19 | Màu gợi ý mốc: tím nhạt `#a855f7`, chỉ áp dụng cho `'upcoming'`. |
| 20 | Level 2–5: 1 khuông; Level 1 & 6: Grand Staff. SVG responsive theo `viewBox`. Không hiện tên nốt trên khuông. |
| 21 | Chỉ theme sáng (nền "giấy nhạc"). |
| 22 | Gợi ý đặt tay: dòng chữ + hình 5 phím nhỏ đánh số ngón 1–5. |

### E. Audio
| # | Quyết định |
| :-: | :--- |
| 23 | **Thay đổi so với README:** `prevRms` = RMS **nhỏ nhất trong ~100 ms gần nhất** (envelope), thay vì RMS của frame liền trước. |
| 24 | `clarity` mặc định 0.90, có slider "nâng cao" trên Debug Bar. |
| 25 | `channelCount: 1` (mono), không chọn kênh. |
| 26 | Nút "Bật micro" (user gesture) → xin quyền → `enumerateDevices()`; lắng nghe `devicechange`. |

### F. Hạ tầng
| # | Quyết định |
| :-: | :--- |
| 27 | Vite (mới nhất) + React 19 + TypeScript strict + Tailwind v4 (`@tailwindcss/vite`) + `vexflow@4.2.x` (pin v4) + `pitchy`; npm. |
| 28 | Vitest cho `musicTheory`, `exerciseGenerator`, logic engine, logic onset. |
| 29 | Chặng 1 làm các level 1 khuông (2–5); Grand Staff (Level 1, 6) + UX sư phạm đầy đủ ở Chặng 3. |
| 30 | `WebMidiInput` là placeholder; UI hiện lựa chọn "MIDI (v2)" bị vô hiệu hóa. `InputProvider` giữ nguyên; API debug riêng nằm trong class `PitchAudioInput`. |

---

## Kiến trúc tổng quan

```mermaid
flowchart LR
  subgraph Input["input/ (nguồn tín hiệu)"]
    Mock[MockKeyboardInput]
    Audio[PitchAudioInput]
    Midi["WebMidiInput (v2)"]
  end
  IP{{InputProvider}}
  Mock --> IP
  Audio --> IP
  Midi -.-> IP
  IP -- "NoteEvent { midiNotes[] }" --> Engine[usePracticeEngine]
  Gen[exerciseGenerator] -- Exercise --> Engine
  Cur[curriculum] --> Gen
  Engine -- "steps + status" --> Staff[StaffCanvas]
  Engine -- stats --> Summary[SummaryModal]
```

Nguyên tắc mở rộng v2:
- Engine chỉ nhận `NoteEvent.midiNotes: number[]` và so khớp với `PracticeStep.trebleMidi ∪ bassMidi` dạng **tập hợp** → v2 đa âm chỉ cần đổi hàm so khớp, không đổi data model.
- Engine không biết nguồn input là gì; `App` chọn provider và truyền vào.
- Toàn bộ logic chấm điểm viết dưới dạng **reducer thuần** (`practiceReducer`) để unit test được, hook chỉ bọc reducer + subscribe input.

---

## Chặng 1 – Core, Khuông nhạc & Mock Input

### 1. Mục tiêu
Khởi tạo dự án và chạy được **toàn bộ luồng Wait Mode bằng bàn phím máy tính** cho các Level 1 khuông (2–5): sinh bài → hiển thị khuông với look-ahead → đánh đúng/sai → hết bài → bài mới.

### 2. File tạo/sửa
| File | Trách nhiệm |
| :--- | :--- |
| `package.json`, `vite.config.ts`, `tsconfig*.json`, `index.html` | Khởi tạo Vite + React + TS strict, plugin Tailwind v4, cấu hình Vitest. Scripts: `dev`, `build` (`tsc -b && vite build`), `test`, `preview`. |
| `src/main.tsx`, `src/index.css` | Entry, import Tailwind, keyframes `shake`, style SVG VexFlow. |
| `src/core/types.ts` | Đúng data model trong README (`ClefMode`, `StepStatus`, `PracticeStep`, `Exercise`, `NoteEvent`, `InputProvider`) + các type bổ trợ (`LevelConfig`, `HandFrame`, `ClefChoice`). |
| `src/core/musicTheory.ts` | `WHITE_KEYS_MIDI` (C3–B5), `LANDMARK_MIDI`, `midiToVexKey` (`60 → "c/4"`), `midiToNoteName` (`61 → "C#4"`), `isWhiteKey`, `whiteIndexOf`, `whiteKeyDistance`, tên nốt tiếng Việt nếu cần. |
| `src/core/curriculum.ts` | Cấu hình 6 level (tên tiếng Việt, clef mode, mốc neo, delta cho phép, danh sách khung hợp lệ, mặc định công tắc mốc). |
| `src/core/exerciseGenerator.ts` | `generateExercise(level, options)`: chọn khung (tránh trùng bài trước), nốt đầu là mốc, constrained random walk 16 bước với trọng số chuẩn hóa, luật không lặp > 2, gán status ban đầu, sinh `handPositionHint`. RNG inject được để test. (Nhánh Level 1/6 thêm ở Chặng 3.) |
| `src/core/exerciseGenerator.test.ts`, `src/core/musicTheory.test.ts` | Test: 16 bước, luôn trong khung, nốt đầu là mốc, không lặp 3 lần, delta ∈ tập cho phép, khung Level 5 đổi sau mỗi bài, mapping MIDI ↔ VexFlow. |
| `src/input/InputProvider.ts` | Re-export interface + lớp tiện ích `NoteEmitter` (quản lý danh sách listener, trả hàm unsubscribe). |
| `src/input/MockKeyboardInput.ts` | Mapping phím theo #14, Shift = thăng, bỏ `repeat`, bỏ khi focus input/textarea/select; phát `NoteEvent`. |
| `src/input/WebMidiInput.ts` | Placeholder implement `InputProvider`, `start()` reject với thông báo "Chưa hỗ trợ ở v1". |
| `src/engine/usePracticeEngine.ts` | `practiceReducer` thuần (các action: `LOAD_EXERCISE`, `NOTE_INPUT`, `CLEAR_WRONG`, `RESTART_ATTEMPT`) + hook `usePracticeEngine(provider)`: subscribe input, xử lý hết-wrong sau 400 ms, tính thống kê (lỗi/bước, timestamp). Phase: `playing` / `finished`. |
| `src/engine/practiceReducer.test.ts` | Test đúng/sai, look-ahead mở i+4, lỗi lần đầu tính vào accuracy, bỏ input khi `finished`. |
| `src/components/StaffCanvas.tsx` | Bọc VexFlow 4: 1 khuông, 4 ô nhịp cố định trên 1 hệ thống, tô màu theo status, ẩn `'hidden'` (kể cả dòng kẻ phụ), tam giác ▼ cho `'current'`, class `shake` cho `'wrong'`, tím cho mốc khi bật gợi ý. Responsive qua `viewBox`. |
| `src/components/KeyboardMapHint.tsx` | Sơ đồ phím máy tính ↔ nốt (chỉ hiện ở chế độ Mock). |
| `src/App.tsx` | Layout tạm: bộ chọn Level 2–5 đơn giản + công tắc Sol/Fa/Ngẫu nhiên + công tắc mốc, khuông, dòng phản hồi cơ bản ("Vừa bấm: X — cần Y"), nút "Bài mới", thông báo hoàn thành tạm thời. |

### 3. Rủi ro / lưu ý
- **VexFlow 4 + ESM/Vite:** import `vexflow` (bản bundle có font Bravura). Cần kiểm tra type definitions đi kèm; nếu gặp lỗi build sẽ dừng lại báo bạn.
- **Ẩn nốt nhưng giữ layout:** `setStyle` không ẩn dòng kẻ phụ → phải gọi thêm `setLedgerLineStyle`. Ẩn cả stem/flag (nốt đen không có flag, stem theo `strokeStyle`).
- **Tọa độ tam giác ▼:** lấy `note.getAbsoluteX()` sau khi `Formatter` format & draw.
- **Vẽ lại mỗi lần đổi state:** phải xóa SVG cũ (clear container) để tránh rò DOM.
- **React 19 StrictMode** gọi effect 2 lần ở dev → subscribe/unsubscribe input phải idempotent.

### 4. Tiêu chí hoàn thành & Cách test
`npm run build` và `npm test` chạy sạch. Sau đó bạn tự chạy `npm run dev` rồi mở `http://localhost:5173`:
1. Chọn **Level 2**: thấy khuông Sol, số chỉ nhịp 4/4, 4 ô nhịp. Chỉ 4 nốt đầu hiển thị; nốt 1 màu **xanh dương** có ▼ phía trên, nốt 2–4 màu đen; 12 nốt còn lại ẩn. Nốt 1 luôn là C4 hoặc G4.
2. Bấm đúng phím (vd nốt C4 → phím `A`): nốt chuyển **xanh lá**, ▼ nhảy sang nốt kế, nốt thứ 5 hiện ra. **Khuông không bị xô ngang**.
3. Bấm sai phím: nốt nháy **đỏ + rung**, dòng phản hồi hiện "Vừa bấm: … — cần …", sau ~0.4 s quay lại xanh dương.
4. Giữ phím: không bị tính nhiều lần. Shift + `A`: được coi là C#4 (sai).
5. Đánh hết 16 nốt: hiện thông báo hoàn thành tạm; bấm "Bài mới" ra bài khác.
6. **Level 3**: khóa Fa, nốt trong F3–C4 (C4 nằm dòng kẻ phụ trên). **Level 4**: đổi Sol/Fa thấy khung C4–G4 / C3–G3, có quãng 3. **Level 5**: bấm "Bài mới" nhiều lần thấy khung đổi liên tục.
7. Bật "Gợi ý Nốt mốc": nốt mốc chưa đánh tô tím.

---

## Chặng 2 – Audio Pitch & Onset Engine

### 1. Mục tiêu
Nhận diện đơn âm từ micro / line-in theo đặc tả mục 6 README (có điều chỉnh #23), kèm thanh Debug/Calibration real-time để test với đàn thật; chuyển nguồn Mock ↔ Micro ngay trên UI.

### 2. File tạo/sửa
| File | Trách nhiệm |
| :--- | :--- |
| `src/input/pitchUtils.ts` *(file phụ mới)* | Hàm thuần: `computeRms`, `frequencyToMidi`, lớp `StabilityBuffer` (3 frame), lớp `OnsetDetector` (envelope min-RMS 100 ms, onsetRatio, cooldown 120 ms, reset khi `rms < noiseGate*0.6` 3 frame). Tách ra để unit test được mà không cần Web Audio. |
| `src/input/pitchUtils.test.ts` | Test với chuỗi frame giả: nốt đổi → trigger; cùng nốt + không có attack → không trigger; cùng nốt + attack mạnh sau cooldown → trigger; im lặng → reset. |
| `src/input/PitchAudioInput.ts` | `getUserMedia` (`echoCancellation/noiseSuppression/autoGainControl: false`, `channelCount: 1`, `deviceId`), `AudioContext` + `AnalyserNode(fftSize 4096)`, vòng `requestAnimationFrame`, `pitchy.PitchDetector.forFloat32Array(4096)`, lọc gate/clarity/dải [55, 2100] Hz. API riêng: `setParams({ noiseGate, onsetRatio, clarityThreshold })`, `onDebugFrame(cb)`, `static listInputDevices()`. `stop()` giải phóng track + đóng context. |
| `src/components/AudioSetupBar.tsx` | Nút "Bật micro"/"Tắt micro", dropdown thiết bị (cập nhật theo `devicechange`), Debug Bar: Tần số (Hz), MIDI, Tên nốt, Clarity, thanh RMS có vạch noiseGate; slider `noiseGate`, `onsetRatio`, (nâng cao) `clarity`. |
| `src/components/InputSourceToggle.tsx` | Chuyển **Bàn phím máy tính (Mock)** ↔ **Micro / Line-in** ↔ "MIDI (v2)" (disabled). |
| `src/App.tsx` | Quản lý provider đang active (stop cái cũ trước khi start cái mới), gắn vào engine. |

### 3. Rủi ro / lưu ý
- **Autoplay policy:** `AudioContext` chỉ chạy sau thao tác người dùng → bắt buộc có nút "Bật micro".
- **Nhãn thiết bị trống** trước khi cấp quyền → enumerate lại sau `getUserMedia`.
- **Lỗi quãng tám / bồi âm** ở nốt trầm (C3) hoặc lúc nốt tắt dần: stability buffer + clarity giúp giảm; cần calibrate thực tế.
- **Tiếng ngân của nốt trước** khi đã đánh nốt sau: nếu cao độ cũ còn ổn định, không trigger lại (vì trùng `lastActiveMidi`) → chấp nhận được.
- **Nốt lặp liên tiếp:** phụ thuộc envelope (#23). Nếu test thực tế vẫn hụt, sẽ báo bạn trước khi đổi thuật toán.
- Vòng rAF bị trình duyệt giảm tốc khi tab ẩn → ổn vì lúc đó không luyện.
- `getUserMedia` cần **secure context** (`localhost` hoặc HTTPS). Dev trên localhost OK; test bằng tablet qua LAN sẽ cần HTTPS (xử lý ở Chặng 4).

### 4. Tiêu chí hoàn thành & Cách test
`npm run build` + `npm test` sạch. Trên trình duyệt:
1. Chuyển sang **Micro / Line-in** → bấm "Bật micro" → trình duyệt hỏi quyền → dropdown liệt kê đúng tên thiết bị (mic laptop, audio interface…).
2. Im lặng: thanh RMS nằm dưới vạch noiseGate, không có nốt nào được nhận.
3. Đánh C4 trên đàn: Debug Bar hiện ~261.6 Hz, MIDI 60, "C4", clarity ≥ 0.9; khuông nhận nốt như khi bấm phím Mock.
4. Đánh C3 (nốt trầm): hiện MIDI 48, **không** bị nhận thành C4.
5. Đánh **cùng 1 nốt 2 lần liên tiếp** (bài có nốt lặp): cả 2 lần đều được nhận. Giữ ngân 1 nốt: chỉ nhận 1 lần.
6. Kéo slider noiseGate/onsetRatio: thay đổi có hiệu lực ngay.
7. Rút/cắm thiết bị: danh sách tự cập nhật. Chuyển về Mock: đèn micro trên trình duyệt tắt.

---

## Chặng 3 – Hoàn thiện UX sư phạm

### 1. Mục tiêu
Đủ 6 Level (Grand Staff luân phiên cho Level 1 & 6), phản hồi sai "không cần nhìn phím", công tắc Nốt mốc, luật tối đa 2 lượt, `SummaryModal`, ghi nhớ cài đặt.

### 2. File tạo/sửa
| File | Trách nhiệm |
| :--- | :--- |
| `src/core/exerciseGenerator.ts` | Thêm nhánh Level 1 (nhảy giữa mốc theo #1) và Level 6 (2 khung, luân phiên ô nhịp theo #5). Bước của tay nghỉ có mảng rỗng. |
| `src/core/exerciseGenerator.test.ts` | Test Level 1 (chỉ mốc, đúng tay theo ô), Level 6 (ô 1,3 treble; ô 2,4 bass; mỗi tay trong khung của mình; nốt đầu mỗi tay là mốc). |
| `src/core/feedback.ts` *(file phụ mới)* | `buildWrongNoteMessage(played, expected)` → chuỗi tiếng Việt: lệch N phím trắng lên/xuống, nửa cung (phím đen), đúng tên sai quãng tám. Kèm test `feedback.test.ts`. |
| `src/core/settings.ts` *(file phụ mới)* | Đọc/ghi `localStorage` có kiểm tra kiểu + giá trị mặc định (level, clef choice, landmark toggle, input source, deviceId, noiseGate, onsetRatio, clarity). |
| `src/components/StaffCanvas.tsx` | Grand Staff (brace + connector), 2 voice căn chung bằng `Formatter.joinVoices` đa khuông; ô tay nghỉ vẽ dấu lặng tròn `wr` màu xám. |
| `src/components/LevelSelector.tsx` | Chọn Level 1–6 (tên tiếng Việt), công tắc Sol/Fa/Ngẫu nhiên (chỉ Level 4–5), công tắc "Gợi ý Nốt mốc", nút xem hướng dẫn đặt tay. |
| `src/components/HandPositionHint.tsx` *(file phụ mới)* | Dòng chữ gợi ý + hình 5 phím đánh số ngón 1–5 (2 hình cho Grand Staff). |
| `src/components/SummaryModal.tsx` | Chính xác %, tốc độ trung bình (giây/nốt), số lỗi, lượt hiện tại; nút "Đánh lại (Lượt 2/2)" (chỉ sau lượt 1) + "Bài mới". |
| `src/components/FeedbackBanner.tsx` *(file phụ mới)* | Hiển thị phản hồi sai/đúng ngắn gọn, không che khuông. |
| `src/engine/usePracticeEngine.ts` | Luật 2 lượt (`attemptCount`), reset status khi đánh lại, chặn input khi modal mở, xuất thống kê cho modal. |
| `src/App.tsx` | Bố cục hoàn chỉnh: header (LevelSelector + InputSourceToggle), khuông, feedback, AudioSetupBar (khi dùng micro), KeyboardMapHint (khi Mock), modal. |

### 3. Rủi ro / lưu ý
- **Căn thẳng nhịp Grand Staff:** voice treble & bass phải cùng tổng trường độ mỗi ô (4 phách) và được format chung; dấu lặng tròn phải căn giữa ô (`align_center`/ `setCenterAlignment` nếu có ở v4; nếu không, chấp nhận vị trí mặc định và báo bạn).
- **C4 ở cả 2 khuông** (Level 1, 6): nốt thuộc khuông nào là do generator quyết định (theo tay), không suy ra từ cao độ.
- **Đổi level / bài mới giữa chừng** phải hủy timer "hết wrong" đang chờ để không đổi nhầm status của bài mới.
- Giá trị `localStorage` cũ/hỏng phải fallback về mặc định.

### 4. Tiêu chí hoàn thành & Cách test
`npm run build` + `npm test` sạch. Trên trình duyệt:
1. **Level 1**: Grand Staff, gợi ý mốc bật sẵn; ô 1, 3 nốt ở khóa Sol (C4/G4/C5) + ô khóa Fa là dấu lặng tròn xám; ô 2, 4 ngược lại (C3/F3/C4). Các nốt thẳng cột nhịp giữa 2 khuông.
2. **Level 6**: tương tự nhưng là random walk trong khung 5 ngón mỗi tay; hướng dẫn đặt tay hiện cho cả 2 tay.
3. Đánh sai E4 khi cần F4 → "Vừa bấm: E4 — cần F4 (lên 1 phím trắng)". Sai F#4 khi cần G4 → "(lên nửa cung)". Đánh C5 khi cần C4 → "đúng tên nốt, sai quãng tám".
4. Hết lượt 1 → modal hiện % chính xác, giây/nốt, nút "Đánh lại (Lượt 2/2)" & "Bài mới". Bấm Đánh lại → cùng bài, reset màu. Hết lượt 2 → chỉ còn "Bài mới". Khi modal mở, đánh đàn/bấm phím không có tác dụng.
5. Tắt/mở công tắc mốc; đổi level; F5 tải lại trang → các cài đặt được giữ nguyên.

---

## Chặng 4 – Kiểm thử & Hoàn thiện build

### 1. Mục tiêu
Ổn định cho dùng thật: responsive laptop & tablet (đặt trên giá nhạc, ngang/dọc), xử lý quyền micro & cảnh báo HTTPS, build sạch.

### 2. File tạo/sửa
| File | Trách nhiệm |
| :--- | :--- |
| `src/components/*.tsx`, `src/App.tsx` | Tinh chỉnh responsive (breakpoint tablet), vùng chạm ≥ 44 px, khuông chiếm tối đa bề ngang, thu gọn Debug Bar thành panel đóng/mở. |
| `src/components/MicPermissionNotice.tsx` *(file phụ mới)* | Thông báo tiếng Việt cho: không phải secure context (HTTP qua IP LAN), `NotAllowedError` (bị từ chối quyền + hướng dẫn mở lại), `NotFoundError` (không có mic), `NotReadableError` (thiết bị đang bị app khác chiếm), trình duyệt không hỗ trợ. |
| `src/input/PitchAudioInput.ts` | Chuẩn hóa lỗi thành mã lỗi riêng để UI hiển thị; xử lý track bị ngắt (`ended`) khi rút thiết bị. |
| `vite.config.ts` | (Tùy chọn) script `dev:https` dùng `@vitejs/plugin-basic-ssl` để test trên tablet qua LAN — **sẽ hỏi bạn trước khi thêm dependency này**. |
| `README.md` | Bổ sung mục "Cách chạy / build / test" ngắn (không đổi đặc tả). |
| `PLAN.md` | Cập nhật tiến độ cuối. |

### 3. Rủi ro / lưu ý
- Safari iPad: `AudioContext` có thể bị `suspended` sau khi khóa màn hình → cần `resume()` khi quay lại tab.
- Chứng chỉ tự ký trên tablet cần người dùng chấp nhận thủ công.
- Kích thước SVG khi xoay màn hình → lắng nghe `ResizeObserver`.

### 4. Tiêu chí hoàn thành & Cách test
1. `npm run build` không lỗi/cảnh báo TypeScript; `npm test` xanh; `npm run preview` chạy được bản build.
2. DevTools → chế độ thiết bị iPad (ngang & dọc) và laptop 1366×768: khuông đọc rõ, không cuộn ngang, nút bấm dễ chạm.
3. Từ chối quyền micro → hiện hướng dẫn tiếng Việt; mở bằng `http://<IP-LAN>:5173` → hiện cảnh báo cần HTTPS.
4. Rút audio interface khi đang nghe → app báo mất thiết bị, không treo.
5. Luyện trọn 1 bài mỗi Level 1–6 bằng micro với đàn thật không gặp lỗi.

---

## Ghi chú quy trình
- Sau mỗi chặng: chạy `npm run build` + `npm test`, cập nhật bảng **Tiến độ**, hướng dẫn test và **dừng chờ xác nhận**.
- Các file đánh dấu *(file phụ mới)* là bổ sung ngoài cây thư mục README để tách logic thuần / dễ test; không thay đổi kiến trúc.
- Mọi thay đổi khác so với README/PLAN (lỗi thư viện, đổi thiết kế) sẽ được **dừng lại giải thích và hỏi trước**.
- Lưu ý chạy dev: server do agent khởi động trong sandbox không truy cập được từ trình duyệt của bạn → bạn tự chạy `npm run dev` để test.
