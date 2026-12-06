let audioCtx = null;
let classicBellAudio = null;
let activeSequenceId = 0;

export const BELL_OPTIONS = [
    {
        value: 'classic_chime',
        label: 'Bel 4-Nada (Default)',
        desc: 'Bel klasik bandara / klinik',
    },
    {
        value: 'soft_ding',
        label: 'Ding-Dong 2 Nada',
        desc: 'Nada lembut E5 → C5',
    },
    {
        value: 'bright_triad',
        label: 'Lonceng 3 Nada',
        desc: 'Nada cerah G5 → B5 → D6',
    },
    {
        value: 'none',
        label: 'Tanpa Bel',
        desc: 'Langsung suara pemanggilan',
    },
];

export const VOICE_STYLE_PRESETS = [
    { value: 'natural', label: 'Natural', rate: 0.95, pitch: 1.0 },
    { value: 'warm_female', label: 'Ramah & Cerah', rate: 0.96, pitch: 1.14 },
    { value: 'formal_deep', label: 'Tegas & Berat', rate: 0.9, pitch: 0.8 },
    { value: 'calm_slow', label: 'Tenang & Pelan', rate: 0.82, pitch: 0.96 },
];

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

function playSynthNotes(notes, totalWaitMs) {
    return new Promise((resolve) => {
        const ctx = getAudioContext();
        if (!ctx) {
            resolve();
            return;
        }

        const now = ctx.currentTime;
        notes.forEach(({ freq, start, duration, gainPeak = 0.18 }) => {
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();

            osc.type = 'sine';
            osc.frequency.setValueAtTime(freq, now + start);

            gain.gain.setValueAtTime(0.0001, now + start);
            gain.gain.exponentialRampToValueAtTime(gainPeak, now + start + 0.025);
            gain.gain.exponentialRampToValueAtTime(0.0001, now + start + duration);

            osc.connect(gain);
            gain.connect(ctx.destination);

            osc.start(now + start);
            osc.stop(now + start + duration + 0.05);
        });

        setTimeout(resolve, totalWaitMs);
    });
}

function playClassicBellFile() {
    return new Promise((resolve) => {
        if (typeof window === 'undefined' || typeof Audio === 'undefined') {
            resolve();
            return;
        }

        try {
            if (!classicBellAudio) {
                classicBellAudio = new Audio('/audio/bell-chime.mp3');
                classicBellAudio.preload = 'auto';
            }

            classicBellAudio.pause();
            classicBellAudio.currentTime = 0;

            let settled = false;
            const finish = () => {
                if (settled) return;
                settled = true;
                clearTimeout(fallbackTimer);
                classicBellAudio?.removeEventListener('ended', finish);
                classicBellAudio?.removeEventListener('error', onError);
                resolve();
            };

            const onError = () => {
                if (settled) return;
                settled = true;
                clearTimeout(fallbackTimer);
                // Graceful fallback to synthesized 4-note chime if audio file blocked
                playSynthNotes(
                    [
                        { freq: 523.25, start: 0.0, duration: 0.5 },
                        { freq: 659.25, start: 0.28, duration: 0.5 },
                        { freq: 783.99, start: 0.56, duration: 0.55 },
                        { freq: 1046.5, start: 0.84, duration: 0.9 },
                    ],
                    1600,
                ).then(resolve);
            };

            // Safety cap so TTS always speaks right after the chime rings cleanly
            const fallbackTimer = setTimeout(finish, 2600);
            classicBellAudio.addEventListener('ended', finish, { once: true });
            classicBellAudio.addEventListener('error', onError, { once: true });

            const playPromise = classicBellAudio.play();
            if (playPromise && typeof playPromise.catch === 'function') {
                playPromise.catch(onError);
            }
        } catch {
            resolve();
        }
    });
}

export function playBell(bellSound = 'classic_chime') {
    if (bellSound === 'none') {
        return Promise.resolve();
    }

    if (bellSound === 'soft_ding') {
        return playSynthNotes(
            [
                { freq: 659.25, start: 0, duration: 0.42 },
                { freq: 523.25, start: 0.28, duration: 0.65 },
            ],
            720,
        );
    }

    if (bellSound === 'bright_triad') {
        return playSynthNotes(
            [
                { freq: 783.99, start: 0.0, duration: 0.35, gainPeak: 0.16 },
                { freq: 987.77, start: 0.22, duration: 0.38, gainPeak: 0.16 },
                { freq: 1174.66, start: 0.44, duration: 0.65, gainPeak: 0.18 },
            ],
            960,
        );
    }

    return playClassicBellFile();
}

export function playChime(bellSound = 'classic_chime') {
    return playBell(bellSound);
}

export function listAvailableVoices() {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
        return [];
    }

    const voices = window.speechSynthesis.getVoices() || [];
    const mapped = voices.map((v) => ({
        name: v.name,
        lang: v.lang,
        isIndonesian: v.lang.toLowerCase().startsWith('id'),
        isMalay: v.lang.toLowerCase().startsWith('ms'),
    }));

    return mapped.sort((a, b) => {
        if (a.isIndonesian !== b.isIndonesian) return a.isIndonesian ? -1 : 1;
        if (a.isMalay !== b.isMalay) return a.isMalay ? -1 : 1;
        return a.name.localeCompare(b.name);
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

export async function announceQueueCall({
    ticketCode,
    counterName,
    voiceEnabled = true,
    bellSound = 'classic_chime',
    voiceName = '',
    voiceRate = 0.95,
    voicePitch = 1.0,
}) {
    if (!voiceEnabled || !ticketCode) return;

    const mySequenceId = ++activeSequenceId;

    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        try {
            window.speechSynthesis.cancel();
        } catch {
            // ignore
        }
    }

    try {
        await playBell(bellSound || 'classic_chime');
    } catch {
        // Ignore autoplay restrictions gracefully
    }

    if (mySequenceId !== activeSequenceId) {
        return;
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
        utterance.pitch = Math.max(0.6, Math.min(1.4, Number(voicePitch) || 1.0));

        const voices = window.speechSynthesis.getVoices() || [];
        let chosenVoice = null;

        if (voiceName) {
            chosenVoice = voices.find((v) => v.name === voiceName) || null;
        }
        if (!chosenVoice) {
            chosenVoice =
                voices.find((v) => v.lang.toLowerCase() === 'id-id') ||
                voices.find((v) => v.lang.toLowerCase().startsWith('id')) ||
                null;
        }
        if (chosenVoice) {
            utterance.voice = chosenVoice;
            utterance.lang = chosenVoice.lang || 'id-ID';
        }

        window.speechSynthesis.speak(utterance);
    } catch {
        // Speech synthesis unavailable or blocked before user gesture
    }
}
