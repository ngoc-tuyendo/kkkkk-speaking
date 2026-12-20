export {
  estimateSpeechFallbackMs,
  getAutoEnglishVoiceName,
  getAvailableEnglishVoices,
  getGlobalSpeechRate,
  getGlobalVoiceUri,
  isSpeechSupported,
  setGlobalSpeechRate,
  setGlobalVoiceUri,
  speakEnglish,
  stopSpeaking,
  subscribeVoicesChanged,
  unlockIosAudio,
} from '../services/ttsService';
export type { EnglishVoiceOption, SpeakEnglishOptions } from '../services/ttsService';
