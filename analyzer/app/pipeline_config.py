"""Audio and transcription settings used by the pipeline."""

import os

# Whisper and Silero both expect audio sampled at 16 kHz.
SAMPLE_RATE = 16000
# The default 2000 ms silence merges turns and hides reply gaps.
VAD_MIN_SILENCE_MS = 300
# The default 400 ms pad on each side shrinks measured reply gaps by about 0.8 s.
VAD_SPEECH_PAD_MS = 30
# Ignore clicks and breaths shorter than this.
VAD_MIN_SPEECH_MS = 100
# Short or uncertain whole turns are unreliable, so report their language as unknown.
MIN_LANGUAGE_SEGMENT_S = 1.0
MIN_LANGUAGE_PROB = 0.6
# Languages our callers and the three demo agents use; extend for other markets,
# such as "ha" for Hausa.
ALLOWED_LANGUAGES: tuple[str, ...] = ("en", "fr", "ar", "sw")
# The small model is a practical default, configurable for local hardware.
DEFAULT_WHISPER_MODEL = os.getenv("WHISPER_MODEL", "small")
