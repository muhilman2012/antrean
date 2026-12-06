let audioCtx = null;

function getAudioContext() {
    if (typeof window === 'undefined') return null;
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return null;
    if (!audioCtx) {
        audioCtx = new AudioContextClass();
    }
    if (audioCtx.state === 'suspended') {
        audioCtx.resume().catch(() => {});
    }
    return audioCtx;
}

export function playChime() {
    return new Promise((resolve) => {
        const ctx = getAudioContext();
        if (!ctx) {
            resolve();
            return;
        }

        const now = ctx.currentTime;
        const notes = [
            { freq: 659.25, start: 0, duration: 0.42 },     // E5
            { freq: 523.25, start: 0.28, duration: 0.65 },  // C5
        ];

        notes.forEach(({ freq, start, duration }) => {
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();

            osc.type = 'sine';
            osc.frequency.setValueAtTime(freq, now + start);

            gain.gain.setValueAtTime(0.0001, now + start);
            gain.gain.exponentialRampToValueAtTime(0.18, now + start + 0.025);
            gain.gain.exponentialRampToValueAtTime(0.0001, now + start + duration);

            osc.connect(gain);
            gain.connect(ctx.destination);

            osc.start(now + start);
            osc.stop(now + start + duration + 0.05);
        });

        setTimeout(resolve, 680);
    });
}

function formatCodeForIndonesianSpeech(ticketCode) {
    if (!ticketCode) return '';
    return ticketCode
        .toUpperCase()
        .replace(/-/g, ' ')
        .split('')
        .map((ch) => {
            if (ch === '0') return 'nol';
            if (ch === ' ') return ',';
            return ch;
        })
        .join(' ')
        .replace(/\s+,/g, ',');
}

export async function announceQueueCall({ ticketCode, counterName, voiceEnabled = true, voiceRate = 0.95 }) {
    if (!voiceEnabled || !ticketCode) return;

    try {
        await playChime();
    } catch {
        // Ignore autoplay restrictions gracefully
    }

    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
        return;
    }

    try {
        window.speechSynthesis.cancel();
        const spokenCode = formatCodeForIndonesianSpeech(ticketCode);
        const target = counterName || 'konter pelayanan';
        const text = `Nomor antrian, ${spokenCode}. Silakan menuju ke ${target}.`;

        const utterance = new SpeechSynthesisUtterance(text);
        utterance.lang = 'id-ID';
        utterance.rate = Math.max(0.6, Math.min(1.4, Number(voiceRate) || 0.95));
        utterance.pitch = 1.0;

        const voices = window.speechSynthesis.getVoices();
        const indonesianVoice =
            voices.find((v) => v.lang.toLowerCase() === 'id-id') ||
            voices.find((v) => v.lang.toLowerCase().startsWith('id'));
        if (indonesianVoice) {
            utterance.voice = indonesianVoice;
        }

        window.speechSynthesis.speak(utterance);
    } catch {
        // Speech synthesis unavailable or blocked before user gesture
    }
}
