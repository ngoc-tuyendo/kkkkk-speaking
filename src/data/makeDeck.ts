import type { MindmapDeck } from '../types/kkkkk.ts';

export const DEFAULT_MAKE_DECK: MindmapDeck = {
  id: 'make',
  word: 'MAKE',
  subtitle: 'Hệ thống Chunking 3 trục nghĩa & 24 cụm giao tiếp',
  coreAxes: [
    { id: 1, label: '1. Tạo ra', color: 'blue' },
    { id: 2, label: '2. Tác động', color: 'orange' },
    { id: 3, label: '3. Xoay xở & Bù đắp', color: 'purple' },
  ],
  branches: [
    {
      id: 'A',
      title: 'A. QUYẾT ĐỊNH & KẾ HOẠCH',
      color: 'blue',
      position: 'top-left',
      leaves: [
        {
          id: 'make-up-mind',
          phrase: "make up one's mind",
          meaning: 'chốt quyết định',
          icon: '🧭',
          axisId: 1,
          note: 'Dùng sau một lúc phân vân giữa nhiều lựa chọn.',
          sampleExamples: [
            {
              sentence: "To be honest, I still haven't made up my mind about the job offer.",
              blankTarget: 'made up my mind',
            },
            {
              sentence: 'You need to make up your mind before the deadline on Friday.',
              blankTarget: 'make up your mind',
            },
          ],
          userExamples: [],
        },
        {
          id: 'make-a-decision',
          phrase: 'make a decision',
          meaning: 'đưa ra quyết định',
          icon: '⚖️',
          axisId: 1,
          note: 'Cụm tiêu chuẩn dùng trong cả công việc lẫn đời sống hàng ngày.',
          sampleExamples: [
            {
              sentence: 'We had to make a tough decision to postpone the product launch.',
              blankTarget: 'make a tough decision',
            },
            {
              sentence: 'Actually, making a quick decision saved us a lot of money.',
              blankTarget: 'making a quick decision',
            },
          ],
          userExamples: [],
        },
        {
          id: 'make-plans',
          phrase: 'make plans',
          meaning: 'lên kế hoạch',
          icon: '🗓️',
          axisId: 1,
          note: 'Thường đi với "for the weekend / for the future".',
          sampleExamples: [
            {
              sentence: 'Have you made any plans for the long weekend yet?',
              blankTarget: 'made any plans',
            },
          ],
          userExamples: [],
        },
        {
          id: 'make-an-appointment',
          phrase: 'make an appointment',
          meaning: 'đặt lịch hẹn',
          icon: '🩺',
          axisId: 1,
          note: 'Dùng cho lịch hẹn trang trọng với bác sĩ, nha sĩ, khách hàng.',
          sampleExamples: [
            {
              sentence: 'I called the clinic this morning to make an appointment with Dr. Lin.',
              blankTarget: 'make an appointment',
            },
          ],
          userExamples: [],
        },
        {
          id: 'make-arrangements',
          phrase: 'make arrangements',
          meaning: 'thu xếp, sắp đặt',
          icon: '🧳',
          axisId: 1,
          note: 'Nhấn mạnh việc chuẩn bị hậu cần (vé, phòng, đưa đón) cho sự kiện.',
          sampleExamples: [
            {
              sentence: 'Our assistant has already made travel arrangements for the whole team.',
              blankTarget: 'made travel arrangements',
            },
          ],
          userExamples: [],
        },
        {
          id: 'make-a-commitment',
          phrase: 'make a commitment',
          meaning: 'đưa ra cam kết',
          icon: '🤝',
          axisId: 1,
          note: 'Thể hiện sự gắn bó nghiêm túc với mục tiêu, dự án hoặc mối quan hệ.',
          sampleExamples: [
            {
              sentence: 'Before signing the contract, make sure you are ready to make a long-term commitment.',
              blankTarget: 'make a long-term commitment',
            },
          ],
          userExamples: [],
        },
      ],
    },
    {
      id: 'B',
      title: 'B. GIAO TIẾP & TÁC ĐỘNG',
      color: 'orange',
      position: 'top-right',
      leaves: [
        {
          id: 'make-sense',
          phrase: 'make sense',
          meaning: 'hợp lý, dễ hiểu',
          icon: '💡',
          axisId: 2,
          note: 'Cực hay dùng khi xác nhận ý: "Does that make sense?"',
          sampleExamples: [
            {
              sentence: 'Everything she explained during the workshop finally made sense to me.',
              blankTarget: 'made sense',
            },
            {
              sentence: 'It makes total sense to invest in English in the long run.',
              blankTarget: 'makes total sense',
            },
          ],
          userExamples: [],
        },
        {
          id: 'make-a-point',
          phrase: 'make a point',
          meaning: 'nêu luận điểm / cố ý làm rõ',
          icon: '🎯',
          axisId: 2,
          note: 'Cũng dùng "make a point of doing sth" = luôn chú trọng làm điều gì.',
          sampleExamples: [
            {
              sentence: 'Actually, you make a valid point about keeping the design simple.',
              blankTarget: 'make a valid point',
            },
          ],
          userExamples: [],
        },
        {
          id: 'make-a-difference',
          phrase: 'make a difference',
          meaning: 'tạo ra sự khác biệt',
          icon: '✨',
          axisId: 2,
          note: 'Diễn tả tác động tích cực rõ rệt; hay đi với "huge / real / big".',
          sampleExamples: [
            {
              sentence: 'Practicing for just 15 minutes every morning can make a huge difference.',
              blankTarget: 'make a huge difference',
            },
          ],
          userExamples: [],
        },
        {
          id: 'make-an-impression',
          phrase: 'make an impression',
          meaning: 'gây ấn tượng',
          icon: '🌟',
          axisId: 2,
          note: 'Đi với giới từ "on sb" (gây ấn tượng với ai).',
          sampleExamples: [
            {
              sentence: 'Her calm confidence made a strong impression on the interview panel.',
              blankTarget: 'made a strong impression',
            },
          ],
          userExamples: [],
        },
        {
          id: 'make-sure',
          phrase: 'make sure',
          meaning: 'đảm bảo chắc chắn',
          icon: '✅',
          axisId: 2,
          note: 'Rất tự nhiên trong hội thoại khi nhắc nhở hoặc kiểm tra lại.',
          sampleExamples: [
            {
              sentence: 'Please make sure that all slides are backed up before the meeting.',
              blankTarget: 'make sure',
            },
          ],
          userExamples: [],
        },
        {
          id: 'make-a-fuss',
          phrase: 'make a fuss',
          meaning: 'làm ầm ĩ, chuyện bé xé ra to',
          icon: '📢',
          axisId: 2,
          note: 'Thường đi với "about / over sth".',
          sampleExamples: [
            {
              sentence: "I didn't want to make a fuss over a small mistake on the bill.",
              blankTarget: 'make a fuss',
            },
          ],
          userExamples: [],
        },
      ],
    },
    {
      id: 'C',
      title: 'C. CÔNG VIỆC & TIẾN BỘ',
      color: 'green',
      position: 'bottom-left',
      leaves: [
        {
          id: 'make-progress',
          phrase: 'make progress',
          meaning: 'tiến bộ, đạt tiến triển',
          icon: '📈',
          axisId: 1,
          note: 'Danh từ không đếm được — tuyệt đối không dùng "a progress".',
          sampleExamples: [
            {
              sentence: 'With daily chunking practice, I am finally making steady progress in speaking.',
              blankTarget: 'making steady progress',
            },
          ],
          userExamples: [],
        },
        {
          id: 'make-an-effort',
          phrase: 'make an effort',
          meaning: 'nỗ lực, cố gắng',
          icon: '💪',
          axisId: 1,
          note: 'Đi với "to do sth" khi chủ động bỏ công sức.',
          sampleExamples: [
            {
              sentence: 'She always makes an effort to remember everyone’s name on the team.',
              blankTarget: 'makes an effort',
            },
          ],
          userExamples: [],
        },
        {
          id: 'make-a-living',
          phrase: 'make a living',
          meaning: 'kiếm sống',
          icon: '💼',
          axisId: 1,
          note: 'Thường đi với "as a..." hoặc "by doing sth".',
          sampleExamples: [
            {
              sentence: 'It took him two years to make a living as an independent illustrator.',
              blankTarget: 'make a living',
            },
          ],
          userExamples: [],
        },
        {
          id: 'make-a-fortune',
          phrase: 'make a fortune',
          meaning: 'kiếm bộn tiền',
          icon: '💰',
          axisId: 1,
          note: 'Sắc thái mạnh hơn "make money", nghĩa là thu lợi nhuận rất lớn.',
          sampleExamples: [
            {
              sentence: 'They made a fortune after selling their mobile app to a global tech firm.',
              blankTarget: 'made a fortune',
            },
          ],
          userExamples: [],
        },
        {
          id: 'make-the-most-of',
          phrase: 'make the most of',
          meaning: 'tận dụng tối đa',
          icon: '☀️',
          axisId: 2,
          note: 'Khai thác triệt để thời gian, cơ hội hoặc hoàn cảnh hiện có.',
          sampleExamples: [
            {
              sentence: 'Since the weather is lovely, let’s make the most of our afternoon outside.',
              blankTarget: 'make the most of',
            },
          ],
          userExamples: [],
        },
        {
          id: 'make-room-for',
          phrase: 'make room for',
          meaning: 'nhường chỗ / dành thời gian cho',
          icon: '📦',
          axisId: 1,
          note: 'Dùng cả nghĩa đen (không gian vật lý) lẫn nghĩa bóng (lịch trình, ưu tiên).',
          sampleExamples: [
            {
              sentence: 'I cleared my evening schedule to make room for deep English practice.',
              blankTarget: 'make room for',
            },
          ],
          userExamples: [],
        },
      ],
    },
    {
      id: 'D',
      title: 'D. XOAY XỞ & BÙ ĐẮP',
      color: 'purple',
      position: 'bottom-right',
      leaves: [
        {
          id: 'make-up-for',
          phrase: 'make up for',
          meaning: 'bù đắp cho',
          icon: '🎁',
          axisId: 3,
          note: 'Bù lại thời gian đã mất, sai sót hoặc thiếu hụt nào đó.',
          sampleExamples: [
            {
              sentence: 'Let me buy you dinner tonight to make up for missing your birthday.',
              blankTarget: 'make up for',
            },
          ],
          userExamples: [],
        },
        {
          id: 'make-it',
          phrase: 'make it',
          meaning: 'xoay xở kịp / thành công',
          icon: '🏁',
          axisId: 3,
          note: 'Nghĩa 1: đến kịp giờ; Nghĩa 2: vượt qua khó khăn và thành công.',
          sampleExamples: [
            {
              sentence: 'Traffic was terrible, so I barely made it to the airport on time.',
              blankTarget: 'made it',
            },
          ],
          userExamples: [],
        },
        {
          id: 'make-do-with',
          phrase: 'make do with',
          meaning: 'tạm xoay xở với thứ sẵn có',
          icon: '🛠️',
          axisId: 3,
          note: 'Dùng khi không có điều kiện tối ưu nhưng vẫn xử lý ổn.',
          sampleExamples: [
            {
              sentence: "We don't have a studio yet, so we'll have to make do with a quiet corner.",
              blankTarget: 'make do with',
            },
          ],
          userExamples: [],
        },
        {
          id: 'make-excuses',
          phrase: 'make excuses',
          meaning: 'viện cớ, bào chữa',
          icon: '🙈',
          axisId: 3,
          note: 'Thường đi với "for doing sth" mang sắc thái né tránh trách nhiệm.',
          sampleExamples: [
            {
              sentence: 'To be honest, I used to make excuses whenever I skipped my study session.',
              blankTarget: 'make excuses',
            },
          ],
          userExamples: [],
        },
        {
          id: 'make-a-mistake',
          phrase: 'make a mistake',
          meaning: 'mắc lỗi, phạm sai lầm',
          icon: '🧩',
          axisId: 3,
          note: 'Nhớ luôn dùng "make a mistake", không dùng "do a mistake".',
          sampleExamples: [
            {
              sentence: 'Having said that, making a mistake in conversation is the fastest way to learn.',
              blankTarget: 'making a mistake',
            },
          ],
          userExamples: [],
        },
        {
          id: 'make-peace-with',
          phrase: 'make peace with',
          meaning: 'làm hòa / chấp nhận nhẹ lòng',
          icon: '🕊️',
          axisId: 3,
          note: 'Dùng khi hòa giải với ai đó hoặc chấp nhận một sự thật đã qua.',
          sampleExamples: [
            {
              sentence: 'It took months, but she finally made peace with changing her career path.',
              blankTarget: 'made peace with',
            },
          ],
          userExamples: [],
        },
      ],
    },
  ],
};

export const SAMPLE_IMPORT_JSON = JSON.stringify(
  {
    id: 'get',
    word: 'GET',
    subtitle: 'Hệ thống Chunking 3 trục nghĩa & cụm giao tiếp thiết yếu',
    coreAxes: [
      { id: 1, label: '1. Nhận được & Đạt tới', color: 'blue' },
      { id: 2, label: '2. Chuyển trạng thái', color: 'orange' },
      { id: 3, label: '3. Hiểu & Xử lý', color: 'purple' },
    ],
    branches: [
      {
        id: 'A',
        title: 'A. CHUYỂN TRẠNG THÁI',
        color: 'blue',
        position: 'top-left',
        leaves: [
          {
            id: 'get-used-to',
            phrase: 'get used to',
            meaning: 'dần quen với',
            icon: '🌱',
            axisId: 2,
            note: 'Sau "to" là danh từ hoặc V-ing (get used to waking up early).',
            sampleExamples: [
              {
                sentence: 'It took me a few weeks to get used to working remotely.',
                blankTarget: 'get used to',
              },
            ],
            userExamples: [],
          },
        ],
      },
      {
        id: 'B',
        title: 'B. GIAO TIẾP & QUAN HỆ',
        color: 'orange',
        position: 'top-right',
        leaves: [
          {
            id: 'get-along-with',
            phrase: 'get along with',
            meaning: 'hòa hợp với ai',
            icon: '🤗',
            axisId: 3,
            note: 'Dùng cho mối quan hệ đồng nghiệp, bạn bè, gia đình.',
            sampleExamples: [
              {
                sentence: 'Fortunately, I get along really well with my new manager.',
                blankTarget: 'get along really well with',
              },
            ],
            userExamples: [],
          },
        ],
      },
      {
        id: 'C',
        title: 'C. CÔNG VIỆC & HIỆU SUẤT',
        color: 'green',
        position: 'bottom-left',
        leaves: [
          {
            id: 'get-round-to',
            phrase: 'get round to',
            meaning: 'cuối cùng cũng thu xếp làm',
            icon: '⏰',
            axisId: 1,
            note: 'Dùng cho việc trì hoãn mãi mới có thời gian làm (đi với V-ing).',
            sampleExamples: [
              {
                sentence: 'I finally got round to organizing my English notes this weekend.',
                blankTarget: 'got round to',
              },
            ],
            userExamples: [],
          },
        ],
      },
      {
        id: 'D',
        title: 'D. VƯỢT QUA & XỬ LÝ',
        color: 'purple',
        position: 'bottom-right',
        leaves: [
          {
            id: 'get-over',
            phrase: 'get over',
            meaning: 'vượt qua (cú sốc / bệnh)',
            icon: '🌈',
            axisId: 3,
            note: 'Dùng khi hồi phục sau bệnh tật, thất bại hoặc nỗi buồn.',
            sampleExamples: [
              {
                sentence: 'She took a short trip to get over the disappointment of losing the deal.',
                blankTarget: 'get over',
              },
            ],
            userExamples: [],
          },
        ],
      },
    ],
  },
  null,
  2
);

export const JSON_GENERATOR_PROMPT = `Hãy tổng hợp toàn bộ kiến thức về động từ "[TÊN TỪ, VD: GET / GO / TAKE]" mà chúng ta vừa học trong cuộc trò chuyện này thành DUY NHẤT 1 file JSON chuẩn để tôi import trực tiếp vào ứng dụng học nói tiếng Anh Speaking.

1. Quy tắc tổng hợp nội dung:
- Ưu tiên tối đa nội dung đã học ở trên: đưa đầy đủ các cụm từ (collocations, phrasal verbs, chunks), sắc thái nghĩa, cảnh báo lỗi sai và các câu tôi đã tự đặt/luyện tập vào đúng lá tương ứng.
- Bổ sung theo nguyên tắc 80/20 (nếu cần): tổng số lá (leaves) nên đạt 24–28 cụm thực dụng nhất ở trình độ B1–B2 (cân đối 6–7 lá/nhánh). Nếu cuộc trò chuyện mới học ít hơn, hãy tự bổ sung các cụm giao tiếp đời sống/công việc phổ biến nhất của từ đó cho đủ bộ; cắt bỏ slang hiếm hoặc thành ngữ quá cổ.
- Gom cấu trúc trí nhớ: chia thành đúng 3 trục nghĩa gốc (coreAxes) và đúng 4 nhánh ngữ cảnh (branches: A, B, C, D).
- Lưu lại câu của tôi: mọi câu tiếng Anh tôi đã tự viết/luyện trong hội thoại hãy đưa vào mảng userExamples của lá chứa cụm đó (nếu chưa có thì để []).
- Tạo đúng 2 đoạn hội thoại mẫu (comboTemplates): 1 đoạn ngữ cảnh công việc/kế hoạch, 1 đoạn đời sống/bạn bè. Mỗi đoạn xâu chuỗi 3–5 lá của từ này, bọc bằng các khung mở/chốt tự nhiên (To be honest,, Actually,, Having said that,, At the end of the day,, The way I see it,, I have a feeling that, in the long run., , to be honest., Does that make sense?).

2. Schema JSON bắt buộc (phải khớp chính xác từng tên trường):
{
  "id": "ten-tu-viet-thuong",
  "word": "TEN TU IN HOA",
  "subtitle": "Hệ thống Chunking 3 trục nghĩa & XX cụm giao tiếp",
  "coreAxes": [
    { "id": 1, "label": "1. Trục nghĩa 1", "color": "blue" },
    { "id": 2, "label": "2. Trục nghĩa 2", "color": "orange" },
    { "id": 3, "label": "3. Trục nghĩa 3", "color": "purple" }
  ],
  "branches": [
    {
      "id": "A",
      "title": "A. TÊN NHÁNH 1",
      "color": "blue",
      "position": "top-left",
      "leaves": [
        {
          "id": "kebab-case-duy-nhat",
          "phrase": "cụm từ gốc (dùng [sth] / [sb] nếu cần khe mở)",
          "meaning": "nghĩa tiếng Việt ngắn gọn",
          "icon": "🧭",
          "axisId": 1,
          "note": "1-2 câu tiếng Việt nêu sắc thái tự nhiên và lỗi người Việt hay nhầm.",
          "sampleExamples": [
            {
              "sentence": "To be honest, câu ví dụ hội thoại tự nhiên mức B2 có chứa cụm đã chia thì.",
              "blankTarget": "phần cụm từ xuất hiện NGUYÊN VĂN trong sentence"
            }
          ],
          "userExamples": [
            {
              "text": "Câu tôi đã tự đặt trong hội thoại (nếu có, không thì để mảng rỗng [])",
              "formulaType": "free"
            }
          ]
        }
      ]
    },
    { "id": "B", "title": "B. TÊN NHÁNH 2", "color": "orange", "position": "top-right", "leaves": [] },
    { "id": "C", "title": "C. TÊN NHÁNH 3", "color": "green", "position": "bottom-left", "leaves": [] },
    { "id": "D", "title": "D. TÊN NHÁNH 4", "color": "purple", "position": "bottom-right", "leaves": [] }
  ],
  "comboTemplates": [
    {
      "id": "combo-ten-tu-1",
      "title": "Tiêu đề tiếng Việt ngắn gọn",
      "leafIds": ["leaf-id-1", "leaf-id-2", "leaf-id-3"],
      "content": "Đoạn văn tiếng Anh hoàn chỉnh chứa đủ các cụm tương ứng với leafIds.",
      "segments": [
        { "type": "fixed", "text": "To be honest," },
        { "type": "text", "text": "I finally" },
        { "type": "core", "text": "cụm đã chia thì" },
        { "type": "text", "text": "phần còn lại của câu." },
        { "type": "semi-fixed", "text": "The way I see it," },
        { "type": "text", "text": "..." },
        { "type": "closer", "text": "in the long run." }
      ]
    }
  ]
}

3. Ràng buộc kỹ thuật bắt buộc tự kiểm tra trước khi xuất:
- JSON hợp lệ 100%: không trailing comma, không comment, escape dấu nháy kép đúng chuẩn.
- Tuyệt đối KHÔNG dùng ký tự Markdown (**, *, _, \`) bên trong bất kỳ chuỗi nào (phrase, meaning, note, sentence, blankTarget, content).
- ID sạch & duy nhất: mọi id dạng kebab-case chữ thường không dấu, không trùng nhau.
- Emoji duy nhất: mỗi leaf có đúng 1 emoji minh họa, không trùng emoji giữa các lá.
- Khớp tuyệt đối blankTarget: với mọi phần tử trong sampleExamples, chuỗi sentence PHẢI chứa nguyên văn blankTarget (đúng chia thì). Mỗi lá có 1–2 sampleExamples.
- Khớp axisId: mỗi lá phải có axisId là 1, 2 hoặc 3 khớp với coreAxes.
- Khớp comboTemplates: mọi id trong leafIds phải tồn tại đúng trong branches[].leaves; mọi cụm của leafIds phải thực sự xuất hiện trong content; segments[].type chỉ dùng 5 giá trị "fixed", "semi-fixed", "core", "closer", "text" với text đã bỏ khoảng trắng thừa đầu/cuối.

Yêu cầu đầu ra: Chỉ xuất duy nhất 1 khối code json sạch, không thêm lời giải thích trước hay sau để tôi copy import thẳng vào app.`;

export const FRAMES_GENERATOR_PROMPT = `Hãy tổng hợp toàn bộ các khung câu giao tiếp (Speaking Frames / Discourse Markers / Openers & Closers) mà chúng ta đã học hoặc thảo luận trong cuộc trò chuyện này thành DUY NHẤT 1 file JSON chuẩn để tôi import trực tiếp vào thư viện Global Frames của ứng dụng học nói tiếng Anh Speaking.

1. Quy tắc chọn lọc & phân loại Frames (đúng 3 loại của app):
- "fixed_opener": Khung mở câu cố định (đóng băng 100%, không cần chia thì hay điền khe, ghép thẳng đầu câu và thường kết thúc bằng dấu phẩy ",").
  VD: "To be honest,", "Having said that,", "Strictly speaking,", "At the end of the day,"
- "semi_fixed_opener": Khung mở câu bán cố định (dẫn ý cần nối tiếp mệnh đề/danh từ phía sau hoặc có khe "...").
  VD: "The way I see it,", "What stands out to me is that", "The main reason ... is that", "I have a feeling that"
- "closer": Khung chốt câu, làm mềm giọng, kiểm tra sự đồng thuận hoặc chuyển lượt nói đặt ở cuối câu (giữ đúng dấu câu đầu/cuối để ghép tự nhiên).
  VD: "in the long run.", ", to be honest.", "Does that make sense?", "at least in my experience.", "How do you feel about...?"

- Ưu tiên tối đa các khung câu đã xuất hiện trong cuộc trò chuyện này. Nếu số lượng còn ít, bổ sung thêm các khung tự nhiên, thực dụng nhất mức B1–B2 cùng chủ đề/sắc thái để đạt khoảng 15–24 frames chất lượng, không trùng lặp ý nghĩa.

2. Schema JSON bắt buộc (phải khớp chính xác từng tên trường):
{
  "globalFrames": [
    {
      "id": "frame-fixed-to-be-fair",
      "category": "fixed_opener",
      "text": "To be fair,",
      "meaning": "Công bằng mà nói thì",
      "contextTag": "Phản biện mềm",
      "isDefault": false
    },
    {
      "id": "frame-semi-what-stands-out",
      "category": "semi_fixed_opener",
      "text": "What stands out to me is that",
      "meaning": "Điều nổi bật nhất với mình là...",
      "contextTag": "Thảo luận",
      "isDefault": false
    },
    {
      "id": "frame-closer-if-that-makes-sense",
      "category": "closer",
      "text": ", if that makes sense.",
      "meaning": "nếu bạn hiểu ý mình (làm mềm cuối câu)",
      "contextTag": "Chốt ý",
      "isDefault": false
    }
  ]
}

3. Ràng buộc kỹ thuật bắt buộc tự kiểm tra trước khi xuất:
- JSON hợp lệ 100%: không trailing comma, không comment, escape dấu nháy kép đúng chuẩn.
- Tuyệt đối KHÔNG dùng ký tự Markdown (**, *, _, \`) bên trong bất kỳ chuỗi nào.
- "id": dạng kebab-case chữ thường không dấu, duy nhất, đặt tiền tố theo loại ("frame-fixed-...", "frame-semi-...", "frame-closer-...") để không ghi đè các frame mặc định ("frame-fixed-1", ...).
- "category": CHỈ được dùng đúng 1 trong 3 giá trị: "fixed_opener", "semi_fixed_opener", "closer".
- "text": tối đa 240 ký tự, giữ đúng dấu câu tự nhiên khi nối câu (phẩy cuối cho fixed_opener, dấu chấm/hỏi/phẩy đầu phù hợp cho closer).
- "meaning": nghĩa tiếng Việt ngắn gọn, sát ngữ cảnh nói tự nhiên.
- "contextTag": nhãn ngữ cảnh tiếng Việt ngắn 2–3 từ (ưu tiên dùng nhất quán: "Đời thường", "Thảo luận", "Phản biện mềm", "Chốt ý", "Công việc", "Hỏi đáp").
- "isDefault": luôn đặt false.

Yêu cầu đầu ra: Chỉ xuất duy nhất 1 khối code json sạch, không thêm lời giải thích trước hay sau để tôi copy import thẳng vào app.`;
