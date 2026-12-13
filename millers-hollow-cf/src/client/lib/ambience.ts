let audioCtx: AudioContext | null = null;
let activeNodes: { noise: AudioBufferSourceNode; lfo: OscillatorNode; gain: GainNode } | null = null;

export function startNightAmbience(): boolean {
  const AudioCtx =
    window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return false;
  if (!audioCtx) audioCtx = new AudioCtx();
  if (audioCtx.state === 'suspended') void audioCtx.resume();

  const bufferSize = audioCtx.sampleRate * 3;
  const noiseBuffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
  const output = noiseBuffer.getChannelData(0);
  let lastOut = 0;
  for (let i = 0; i < bufferSize; i++) {
    const white = Math.random() * 2 - 1;
    output[i] = (lastOut + 0.02 * white) / 1.02;
    lastOut = output[i];
    output[i] *= 2.4;
  }

  const noise = audioCtx.createBufferSource();
  noise.buffer = noiseBuffer;
  noise.loop = true;

  const filter = audioCtx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 340;

  const lfo = audioCtx.createOscillator();
  lfo.type = 'sine';
  lfo.frequency.value = 0.14;
  const lfoGain = audioCtx.createGain();
  lfoGain.gain.value = 140;
  lfo.connect(lfoGain);
  lfoGain.connect(filter.frequency);

  const gain = audioCtx.createGain();
  gain.gain.setValueAtTime(0.001, audioCtx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.18, audioCtx.currentTime + 1.2);

  noise.connect(filter);
  filter.connect(gain);
  gain.connect(audioCtx.destination);
  noise.start();
  lfo.start();
  activeNodes = { noise, lfo, gain };
  return true;
}

export function stopNightAmbience() {
  if (!activeNodes || !audioCtx) return;
  const nodes = activeNodes;
  activeNodes = null;
  try {
    nodes.gain.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + 0.35);
    setTimeout(() => {
      try {
        nodes.noise.stop();
        nodes.lfo.stop();
      } catch {
        // Ignore already stopped
      }
    }, 400);
  } catch {
    // Ignore audio context close races
  }
}

export function playDawnChime() {
  if (!audioCtx || !activeNodes) return;
  try {
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(523.25, audioCtx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(392.0, audioCtx.currentTime + 1.2);
    gain.gain.setValueAtTime(0.12, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + 1.4);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start();
    osc.stop(audioCtx.currentTime + 1.45);
  } catch {
    // Ignore chime error
  }
}
