import type {
  ActColorTheme,
  ChunkBankItem,
  ChunkDomain,
  ChunkSlotType,
  FormulaCard,
  MasteryLevel,
  MnemonicPresetKey,
  PresentationAct,
  PresentationTrack,
} from '../types/presentation.ts';

const VALID_THEMES: ActColorTheme[] = ['blue', 'indigo', 'amber', 'emerald'];
const VALID_SLOTS: ChunkSlotType[] = ['OPENER', 'CORE', 'CLOSER'];
const VALID_PRESETS: Set<string> = new Set<MnemonicPresetKey>([
  'spotlight',
  'twist',
  'pipeline',
  'parallel',
  'balance',
  'lens',
  'compass',
  'dialogue',
  'scope',
  'bottleneck',
  'layers',
  'pattern',
  'scale',
  'shield',
  'expand',
  'roadmap',
]);

export function sanitizeSlug(raw: string, fallback = 'item'): string {
  const cleaned = raw
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
  return cleaned || fallback;
}

const SAFE_RASTER_DATA_URL_RE =
  /^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/;

export function sanitizeImageUrl(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('data:image/')) {
    if (trimmed.length > 1_600_000) return '';
    return SAFE_RASTER_DATA_URL_RE.test(trimmed) ? trimmed : '';
  }
  const shortUrl = trimmed.slice(0, 500);
  if (shortUrl.startsWith('preset:')) {
    const key = shortUrl.slice('preset:'.length);
    return VALID_PRESETS.has(key) ? shortUrl : '';
  }
  if (shortUrl.startsWith('/uploads/')) {
    return /^\/uploads\/[a-zA-Z0-9._-]+$/.test(shortUrl) ? shortUrl : '';
  }
  try {
    const parsed = new URL(shortUrl);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return '';
  } catch {
    return '';
  }
}

export function normalizeActTheme(raw: unknown, actIndex = 0): ActColorTheme {
  if (typeof raw === 'string' && VALID_THEMES.includes(raw as ActColorTheme)) {
    return raw as ActColorTheme;
  }
  return VALID_THEMES[actIndex % VALID_THEMES.length];
}

export function normalizeMastery(raw: unknown): MasteryLevel {
  const n = Number(raw);
  if (n === 1) return 1;
  if (n === 2) return 2;
  return 0;
}

export function normalizeSlotType(raw: unknown): ChunkSlotType | null {
  if (typeof raw !== 'string') return null;
  const upper = raw.trim().toUpperCase();
  return VALID_SLOTS.includes(upper as ChunkSlotType) ? (upper as ChunkSlotType) : null;
}

export function normalizeDomain(_raw: unknown): ChunkDomain {
  return 'academic';
}

export function deriveRhythmBeat(
  rhythmBeat: string,
  opener: string,
  core: string,
  closer: string,
  fullTemplate: string
): string {
  if (rhythmBeat.trim()) return rhythmBeat.trim();
  const parts = [opener.trim(), core.trim(), closer.trim()].filter(Boolean);
  if (parts.length >= 2) return parts.join('  |  ');
  return fullTemplate;
}

export function normalizeFormulaCard(
  raw: unknown,
  actId: string,
  index: number
): FormulaCard | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const fullTemplate =
    typeof obj.fullTemplate === 'string'
      ? obj.fullTemplate.trim()
      : typeof obj.full_template === 'string'
        ? obj.full_template.trim()
        : typeof obj.template === 'string'
          ? obj.template.trim()
          : typeof obj.sentence === 'string'
            ? obj.sentence.trim()
            : '';
  if (!fullTemplate) return null;

  const idRaw = typeof obj.id === 'string' && obj.id.trim() ? obj.id.trim() : `${actId}-card-${index + 1}`;
  const openerText =
    typeof obj.openerText === 'string'
      ? obj.openerText.trim()
      : typeof obj.opener_text === 'string'
        ? obj.opener_text.trim()
        : '';
  const coreText =
    typeof obj.coreText === 'string'
      ? obj.coreText.trim()
      : typeof obj.core_text === 'string'
        ? obj.core_text.trim()
        : '';
  const closerText =
    typeof obj.closerText === 'string'
      ? obj.closerText.trim()
      : typeof obj.closer_text === 'string'
        ? obj.closer_text.trim()
        : '';
  const rhythmRaw =
    typeof obj.rhythmBeat === 'string'
      ? obj.rhythmBeat
      : typeof obj.rhythm_beat === 'string'
        ? obj.rhythm_beat
        : '';

  return {
    id: sanitizeSlug(idRaw, `${actId}-card-${index + 1}`),
    actId,
    intentTag: (
      (typeof obj.intentTag === 'string' ? obj.intentTag : typeof obj.intent_tag === 'string' ? obj.intent_tag : 'Highlight')
        .trim()
        .slice(0, 60) || 'Highlight'
    ),
    icon: (typeof obj.icon === 'string' && obj.icon.trim() ? obj.icon.trim().slice(0, 8) : '💡'),
    fullTemplate: fullTemplate.slice(0, 600),
    rhythmBeat: deriveRhythmBeat(rhythmRaw, openerText, coreText, closerText, fullTemplate).slice(0, 600),
    openerText: openerText.slice(0, 240),
    coreText: coreText.slice(0, 240),
    closerText: closerText.slice(0, 240),
    exampleAcademic: (
      typeof obj.exampleAcademic === 'string'
        ? obj.exampleAcademic
        : typeof obj.example_academic === 'string'
          ? obj.example_academic
          : typeof obj.example === 'string'
            ? obj.example
            : ''
    )
      .trim()
      .slice(0, 800),
    imageUrl: sanitizeImageUrl(obj.imageUrl ?? obj.image_url),
    masteryLevel: normalizeMastery(obj.masteryLevel ?? obj.mastery_level),
    reviewCount: Math.max(0, Math.floor(Number(obj.reviewCount ?? obj.review_count) || 0)),
  };
}

export function normalizeTrackInput(
  raw: unknown,
  fallbackIndex = 0
): { track?: PresentationTrack; error?: string } {
  if (!raw || typeof raw !== 'object') {
    return { error: 'Dữ liệu Track phải là một JSON object hợp lệ.' };
  }
  const obj = raw as Record<string, unknown>;
  const name =
    typeof obj.name === 'string' && obj.name.trim()
      ? obj.name.trim().slice(0, 160)
      : typeof obj.title === 'string' && obj.title.trim()
        ? obj.title.trim().slice(0, 160)
        : '';
  if (!name) {
    return { error: 'Track thiếu trường "name".' };
  }

  const trackId = sanitizeSlug(
    typeof obj.id === 'string' && obj.id.trim() ? obj.id.trim() : `${name}-${fallbackIndex + 1}`,
    `track-${Date.now()}`
  );

  const rawActs = Array.isArray(obj.acts)
    ? obj.acts
    : Array.isArray(obj.actions)
      ? obj.actions
      : Array.isArray(obj.steps)
        ? obj.steps
        : Array.isArray(obj.stages)
          ? obj.stages
          : [];
  if (rawActs.length === 0) {
    return { error: `Track "${name}" cần ít nhất 1 Act.` };
  }

  const acts: PresentationAct[] = [];
  rawActs.forEach((rawAct, idx) => {
    if (!rawAct || typeof rawAct !== 'object') return;
    const aObj = rawAct as Record<string, unknown>;
    const actNumber = Math.max(1, Math.floor(Number(aObj.actNumber ?? aObj.act_number ?? aObj.order) || idx + 1));
    const title =
      typeof aObj.title === 'string' && aObj.title.trim()
        ? aObj.title.trim().slice(0, 160)
        : typeof aObj.name === 'string' && aObj.name.trim()
          ? aObj.name.trim().slice(0, 160)
          : `Act ${actNumber}`;
    const actId = sanitizeSlug(
      typeof aObj.id === 'string' && aObj.id.trim() ? aObj.id.trim() : `${trackId}-act-${actNumber}`,
      `${trackId}-act-${actNumber}`
    );
    const rawCards = Array.isArray(aObj.cards)
      ? aObj.cards
      : Array.isArray(aObj.formulas)
        ? aObj.formulas
        : Array.isArray(aObj.items)
          ? aObj.items
          : [];
    const cards: FormulaCard[] = [];
    rawCards.forEach((rawCard, cIdx) => {
      const normalized = normalizeFormulaCard(rawCard, actId, cIdx);
      if (normalized) cards.push(normalized);
    });
    const illustrationRaw = aObj.illustrationSvg ?? aObj.illustration_svg;
    const illustrationSvg = sanitizeImageUrl(illustrationRaw) || 'preset:spotlight';

    acts.push({
      id: actId,
      trackId,
      actNumber,
      title,
      icon: typeof aObj.icon === 'string' && aObj.icon.trim() ? aObj.icon.trim().slice(0, 8) : '🎯',
      illustrationSvg,
      colorTheme: normalizeActTheme(aObj.colorTheme ?? aObj.color_theme, idx),
      cards,
    });
  });

  if (acts.length === 0) {
    return { error: `Track "${name}" không có Act hợp lệ.` };
  }

  return {
    track: {
      id: trackId,
      name,
      description: typeof obj.description === 'string' ? obj.description.trim().slice(0, 500) : '',
      isActive: Boolean(obj.isActive ?? obj.is_active),
      createdAt:
        typeof obj.createdAt === 'string' && obj.createdAt.trim()
          ? obj.createdAt.trim()
          : new Date().toISOString(),
      acts,
    },
  };
}

export function normalizeChunkBankInput(raw: unknown, idx = 0): ChunkBankItem | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const slotType = normalizeSlotType(obj.slotType ?? obj.slot_type);
  const phrase = typeof obj.phrase === 'string' ? obj.phrase.trim().slice(0, 300) : '';
  if (!slotType || !phrase) return null;

  const id = sanitizeSlug(
    typeof obj.id === 'string' && obj.id.trim() ? obj.id.trim() : `cb-${slotType.toLowerCase()}-${Date.now()}-${idx}`,
    `cb-${Date.now()}-${idx}`
  );
  return {
    id,
    slotType,
    categoryTag: (
      typeof obj.categoryTag === 'string'
        ? obj.categoryTag
        : typeof obj.category_tag === 'string'
          ? obj.category_tag
          : 'Highlight'
    )
      .trim()
      .slice(0, 60) || 'Highlight',
    domain: normalizeDomain(obj.domain),
    icon: typeof obj.icon === 'string' && obj.icon.trim() ? obj.icon.trim().slice(0, 8) : '🧩',
    phrase,
    trackId:
      typeof obj.trackId === 'string' && obj.trackId.trim()
        ? obj.trackId.trim().slice(0, 80)
        : typeof obj.track_id === 'string' && obj.track_id.trim()
          ? obj.track_id.trim().slice(0, 80)
          : null,
    visualHint: (
      typeof obj.visualHint === 'string'
        ? obj.visualHint
        : typeof obj.visual_hint === 'string'
          ? obj.visual_hint
          : ''
    )
      .trim()
      .slice(0, 240),
  };
}

export function extractJsonString(rawContent: string): string {
  const trimmed = rawContent.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenced && fenced[1]?.trim()) {
    return fenced[1].trim();
  }
  return trimmed;
}

export function parsePresentationJsonPayload(payload: unknown): {
  ok: boolean;
  tracks?: PresentationTrack[];
  chunkBank?: ChunkBankItem[];
  error?: string;
} {
  if (!payload || typeof payload !== 'object') {
    return { ok: false, error: 'Payload JSON không hợp lệ.' };
  }

  // Case A: Bare JSON array (either array of Tracks or array of ChunkBankItems)
  if (Array.isArray(payload)) {
    if (payload.length === 0) {
      return { ok: false, error: 'Mảng JSON rỗng.' };
    }
    const first = payload[0];
    if (
      first &&
      typeof first === 'object' &&
      ('slotType' in first || 'slot_type' in first) &&
      'phrase' in first
    ) {
      const chunkBank: ChunkBankItem[] = [];
      payload.forEach((item, idx) => {
        const normalized = normalizeChunkBankInput(item, idx);
        if (normalized) chunkBank.push(normalized);
      });
      if (chunkBank.length > 0) {
        return { ok: true, tracks: [], chunkBank };
      }
    }

    const tracks: PresentationTrack[] = [];
    for (let i = 0; i < payload.length; i++) {
      const res = normalizeTrackInput(payload[i], i);
      if (res.error || !res.track) {
        return { ok: false, error: `Track #${i + 1}: ${res.error}` };
      }
      tracks.push(res.track);
    }
    return { ok: true, tracks, chunkBank: [] };
  }

  // Unwrap optional { data: { ... } } wrapper
  const rawObj = payload as Record<string, unknown>;
  const obj =
    rawObj.data && typeof rawObj.data === 'object' && !Array.isArray(rawObj.data) && !('acts' in rawObj) && !('tracks' in rawObj) && !('track' in rawObj)
      ? (rawObj.data as Record<string, unknown>)
      : rawObj;

  const tracks: PresentationTrack[] = [];

  if (Array.isArray(obj.tracks)) {
    for (let i = 0; i < obj.tracks.length; i++) {
      const res = normalizeTrackInput(obj.tracks[i], i);
      if (res.error || !res.track) {
        return { ok: false, error: `Track #${i + 1}: ${res.error}` };
      }
      tracks.push(res.track);
    }
  } else if (obj.track && typeof obj.track === 'object' && !Array.isArray(obj.track)) {
    const res = normalizeTrackInput(obj.track, 0);
    if (res.error || !res.track) {
      return { ok: false, error: res.error };
    }
    tracks.push(res.track);
  } else if (
    Array.isArray(obj.acts) ||
    Array.isArray(obj.actions) ||
    Array.isArray(obj.steps) ||
    Array.isArray(obj.stages)
  ) {
    const res = normalizeTrackInput(obj, 0);
    if (res.error || !res.track) {
      return { ok: false, error: res.error };
    }
    tracks.push(res.track);
  }

  const chunkBank: ChunkBankItem[] = [];
  const rawBank = Array.isArray(obj.chunkBank)
    ? obj.chunkBank
    : Array.isArray(obj.chunk_bank)
      ? obj.chunk_bank
      : Array.isArray(obj.chunks)
        ? obj.chunks
        : [];
  rawBank.forEach((item, idx) => {
    const normalized = normalizeChunkBankInput(item, idx);
    if (normalized) chunkBank.push(normalized);
  });

  if (tracks.length === 0 && chunkBank.length === 0) {
    return {
      ok: false,
      error: 'Không tìm thấy Track (acts) hoặc Chunk Bank hợp lệ trong JSON.',
    };
  }

  return { ok: true, tracks, chunkBank };
}

export const SAMPLE_TRACK_JSON_TEMPLATE = JSON.stringify(
  {
    id: 'track-custom-demo',
    name: 'Track C — Seminar Q&A & Defense',
    description: 'Bộ mẫu 2 hồi nhanh cho phần trình bày và bảo vệ luận điểm.',
    acts: [
      {
        actNumber: 1,
        title: 'Act 1 · Opening Claim',
        icon: '🎯',
        colorTheme: 'blue',
        cards: [
          {
            intentTag: 'Highlight',
            icon: '🔎',
            fullTemplate: 'What makes [X] especially relevant is [Y], particularly for [Z].',
            rhythmBeat: 'What makes [X] especially relevant  |  is [Y]  |  particularly for [Z]',
            openerText: 'What makes [X] especially relevant',
            coreText: 'is [Y],',
            closerText: 'particularly for [Z].',
            exampleAcademic:
              'What makes retrieval grounding especially relevant is its verifiable attribution, particularly for clinical decision support.',
            imageUrl: 'preset:spotlight',
          },
        ],
      },
      {
        actNumber: 2,
        title: 'Act 2 · Evidence & Defense',
        icon: '🛡️',
        colorTheme: 'emerald',
        cards: [
          {
            intentTag: 'Q&A',
            icon: '💬',
            fullTemplate: 'To address [X] directly, our data indicates [Y] across [Z].',
            rhythmBeat: 'To address [X] directly  |  our data indicates [Y]  |  across [Z]',
            openerText: 'To address [X] directly,',
            coreText: 'our data indicates [Y]',
            closerText: 'across [Z].',
            exampleAcademic:
              'To address sampling variance directly, our data indicates stable F1 scores across all five random seeds.',
            imageUrl: 'preset:dialogue',
          },
        ],
      },
    ],
  },
  null,
  2
);

export const TRACK_GENERATOR_PROMPT = `Hãy tổng hợp toàn bộ cấu trúc nói / khung lập luận / mẫu câu thuyết trình mà chúng ta vừa học hoặc xây dựng trong cuộc trò chuyện này thành DUY NHẤT 1 file JSON chuẩn để tôi import trực tiếp vào mục Track của ứng dụng học nói tiếng Anh Speaking.

1. Quy tắc cấu trúc 1 Track:
- 1 Track đại diện cho 1 tình huống nói hoặc kịch bản trình bày hoàn chỉnh (VD: "Track A — Deep-Dive Concept & Insight", "Track B — Product Pitch & Trade-offs", "Track C — Seminar Q&A & Defense", "Track D — Daily Standup & Blocker Update").
- Bên trong Track gồm 3–5 bước hành động (acts) theo trình tự nói tự nhiên (VD: 1. Mở ý & Dẫn nhập → 2. Giải thích cơ chế / Luận điểm → 3. So sánh / Nhượng bộ / Rủi ro → 4. Chốt thông điệp / Phản hồi Q&A).
- Mỗi bước (act) gồm 2–4 thẻ công thức nói (cards) thực dụng nhất mức B2–C1.
- Mỗi thẻ (card) PHẢI tách rõ 3 nhịp nói (3-Beat Rhythm):
  + "openerText": nhịp mở câu (dẫn góc nhìn / chuyển ý)
  + "coreText": nhịp lõi (hành động / luận điểm chính)
  + "closerText": nhịp chốt câu (điều kiện / phạm vi / sắc thái)
  + "fullTemplate": câu khung hoàn chỉnh ghép từ 3 nhịp trên, dùng khe mở ngoặc vuông [X], [Y], [Z] để người học thay ý của mình vào.
  + "exampleAcademic": 1 câu ví dụ hoàn chỉnh, tự nhiên mức B2–C1 đã điền đầy đủ nội dung cụ thể vào các khe [X], [Y], [Z] (để đọc to và chấm phát âm bằng AI).

2. Schema JSON bắt buộc (phải khớp chính xác từng tên trường):
{
  "id": "track-ten-chu-de-kebab-case",
  "name": "Tên Track ngắn gọn, rõ mục đích",
  "description": "1-2 câu tiếng Việt mô tả ngữ cảnh sử dụng Track này.",
  "acts": [
    {
      "actNumber": 1,
      "title": "1 · Tên bước hành động 1",
      "icon": "🎯",
      "illustrationSvg": "preset:spotlight",
      "colorTheme": "blue",
      "cards": [
        {
          "intentTag": "Highlight",
          "icon": "🔎",
          "fullTemplate": "What stands out about [X] is that [Y], especially when [Z].",
          "rhythmBeat": "What stands out about [X]  |  is that [Y]  |  especially when [Z]",
          "openerText": "What stands out about [X]",
          "coreText": "is that [Y],",
          "closerText": "especially when [Z].",
          "exampleAcademic": "What stands out about this architecture is that it cuts latency in half, especially when traffic spikes during peak hours.",
          "imageUrl": "preset:spotlight"
        }
      ]
    }
  ]
}

3. Ràng buộc kỹ thuật bắt buộc tự kiểm tra trước khi xuất:
- JSON hợp lệ 100%: không trailing comma, không comment, escape dấu nháy kép đúng chuẩn.
- Tuyệt đối KHÔNG dùng ký tự Markdown (**, *, _, \`) bên trong bất kỳ chuỗi nào.
- "id": dạng kebab-case chữ thường không dấu, duy nhất cho Track.
- "colorTheme" của mỗi act CHỈ dùng 4 giá trị xoay vòng: "blue", "indigo", "amber", "emerald".
- "illustrationSvg" (của act) và "imageUrl" (của card) CHỈ dùng các preset hợp lệ sau:
  "preset:spotlight", "preset:twist", "preset:pipeline", "preset:parallel", "preset:balance", "preset:lens", "preset:compass", "preset:dialogue", "preset:scope", "preset:bottleneck", "preset:layers", "preset:pattern", "preset:scale", "preset:shield", "preset:expand", "preset:roadmap".
- "intentTag": nhãn ngắn 1–2 từ tiếng Anh (VD: "Highlight", "Surprise", "Cause", "Compare", "Concede", "Trade-off", "Scope", "Takeaway", "Q&A", "Clarify").
- "fullTemplate" dùng khe mở dạng [X], [Y], [Z] (hoặc [Metric], [Method], [Audience]) — chữ cái, số, khoảng trắng bên trong ngoặc vuông.
- "exampleAcademic" phải là câu tiếng Anh hoàn chỉnh KHÔNG còn dấu ngoặc vuông [X]/[Y]/[Z], tự nhiên khi đọc thành tiếng.
- KHÔNG cần xuất trường "chunkBank" trừ khi tôi yêu cầu riêng.

Yêu cầu đầu ra: Chỉ xuất duy nhất 1 khối code json sạch, không thêm lời giải thích trước hay sau để tôi copy import thẳng vào app (Data → Tracks → Import).`;
