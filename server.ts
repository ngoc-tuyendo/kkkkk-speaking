import 'dotenv/config';
import { GoogleGenAI } from '@google/genai';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import {
  addUserExample,
  createComboStory,
  createDatabaseSnapshot,
  createGlobalFrame,
  deleteComboStory,
  deleteDeck,
  deleteGlobalFrame,
  deleteLeaf,
  deleteUserExample,
  getLibrary,
  listComboStories,
  listGlobalFrames,
  markLeafQuizPassed,
  migrateLocalStorageLibrary,
  saveLeaf,
  setActiveDeckId,
  updateGlobalFrame,
  updateUserExample,
  upsertDecks,
} from './server/db.ts';
import {
  createAct,
  createFormulaCard,
  createPracticeLog,
  createTrack,
  deleteAct,
  deleteChunkBankItem,
  deleteFormulaCard,
  deletePracticeLog,
  deleteTrack,
  getPresentationWorkspace,
  importPresentationBundle,
  rateFormulaCardMastery,
  saveUiPreferences,
  saveUploadedCardImage,
  setActiveTrack,
  UPLOADS_DIR,
  updateAct,
  updateFormulaCard,
  updateTrack,
  upsertChunkBankItem,
} from './server/presentationDb.ts';
import {
  normalizeComboStoryInput,
  normalizeFormulaType,
  normalizeFrameCategory,
  normalizeImportPayload,
  normalizeLeafInput,
  normalizeSegments,
} from './src/utils/deckValidation.ts';
import {
  deriveRhythmBeat,
  normalizeActTheme,
  normalizeChunkBankInput,
  normalizeMastery,
  parsePresentationJsonPayload,
  sanitizeImageUrl,
} from './src/utils/presentationParser.ts';
import {
  buildSpeechEvalPrompt,
  normalizeAudioMimeType,
  normalizeSpeechEvalResult,
  SPEECH_EVAL_JSON_SCHEMA,
  SPEECH_EVAL_MODEL,
  SPEECH_EVAL_SYSTEM_INSTRUCTION,
} from './src/types/speechEval.ts';

const PORT = Number(process.env.PORT) || 3000;
const IS_PRODUCTION = process.env.NODE_ENV === 'production';

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '8mb' }));

  // Serve locally uploaded card images strictly confined inside data/uploads/
  app.get('/uploads/:fileName', (req, res) => {
    const fileName = req.params.fileName;
    if (!/^[a-zA-Z0-9._-]+$/.test(fileName)) {
      res.status(400).end();
      return;
    }
    const resolved = path.resolve(UPLOADS_DIR, fileName);
    if (!resolved.startsWith(UPLOADS_DIR + path.sep) || !fs.existsSync(resolved)) {
      res.status(404).end();
      return;
    }
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'public, max-age=86400');
    res.sendFile(resolved);
  });

  // 1. Fetch full library (decks + globalFrames + comboStories) from SQLite
  app.get('/api/library', (_req, res) => {
    try {
      res.json(getLibrary());
    } catch {
      res.status(500).json({ error: 'Không thể đọc dữ liệu từ cơ sở dữ liệu SQLite.' });
    }
  });

  // 2. Persist active deck selection
  app.put('/api/settings/active-deck', (req, res) => {
    const deckId = typeof req.body?.deckId === 'string' ? req.body.deckId.trim() : '';
    if (!deckId) {
      res.status(400).json({ error: 'Thiếu deckId hợp lệ.' });
      return;
    }
    const updated = setActiveDeckId(deckId);
    if (!updated) {
      res.status(404).json({ error: 'Không tìm thấy bộ từ được chọn.' });
      return;
    }
    res.json({ ok: true, activeDeckId: deckId });
  });

  // 3. Import 1+ decks (with optional comboTemplates, globalFrames, comboStories)
  app.post('/api/decks/import', (req, res) => {
    const validation = normalizeImportPayload(req.body);
    if (!validation.ok || !validation.decks) {
      res.status(400).json({ error: validation.error || 'Dữ liệu Import không hợp lệ.' });
      return;
    }
    try {
      const library = upsertDecks(
        validation.decks,
        validation.globalFrames,
        validation.comboStories
      );
      res.json({ ok: true, importedCount: validation.decks.length, library });
    } catch {
      res.status(500).json({ error: 'Lỗi khi lưu bộ Mindmap vào SQLite.' });
    }
  });

  // 4. Delete a deck
  app.delete('/api/decks/:deckId', (req, res) => {
    const deckId = req.params.deckId.trim();
    if (!deckId) {
      res.status(400).json({ error: 'Thiếu mã bộ từ.' });
      return;
    }
    try {
      const result = deleteDeck(deckId);
      if (!result.ok) {
        res.status(400).json({ error: result.error });
        return;
      }
      res.json({ ok: true, library: result.library });
    } catch {
      res.status(500).json({ error: 'Không thể xóa bộ từ trong SQLite.' });
    }
  });

  // 5. Add or update a leaf in a deck
  app.put('/api/decks/:deckId/leaves', (req, res) => {
    const deckId = req.params.deckId.trim();
    const branchId = typeof req.body?.branchId === 'string' ? req.body.branchId.trim() : '';
    if (!deckId || !branchId) {
      res.status(400).json({ error: 'Thiếu deckId hoặc branchId.' });
      return;
    }
    const normalized = normalizeLeafInput(req.body?.leaf);
    if (normalized.error || !normalized.leaf) {
      res.status(400).json({ error: normalized.error || 'Dữ liệu cụm từ không hợp lệ.' });
      return;
    }
    try {
      const result = saveLeaf(deckId, branchId, normalized.leaf);
      if (!result.ok) {
        res.status(404).json({ error: result.error });
        return;
      }
      res.json({ ok: true, leaf: normalized.leaf, library: result.library });
    } catch {
      res.status(500).json({ error: 'Không thể lưu cụm từ vào SQLite.' });
    }
  });

  // 6. Delete a leaf
  app.delete('/api/decks/:deckId/leaves/:leafId', (req, res) => {
    const { deckId, leafId } = req.params;
    try {
      const result = deleteLeaf(deckId.trim(), leafId.trim());
      if (!result.ok) {
        res.status(404).json({ error: result.error });
        return;
      }
      res.json({ ok: true, library: result.library });
    } catch {
      res.status(500).json({ error: 'Không thể xóa cụm từ khỏi SQLite.' });
    }
  });

  // 7. Add a personal / 3-layer Lego example
  app.post('/api/decks/:deckId/leaves/:leafId/examples', (req, res) => {
    const { deckId, leafId } = req.params;
    const text = typeof req.body?.text === 'string' ? req.body.text.trim().slice(0, 1000) : '';
    if (!text) {
      res.status(400).json({ error: 'Nội dung ví dụ không được để trống.' });
      return;
    }
    const formulaType = normalizeFormulaType(req.body?.formulaType);
    const openerFrameId =
      typeof req.body?.openerFrameId === 'string' && req.body.openerFrameId.trim()
        ? req.body.openerFrameId.trim().slice(0, 120)
        : null;
    const middleFrameId =
      typeof req.body?.middleFrameId === 'string' && req.body.middleFrameId.trim()
        ? req.body.middleFrameId.trim().slice(0, 120)
        : null;
    const closerFrameId =
      typeof req.body?.closerFrameId === 'string' && req.body.closerFrameId.trim()
        ? req.body.closerFrameId.trim().slice(0, 120)
        : null;
    const segments = normalizeSegments(req.body?.segments);

    try {
      const result = addUserExample(deckId.trim(), leafId.trim(), {
        text,
        formulaType,
        openerFrameId,
        middleFrameId,
        closerFrameId,
        segments,
      });
      if (!result.ok || !result.example) {
        res.status(404).json({ error: result.error || 'Không tìm thấy cụm từ.' });
        return;
      }
      res.status(201).json({ ok: true, example: result.example });
    } catch {
      res.status(500).json({ error: 'Không thể lưu ví dụ cá nhân vào SQLite.' });
    }
  });

  // 8. Update a personal / 3-layer Lego example
  app.patch('/api/decks/:deckId/leaves/:leafId/examples/:exampleId', (req, res) => {
    const { deckId, leafId, exampleId } = req.params;
    const text = typeof req.body?.text === 'string' ? req.body.text.trim().slice(0, 1000) : '';
    if (!text) {
      res.status(400).json({ error: 'Nội dung ví dụ không được để trống.' });
      return;
    }
    const formulaType = normalizeFormulaType(req.body?.formulaType);
    const openerFrameId =
      typeof req.body?.openerFrameId === 'string' && req.body.openerFrameId.trim()
        ? req.body.openerFrameId.trim().slice(0, 120)
        : null;
    const middleFrameId =
      typeof req.body?.middleFrameId === 'string' && req.body.middleFrameId.trim()
        ? req.body.middleFrameId.trim().slice(0, 120)
        : null;
    const closerFrameId =
      typeof req.body?.closerFrameId === 'string' && req.body.closerFrameId.trim()
        ? req.body.closerFrameId.trim().slice(0, 120)
        : null;
    const segments = normalizeSegments(req.body?.segments);

    try {
      const updated = updateUserExample(deckId.trim(), leafId.trim(), exampleId.trim(), {
        text,
        formulaType,
        openerFrameId,
        middleFrameId,
        closerFrameId,
        segments,
      });
      if (!updated) {
        res.status(404).json({ error: 'Không tìm thấy ví dụ cần sửa.' });
        return;
      }
      res.json({ ok: true });
    } catch {
      res.status(500).json({ error: 'Không thể cập nhật ví dụ trong SQLite.' });
    }
  });

  // 9. Delete a personal example
  app.delete('/api/decks/:deckId/leaves/:leafId/examples/:exampleId', (req, res) => {
    const { deckId, leafId, exampleId } = req.params;
    try {
      const deleted = deleteUserExample(deckId.trim(), leafId.trim(), exampleId.trim());
      if (!deleted) {
        res.status(404).json({ error: 'Không tìm thấy ví dụ cần xóa.' });
        return;
      }
      res.json({ ok: true });
    } catch {
      res.status(500).json({ error: 'Không thể xóa ví dụ khỏi SQLite.' });
    }
  });

  // 10. Mark fill-in-the-blank quiz passed
  app.patch('/api/decks/:deckId/leaves/:leafId/quiz-passed', (req, res) => {
    const { deckId, leafId } = req.params;
    try {
      const updated = markLeafQuizPassed(deckId.trim(), leafId.trim());
      if (!updated) {
        res.status(404).json({ error: 'Không tìm thấy cụm từ.' });
        return;
      }
      res.json({ ok: true });
    } catch {
      res.status(500).json({ error: 'Không thể cập nhật trạng thái luyện tập.' });
    }
  });

  // 11. Global Frames CRUD (/api/frames)
  app.get('/api/frames', (_req, res) => {
    try {
      res.json({ frames: listGlobalFrames() });
    } catch {
      res.status(500).json({ error: 'Không thể đọc Kho Khung từ SQLite.' });
    }
  });

  app.post('/api/frames', (req, res) => {
    const category = normalizeFrameCategory(req.body?.category);
    const text = typeof req.body?.text === 'string' ? req.body.text.trim().slice(0, 240) : '';
    const meaning = typeof req.body?.meaning === 'string' ? req.body.meaning.trim().slice(0, 240) : '';
    const contextTag =
      typeof req.body?.contextTag === 'string' && req.body.contextTag.trim()
        ? req.body.contextTag.trim().slice(0, 60)
        : 'Đời thường';

    if (!category || !text) {
      res.status(400).json({ error: 'Vui lòng chọn loại khung và nhập cụm tiếng Anh.' });
      return;
    }
    try {
      const frame = createGlobalFrame({ category, text, meaning, contextTag });
      res.status(201).json({ ok: true, frame });
    } catch {
      res.status(500).json({ error: 'Không thể thêm khung mới vào SQLite.' });
    }
  });

  app.put('/api/frames/:frameId', (req, res) => {
    const frameId = req.params.frameId.trim();
    const category = normalizeFrameCategory(req.body?.category);
    const text = typeof req.body?.text === 'string' ? req.body.text.trim().slice(0, 240) : '';
    const meaning = typeof req.body?.meaning === 'string' ? req.body.meaning.trim().slice(0, 240) : '';
    const contextTag =
      typeof req.body?.contextTag === 'string' && req.body.contextTag.trim()
        ? req.body.contextTag.trim().slice(0, 60)
        : 'Đời thường';

    if (!frameId || !category || !text) {
      res.status(400).json({ error: 'Dữ liệu cập nhật khung không hợp lệ.' });
      return;
    }
    try {
      const updated = updateGlobalFrame(frameId, { category, text, meaning, contextTag });
      if (!updated) {
        res.status(404).json({ error: 'Không tìm thấy khung cần sửa.' });
        return;
      }
      res.json({ ok: true, frames: listGlobalFrames() });
    } catch {
      res.status(500).json({ error: 'Không thể cập nhật khung trong SQLite.' });
    }
  });

  app.delete('/api/frames/:frameId', (req, res) => {
    const frameId = req.params.frameId.trim();
    try {
      const deleted = deleteGlobalFrame(frameId);
      if (!deleted) {
        res.status(404).json({ error: 'Không tìm thấy khung cần xóa.' });
        return;
      }
      res.json({ ok: true });
    } catch {
      res.status(500).json({ error: 'Không thể xóa khung khỏi SQLite.' });
    }
  });

  // 12. Combo Stories CRUD (/api/combos)
  app.get('/api/combos', (_req, res) => {
    try {
      res.json({ stories: listComboStories() });
    } catch {
      res.status(500).json({ error: 'Không thể đọc danh sách đoạn Combo từ SQLite.' });
    }
  });

  app.post('/api/combos', (req, res) => {
    const normalized = normalizeComboStoryInput(req.body);
    if (normalized.error || !normalized.story) {
      res.status(400).json({ error: normalized.error || 'Dữ liệu Mini-Story không hợp lệ.' });
      return;
    }
    try {
      const story = createComboStory({
        wordId: normalized.story.wordId,
        title: normalized.story.title,
        source: normalized.story.source,
        leafIds: normalized.story.leafIds,
        content: normalized.story.content,
        segments: normalized.story.segments,
      });
      res.status(201).json({ ok: true, story });
    } catch {
      res.status(500).json({ error: 'Không thể lưu Mini-Story vào SQLite.' });
    }
  });

  app.delete('/api/combos/:storyId', (req, res) => {
    const storyId = req.params.storyId.trim();
    try {
      const deleted = deleteComboStory(storyId);
      if (!deleted) {
        res.status(404).json({ error: 'Không tìm thấy đoạn Combo cần xóa.' });
        return;
      }
      res.json({ ok: true });
    } catch {
      res.status(500).json({ error: 'Không thể xóa đoạn Combo khỏi SQLite.' });
    }
  });

  // 13. One-time merge of legacy localStorage data into SQLite
  app.post('/api/migrate-local', (req, res) => {
    const validation = normalizeImportPayload(req.body);
    if (!validation.ok || !validation.decks) {
      res.status(400).json({ error: validation.error || 'Dữ liệu đồng bộ không hợp lệ.' });
      return;
    }
    const activeDeckId =
      typeof req.body?.activeDeckId === 'string' ? req.body.activeDeckId.trim() : undefined;
    try {
      const result = migrateLocalStorageLibrary(validation.decks, activeDeckId);
      res.json({ ok: true, ...result });
    } catch {
      res.status(500).json({ error: 'Không thể đồng bộ dữ liệu cũ sang SQLite.' });
    }
  });

  // 14. Download a consistent SQLite .db snapshot
  app.get('/api/database/download', async (_req, res) => {
    let snapshotPath: string | null = null;
    try {
      snapshotPath = await createDatabaseSnapshot();
      const dateTag = new Date().toISOString().slice(0, 10);
      const downloadName = `speaking-${dateTag}.db`;

      res.download(snapshotPath, downloadName, () => {
        if (snapshotPath && fs.existsSync(snapshotPath)) {
          fs.unlink(snapshotPath, () => { });
        }
      });
    } catch {
      if (snapshotPath && fs.existsSync(snapshotPath)) {
        fs.unlink(snapshotPath, () => { });
      }
      res.status(500).json({ error: 'Không thể tạo bản sao tệp SQLite .db.' });
    }
  });

  // 15. Unified UI Preferences (Theme + TTS Speed)
  app.put('/api/settings/preferences', (req, res) => {
    const theme = req.body?.theme === 'dark' ? 'dark' : req.body?.theme === 'light' ? 'light' : undefined;
    const rawRate = Number(req.body?.ttsRate);
    const ttsRate = rawRate === 0.75 || rawRate === 1 || rawRate === 1.2 ? rawRate : undefined;
    try {
      const settings = saveUiPreferences({ theme, ttsRate });
      res.json({ ok: true, settings });
    } catch {
      res.status(500).json({ error: 'Không thể lưu cài đặt giao diện.' });
    }
  });

  // 16. Presentation Studio Workspace (Tracks + Acts + Cards + Chunk Bank + Practice Logs)
  app.get('/api/presentation/workspace', (_req, res) => {
    try {
      res.json(getPresentationWorkspace());
    } catch {
      res.status(500).json({ error: 'Không thể tải dữ liệu Track từ SQLite.' });
    }
  });

  // Tracks CRUD
  app.post('/api/presentation/tracks', (req, res) => {
    const name = typeof req.body?.name === 'string' ? req.body.name.trim().slice(0, 160) : '';
    const description =
      typeof req.body?.description === 'string' ? req.body.description.trim().slice(0, 500) : '';
    if (!name) {
      res.status(400).json({ error: 'Tên Track không được để trống.' });
      return;
    }
    try {
      const workspace = createTrack({ name, description });
      res.status(201).json({ ok: true, workspace });
    } catch {
      res.status(500).json({ error: 'Không thể tạo Track mới trong SQLite.' });
    }
  });

  app.put('/api/presentation/tracks/:trackId', (req, res) => {
    const trackId = req.params.trackId.trim();
    const name = typeof req.body?.name === 'string' ? req.body.name.trim().slice(0, 160) : '';
    const description =
      typeof req.body?.description === 'string' ? req.body.description.trim().slice(0, 500) : '';
    if (!trackId || !name) {
      res.status(400).json({ error: 'Thiếu mã hoặc tên Track hợp lệ.' });
      return;
    }
    try {
      const workspace = updateTrack(trackId, { name, description });
      if (!workspace) {
        res.status(404).json({ error: 'Không tìm thấy Track cần sửa.' });
        return;
      }
      res.json({ ok: true, workspace });
    } catch {
      res.status(500).json({ error: 'Không thể cập nhật Track trong SQLite.' });
    }
  });

  app.put('/api/presentation/tracks/:trackId/activate', (req, res) => {
    const trackId = req.params.trackId.trim();
    try {
      const ok = setActiveTrack(trackId);
      if (!ok) {
        res.status(404).json({ error: 'Không tìm thấy Track được chọn.' });
        return;
      }
      res.json({ ok: true, workspace: getPresentationWorkspace() });
    } catch {
      res.status(500).json({ error: 'Không thể chuyển Track hoạt động.' });
    }
  });

  app.delete('/api/presentation/tracks/:trackId', (req, res) => {
    const trackId = req.params.trackId.trim();
    try {
      const result = deleteTrack(trackId);
      if (!result.ok) {
        res.status(400).json({ error: result.error });
        return;
      }
      res.json({ ok: true, workspace: result.workspace });
    } catch {
      res.status(500).json({ error: 'Không thể xóa Track khỏi SQLite.' });
    }
  });

  // Acts CRUD
  app.post('/api/presentation/tracks/:trackId/acts', (req, res) => {
    const trackId = req.params.trackId.trim();
    const title = typeof req.body?.title === 'string' ? req.body.title.trim().slice(0, 160) : '';
    const actNumber = Math.max(1, Math.floor(Number(req.body?.actNumber) || 1));
    const icon = typeof req.body?.icon === 'string' && req.body.icon.trim() ? req.body.icon.trim().slice(0, 8) : '🎯';
    const illustrationSvg = sanitizeImageUrl(req.body?.illustrationSvg) || 'preset:spotlight';
    const colorTheme = normalizeActTheme(req.body?.colorTheme, actNumber - 1);

    if (!trackId || !title) {
      res.status(400).json({ error: 'Vui lòng nhập tiêu đề cho Act.' });
      return;
    }
    try {
      const workspace = createAct(trackId, { actNumber, title, icon, illustrationSvg, colorTheme });
      if (!workspace) {
        res.status(404).json({ error: 'Không tìm thấy Track tương ứng.' });
        return;
      }
      res.status(201).json({ ok: true, workspace });
    } catch {
      res.status(500).json({ error: 'Không thể thêm Act mới.' });
    }
  });

  app.put('/api/presentation/acts/:actId', (req, res) => {
    const actId = req.params.actId.trim();
    const title = typeof req.body?.title === 'string' ? req.body.title.trim().slice(0, 160) : '';
    const actNumber = Math.max(1, Math.floor(Number(req.body?.actNumber) || 1));
    const icon = typeof req.body?.icon === 'string' && req.body.icon.trim() ? req.body.icon.trim().slice(0, 8) : '🎯';
    const illustrationSvg = sanitizeImageUrl(req.body?.illustrationSvg) || 'preset:spotlight';
    const colorTheme = normalizeActTheme(req.body?.colorTheme, actNumber - 1);

    if (!actId || !title) {
      res.status(400).json({ error: 'Thiếu dữ liệu cập nhật Act.' });
      return;
    }
    try {
      const workspace = updateAct(actId, { actNumber, title, icon, illustrationSvg, colorTheme });
      if (!workspace) {
        res.status(404).json({ error: 'Không tìm thấy Act cần sửa.' });
        return;
      }
      res.json({ ok: true, workspace });
    } catch {
      res.status(500).json({ error: 'Không thể cập nhật Act.' });
    }
  });

  app.delete('/api/presentation/acts/:actId', (req, res) => {
    const actId = req.params.actId.trim();
    try {
      const workspace = deleteAct(actId);
      if (!workspace) {
        res.status(404).json({ error: 'Không tìm thấy Act cần xóa.' });
        return;
      }
      res.json({ ok: true, workspace });
    } catch {
      res.status(500).json({ error: 'Không thể xóa Act khỏi SQLite.' });
    }
  });

  // Formula Cards CRUD + Mastery
  app.post('/api/presentation/acts/:actId/cards', (req, res) => {
    const actId = req.params.actId.trim();
    const fullTemplate =
      typeof req.body?.fullTemplate === 'string' ? req.body.fullTemplate.trim().slice(0, 600) : '';
    if (!actId || !fullTemplate) {
      res.status(400).json({ error: 'Công thức (fullTemplate) không được để trống.' });
      return;
    }
    const openerText = typeof req.body?.openerText === 'string' ? req.body.openerText.trim().slice(0, 240) : '';
    const coreText = typeof req.body?.coreText === 'string' ? req.body.coreText.trim().slice(0, 240) : '';
    const closerText = typeof req.body?.closerText === 'string' ? req.body.closerText.trim().slice(0, 240) : '';
    const rhythmBeat = deriveRhythmBeat(
      typeof req.body?.rhythmBeat === 'string' ? req.body.rhythmBeat : '',
      openerText,
      coreText,
      closerText,
      fullTemplate
    );

    try {
      const workspace = createFormulaCard(actId, {
        intentTag:
          typeof req.body?.intentTag === 'string' && req.body.intentTag.trim()
            ? req.body.intentTag.trim().slice(0, 60)
            : 'Highlight',
        icon: typeof req.body?.icon === 'string' && req.body.icon.trim() ? req.body.icon.trim().slice(0, 8) : '💡',
        fullTemplate,
        rhythmBeat: rhythmBeat.slice(0, 600),
        openerText,
        coreText,
        closerText,
        exampleAcademic:
          typeof req.body?.exampleAcademic === 'string'
            ? req.body.exampleAcademic.trim().slice(0, 800)
            : '',
        imageUrl: sanitizeImageUrl(req.body?.imageUrl),
      });
      if (!workspace) {
        res.status(404).json({ error: 'Không tìm thấy Act để thêm thẻ.' });
        return;
      }
      res.status(201).json({ ok: true, workspace });
    } catch {
      res.status(500).json({ error: 'Không thể tạo Formula Card mới.' });
    }
  });

  app.put('/api/presentation/cards/:cardId', (req, res) => {
    const cardId = req.params.cardId.trim();
    const actId = typeof req.body?.actId === 'string' ? req.body.actId.trim() : '';
    const fullTemplate =
      typeof req.body?.fullTemplate === 'string' ? req.body.fullTemplate.trim().slice(0, 600) : '';
    if (!cardId || !actId || !fullTemplate) {
      res.status(400).json({ error: 'Thiếu dữ liệu cập nhật Formula Card.' });
      return;
    }
    const openerText = typeof req.body?.openerText === 'string' ? req.body.openerText.trim().slice(0, 240) : '';
    const coreText = typeof req.body?.coreText === 'string' ? req.body.coreText.trim().slice(0, 240) : '';
    const closerText = typeof req.body?.closerText === 'string' ? req.body.closerText.trim().slice(0, 240) : '';
    const rhythmBeat = deriveRhythmBeat(
      typeof req.body?.rhythmBeat === 'string' ? req.body.rhythmBeat : '',
      openerText,
      coreText,
      closerText,
      fullTemplate
    );

    try {
      const workspace = updateFormulaCard(cardId, {
        actId,
        intentTag:
          typeof req.body?.intentTag === 'string' && req.body.intentTag.trim()
            ? req.body.intentTag.trim().slice(0, 60)
            : 'Highlight',
        icon: typeof req.body?.icon === 'string' && req.body.icon.trim() ? req.body.icon.trim().slice(0, 8) : '💡',
        fullTemplate,
        rhythmBeat: rhythmBeat.slice(0, 600),
        openerText,
        coreText,
        closerText,
        exampleAcademic:
          typeof req.body?.exampleAcademic === 'string'
            ? req.body.exampleAcademic.trim().slice(0, 800)
            : '',
        imageUrl: sanitizeImageUrl(req.body?.imageUrl),
      });
      if (!workspace) {
        res.status(404).json({ error: 'Không tìm thấy Formula Card hoặc Act mục tiêu.' });
        return;
      }
      res.json({ ok: true, workspace });
    } catch {
      res.status(500).json({ error: 'Không thể cập nhật Formula Card.' });
    }
  });

  app.patch('/api/presentation/cards/:cardId/mastery', (req, res) => {
    const cardId = req.params.cardId.trim();
    const masteryLevel = normalizeMastery(req.body?.masteryLevel);
    try {
      const workspace = rateFormulaCardMastery(cardId, masteryLevel);
      if (!workspace) {
        res.status(404).json({ error: 'Không tìm thấy thẻ để cập nhật mức thành thạo.' });
        return;
      }
      res.json({ ok: true, workspace });
    } catch {
      res.status(500).json({ error: 'Không thể lưu mức độ thành thạo.' });
    }
  });

  app.delete('/api/presentation/cards/:cardId', (req, res) => {
    const cardId = req.params.cardId.trim();
    try {
      const workspace = deleteFormulaCard(cardId);
      if (!workspace) {
        res.status(404).json({ error: 'Không tìm thấy thẻ cần xóa.' });
        return;
      }
      res.json({ ok: true, workspace });
    } catch {
      res.status(500).json({ error: 'Không thể xóa Formula Card.' });
    }
  });

  // Chunk Bank CRUD
  app.post('/api/presentation/chunk-bank', (req, res) => {
    const normalized = normalizeChunkBankInput(req.body, 0);
    if (!normalized) {
      res.status(400).json({ error: 'Vui lòng chọn loại cột (OPENER/CORE/CLOSER) và nhập cụm tiếng Anh.' });
      return;
    }
    try {
      const workspace = upsertChunkBankItem(normalized);
      res.status(201).json({ ok: true, workspace });
    } catch {
      res.status(500).json({ error: 'Không thể lưu mảnh ghép vào Chunk Bank.' });
    }
  });

  app.delete('/api/presentation/chunk-bank/:itemId', (req, res) => {
    const itemId = req.params.itemId.trim();
    try {
      const workspace = deleteChunkBankItem(itemId);
      if (!workspace) {
        res.status(404).json({ error: 'Không tìm thấy mảnh ghép cần xóa.' });
        return;
      }
      res.json({ ok: true, workspace });
    } catch {
      res.status(500).json({ error: 'Không thể xóa mảnh ghép khỏi Chunk Bank.' });
    }
  });

  // Practice Logs CRUD
  app.post('/api/presentation/practice-logs', (req, res) => {
    const customSentence =
      typeof req.body?.customSentence === 'string' ? req.body.customSentence.trim().slice(0, 1200) : '';
    if (!customSentence) {
      res.status(400).json({ error: 'Câu thực hành không được để trống.' });
      return;
    }
    const sourceType =
      req.body?.sourceType === 'builder' || req.body?.sourceType === 'mindmap_leaf'
        ? req.body.sourceType
        : 'formula_card';
    const cardId =
      typeof req.body?.cardId === 'string' && req.body.cardId.trim()
        ? req.body.cardId.trim().slice(0, 120)
        : null;
    const contextNote =
      typeof req.body?.contextNote === 'string' ? req.body.contextNote.trim().slice(0, 300) : '';

    try {
      const log = createPracticeLog({ cardId, sourceType, customSentence, contextNote });
      res.status(201).json({ ok: true, log });
    } catch {
      res.status(500).json({ error: 'Không thể lưu nhật ký thực hành.' });
    }
  });

  app.delete('/api/presentation/practice-logs/:logId', (req, res) => {
    const logId = req.params.logId.trim();
    try {
      const deleted = deletePracticeLog(logId);
      if (!deleted) {
        res.status(404).json({ error: 'Không tìm thấy dòng nhật ký cần xóa.' });
        return;
      }
      res.json({ ok: true });
    } catch {
      res.status(500).json({ error: 'Không thể xóa nhật ký thực hành.' });
    }
  });

  // JSON Presentation Import
  app.post('/api/presentation/import', (req, res) => {
    const rawContent = req.body?.content;

    let jsonVal: unknown = rawContent;
    if (typeof rawContent === 'string') {
      try {
        jsonVal = JSON.parse(rawContent);
      } catch {
        res.status(400).json({ error: 'JSON không đúng cú pháp. Vui lòng kiểm tra lại dấu ngoặc và dấu phẩy.' });
        return;
      }
    }
    const parsed = parsePresentationJsonPayload(jsonVal);

    if (!parsed.ok) {
      res.status(400).json({ error: parsed.error || 'Dữ liệu Import không hợp lệ.' });
      return;
    }

    try {
      const workspace = importPresentationBundle(parsed.tracks ?? [], parsed.chunkBank ?? []);
      res.json({
        ok: true,
        importedTracks: parsed.tracks?.length ?? 0,
        importedChunks: parsed.chunkBank?.length ?? 0,
        workspace,
      });
    } catch {
      res.status(500).json({ error: 'Lỗi khi lưu dữ liệu Presentation vào SQLite.' });
    }
  });

  // Export
  app.get('/api/presentation/export/json', (_req, res) => {
    try {
      const workspace = getPresentationWorkspace();
      res.json({
        version: 1,
        exportedAt: new Date().toISOString(),
        tracks: workspace.tracks,
        chunkBank: workspace.chunkBank,
      });
    } catch {
      res.status(500).json({ error: 'Không thể xuất JSON Presentation.' });
    }
  });

  // Confined local card image upload
  app.post('/api/presentation/uploads/image', (req, res) => {
    const dataUrl = typeof req.body?.dataUrl === 'string' ? req.body.dataUrl : '';
    if (!dataUrl) {
      res.status(400).json({ error: 'Thiếu dữ liệu ảnh tải lên.' });
      return;
    }
    try {
      const saved = saveUploadedCardImage(dataUrl);
      if (!saved.ok || !saved.imageUrl) {
        res.status(400).json({ error: saved.error || 'Không thể lưu ảnh.' });
        return;
      }
      res.status(201).json({ ok: true, imageUrl: saved.imageUrl });
    } catch {
      res.status(500).json({ error: 'Lỗi khi ghi tệp ảnh cục bộ.' });
    }
  });

  // AI Voice Pronunciation & Speaking Coach (Gemini Multimodal Interactions API)
  app.get('/api/speech/status', (_req, res) => {
    const apiKey = (process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY || '').trim();
    res.json({
      ok: true,
      configured: Boolean(apiKey),
      model: SPEECH_EVAL_MODEL,
    });
  });

  app.post('/api/speech/evaluate', async (req, res) => {
    const apiKey = (process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY || '').trim();
    if (!apiKey) {
      res.status(503).json({
        ok: false,
        code: 'NO_SERVER_KEY',
        error: 'Server chưa cấu hình GEMINI_API_KEY trong .env.',
      });
      return;
    }

    const audioBase64 =
      typeof req.body?.audioBase64 === 'string' ? req.body.audioBase64.trim() : '';
    const mimeType =
      typeof req.body?.mimeType === 'string' ? req.body.mimeType.trim() : 'audio/webm';
    const referenceText =
      typeof req.body?.referenceText === 'string'
        ? req.body.referenceText.trim().slice(0, 1200)
        : '';
    const targetPhrase =
      typeof req.body?.targetPhrase === 'string'
        ? req.body.targetPhrase.trim().slice(0, 240)
        : '';
    const contextLabel =
      typeof req.body?.contextLabel === 'string'
        ? req.body.contextLabel.trim().slice(0, 120)
        : '';

    if (!audioBase64) {
      res.status(400).json({ ok: false, error: 'Thiếu dữ liệu âm thanh.' });
      return;
    }
    if (audioBase64.length > 6_500_000) {
      res.status(413).json({
        ok: false,
        error: 'Đoạn ghi âm quá dài (hãy ghi dưới 45 giây).',
      });
      return;
    }

    try {
      const ai = new GoogleGenAI({ apiKey });
      const promptText = buildSpeechEvalPrompt({
        referenceText,
        targetPhrase,
        contextLabel,
      });

      const interaction = await ai.interactions.create({
        model: SPEECH_EVAL_MODEL,
        system_instruction: SPEECH_EVAL_SYSTEM_INSTRUCTION,
        store: false,
        input: [
          {
            type: 'text',
            text: promptText,
          },
          {
            type: 'audio',
            data: audioBase64,
            mime_type: normalizeAudioMimeType(mimeType),
          },
        ],
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: SPEECH_EVAL_JSON_SCHEMA as unknown as Record<string, unknown>,
        },
      });

      const rawText = interaction.output_text;
      if (!rawText) {
        res.status(502).json({ ok: false, error: 'AI không trả về nội dung chấm điểm.' });
        return;
      }

      const result = normalizeSpeechEvalResult(rawText, 'server');
      res.json({ ok: true, result });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Lỗi khi gọi Gemini AI.';
      console.error('Speech evaluation error:', err);
      res.status(502).json({ ok: false, error: message });
    }
  });

  // Mount Vite middleware in dev or serve built assets in production
  if (!IS_PRODUCTION) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Speaking local server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start Speaking server:', err);
  process.exit(1);
});
