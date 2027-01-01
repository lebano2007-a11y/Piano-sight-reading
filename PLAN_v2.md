# PLAN_v2.md — Piano Sight-Reading Trainer (v2: Rhythm, Flow Mode & Polyphonic Web MIDI)

Kế hoạch triển khai chi tiết cho bản nâng cấp **v2**, bám sát `README_v2.md`, tương thích ngược hoàn toàn với mã nguồn **v1** hiện có và toàn bộ 15 quyết định đã chốt ở Giai đoạn 1.

## Tiến độ

| Chặng | Nội dung | Trạng thái |
| :---: | :--- | :--- |
| 1 | Tầng Web MIDI & Đa âm giả lập | ✅ Hoàn thành |
| 2 | Metronome, Trường độ mới & Luyện nhịp thuần (Level 7) | ✅ Hoàn thành |
| 3 | Flow Mode hoàn chỉnh & Level 8 | ✅ Hoàn thành |
| 4 | Hợp âm, Ghép 2 tay đồng thời & Level 9–11 | ✅ Hoàn thành |

---

## 0. Tóm tắt 15 quyết định đã chốt (Giai đoạn 1)

| # | Nhóm | Quyết định |
| :-: | :--- | :--- |
| 1 | Giáo trình | Bám đúng `README_v2.md` (Level 1–11). Dời Level 7 Hóa biểu giọng hiện có lên **Level 11** (mở rộng quãng 4–5); tái sử dụng toàn bộ code hóa biểu đã viết. |
| 2 | Level 9 | Bộ 3 hợp âm tay trái: **`C (C3-E3-G3)`**, **`F/C (C3-F3-A3)`**, **`G7 rút gọn (B2-F3-G3)`**. Trường độ `w` và `h` trong nhịp `4/4`. Có công tắc bật/tắt nhãn tên hợp âm phía trên ô nhịp. |
| 3 | Level 10 & 11 | **Level 10:** `4/4`, tay trái hợp âm khối (`w`/`h`), tay phải khung `C4–G4` (`q`/`h`) luôn bắt đầu phách mạnh trên nốt thuộc hợp âm tay trái. **Level 11:** giữ khung 5 ngón (quãng 4 = `±3`, quãng 5 = `±4`), chọn Sol/Fa/Ngẫu nhiên và giọng G (`1#`) / F (`1b`) / Ngẫu nhiên. |
| 4 | Sinh nhịp | Móc đơn luôn đi theo cặp `8+8` trọn 1 phách (beam tự động), không sinh móc đơn lẻ/lặng móc đơn. Nhịp `3/4` dùng `h`, `q`, `8+8`, `qr` (chưa dùng nốt trắng chấm dôi). Level 7 & 8 có công tắc `4/4 / 3/4 / Ngẫu nhiên`, 4 ô nhịp/bài. Level 8 dùng `q`, `h`, `qr`. |
| 5 | Data Model | Tách 2 lớp trong `Exercise`: **lớp chấm điểm (`steps`)** theo `beatOffset` tăng dần (kèm `durationBeats`, `isRest`, `timingGrade`, `timingDeltaMs`) và **lớp ký âm (`measures`)** chứa `trebleEvents` & `bassEvents` độc lập từng tay trỏ về `stepId`. |
| 6 | Level 7 UX | Vẽ **khuông 1 dòng ngang** chuẩn Paul Harris; chấp nhận **bất kỳ phím đàn nào** (Audio / MIDI / bất kỳ phím Mock + `Space`). |
| 7 | Look-ahead | **Wait Mode:** giữ nguyên `LOOK_AHEAD = 3` (mở trọn cặp móc đơn nếu rơi vào ranh giới). **Flow Mode & Rhythm-Only:** hiển thị đủ cả 4 ô nhịp từ đầu để quét bài 30s và đọc trước theo playhead. |
| 8 | Range & Mock | Hạ `MIN_EXERCISE_MIDI` xuống `C2 (36)`. `MockKeyboardInput` giữ nguyên `Z..M` (C3–B3), `A..J` (C4–B4), `Q..U` (C5–B5), mở thêm hàng số `1–7` = `C2–B2` (`7 = B2`) kèm phím tắt phụ `` ` `` (Backquote) = `B2`. |
| 9 | MIDI & kẹt phím | `WebMidiInput` chỉ theo dõi phím vật lý (`Note On`/`Note Off`), **bỏ qua `CC 64` (Sustain Pedal)**. `MockKeyboardInput` dùng `Map<code, midi>` để nhả `Shift` trước không kẹt nốt, và xóa `activeNotes` khi `window.blur`. |
| 10 | Wait Mode đa âm | Tính `sustainedExpectedMidis` (các nốt đang ngân hợp lệ từ bước trước như hợp âm trắng tay trái). Bước 1 nốt chỉ cần `Note On` mới khớp đích (cho phép legato). Bước hợp âm/2 tay (`≥2` nốt) dùng `CHORD_WINDOW_MS` (mặc định `120ms`, chỉnh `80–200ms`), đạt ngay khi đủ nốt và không dư nốt ngoài `target ∪ sustained`; hết cửa sổ mới báo *"Thiếu …"* / *"Dư …"*. |
| 11 | Flow Mode hợp âm | Mọi nốt hợp âm phải có `Note On` trong `±160ms`; thiếu hoặc dư nốt sai → `Miss`; `delta` hợp âm tính theo **trung bình cộng** các nốt. |
| 12 | Playhead & nhãn | VexFlow SVG chỉ vẽ lại khi trạng thái nốt đổi và xuất bảng tọa độ X theo `beatOffset`. Playhead là đường dọc overlay chạy mượt 60fps bằng `rAF` + CSS `transform` theo `audioContext.currentTime`. Nhãn *"Sớm"*/*"Trễ"* màu cam hiện trên nốt; Count-in hiện số lớn giữa khuông. |
| 13 | Luồng Flow Mode | Mở bài ở trạng thái **Sẵn sàng** (nút *"Bắt đầu"*; nếu bật *"30 giây quét bài"* thì đếm ngược `30s → 0s` kèm nút *"Bỏ qua / Đánh ngay"*). Nút *"Dừng"* hủy lượt dở không mất lượt. Lưu `practiceMode`, `bpm`, `scanEnabled`, `chordWindowMs`, `timeSignatureChoice`, `midiDeviceId` vào `localStorage`. |
| 14 | Lặng & trễ Audio | Dấu lặng chỉ tính `Miss` nếu cú nhấn không khớp cửa sổ `±160ms` của nốt kề cận nào. Bù trễ mặc định `-50ms` riêng cho nguồn **Audio (Mic/Line-in)** (`0ms` cho MIDI/Mock), kèm slider chỉnh trong Audio Debug Nâng cao. |
| 15 | SummaryModal | **Cao độ (%):** `(Chuẩn + Sớm + Trễ) / tổng bước có nốt` (ẩn ở Level 7). **Nhịp điệu (%):** `(Chuẩn×1 + (Sớm+Trễ)×0.5) / tổng vị trí (nốt + lặng)`. **Xu hướng nhịp:** `|TB| ≤ 20ms` → *"Rất đều nhịp"*, `< -20ms` → *"Trung bình hơi sớm Xms"*, `> 20ms` → *"Trung bình hơi trễ Xms"*. |

---

## Kiến trúc tổng quan v2

```mermaid
flowchart LR
  subgraph Input["src/input/ (Đa nguồn + Đa âm)"]
    Mock["MockKeyboardInput\n(polyphonic + keyup)"]
    Audio["PitchAudioInput\n(v1 monophonic)"]
    Midi["WebMidiInput\n(polyphonic + Note Off)"]
  end

  IP{{"InputProvider\n(+onNoteRelease, getActiveNotes,\nsupportsPolyphony)"}}
  Mock --> IP
  Audio --> IP
  Midi --> IP

  Clock["src/audio/MetronomeEngine.ts\n(Web Audio Lookahead Clock\n+ Count-in + BPM)"]

  subgraph Core["src/core/"]
    Cur["curriculum.ts (Level 1–11)"]
    Gen["exerciseGenerator.ts\n(steps + measures)"]
    Rhy["rhythmPatterns.ts"]
    Chd["chords.ts"]
    Cur --> Gen
    Rhy --> Gen
    Chd --> Gen
  end

  subgraph Engine["src/engine/"]
    Wait["usePracticeEngine\n(Wait Mode + Chord Matcher)"]
    Flow["useFlowEngine\n(Flow / Rhythm-Only + Timing Window)"]
  end

  IP --> Wait
  IP --> Flow
  Clock --> Flow
  Gen --> Wait
  Gen --> Flow

  subgraph UI["src/components/"]
    Staff["StaffCanvas (VexFlow 4\n1-line / Single / Grand + Beams)"]
    Overlay["PlayheadOverlay\n(60fps rAF + Count-in)"]
    Modal["SummaryModal\n(v1 + Pitch/Rhythm Stats)"]
  end

  Wait --> Staff
  Flow --> Staff
  Clock --> Overlay
  Staff -. "beat X-map" .-> Overlay
  Wait --> Modal
  Flow --> Modal
```

### Khung Data Model mở rộng (`src/core/types.ts`)

```ts
export type ClefMode = 'treble' | 'bass' | 'grand_alternating' | 'grand_simultaneous' | 'rhythm_single';
export type TimeSignature = '4/4' | '3/4';
export type PracticeMode = 'wait' | 'flow' | 'rhythm_only';
export type NoteDuration = 'w' | 'h' | 'q' | '8' | 'wr' | 'hr' | 'qr';
export type TimingGrade = 'perfect' | 'early' | 'late' | 'miss';

export interface NotationEvent {
  id: string;
  measureIndex: number;
  beatOffset: number;       // Offset in beats from start of exercise (0, 0.5, 1, 2...)
  duration: NoteDuration;
  durationBeats: number;    // 4, 2, 1, 0.5
  midiNotes: number[];      // Empty for rests; >= 2 for chords
  isRest: boolean;
  isLandmark: boolean;
  stepId?: string;          // Links to PracticeStep for status/color lookup
  chordSymbol?: string;     // Optional chord hint above measure (e.g. "C", "F/C", "G7")
}

export interface ExerciseMeasure {
  measureIndex: number;
  trebleEvents: NotationEvent[];
  bassEvents: NotationEvent[];
  chordSymbol?: string;
}

export interface PracticeStep {
  id: string;
  beatOffset: number;       // Chronological beat position from start of exercise
  durationBeats: number;    // Span until next event or duration of this step
  trebleMidi: number[];     // Newly attacked right-hand notes at beatOffset
  bassMidi: number[];       // Newly attacked left-hand notes at beatOffset
  trebleDurationBeats?: number; // Exact sounding length of treble attack (for sustained tracking)
  bassDurationBeats?: number;   // Exact sounding length of bass attack (for sustained tracking)
  duration: NoteDuration;   // Primary duration (kept for v1 compatibility)
  isRest: boolean;          // True if all voices are resting during this slot
  isLandmark: boolean;
  status: StepStatus;
  timingGrade?: TimingGrade;
  timingDeltaMs?: number;
}
```

---

## Chặng 1 – Tầng Web MIDI & Đa âm giả lập

### 1. Mục tiêu của chặng
Mở khóa nguồn **Web MIDI API** (cắm đàn piano điện thật) và nâng cấp **Bàn phím giả lập (`MockKeyboardInput`)** hỗ trợ nhấn/nhả nhiều phím đồng thời (`activeNotes`, `onNoteRelease`, `supportsPolyphony`), đồng thời mở rộng dải MIDI xuống `C2 (36)` và bổ sung phím `B2`.

### 2. Danh sách file sẽ sửa / tạo mới
| File | Trạng thái | Thay đổi cốt lõi |
| :--- | :---: | :--- |
| `src/core/types.ts` | Sửa | Mở rộng `InputProvider`: thêm `readonly supportsPolyphony: boolean`, `onNoteRelease?(cb: (event: NoteEvent) => void): () => void`, `getActiveNotes?(): ReadonlySet<number>`. Giữ nguyên chữ ký `start`, `stop`, `onNoteAttack` để tương thích ngược. |
| `src/core/musicTheory.ts` | Sửa | Hạ `MIN_EXERCISE_MIDI` xuống `36` (`C2`); bổ sung mảng phím trắng/scale đầy đủ nhưng giữ `V1_MIN_EXERCISE_MIDI = 48` (`WHITE_KEYS_MIDI` mở rộng an toàn hoặc giữ helper không làm đổi kết quả test v1). |
| `src/core/musicTheory.test.ts` | Sửa | Cập nhật/bổ sung test cho `B2 (47)` (`midiToNoteName(47) === 'B2'`, `midiToVexKey(47) === 'b/2'`). |
| `src/input/PitchAudioInput.ts` | Sửa | Thêm `readonly supportsPolyphony = false` (không đổi bất kỳ logic pitch/onset v1 nào). |
| `src/input/MockKeyboardInput.ts` | Sửa | Thêm `supportsPolyphony = true`; theo dõi `keydown` + `keyup` với `Map<string, number>` (`pressedCodeToMidi`) để duy trì `activeNotes: Set<number>`, phát `onNoteRelease`, dọn `activeNotes` khi `window.blur`; bổ sung hàng số `1–7` (`C2–B2`) + phím `` ` `` (`Backquote` = `B2`). |
| `src/input/MockKeyboardInput.test.ts` | Tạo mới | Unit test: giữ nhiều phím cùng lúc (`activeNotes`), nhả `Shift` trước khi nhả phím không làm kẹt nốt, `window.blur` xóa sạch `activeNotes`, phím `` ` `` và `7` phát đúng `B2 (47)`. |
| `src/input/midiParser.ts` *(file phụ)* | Tạo mới | Hàm thuần `parseMidiMessage(data: Uint8Array)` phân loại chuẩn `Note On` (`0x90..0x9F`, `vel > 0`), `Note Off` (`0x80..0x8F` hoặc `0x90..0x9F` với `vel === 0`), bỏ qua `CC 64` và các thông điệp khác. Kèm test `src/input/midiParser.test.ts`. |
| `src/input/WebMidiInput.ts` | Sửa | Thay thế placeholder v1 bằng implementation đầy đủ: `navigator.requestMIDIAccess()`, liệt kê thiết bị `MIDIInput`, lắng nghe `onstatechange` khi cắm/rút cáp, duy trì `activeNotes`, phát `onNoteAttack` / `onNoteRelease`, `onActiveNotesChange` cho MIDI Debug Bar, phân loại lỗi `unsupported` (Safari) / `permission_denied` / `no_device`. |
| `src/components/MidiSetupBar.tsx` | Tạo mới | Giao diện nguồn Web MIDI: nút *Kết nối MIDI / Ngắt kết nối*, dropdown chọn cổng MIDI Input (tự cập nhật khi cắm/rút cáp), cảnh báo tiếng Việt thân thiện nếu trình duyệt không hỗ trợ Web MIDI (gợi ý Chrome/Edge), và **MIDI Debug Bar** hiển thị thiết bị + danh sách nốt đang giữ real-time (VD: `[C3, E3, G3]`). |
| `src/components/InputSourceToggle.tsx` | Sửa | Mở khóa nút **Web MIDI** (đổi `InputSource = 'mock' | 'audio' | 'midi'`), bỏ `disabled`. |
| `src/components/KeyboardMapHint.tsx` | Sửa | Cập nhật sơ đồ phím hiển thị thêm hàng `C2–B2` (hoặc chú thích phím `` ` `` / `7` = `B2`) và dòng hiển thị các phím đang được giữ real-time để test đa âm trực quan. |
| `src/core/settings.ts` | Sửa | Cho phép lưu `inputSource = 'midi'` và `midiDeviceId: string`. |
| `src/App.tsx` | Sửa | Tích hợp `WebMidiInput` lifecycle (tự ngắt provider cũ khi chuyển nguồn), hiển thị `MidiSetupBar` khi `inputSource === 'midi'`, thêm banner nhắc nhẹ nếu chọn bài yêu cầu đa âm khi đang ở nguồn Audio (sẵn sàng cho Chặng 4). |

### 3. Rủi ro kỹ thuật & Bảo vệ tính năng v1
- **TypeScript DOM lib & Web MIDI:** Nếu `typescript@7.1.2` chưa khai báo sẵn `MIDIAccess` / `MIDIInput` trong `lib.dom`, bổ sung khai báo chuẩn W3C tối giản trong `WebMidiInput.ts` (không cài thêm package ngoài).
- **Trình duyệt không hỗ trợ (Safari / Firefox cũ):** Kiểm tra `'requestMIDIAccess' in navigator` trước khi gọi; không crash app, hiện thông báo gợi ý Chrome/Edge.
- **Note Off dạng `Note On velocity = 0`:** Rất phổ biến trên đàn Roland/Yamaha → bắt buộc xử lý trong `midiParser.ts` và có unit test riêng.
- **Bảo vệ v1:** `PitchAudioInput.ts` chỉ thêm 1 thuộc tính `readonly supportsPolyphony = false`; toàn bộ pipeline `Pitchy` / `StabilityBuffer` / `OnsetDetector`, `usePracticeEngine` (v1), `StaffCanvas` và 40 unit test v1 giữ nguyên 100% hành vi.

### 4. Tiêu chí hoàn thành & Hướng dẫn test thực tế
- `npm test` (toàn bộ test cũ + mới) xanh 100%; `npm run build` (`tsc -b && vite build`) sạch 0 lỗi.
- **Test bằng Bàn phím giả lập (Mock):**
  1. Chọn nguồn **Bàn phím (Mock)**, giữ cùng lúc 3 phím `Z + C + B` → trên thanh gợi ý thấy danh sách nốt đang giữ `[C3, E3, G3]`; thả từng phím → biến mất đúng từng nốt.
  2. Giữ `Shift + F` (hiện `F#4`), thả `Shift` trước rồi mới thả `F` → `F#4` vẫn được nhả sạch, không bị kẹt.
  3. Bấm phím `` ` `` hoặc `7` → nhận đúng `B2` (MIDI 47).
  4. Chơi 1 bài Level 1–6 bình thường như v1 để xác nhận không hỏng Wait Mode.
- **Test bằng cáp MIDI thật (Chrome / Edge):**
  1. Chuyển nguồn sang **Web MIDI** → bấm *Kết nối MIDI* → chọn tên đàn piano điện trong dropdown.
  2. Đánh từng nốt và giữ hợp âm 3 nốt (`C3-E3-G3`) → **MIDI Debug Bar** hiển thị chính xác `[C3, E3, G3]` khi giữ và trống `[]` ngay khi nhấc tay (dù đàn dùng `0x80` hay `0x90 vel=0`).
  3. Rút rồi cắm lại cáp USB-MIDI → danh sách thiết bị tự cập nhật, không treo app.
  4. Đánh trọn 1 bài Level 1 hoặc Level 6 trên đàn qua MIDI → Wait Mode nhận nốt siêu mượt, 0 lỗi quãng 8.
  5. Chuyển lại nguồn **Micro / Line-in** → kiểm tra Audio v1 vẫn hoạt động bình thường.

---

## Chặng 2 – Metronome, Trường độ mới & Luyện nhịp thuần (Level 7)

### 1. Mục tiêu của chặng
Xây dựng bộ đếm nhịp chuẩn **Web Audio Lookahead Clock** (`MetronomeEngine.ts`), nâng cấp Data Model + `StaffCanvas` hỗ trợ đa trường độ (`w`, `h`, `q`, `8` có beam, dấu lặng `wr`/`hr`/`qr`) & nhịp `4/4` – `3/4`, và hoàn thiện **Level 7 – Luyện nhịp thuần (Paul Harris, Rhythm-Only Mode)** với chấm điểm *Chuẩn / Sớm / Trễ / Miss*.

### 2. Danh sách file sẽ sửa / tạo mới
| File | Trạng thái | Thay đổi cốt lõi |
| :--- | :---: | :--- |
| `src/audio/MetronomeEngine.ts` | Tạo mới | Web Audio Lookahead Scheduler (`scheduleAheadTime = 0.1s`, `lookaheadMs = 25ms`, Oscillator click: phách 1 tần số cao ~1000Hz rõ, phách yếu ~700Hz nhỏ hơn). Hỗ trợ `4/4` & `3/4`, `BPM` (`40–120`, mặc định `55`), 1 ô Count-in, đồng bộ `audioContext.currentTime ↔ performance.now()` (`getOutputTimestamp` + fallback), cung cấp `getCurrentBeat(nowMs)` và `getExpectedTimeMs(beatOffset)`. |
| `src/audio/metronomeMath.ts` *(file phụ)* | Tạo mới | Hàm thuần quy đổi `beatOffset ↔ ms`, phân loại `TimingGrade` (`|delta| ≤ 75ms` → `'perfect'`, `≤ 160ms` → `'early'`/`'late'`, `> 160ms` → `'miss'`). Kèm test `src/audio/metronomeMath.test.ts`. |
| `src/core/types.ts` | Sửa | Bổ sung `TimeSignature`, `TimeSignatureChoice`, `PracticeMode`, `NoteDuration`, `TimingGrade`, `NotationEvent`, `ExerciseMeasure`; mở rộng `PracticeStep` (`beatOffset`, `durationBeats`, `isRest`, `timingGrade?`, `timingDeltaMs?`) và `Exercise` (`timeSignature`, `practiceMode`, `measures`). Mở rộng `ClefMode` thêm `'rhythm_single'` (và `'grand_simultaneous'` sẵn cho Chặng 4). |
| `src/core/rhythmPatterns.ts` *(file phụ)* | Tạo mới | Bộ mẫu tiết tấu hợp lệ cho 1 ô nhịp `4/4` và `3/4` (phối `w`, `h`, `q`, cặp `8+8`, `qr`, `hr`; đảm bảo tổng phách chính xác 100%, không sinh móc đơn lẻ). Kèm test `src/core/rhythmPatterns.test.ts`. |
| `src/core/curriculum.ts` | Sửa | Sắp xếp lại danh sách level theo `README_v2.md`: giữ Level 1–6 (giữ nguyên toàn bộ thông số), đặt **Level 7 = Luyện nhịp thuần (Paul Harris)** (`rhythm_single`, `rhythm_only`), tạm giữ Level Hóa biểu giọng hiện có ở vị trí Level 11 (tạm ghi nhãn hoặc giữ hoạt động với quãng 2–3 cho đến Chặng 4 nâng lên quãng 4–5 để không mất tính năng đã build!). |
| `src/core/exerciseGenerator.ts` | Sửa | Mọi bài tập sinh ra (kể cả Level 1–6) đều điền đầy đủ `beatOffset`, `durationBeats`, `isRest`, `timeSignature`, `practiceMode` và `measures`. Bổ sung nhánh sinh bài **Level 7 (Rhythm-Only)** 4 ô nhịp `4/4` hoặc `3/4`. |
| `src/engine/flowGrader.ts` *(file phụ)* | Tạo mới | Logic thuần chấm điểm theo cửa sổ thời gian (`±75ms` / `±160ms`), nhận bất kỳ phím nào ở `rhythm_only`, phát hiện bỏ lỡ (missed steps khi playhead vượt quá `+160ms`), và phát hiện đánh nhầm vào dấu lặng (chỉ đánh Miss nếu cú đánh không khớp nốt kề cận nào). Kèm test `src/engine/flowGrader.test.ts`. |
| `src/engine/useFlowEngine.ts` | Tạo mới | React hook điều phối `MetronomeEngine` + `InputProvider` + `flowGrader`: các pha `'ready' | 'scanning' | 'count_in' | 'playing' | 'finished'`, áp dụng bù trễ âm thanh (`-50ms` mặc định cho Audio, `0ms` cho MIDI/Mock), xuất `currentBeatRef` / `countInBeat` cho Playhead & Count-in overlay. |
| `src/components/StaffCanvas.tsx` | Sửa | Nâng cấp render đọc từ `exercise.measures`: hỗ trợ `timeSignature` (`4/4` & `3/4`), đủ trường độ `w/h/q/8` + `Beam.generateBeams` cho cặp móc đơn, dấu lặng `wr/hr/qr`, chế độ **khuông 1 dòng** cho `rhythm_single`, màu vàng/cam + nhãn *"Sớm"*/*"Trễ"* cho `early`/`late`, và xuất callback `onLayoutMetrics(metrics)` (tọa độ X từng `beatOffset` & khung ô nhịp) cho Playhead. |
| `src/components/PlayheadOverlay.tsx` | Tạo mới | Lớp phủ nhẹ đè lên `StaffCanvas`: vẽ đường playhead chạy mượt 60fps bằng `rAF` + CSS `transform` theo `MetronomeEngine`, kèm số đếm Count-in lớn (`1 – 2 – 3 – 4` / `1 – 2 – 3`) nhấp nháy giữa khuông. |
| `src/components/FlowControlsBar.tsx` | Tạo mới | Thanh điều khiển nhịp: nút *Bắt đầu / Dừng*, slider **BPM (`40–120`)**, chọn nhịp `4/4 / 3/4 / Ngẫu nhiên` (cho Level 7–8). |
| `src/components/AudioSetupBar.tsx`, `src/core/settings.ts`, `src/App.tsx` | Sửa | Thêm slider *Bù trễ âm thanh (ms)* trong mục Nâng cao của Audio Debug; lưu `bpm`, `timeSignatureChoice`, `audioLatencyOffsetMs`; nối `useFlowEngine` + `PlayheadOverlay` + `FlowControlsBar` cho Level 7 (và cho phép bấm phím `Space` gõ nhịp ở Level 7). |

### 3. Rủi ro kỹ thuật & Bảo vệ tính năng v1
- **Trôi nhịp & đồng bộ đồng hồ:** Tuyệt đối dùng `audioContext.currentTime` để đặt lịch click và tính `expectedTime`; không dùng `setInterval` phát tiếng. Kiểm tra fallback khi `audioContext.getOutputTimestamp()` trả về `0` lúc mới khởi động (dùng cặp mốc `(audioContext.currentTime, performance.now())` lấy ngay sau khi `resume()`).
- **VexFlow 4 Beam & khuông 1 dòng:** Với `rhythm_single`, dùng `Stave(..., { num_lines: 1 })` (hoặc 5 dòng ẩn 4 dòng chỉ giữ dòng giữa để các ký hiệu dấu lặng đen/trắng nằm chuẩn tâm dòng) và nhóm `Beam.generateBeams(notes, { groups: [new Fraction(1, 4)] })` theo từng phách. Nếu gặp lệch hiển thị dấu lặng trên 1 dòng sẽ dừng báo bạn ngay.
- **Bảo vệ v1:** Level 1–6 ở Wait Mode vẫn đi qua `usePracticeEngine` (v1), vẫn giữ `LOOK_AHEAD = 3` và bố cục 4 ô nhịp 4/4 không giật ngang. Toàn bộ unit test v1 phải pass 100%.

### 4. Tiêu chí hoàn thành & Hướng dẫn test thực tế
- `npm test` (bao gồm test `metronomeMath`, `rhythmPatterns`, `flowGrader` + toàn bộ test cũ) và `npm run build` xanh sạch.
- **Test bằng Bàn phím giả lập (Mock):**
  1. Chọn **Level 7 – Luyện nhịp thuần (Paul Harris)** → thấy khuông 1 dòng ngang, nhịp 4/4, hiển thị đủ 4 ô nhịp với nốt đen, trắng, cặp móc đơn nối đuôi gọn và dấu lặng đen.
  2. Chỉnh BPM (vd `60 BPM`) → bấm **Bắt đầu** → nghe tiếng Count-in 4 phách (phách 1 cao hơn phách 2–4) kèm số lớn `1 – 2 – 3 – 4` nhấp nháy.
  3. Gõ phím `Space` (hoặc bất kỳ phím đàn Mock nào) theo nhịp: playhead chạy mượt không giật; gõ chuẩn → nốt chuyển **xanh lá đậm**; cố tình gõ sớm/trễ nhẹ → nốt chuyển **vàng/cam** kèm nhãn *"Sớm"*/*"Trễ"*; bỏ qua nốt hoặc gõ vào giữa dấu lặng → chuyển **đỏ (Miss)** nhưng bài vẫn chạy tiếp không dừng.
  4. Chuyển nhịp sang **3/4** → Count-in đếm `1 – 2 – 3`, tổng mỗi ô đủ 3 phách.
- **Test bằng cáp MIDI thật & Micro v1:**
  1. Cắm đàn qua **Web MIDI** và gõ bất kỳ phím đàn nào ở Level 7 → chấm chuẩn từng mili-giây theo click metronome.
  2. Đổi sang **Micro / Line-in**, đánh Level 7 (với bù trễ mặc định `-50ms`) → kiểm tra vẫn bắt nhịp ổn; kéo thử slider bù trễ nếu cần.
  3. Chuyển về **Level 1–6** → Wait Mode hoạt động nguyên vẹn như v1.

---

## Chặng 3 – Flow Mode hoàn chỉnh & Level 8

### 1. Mục tiêu của chặng
Mở khóa chuyển đổi **Wait Mode ↔ Flow Mode** cho toàn bộ Level 1–6, bổ sung **Level 8 – Giai điệu giữ nhịp**, thêm tính năng **"30 giây quét bài"**, và nâng cấp `SummaryModal` hiển thị đầy đủ chỉ số cao độ, nhịp điệu và xu hướng sớm/trễ.

### 2. Danh sách file sẽ sửa / tạo mới
| File | Trạng thái | Thay đổi cốt lõi |
| :--- | :---: | :--- |
| `src/core/curriculum.ts` | Sửa | Thêm **Level 8 – Giai điệu giữ nhịp** (`selectable` Sol/Fa/Ngẫu nhiên, mặc định Flow Mode, khung 5 ngón dịch chuyển như Level 5, nhịp `4/4` & `3/4`, nốt `q`, `h`, dấu lặng `qr`). Khai báo `supportedModes` và `defaultMode` cho từng level (Level 1–6 hỗ trợ cả `wait` và `flow`, mặc định `wait`; Level 7 chỉ `rhythm_only`; Level 8 hỗ trợ `flow` & `wait`, mặc định `flow`). |
| `src/core/exerciseGenerator.ts` | Sửa | Bổ sung nhánh sinh bài **Level 8**: sinh khung tiết tấu 4 ô (`q`, `h`, `qr`) bằng `rhythmPatterns.ts`, rồi điền cao độ 5 ngón (quãng 2–3, nốt đầu là mốc) vào các vị trí không phải dấu lặng. |
| `src/core/exerciseGenerator.test.ts` | Sửa | Thêm test cho Level 8 (tổng phách đúng 4/4 & 3/4, mọi cao độ nằm trong khung 5 ngón, có nốt trắng & dấu lặng). |
| `src/engine/flowGrader.ts` | Sửa | Hoàn thiện nhánh chấm **đồng thời cao độ + nhịp điệu** cho Flow Mode (đúng cao độ trong `±75ms` → Chuẩn; đúng cao độ trong `75–160ms` → Sớm/Trễ; sai cao độ hoặc quá `±160ms` hoặc bỏ lỡ hoặc đánh vào dấu lặng → Miss). Xuất thống kê `FlowStats`: `pitchAccuracy`, `rhythmAccuracy`, `meanTimingDeltaMs`, số lượng `perfect / early / late / miss`. |
| `src/engine/useFlowEngine.ts` | Sửa | Bổ sung pha **`'scanning'`** (đếm ngược 30 giây quét bài, tự động chuyển sang Count-in khi về 0, hàm `skipScan()` để bấm *Bỏ qua / Đánh ngay*). Tích hợp luật 2 lượt (`attemptCount` 1/2 → cho đánh lại cùng bài hoặc bài mới; hết lượt 2 chỉ cho bài mới). |
| `src/components/ModeToggle.tsx` | Tạo mới | Công tắc chuyển nhanh **Chế độ chờ (Wait)** ↔ **Chạy theo nhịp (Flow)** (tự động khóa sang Rhythm-Only ở Level 7). |
| `src/components/FlowControlsBar.tsx` | Sửa | Thêm công tắc **"30 giây quét bài"** và thanh đếm ngược + nút **"Bỏ qua / Đánh ngay"** khi đang ở pha `'scanning'`. |
| `src/components/SummaryModal.tsx` | Sửa | Giữ nguyên giao diện tổng kết cho Wait Mode; khi kết thúc bài ở **Flow Mode / Rhythm-Only**, hiển thị: **Độ chính xác cao độ (%)** (ẩn ở Level 7), **Độ chính xác nhịp điệu (%)**, **Xu hướng nhịp trung bình** (VD: *"Trung bình hơi sớm 35ms"* hoặc *"Rất đều nhịp (+12ms)"*), và đếm số nốt Chuẩn / Sớm / Trễ / Miss. Giữ nguyên luật tối đa 2 lượt/bài. |
| `src/core/settings.ts`, `src/App.tsx` | Sửa | Lưu `practiceMode` và `scanEnabled` vào `localStorage`; chuyển đổi mượt giữa `usePracticeEngine` (Wait Mode) và `useFlowEngine` (Flow Mode); dừng metronome ngay khi đổi level, đổi mode, bấm *Bài mới* hoặc mở `SummaryModal`. |

### 3. Rủi ro kỹ thuật & Bảo vệ tính năng v1
- **Chuyển giữa Wait Mode và Flow Mode khi đang dở bài:** Phải dừng `MetronomeEngine` và hủy toàn bộ timer (`scanning`, `count_in`, `wrongToken`) trước khi chuyển để không bị rò âm thanh click hoặc nhảy trạng thái nhầm.
- **Grand Staff (Level 1 & Level 6) trong Flow Mode:** Playhead phải kéo dọc xuyên qua **cả 2 khuông** trên Grand Staff và dùng tọa độ X từ ô nhịp đang có nốt (đồng bộ giữa khóa Sol và khóa Fa).
- **Bảo vệ v1:** Khi ở Wait Mode, Level 1–6 dùng đúng luồng v1 (`LOOK_AHEAD = 3`, `SummaryModal` kiểu v1).

### 4. Tiêu chí hoàn thành & Hướng dẫn test thực tế
- `npm test` và `npm run build` xanh sạch.
- **Test bằng Bàn phím giả lập (Mock):**
  1. Chọn **Level 2** hoặc **Level 6** → chuyển công tắc sang **Chạy theo nhịp (Flow)** → toàn bộ 4 ô nhịp hiện đầy đủ; bật **"30 giây quét bài"** → bấm **Bài mới** thấy đếm ngược `30s`, bấm **Bỏ qua / Đánh ngay** → vào ngay Count-in rồi chạy playhead (trên Level 6, playhead quét xuyên cả 2 khuông Grand Staff).
  2. Chọn **Level 8 – Giai điệu giữ nhịp** → thấy 4 ô nhịp phối nốt đen, trắng, dấu lặng đen trên khóa Sol hoặc Fa; thử cả nhịp `4/4` và `3/4`.
  3. Đánh hết 1 bài ở Flow Mode → `SummaryModal` hiển thị đủ **Cao độ %**, **Nhịp điệu %**, **Xu hướng nhịp trung bình** (VD *"Trung bình hơi sớm 28ms"*), có nút *Đánh lại (Lượt 2/2)* ở lượt 1 và khóa ở lượt 2.
  4. Chuyển ngược về **Wait Mode** → `LOOK_AHEAD = 3` hoạt động lại bình thường, không còn tiếng metronome.
- **Test bằng cáp MIDI thật (và Micro v1):**
  1. Đánh trọn 1 bài **Level 8** và **Level 6 (Flow Mode)** bằng cáp MIDI ở `60 BPM` → kiểm tra chấm đúng cao độ & cảm giác nhịp sát với click.
  2. Thử 1 bài **Level 8** bằng **Micro / Line-in** → kiểm tra bù trễ `-50ms` giúp chấm công bằng, không bị báo trễ oan.

---

## Chặng 4 – Hợp âm, Ghép 2 tay đồng thời & Level 9–11

### 1. Mục tiêu của chặng
Hoàn thiện bộ khớp **hợp âm & đa âm 2 tay đồng thời** (`CHORD_WINDOW_MS` + `activeNotes` + `sustainedExpectedMidis`) cho cả Wait Mode và Flow Mode, render VexFlow 4 đa bè đồng thời trên Grand Staff, và ra mắt đủ **Level 9, 10, 11** kèm kiểm thử toàn diện & cập nhật tài liệu.

### 2. Danh sách file sẽ sửa / tạo mới
| File | Trạng thái | Thay đổi cốt lõi |
| :--- | :---: | :--- |
| `src/core/chords.ts` *(file phụ)* | Tạo mới | Định nghĩa bộ 3 hợp âm khối tay trái Đô trưởng: `C` (`[48, 52, 55]`), `F/C` (`[48, 53, 57]`), `G7` (`[47, 53, 55]`), kèm tiến trình hợp âm tự nhiên (mở/kết hợp lý) và danh sách nốt hòa âm tương thích tay phải (`C4–G4`). |
| `src/core/curriculum.ts` | Sửa | Hoàn thiện **Level 9** (*Dáng hợp âm tay trái*, `requiresPolyphony: true`), **Level 10** (*Ghép 2 tay đồng thời*, `grand_simultaneous`, `requiresPolyphony: true`), và nâng cấp **Level 11** (*Quãng 4–5 & Dấu hóa G/F trưởng*, `allowedMagnitudes: [0, 1, 2, 3, 4]`, `keySignatureMode: 'selectable_GF'`). |
| `src/core/exerciseGenerator.ts` | Sửa | Bổ sung nhánh sinh **Level 9** (4 ô `4/4`, hợp âm khối `w`/`h` trên khóa Fa), **Level 10** (Grand Staff đồng thời: tay trái hợp âm `w`/`h`, tay phải giai điệu 5 ngón `q`/`h` bắt đầu phách mạnh bằng nốt hợp âm, sinh đúng `steps` theo `beatOffset` có `trebleDurationBeats`/`bassDurationBeats` và `measures` độc lập 2 bè), và hỗ trợ quãng 4–5 (`delta ±3, ±4`) với trọng số chuẩn hóa cho **Level 11**. |
| `src/core/exerciseGenerator.test.ts` | Sửa | Thêm unit test cho Level 9 (đúng thế bấm 3 hợp âm), Level 10 (tổng phách mỗi tay = 4 phách/ô, bước có cả 2 tay cùng lúc lẫn chỉ tay phải khi tay trái đang giữ hợp âm, phách mạnh hòa âm), Level 11 (xuất hiện quãng 4–5 trong khung 5 ngón, đúng hóa biểu `G`/`F`). |
| `src/engine/chordMatcher.ts` *(file phụ)* | Tạo mới | Logic thuần gom & khớp hợp âm: tính `sustainedExpectedMidis` tại mỗi bước, gom nốt trong `CHORD_WINDOW_MS` (mặc định `120ms`, chỉnh `80–200ms`), yêu cầu tấn công mới cho hợp âm lặp, xuất kết quả `matched | pending | mismatch { missing, extra }`. Kèm test `src/engine/chordMatcher.test.ts`. |
| `src/engine/usePracticeEngine.ts` | Sửa | Tích hợp `chordMatcher` vào Wait Mode: bước 1 nốt giữ nguyên phản xạ tức thì & cho phép legato; bước hợp âm/2 tay dùng `CHORD_WINDOW_MS` + `activeNotes` + `sustainedExpectedMidis` (không phạt hợp âm tay trái đang giữ khi tay phải đi tiếp!). Tự bỏ qua các bước `isRest === true` trong Wait Mode. |
| `src/engine/flowGrader.ts` | Sửa | Nâng cấp chấm hợp âm & 2 tay đồng thời trong Flow Mode: yêu cầu toàn bộ `targetMidis` có `Note On` trong `±160ms`, không có nốt sai thừa trong cửa sổ, tính `delta` theo **trung bình cộng** các nốt; bỏ qua các nốt đang giữ từ trước (chỉ xét `Note On` mới). |
| `src/core/feedback.ts` & `src/core/feedback.test.ts` | Sửa | Bổ sung thông báo tiếng Việt chi tiết cho hợp âm trong Wait Mode: VD *"Thiếu G3"*, *"Dư F3"*, *"Thiếu G3 · Dư F3"* (giữ nguyên 100% thông báo khoảng cách phím cho bước 1 nốt v1). |
| `src/components/StaffCanvas.tsx` | Sửa | Hỗ trợ `clefMode === 'grand_simultaneous'`: tạo đồng thời `trebleVoice` và `bassVoice` mỗi ô nhịp (khác trường độ nhau, VD bass 1 hợp âm trắng + treble 2 nốt đen), format chung 2 voice bằng 1 `Formatter` (`joinVoices([trebleVoice]).joinVoices([bassVoice]).format(...)`) để các nốt cùng `beatOffset` thẳng hàng tuyệt đối; vẽ nhãn tên hợp âm (`C`, `F/C`, `G7`) phía trên ô khi bật gợi ý hợp âm; tô màu từng nốt/hợp âm theo đúng `stepId`. |
| `src/components/LevelSelector.tsx` | Sửa | Hiển thị đủ Level 1–11 (gắn nhãn nhỏ *"Cần MIDI / Phím"* cho Level 9–10), thêm công tắc *Gợi ý tên hợp âm* (Level 9–10), thanh chỉnh nhanh `CHORD_WINDOW_MS` (`80–200ms`) trong cài đặt đa âm. |
| `src/components/HandPositionHint.tsx` | Sửa | Hiển thị hướng dẫn thế bấm 3 hợp âm (`C`, `F/C`, `G7`) rõ ràng cho Level 9 và cả 2 tay (hợp âm tay trái + 5 ngón tay phải) cho Level 10. |
| `src/components/PolyphonyNotice.tsx` *(file phụ)* | Tạo mới | Banner tiếng Việt xuất hiện khi người dùng chọn Level 9 hoặc 10 nhưng đang để nguồn **Micro / Line-in (đơn âm)**, kèm nút chuyển nhanh 1 chạm sang **Web MIDI** hoặc **Bàn phím giả lập**. |
| `src/core/settings.ts`, `src/App.tsx` | Sửa | Lưu `chordWindowMs`, `showChordHint`; tích hợp `PolyphonyNotice` bảo vệ trải nghiệm Audio v1. |
| `README.md`, `PLAN_v2.md` | Sửa | Cập nhật tiến độ hoàn thành 4/4 chặng v2 và ghi chú tính năng v2 ngắn gọn. |

### 3. Rủi ro kỹ thuật & Bảo vệ tính năng v1
- **VexFlow 4 căn thẳng cột 2 tay khác trường độ:** Khi dùng 1 `Formatter` cho 2 `Voice` của cùng 1 ô nhịp trên Grand Staff (`formatter.joinVoices([trebleVoice]).joinVoices([bassVoice]).format([trebleVoice, bassVoice], justifyWidth)`), cần truyền cùng `startX` (đã đồng bộ qua `Stave.formatBegModifiers` ở ô 1) và `justifyWidth` trừ khoảng padding hợp lý để nốt không chạm vạch nhịp. Nếu phát hiện lỗi căn cột của VexFlow 4 với hợp âm 3 nốt có quãng 2 (`F3-G3` trong `G7` làm lệch đầu nốt sang phải), sẽ dừng báo bạn và căn chỉnh trước khi hoàn tất.
- **Ghosting bàn phím laptop khi bấm 4 phím đồng thời (Level 10):** Một số bàn phím laptop giá rẻ không nhận đồng thời 4 phím gần nhau trên cùng ma trận phím (3KRO). Vì vậy ở Level 10 cần lưu ý cho người dùng test 4 phím tốt nhất bằng **cáp MIDI thật** (còn trên bàn phím Mock nên chọn tổ hợp phím khác hàng như `` ` ``/`Z` + `V` + `B` + `A`/`D`/`G`).
- **Bảo vệ v1:**
  - Chạy toàn bộ bộ test v1 (`musicTheory`, `exerciseGenerator` Level 1–6, `practiceReducer`, `pitchUtils`, `feedback`) đảm bảo 0 regression.
  - Khi nguồn là **Micro / Line-in**, Level 1–8 và Level 11 vẫn hoạt động bình thường; riêng Level 9–10 hiển thị `PolyphonyNotice` rõ ràng, không gây lỗi ngầm.

### 4. Tiêu chí hoàn thành & Hướng dẫn test thực tế
- `npm test` (toàn bộ suite v1 + v2) pass 100%; `npm run build` (`tsc -b && vite build`) sạch 0 lỗi TypeScript.
- **Test bằng Bàn phím giả lập (Mock):**
  1. **Level 9 (Wait Mode):** Bấm hợp âm `C` (`Z + C + B`) hơi rải nhẹ trong `< 120ms` → công nhận đúng ngay khi đủ 3 nốt. Cố tình bấm thiếu `G3` (chỉ bấm `Z + C`) → sau 120ms báo đỏ *"Thiếu G3"*. Cố tình bấm dư `F3` (`Z + C + V + B`) → báo đỏ *"Dư F3"*. Thử `G7` (`~ + V + B` hoặc `7 + V + B`) → nhận chuẩn `B2-F3-G3`.
  2. **Level 10 (Wait Mode):** Phách 1 giữ hợp âm trắng tay trái (`Z + C + B`) + tay phải (`A`/`D`/`G`) → chuyển xanh; sang phách 2 **vẫn giữ nguyên tay trái** và chỉ đổi ngón tay phải → nhận đúng ngay, **không** bị báo lỗi *"Dư C3, E3, G3"*.
  3. **Level 10 (Flow Mode):** Kiểm tra trên Grand Staff các nốt cùng `beatOffset` thẳng cột dọc; đánh đúng hợp âm + giai điệu theo playhead → chấm chuẩn theo trung bình độ lệch các nốt.
  4. **Level 11:** Chọn Sol trưởng (`1#`) / Fa trưởng (`1b`) → thấy xuất hiện bước nhảy **quãng 4 và quãng 5**, hóa biểu vẽ chuẩn, dùng được cả Wait Mode & Flow Mode.
  5. **Bảo vệ Audio v1:** Chuyển nguồn sang **Micro / Line-in** rồi chọn Level 9 hoặc 10 → hiện banner `PolyphonyNotice` với nút chuyển nhanh sang Web MIDI / Mock; chuyển về Level 1–6 → Audio v1 hoạt động bình thường.
- **Test bằng cáp MIDI thật (Chrome / Edge):**
  1. Cắm đàn piano điện, test trọn 1 bài **Level 9** (cả Wait Mode và Flow Mode) với 3 dáng hợp âm `C`, `F/C`, `G7`.
  2. Test trọn 1 bài **Level 10** (ghép 2 tay đồng thời): giữ hợp âm trắng/tròn tay trái trong khi tay phải chạy giai điệu nốt đen/trắng — xác nhận chuyển mượt ở cả Wait Mode và Flow Mode, giữ pedal ngân không gây báo sai.
  3. Test trọn 1 bài **Level 11** (Sol trưởng & Fa trưởng, quãng 4–5).

---

## Ghi chú quy trình
- Sau mỗi chặng: chạy `npm test` + `npm run build`, cập nhật bảng **Tiến độ** trong `PLAN_v2.md`, hướng dẫn bạn test và **dừng chờ xác nhận** trước khi sang chặng kế tiếp.
- Mọi xung đột thư viện (đặc biệt VexFlow 4 đa bè / Web MIDI) buộc phải đổi thiết kế khác với `README_v2.md` / `PLAN_v2.md` sẽ được **dừng lại giải thích và hỏi ý kiến bạn trước**.
